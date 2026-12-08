"""Question bank: visibility rules, filters, creation validation, reports."""
import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from core.models import Question, QuestionReport
from .conftest import make_question


@pytest.mark.django_db
def test_student_sees_only_published(auth_client, question_setup):
    make_question(question_setup['single'], text='Published Q', status='published')
    make_question(question_setup['single'], text='Draft Q', status='draft')
    resp = auth_client.get('/api/questions/')
    texts = [q['question_text'] for q in resp.data['results']]
    assert 'Published Q' in texts
    assert 'Draft Q' not in texts


@pytest.mark.django_db
def test_admin_sees_drafts_with_status_filter(admin_client, question_setup):
    make_question(question_setup['single'], text='Draft Q', status='draft')
    resp = admin_client.get('/api/questions/?status=draft')
    texts = [q['question_text'] for q in resp.data['results']]
    assert 'Draft Q' in texts


@pytest.mark.django_db
def test_student_practice_view_hides_correctness(auth_client, question_setup):
    make_question(question_setup['single'])
    resp = auth_client.get('/api/questions/')
    options = resp.data['results'][0]['options']
    assert all('is_correct' not in o for o in options)


@pytest.mark.django_db
def test_practice_pool_hides_answers_and_limits(auth_client, question_setup):
    for i in range(5):
        make_question(question_setup['single'], text=f'Pool Q{i}')
    resp = auth_client.get('/api/questions/practice_pool/?count=3')
    assert resp.status_code == 200
    assert len(resp.data) == 3
    for q in resp.data:
        assert all('is_correct' not in o for o in q['options'])


@pytest.mark.django_db
def test_practice_pool_explicit_ids(auth_client, question_setup):
    q1, _ = make_question(question_setup['single'], text='Keep me')
    make_question(question_setup['single'], text='Exclude me')
    resp = auth_client.get(f'/api/questions/practice_pool/?ids={q1.id}')
    assert len(resp.data) == 1
    assert resp.data[0]['question_text'] == 'Keep me'


@pytest.mark.django_db
def test_question_filters(auth_client, question_setup):
    q, _ = make_question(question_setup['single'], text='PYQ 2023 polity one')
    q.examination_id = question_setup['examination'].id
    q.subjects.add(question_setup['subject'])
    q.topics.add(question_setup['topic'])
    q.is_pyq = True
    q.year = 2023
    q.save()
    exam_id = question_setup['examination'].id
    subject_id = question_setup['subject'].id
    topic_id = question_setup['topic'].id
    cases = [
        f'/api/questions/?examination={exam_id}',
        f'/api/questions/?subject={subject_id}',
        f'/api/questions/?topic={topic_id}',
        '/api/questions/?type=single_correct',
        '/api/questions/?pyq=true',
        '/api/questions/?year=2023',
        '/api/questions/?difficulty=Medium',
        '/api/questions/?search=pyq2023',  # no underscore match expected
        '/api/questions/?search=PYQ 2023',
    ]
    for url in cases:
        resp = auth_client.get(url)
        assert resp.status_code == 200, url
    resp = auth_client.get('/api/questions/?year=1999')
    assert all(r['year'] == 1999 for r in resp.data['results'])
    resp = auth_client.get('/api/questions/?type=single_correct')
    assert all(r['question_type']['code'] == 'single_correct' for r in resp.data['results'])


@pytest.mark.django_db
def test_student_cannot_create_question(auth_client, question_setup):
    resp = auth_client.post('/api/questions/', {
        'question_text': 'x', 'question_type_id': question_setup['single'].id,
        'difficulty_id': question_setup['difficulty'].id,
        'options': [{'option_text': 'a', 'is_correct': True}]}, format='json')
    assert resp.status_code == 403


@pytest.mark.django_db
def test_admin_create_question_requires_correct_option(admin_client, question_setup):
    resp = admin_client.post('/api/questions/', {
        'question_text': 'No correct option',
        'question_type_id': question_setup['single'].id,
        'difficulty_id': question_setup['difficulty'].id,
        'options': [{'option_text': 'a'}, {'option_text': 'b'}]}, format='json')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_admin_create_question_success(admin_client, question_setup):
    resp = admin_client.post('/api/questions/', {
        'question_text': 'Valid admin question?',
        'question_type_id': question_setup['single'].id,
        'difficulty_id': question_setup['difficulty'].id,
        'examination_ids': [question_setup['examination'].id],
        'subject_ids': [question_setup['subject'].id],
        'topic_ids': [question_setup['topic'].id],
        'options': [
            {'option_text': 'right', 'is_correct': True},
            {'option_text': 'wrong', 'is_correct': False},
        ]}, format='json')
    assert resp.status_code == 201, resp.content


@pytest.mark.django_db
def test_admin_create_question_rejects_non_image_upload(admin_client, question_setup):
    bad = SimpleUploadedFile('evil.php', b'<?php echo 1; ?>', content_type='application/x-php')
    resp = admin_client.post('/api/questions/', {
        'question_text': 'upload test',
        'question_type_id': question_setup['single'].id,
        'difficulty_id': question_setup['difficulty'].id,
        'image': bad,
        'options': [
            {'option_text': 'right', 'is_correct': True},
            {'option_text': 'wrong', 'is_correct': False},
        ]}, format='multipart')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_question_update_and_delete(admin_client, question_setup):
    q, _ = make_question(question_setup['single'], text='To edit')
    resp = admin_client.patch(f'/api/questions/{q.id}/', {'question_text': 'Edited'}, format='json')
    assert resp.status_code == 200
    assert resp.data['question_text'] == 'Edited'
    resp = admin_client.delete(f'/api/questions/{q.id}/')
    assert resp.status_code == 204
    assert not Question.objects.filter(id=q.id).exists()


@pytest.mark.django_db
def test_question_report_flow(auth_client, admin_client, question_setup):
    q, _ = make_question(question_setup['single'])
    resp = auth_client.post('/api/question-reports/', {
        'question': q.id, 'reason': 'Wrong answer key', 'details': 'option A is correct'}, format='json')
    assert resp.status_code == 201, resp.content
    report = QuestionReport.objects.get(question=q)
    resp = auth_client.get('/api/question-reports/')
    assert any(r['id'] == report.id for r in resp.data['results'])
    resp = admin_client.patch(f'/api/question-reports/{report.id}/', {'status': 'resolved'}, format='json')
    assert resp.status_code == 200
    report.refresh_from_db()
    assert report.status == 'resolved'


@pytest.mark.django_db
def test_anonymous_cannot_access_questions(api_client):
    assert api_client.get('/api/questions/').status_code == 401
