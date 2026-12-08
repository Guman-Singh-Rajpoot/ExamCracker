import pytest
from rest_framework.test import APIClient

from core.models import (
    User, StudentProfile, Examination, Subject, Topic, QuestionType,
    DifficultyLevel, Question, QuestionOption,
)


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    u = User.objects.create_user('pytest_student', 'student@pytest.local', 'pass12345', role='student')
    StudentProfile.objects.create(user=u)
    return u


@pytest.fixture
def admin_user(db):
    u = User.objects.create_superuser('pytest_admin', 'admin@pytest.local', 'pass12345')
    u.role = 'admin'
    u.save()
    return u


@pytest.fixture
def auth_client(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def admin_client(admin_user):
    c = APIClient()
    c.force_authenticate(user=admin_user)
    return c


@pytest.fixture
def examination(db):
    return Examination.objects.create(name='Pytest CGL', code='PYTEST-CGL', category='ssc', is_active=True)


@pytest.fixture
def subject(db, examination):
    s = Subject.objects.create(name='Pytest Polity', code='PYTEST-POLITY')
    s.examinations.add(examination)
    return s


@pytest.fixture
def topic(db, subject):
    return Topic.objects.create(name='Pytest Constitution', subject=subject)


@pytest.fixture
def question_setup(db, examination, subject, topic):
    q_type, _ = QuestionType.objects.get_or_create(
        code='single_correct',
        defaults=dict(name='Single Correct', supports_multiple_answers=False,
                      correct_marks=1.0, negative_marks=0.25))
    multi_type, _ = QuestionType.objects.get_or_create(
        code='multiple_correct',
        defaults=dict(name='Multiple Correct', supports_multiple_answers=True,
                      correct_marks=2.0, negative_marks=0.5,
                      partial_marking=True, partial_marks_per_option=0.5))
    tf_type, _ = QuestionType.objects.get_or_create(
        code='true_false',
        defaults=dict(name='True/False', supports_multiple_answers=False,
                      correct_marks=1.0, negative_marks=0.25))
    diff, _ = DifficultyLevel.objects.get_or_create(name='Medium', defaults={'order': 1})
    diff_easy, _ = DifficultyLevel.objects.get_or_create(name='Easy', defaults={'order': 0})
    return {
        'single': q_type, 'multi': multi_type, 'tf': tf_type,
        'difficulty': diff, 'difficulty_easy': diff_easy,
        'examination': examination, 'subject': subject, 'topic': topic,
    }


def make_question(qtype, options=(('A', True), ('B', False), ('C', False), ('D', False)),
                  difficulty=None, text='Test question?', status='published'):
    diff = difficulty
    if diff is None:
        diff, _ = DifficultyLevel.objects.get_or_create(name='Medium', defaults={'order': 1})
    q = Question.objects.create(question_text=text, question_type=qtype, difficulty=diff, status=status)
    opts = []
    for i, (text_opt, is_correct) in enumerate(options, start=1):
        opts.append(QuestionOption.objects.create(question=q, option_text=text_opt, order=i, is_correct=is_correct))
    return q, opts
