"""Dashboard, revision SM-2 logic, service layer."""
import pytest

from core.models import RevisionSchedule
from core.services import record_revision_result
from .conftest import make_question


@pytest.mark.django_db
def test_dashboard_summary_structure(auth_client, question_setup):
    resp = auth_client.get('/api/dashboard/summary/')
    assert resp.status_code == 200
    for key in ['total_questions_attempted', 'total_tests_completed', 'overall_accuracy',
                'current_streak', 'weekly_activity', 'strong_topics', 'weak_topics',
                'recent_results', 'bookmarks_count', 'due_revisions', 'recommended_tests']:
        assert key in resp.data
    assert len(resp.data['weekly_activity']) == 14


@pytest.mark.django_db
def test_revision_result_correct_increases_interval(auth_client, question_setup, user):
    q, _ = make_question(question_setup['single'])
    s1 = record_revision_result(user, q, was_correct=True)
    s2 = record_revision_result(user, q, was_correct=True)
    s3 = record_revision_result(user, q, was_correct=True)
    assert s2.interval_days >= 3
    assert s3.interval_days >= s2.interval_days
    assert s1.interval_days >= 1
    assert s3.times_revised == 3
    assert s3.ease_factor > 2.5


@pytest.mark.django_db
def test_revision_result_incorrect_resets_interval(auth_client, question_setup, user):
    q, _ = make_question(question_setup['single'])
    record_revision_result(user, q, was_correct=True)
    s2 = record_revision_result(user, q, was_correct=True)
    ease_before = s2.ease_factor
    s = record_revision_result(user, q, was_correct=False)
    assert s.interval_days == 1
    assert s.ease_factor == pytest.approx(ease_before - 0.2)
    assert s.last_result == 'incorrect'


@pytest.mark.django_db
def test_reversion_queue_after_practice_miss(auth_client, question_setup, user):
    q, opts = make_question(question_setup['single'])
    auth_client.post('/api/practice/submit/', {'answers': [
        {'question': q.id, 'selected_options': [opts[1].id]}]}, format='json')
    # an incorrect answer creates a due-now entry in the revision schedule
    s = RevisionSchedule.objects.get(student=user, question=q)
    assert s.last_result == 'incorrect'
    resp = auth_client.get('/api/revision/incorrect/')
    assert any(item['question']['id'] == q.id for item in resp.data)


@pytest.mark.django_db
def test_dashboard_reflects_submitted_practice(auth_client, question_setup, user):
    q, opts = make_question(question_setup['single'])
    auth_client.post('/api/practice/submit/', {'answers': [
        {'question': q.id, 'selected_options': [opts[0].id]}]}, format='json')
    resp = auth_client.get('/api/dashboard/summary/')
    assert resp.data['total_questions_attempted'] == 1
    assert resp.data['overall_accuracy'] == 100.0
