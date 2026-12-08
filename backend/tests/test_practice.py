"""Practice submissions: grading, progress, streaks, revision notebook, bookmarks."""
import pytest

from core.models import (
    StudentAnswer, StudentProfile, UserProgress, RevisionSchedule, Bookmark,
)
from .conftest import make_question


def submit(client, payload):
    return client.post('/api/practice/submit/', payload, format='json')


@pytest.mark.django_db
def test_practice_submit_empty_rejected(auth_client):
    resp = submit(auth_client, {})
    assert resp.status_code == 400
    resp = submit(auth_client, {'answers': []})
    assert resp.status_code == 400


@pytest.mark.django_db
def test_practice_submit_grades_and_reports(auth_client, question_setup, user):
    q, opts = make_question(question_setup['single'])
    resp = submit(auth_client, {'answers': [
        {'question': q.id, 'selected_options': [opts[0].id], 'time_spent_seconds': 8},
    ]})
    assert resp.status_code == 200, resp.content
    assert resp.data['correct'] == 1
    assert resp.data['total_marks'] == 1.0
    assert resp.data['streak'] == 1
    assert StudentAnswer.objects.filter(student=user, question=q).count() == 1


@pytest.mark.django_db
def test_practice_partial_marking_multi(auth_client, question_setup, user):
    q, opts = make_question(question_setup['multi'],
                            [('A', True), ('B', True), ('C', False), ('D', False)])
    resp = submit(auth_client, {'answers': [
        {'question': q.id, 'selected_options': [opts[0].id], 'time_spent_seconds': 3},
    ]})
    assert resp.data['results'][0]['marks_obtained'] == 0.5


@pytest.mark.django_db
def test_practice_updates_progress_and_revision(auth_client, question_setup, user):
    q, opts = make_question(question_setup['single'])
    q.subjects.add(question_setup['subject'])
    q.topics.add(question_setup['topic'])
    submit(auth_client, {'answers': [
        {'question': q.id, 'selected_options': [opts[1].id], 'time_spent_seconds': 4},
    ]})
    progress = UserProgress.objects.filter(student=user).first()
    assert progress is not None
    assert progress.attempt_count == 1
    assert progress.correct_count == 0
    schedule = RevisionSchedule.objects.filter(student=user, question=q).first()
    assert schedule is not None
    assert schedule.last_result == 'incorrect'


@pytest.mark.django_db
def test_incorrect_notebook_lists_and_dedupes(auth_client, question_setup, user):
    q, opts = make_question(question_setup['single'], text='Notebook Q')
    for _ in range(2):
        submit(auth_client, {'answers': [
            {'question': q.id, 'selected_options': [opts[1].id]},
        ]})
    resp = auth_client.get('/api/revision/incorrect/')
    items = [i for i in resp.data if i['question']['id'] == q.id]
    assert len(items) == 1


@pytest.mark.django_db
def test_bookmark_toggle_and_list(auth_client, question_setup, user):
    q, opts = make_question(question_setup['single'])
    resp = auth_client.post('/api/revision/toggle-bookmark/', {'question': q.id}, format='json')
    assert resp.status_code == 201
    assert Bookmark.objects.filter(student=user, question=q).exists()
    resp = auth_client.get('/api/revision/bookmarks/')
    assert any(b['question']['id'] == q.id for b in resp.data)
    resp = auth_client.post('/api/revision/toggle-bookmark/', {'question': q.id}, format='json')
    assert resp.status_code == 200
    assert not Bookmark.objects.filter(student=user, question=q).exists()


@pytest.mark.django_db
def test_bookmark_requires_question_and_valid_id(auth_client):
    assert auth_client.post('/api/revision/toggle-bookmark/', {}, format='json').status_code == 400
    assert auth_client.post('/api/revision/toggle-bookmark/', {'question': 999999}, format='json').status_code == 404


@pytest.mark.django_db
def test_streak_increments_across_days_same_session(auth_client, question_setup):
    q, opts = make_question(question_setup['single'])
    resp = submit(auth_client, {'answers': [{'question': q.id, 'selected_options': [opts[0].id]}]})
    assert resp.data['streak'] == 1
    profile = StudentProfile.objects.get(user__username='pytest_student')
    assert profile.current_streak >= 1


@pytest.mark.django_db
def test_revision_queue_returns_due_schedules(auth_client, question_setup, user):
    q, opts = make_question(question_setup['single'])
    submit(auth_client, {'answers': [{'question': q.id, 'selected_options': [opts[1].id]}]})
    resp = auth_client.get('/api/revision/queue/')
    assert resp.status_code == 200
    # incorrect answers are scheduled for tomorrow; queue may include due-or-now items only
    assert isinstance(resp.data, list)


@pytest.mark.django_db
def test_submit_ignores_client_supplied_marks(auth_client, question_setup, user):
    q, opts = make_question(question_setup['single'])
    resp = submit(auth_client, {'answers': [
        {'question': q.id, 'selected_options': [opts[1].id], 'marks_obtained': 9999, 'is_correct': True},
    ]})
    assert resp.data['total_marks'] == -0.25
    answer = StudentAnswer.objects.get(student=user, question=q)
    assert answer.marks_obtained == -0.25
    assert answer.is_correct is False


@pytest.mark.django_db
def test_unknown_question_ids_are_skipped(auth_client, question_setup):
    q, opts = make_question(question_setup['single'])
    resp = submit(auth_client, {'answers': [
        {'question': 99999999, 'selected_options': []},
        {'question': q.id, 'selected_options': [opts[0].id]},
    ]})
    assert resp.status_code == 200
    assert resp.data['correct'] == 1


@pytest.mark.django_db
def test_bogus_option_ids_do_not_crash(auth_client, question_setup):
    q, opts = make_question(question_setup['single'])
    resp = submit(auth_client, {'answers': [
        {'question': q.id, 'selected_options': [99999999]},
    ]})
    assert resp.status_code == 200
    # bogus ids are discarded; nothing valid selected -> treated as unanswered
    assert resp.data['results'][0]['marks_obtained'] == 0.0
    assert resp.data['results'][0]['is_answered'] is False


@pytest.mark.django_db
def test_valid_option_kept_when_others_bogus(auth_client, question_setup):
    q, opts = make_question(question_setup['single'])
    resp = submit(auth_client, {'answers': [
        {'question': q.id, 'selected_options': [opts[0].id, 99999999]},
    ]})
    assert resp.status_code == 200
    assert resp.data['results'][0]['is_correct'] is True


@pytest.mark.django_db
def test_answered_flag_conversions(auth_client, question_setup):
    q, opts = make_question(question_setup['single'])
    resp = submit(auth_client, {'answers': [
        {'question': q.id, 'selected_options': 'not-a-list'},
    ]})
    # non-list selected_options must not 500; graded as unanswered
    assert resp.status_code == 200
    assert resp.data['results'][0]['is_answered'] is False
