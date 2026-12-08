"""Mock tests: start/submit/expire flows, privacy, subject-wise breakdown."""
from datetime import timedelta

import pytest
from django.utils import timezone

from core.models import MockTest, TestAttempt, StudentAnswer, User
from .conftest import make_question


def make_mock(examination, question_setup, count=1):
    q, opts = make_question(question_setup['single'], text='Mock Q')
    q.examinations.add(examination)
    mock = MockTest.objects.create(
        title='Pytest Mock', examination=examination,
        total_questions=count, time_limit_minutes=10, passing_marks=0.5)
    mock.questions.add(q)
    return mock, q, opts


@pytest.mark.django_db
def test_start_mock_returns_questions_hidden_answers(auth_client, examination, question_setup):
    mock, q, opts = make_mock(examination, question_setup)
    resp = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    assert resp.status_code == 201, resp.content
    assert resp.data['status'] == 'in_progress'
    assert len(resp.data['questions']) == 1
    for opt in resp.data['questions'][0]['options']:
        assert 'is_correct' not in opt
    assert 'deadline' in resp.data and 'server_now' in resp.data


@pytest.mark.django_db
def test_start_mock_resumes_existing_attempt(auth_client, examination, question_setup):
    mock, q, opts = make_mock(examination, question_setup)
    r1 = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    r2 = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    assert r1.data['id'] == r2.data['id']
    assert TestAttempt.objects.filter(mock_test=mock).count() == 1


@pytest.mark.django_db
def test_submit_attempt_computes_result(auth_client, examination, question_setup, user):
    mock, q, opts = make_mock(examination, question_setup)
    start = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    attempt_id = start.data['id']
    qid = start.data['questions'][0]['id']
    resp = auth_client.post(f'/api/test-attempts/{attempt_id}/submit/', {
        'answers': [{'question': qid, 'selected_options': [opts[0].id], 'time_spent_seconds': 9}],
        'time_spent_seconds': 9,
    }, format='json')
    assert resp.status_code == 200, resp.content
    assert resp.data['status'] == 'submitted'
    assert resp.data['correct_answers'] == 1
    attempt = TestAttempt.objects.get(id=attempt_id)
    assert attempt.status == 'submitted'
    assert attempt.obtained_marks == attempt.mock_test.total_questions * 1.0
    answer = StudentAnswer.objects.get(attempt=attempt, question=q)
    assert answer.selected_options.count() == 1


@pytest.mark.django_db
def test_submit_twice_rejected(auth_client, examination, question_setup):
    mock, q, opts = make_mock(examination, question_setup)
    start = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    attempt_id = start.data['id']
    first = auth_client.post(f'/api/test-attempts/{attempt_id}/submit/', {'answers': []}, format='json')
    assert first.status_code == 200
    second = auth_client.post(f'/api/test-attempts/{attempt_id}/submit/', {'answers': []}, format='json')
    assert second.status_code == 400


@pytest.mark.django_db
def test_expired_attempt_auto_submits_on_detail(auth_client, examination, question_setup, user):
    mock, q, opts = make_mock(examination, question_setup)
    start = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    attempt_id = start.data['id']
    attempt = TestAttempt.objects.get(id=attempt_id)
    attempt.start_time = timezone.now() - timedelta(minutes=11)  # limit is 10 min
    attempt.save()
    resp = auth_client.get(f'/api/test-attempts/{attempt_id}/detail_full/')
    assert resp.status_code == 200
    assert resp.data['status'] == 'expired'
    attempt.refresh_from_db()
    assert attempt.status == 'expired'


@pytest.mark.django_db
def test_attempts_are_private(auth_client, api_client, examination, question_setup):
    mock, q, opts = make_mock(examination, question_setup)
    start = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    attempt_id = start.data['id']
    other = User.objects.create_user('other_student', 'o@example.com', 'pass12345')
    api_client.force_authenticate(user=other)
    resp = api_client.get(f'/api/test-attempts/{attempt_id}/detail_full/')
    assert resp.status_code == 404
    resp = api_client.post(f'/api/test-attempts/{attempt_id}/submit/', {'answers': []}, format='json')
    assert resp.status_code == 404


@pytest.mark.django_db
def test_mock_test_admin_only_create(auth_client, admin_client, examination):
    resp = auth_client.post('/api/mock-tests/', {'title': 'Nope', 'examination': examination.id}, format='json')
    assert resp.status_code == 403
    resp = admin_client.post('/api/mock-tests/', {'title': 'Yes Mock', 'examination': examination.id}, format='json')
    assert resp.status_code == 201


@pytest.mark.django_db
def test_mock_start_with_no_questions_400(auth_client, examination):
    mock = MockTest.objects.create(title='Empty Mock', examination=examination,
                                   total_questions=5, time_limit_minutes=10)
    resp = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_result_includes_breakdown_and_marks(auth_client, examination, question_setup):
    mock, q, opts = make_mock(examination, question_setup)
    q.subjects.add(question_setup['subject'])
    q.topics.add(question_setup['topic'])
    start = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    attempt_id = start.data['id']
    resp = auth_client.post(f'/api/test-attempts/{attempt_id}/submit/', {
        'answers': [{'question': q.id, 'selected_options': [opts[1].id]}],
    }, format='json')
    assert resp.status_code == 200
    assert 'subject_wise' in resp.data and 'topic_wise' in resp.data
    assert resp.data['total_marks'] == 1.0
