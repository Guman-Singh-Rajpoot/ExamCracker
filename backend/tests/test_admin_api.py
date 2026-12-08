"""Admin APIs: stats, CSV/Excel import, question status workflow, activity log."""
import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from core.models import Question, AdminActivity
from .conftest import make_question


CSV_CONTENT = """question_text,question_type,difficulty,option1,option2,option3,option4,correct,year,is_pyq
Import test single, single_correct, Medium, right, wrong1, wrong2, wrong3, 1, 2022, true
Import test multi, multiple_correct, Easy, a, b, c, d, 1,3, , false
"""


def upload(client, name, content, content_type='text/csv'):
    file = SimpleUploadedFile(name, content, content_type=content_type)
    return client.post('/api/admin/questions/import-csv/', {'file': file}, format='multipart')


@pytest.mark.django_db
def test_admin_stats_requires_admin(auth_client, admin_client):
    assert auth_client.get('/api/admin/stats/').status_code == 403
    resp = admin_client.get('/api/admin/stats/')
    assert resp.status_code == 200
    for key in ['total_students', 'total_questions', 'published_questions',
                'open_reports', 'total_mock_tests', 'questions_by_status']:
        assert key in resp.data


@pytest.mark.django_db
def test_admin_users_requires_admin(auth_client, admin_client):
    assert auth_client.get('/api/admin/users/').status_code == 403
    assert admin_client.get('/api/admin/users/').status_code == 200


@pytest.mark.django_db
def test_csv_import_creates_under_review(admin_client, question_setup):
    resp = upload(admin_client, 'questions.csv', CSV_CONTENT.encode('utf-8'))
    assert resp.status_code == 200, resp.content
    assert resp.data['created'] == 2
    assert resp.data['errors'] == []
    imported = Question.objects.filter(question_text__startswith='Import test')
    assert imported.count() == 2
    assert all(q.status == 'under_review' for q in imported)


@pytest.mark.django_db
def test_csv_import_reports_bad_rows_but_keeps_good(admin_client, question_setup):
    content = CSV_CONTENT + "Bad row, single_correct, NoSuchDifficulty, x, y, z, w, 1, , \n"
    resp = upload(admin_client, 'questions.csv', content.encode('utf-8'))
    assert resp.status_code == 200
    assert resp.data['created'] == 2
    assert len(resp.data['errors']) == 1


@pytest.mark.django_db
def test_csv_import_rejects_non_utf8(admin_client, question_setup):
    resp = upload(admin_client, 'questions.csv', b'\xff\xfe\xfa\x00bad', 'text/csv')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_import_rejects_unsupported_extension(admin_client, question_setup):
    resp = upload(admin_client, 'questions.txt', b'hello', 'text/plain')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_xlsx_import_creates_questions(admin_client, question_setup):
    import openpyxl
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(['question_text', 'question_type', 'difficulty', 'option1', 'option2', 'correct'])
    ws.append(['XLSX import question', 'single_correct', 'Medium', 'yes', 'no', '1'])
    buf = io.BytesIO()
    wb.save(buf)
    resp = upload(admin_client, 'questions.xlsx', buf.getvalue(),
                  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    assert resp.status_code == 200, resp.content
    assert resp.data['created'] == 1


@pytest.mark.django_db
def test_import_requires_admin(auth_client):
    resp = upload(auth_client, 'questions.csv', CSV_CONTENT.encode('utf-8'))
    assert resp.status_code == 403


@pytest.mark.django_db
def test_import_requires_file(admin_client):
    resp = admin_client.post('/api/admin/questions/import-csv/', {}, format='multipart')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_question_status_transitions(admin_client, question_setup):
    q, _ = make_question(question_setup['single'], status='draft')
    resp = admin_client.post(f'/api/admin/questions/{q.id}/set-status/', {'status': 'published'}, format='json')
    assert resp.status_code == 200
    assert resp.data['status'] == 'published'
    # invalid target
    resp = admin_client.post(f'/api/admin/questions/{q.id}/set-status/', {'status': 'bogus'}, format='json')
    assert resp.status_code == 400
    # invalid transition published -> under_review (not allowed)
    resp = admin_client.post(f'/api/admin/questions/{q.id}/set-status/', {'status': 'under_review'}, format='json')
    assert resp.status_code == 400
    assert AdminActivity.objects.filter(action='STATUS:draft->published').exists()


@pytest.mark.django_db
def test_set_status_missing_question_404(admin_client):
    resp = admin_client.post('/api/admin/questions/999999/set-status/', {'status': 'published'}, format='json')
    assert resp.status_code == 404


@pytest.mark.django_db
def test_csv_import_logs_activity(admin_client, question_setup):
    upload(admin_client, 'questions.csv', CSV_CONTENT.encode('utf-8'))
    assert AdminActivity.objects.filter(action='CSV_IMPORT').exists()


@pytest.mark.django_db
def test_activity_log_requires_admin(auth_client, admin_client):
    assert auth_client.get('/api/admin/activity/').status_code == 403
    assert admin_client.get('/api/admin/activity/').status_code == 200
