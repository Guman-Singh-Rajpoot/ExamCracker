"""Marking engine: single-correct, multiple-correct (full/partial/no partial), true/false, unanswered."""
import pytest

from core.grading import grade_question
from core.models import DifficultyLevel, Question, QuestionOption


def make(qtype_code, partial=False, options=(('A', True), ('B', False), ('C', True), ('D', False))):
    from core.models import QuestionType
    qtype, _ = QuestionType.objects.get_or_create(
        code=qtype_code,
        defaults=dict(
            name=qtype_code.replace('_', ' ').title(),
            supports_multiple_answers=qtype_code in ('multiple_correct', 'assertion_reason'),
            correct_marks=2.0 if qtype_code == 'multiple_correct' else 1.0,
            negative_marks=0.5 if qtype_code == 'multiple_correct' else 0.25,
            partial_marking=partial,
            partial_marks_per_option=0.5,
        ))
    diff, _ = DifficultyLevel.objects.get_or_create(name='Medium', defaults={'order': 1})
    q = Question.objects.create(question_text='grade me', question_type=qtype, difficulty=diff, status='published')
    ids = []
    for i, (text, is_correct) in enumerate(options, start=1):
        ids.append(QuestionOption.objects.create(
            question=q, option_text=text, order=i, is_correct=is_correct).id)
    return q, ids


@pytest.mark.django_db
def test_single_correct_exact_match():
    q, ids = make('single_correct', options=(('A', True), ('B', False)))
    assert grade_question(q, [ids[0]])['marks_obtained'] == 1.0
    assert grade_question(q, [ids[1]])['marks_obtained'] == -0.25


@pytest.mark.django_db
def test_multiple_correct_exact_set_full_marks():
    q, ids = make('multiple_correct', partial=True)
    correct_ids = [ids[0], ids[2]]
    result = grade_question(q, correct_ids)
    assert result['marks_obtained'] == 2.0
    assert result['is_correct'] is True


@pytest.mark.django_db
def test_multiple_correct_partial_marking():
    q, ids = make('multiple_correct', partial=True)
    # one of two correct selected, nothing wrong -> +0.5
    assert grade_question(q, [ids[0]])['marks_obtained'] == 0.5
    # one correct + one wrong -> 0.5 - 0.5 = 0.0
    assert grade_question(q, [ids[0], ids[1]])['marks_obtained'] == 0.0
    # two wrong -> -1.0
    assert grade_question(q, [ids[1], ids[3]])['marks_obtained'] == -1.0
    # superset (both correct + one wrong) -> 1.0 - 0.5 = 0.5
    assert grade_question(q, [ids[0], ids[2], ids[1]])['marks_obtained'] == 0.5


@pytest.mark.django_db
def test_multiple_correct_without_partial_marking():
    q, ids = make('multiple_correct', partial=False)
    # partial selection without exact set -> full negative
    assert grade_question(q, [ids[0]])['marks_obtained'] == -0.5
    # exact set -> full marks
    assert grade_question(q, [ids[0], ids[2]])['marks_obtained'] == 2.0


@pytest.mark.django_db
def test_unanswered_scores_zero_and_not_flagged():
    q, ids = make('multiple_correct')
    result = grade_question(q, [])
    assert result['marks_obtained'] == 0.0
    assert result['is_answered'] is False
    assert result['is_correct'] is False


@pytest.mark.django_db
def test_true_false_grading():
    q, ids = make('true_false', options=(('True', True), ('False', False)))
    assert grade_question(q, [ids[0]])['is_correct'] is True
    assert grade_question(q, [ids[1]])['marks_obtained'] == -0.25


@pytest.mark.django_db
def test_client_cannot_inject_marks_into_grading():
    """grade_question derives everything from the DB — no client-supplied numbers involved."""
    q, ids = make('single_correct', options=(('A', True), ('B', False)))
    result = grade_question(q, [ids[1]])
    assert result['marks_obtained'] == -0.25
    assert set(result) == {'is_answered', 'is_correct', 'marks_obtained', 'max_marks'}
