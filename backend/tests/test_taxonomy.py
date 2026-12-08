"""Taxonomy APIs: examinations, subjects, topics, subtopics, question types, difficulty, pagination/filtering/search."""
import pytest

from core.models import Subtopic


@pytest.mark.django_db
def test_examinations_require_auth(api_client):
    assert api_client.get('/api/examinations/').status_code == 401


@pytest.mark.django_db
def test_student_can_list_examinations(auth_client, examination):
    resp = auth_client.get('/api/examinations/')
    assert resp.status_code == 200
    assert resp.data['count'] >= 1
    names = [e['name'] for e in resp.data['results']]
    assert 'Pytest CGL' in names


@pytest.mark.django_db
def test_examinations_filter_by_category(auth_client, examination):
    resp = auth_client.get('/api/examinations/?category=ssc')
    assert any(e['code'] == 'PYTEST-CGL' for e in resp.data['results'])
    resp = auth_client.get('/api/examinations/?category=banking')
    assert all(e['code'] != 'PYTEST-CGL' for e in resp.data['results'])


@pytest.mark.django_db
def test_examinations_search(auth_client, examination):
    resp = auth_client.get('/api/examinations/?search=Pytest')
    assert any(e['code'] == 'PYTEST-CGL' for e in resp.data['results'])
    resp = auth_client.get('/api/examinations/?search=zzzznothing')
    assert resp.data['count'] == 0


@pytest.mark.django_db
def test_student_cannot_create_examination(auth_client):
    resp = auth_client.post('/api/examinations/', {'name': 'Hack Exam', 'code': 'HACK'}, format='json')
    assert resp.status_code == 403


@pytest.mark.django_db
def test_admin_can_create_and_update_examination(admin_client):
    resp = admin_client.post('/api/examinations/', {
        'name': 'Admin Made Exam', 'code': 'ADM-1', 'category': 'banking'}, format='json')
    assert resp.status_code == 201, resp.content
    pk = resp.data['id']
    resp = admin_client.patch(f'/api/examinations/{pk}/', {'description': 'updated'}, format='json')
    assert resp.status_code == 200
    assert resp.data['description'] == 'updated'


@pytest.mark.django_db
def test_duplicate_examination_code_rejected(admin_client, examination):
    resp = admin_client.post('/api/examinations/', {
        'name': 'Dup', 'code': examination.code, 'category': 'ssc'}, format='json')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_subjects_filter_by_examination(auth_client, subject, examination):
    resp = auth_client.get(f'/api/subjects/?examination={examination.id}')
    assert any(s['code'] == 'PYTEST-POLITY' for s in resp.data['results'])
    resp = auth_client.get('/api/subjects/?examination=99999')
    assert len(resp.data['results']) == 0


@pytest.mark.django_db
def test_topics_filter_and_search(auth_client, topic, subject):
    resp = auth_client.get(f'/api/topics/?subject={subject.id}')
    assert any(t['name'] == 'Pytest Constitution' for t in resp.data['results'])
    resp = auth_client.get('/api/topics/?search=Constitution')
    assert any(t['name'] == 'Pytest Constitution' for t in resp.data['results'])


@pytest.mark.django_db
def test_subtopics_filter_by_topic(auth_client, topic):
    Subtopic.objects.create(name='Pytest Fundamental Rights', topic=topic)
    resp = auth_client.get(f'/api/subtopics/?topic={topic.id}')
    assert any(s['name'] == 'Pytest Fundamental Rights' for s in resp.data['results'])


@pytest.mark.django_db
def test_question_types_and_difficulty_levels(auth_client, question_setup):
    resp = auth_client.get('/api/question-types/')
    assert resp.status_code == 200
    resp = auth_client.get('/api/difficulty-levels/')
    assert resp.status_code == 200


@pytest.mark.django_db
def test_pagination_envelope_and_page_size(auth_client, examination):
    resp = auth_client.get('/api/examinations/?page_size=1')
    assert resp.status_code == 200
    assert {'count', 'next', 'previous', 'results'} <= set(resp.data.keys())
    assert len(resp.data['results']) == 1
