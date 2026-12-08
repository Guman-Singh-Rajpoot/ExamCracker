"""Marking engine: single/multiple correct answers with per-type rules."""


def grade_question(question, selected_option_ids):
    """
    Returns dict: {is_answered, is_correct, marks_obtained, max_marks}.
    Rules (from QuestionType):
      - unanswered -> 0 marks
      - single-correct: exact match -> +correct_marks else -negative_marks
      - multiple-correct without partial marking: exact set match -> +correct_marks else -negative_marks
      - multiple-correct with partial marking:
          +partial_marks_per_option per correctly selected option
          -negative_marks per incorrectly selected option
          capped at +correct_marks; may go negative
    """
    selected = set(selected_option_ids or [])
    qt = question.question_type
    max_marks = qt.correct_marks
    correct_ids = set(question.options.filter(is_correct=True).values_list('id', flat=True))

    if not selected:
        return {'is_answered': False, 'is_correct': False, 'marks_obtained': 0.0, 'max_marks': max_marks}

    if not qt.supports_multiple_answers:
        if selected == correct_ids and len(correct_ids) == 1:
            return {'is_answered': True, 'is_correct': True, 'marks_obtained': qt.correct_marks, 'max_marks': max_marks}
        return {'is_answered': True, 'is_correct': False, 'marks_obtained': -qt.negative_marks, 'max_marks': max_marks}

    # multiple-correct
    if selected == correct_ids:
        return {'is_answered': True, 'is_correct': True, 'marks_obtained': qt.correct_marks, 'max_marks': max_marks}

    if qt.partial_marking:
        correct_selected = len(selected & correct_ids)
        wrong_selected = len(selected - correct_ids)
        marks = correct_selected * qt.partial_marks_per_option - wrong_selected * qt.negative_marks
        marks = min(marks, qt.correct_marks)
        return {'is_answered': True, 'is_correct': False, 'marks_obtained': marks, 'max_marks': max_marks}

    return {'is_answered': True, 'is_correct': False, 'marks_obtained': -qt.negative_marks, 'max_marks': max_marks}
