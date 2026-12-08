import pytest

from core.models import TestAttempt
from django.utils import timezone
from datetime import timedelta

from core.tasks import auto_close_expired_attempts, prune_old_admin_activity
from core.models import MockTest, AdminActivity
from .conftest import make_question


@pytest.mark.django_db
def test_health_endpoint_anonymous_200(api_client):
    resp = api_client.get('/api/health/')
    assert resp.status_code == 200
    assert resp.data['service'] == 'examcracker-api'
    assert resp.data['database'] == 'ok'


@pytest.mark.django_db
def test_auto_close_expired_attempts_finalizes(auth_client, examination, question_setup, user):
    q, opts = make_question(question_setup['single'])
    mock = MockTest.objects.create(title='Expiring Mock', examination=examination,
                                   total_questions=1, time_limit_minutes=5)
    mock.questions.add(q)
    start = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    assert start.status_code == 201
    attempt = TestAttempt.objects.get(id=start.data['id'])
    attempt.start_time = timezone.now() - timedelta(minutes=6)
    attempt.save()
    closed = auto_close_expired_attempts()
    assert closed == 1
    attempt.refresh_from_db()
    assert attempt.status == 'expired'


@pytest.mark.django_db
def test_prune_old_admin_activity():
    AdminActivity.objects.create(action='OLD', model_name='Question', object_id='1')
    AdminActivity.objects.filter(action='OLD').update(created_at=timezone.now() - timedelta(days=120))
    deleted = prune_old_admin_activity(days=90)
    assert deleted == 1
