"""Security checks: injection, tampering, auth bypass, throttling, CORS."""
import pytest
from django.core.cache import cache
from django.test import override_settings

from core.models import Question
from .conftest import make_question


@pytest.mark.django_db
def test_sql_injection_in_search_does_not_500(auth_client, question_setup):
    make_question(question_setup['single'], text='Union select attempt')
    for payload in ["' OR '1'='1", "1; DROP TABLE core_question; --", '" OR 1=1 --']:
        resp = auth_client.get(f'/api/questions/?search={payload}')
        assert resp.status_code == 200, payload
        assert Question.objects.exists()


@pytest.mark.django_db
def test_sql_injection_in_year_filter_does_not_500(auth_client):
    resp = auth_client.get('/api/questions/?year=2023 OR 1=1')
    assert resp.status_code in (200, 400)


@pytest.mark.django_db
def test_xss_payload_stored_and_returned_as_data(auth_client, admin_client, question_setup):
    xss = "<script>alert('xss')</script>"
    q, _ = make_question(question_setup['single'], text=xss)
    resp = auth_client.get('/api/questions/')
    texts = [r['question_text'] for r in resp.data['results']]
    # stored verbatim; escaping happens at render time (React) — API stays JSON-safe
    assert xss in texts


@pytest.mark.django_db
def test_admin_endpoints_unauthenticated_401(api_client):
    assert api_client.get('/api/admin/stats/').status_code == 401
    assert api_client.get('/api/admin/users/').status_code == 401
    assert api_client.post('/api/admin/questions/1/set-status/', {'status': 'published'}, format='json').status_code == 401


@pytest.mark.django_db
def test_student_cannot_reach_admin_endpoints(auth_client):
    assert auth_client.get('/api/admin/stats/').status_code == 403
    assert auth_client.get('/api/admin/users/').status_code == 403
    assert auth_client.get('/api/admin/activity/').status_code == 403


@pytest.mark.django_db
def test_profile_cannot_escalate_via_patch(auth_client, user):
    resp = auth_client.patch('/api/auth/profile/', {
        'role': 'admin', 'is_staff': True, 'is_superuser': True}, format='json')
    assert resp.status_code == 200
    user.refresh_from_db()
    assert user.role == 'student' and not user.is_staff and not user.is_superuser


@pytest.mark.django_db
def test_garbage_bearer_token_401(api_client):
    api_client.credentials(HTTP_AUTHORIZATION='Bearer garbage.token.here')
    assert api_client.get('/api/auth/profile/').status_code == 401


@pytest.mark.django_db
def test_marks_cannot_be_injected(auth_client, question_setup, user):
    q, opts = make_question(question_setup['single'])
    resp = auth_client.post('/api/practice/submit/', {'answers': [
        {'question': q.id, 'selected_options': [opts[1].id], 'marks_obtained': 100, 'is_correct': True},
    ]}, format='json')
    assert resp.data['total_marks'] == -0.25


@pytest.mark.django_db
def test_auth_throttle_triggers_429():
    cache.clear()
    with override_settings(AUTH_THROTTLE_RATE='3/minute'):
        from rest_framework.test import APIClient
        client = APIClient()
        for i in range(3):
            client.post('/api/auth/register/', {'username': f'throttle_test_{i}', 'password': 'secret12345'}, format='json')
        resp = client.post('/api/auth/register/', {'username': 'throttle_test_more', 'password': 'secret12345'}, format='json')
        assert resp.status_code == 429
    cache.clear()


@pytest.mark.django_db
def test_cors_whitelist_configured_and_middleware_active():
    """CORS middleware active and whitelist parsed as a proper list.

    (Django forces DEBUG=False during tests, after settings import, so the
    import-time production hardening block can't be asserted here — it is
    verified against the real prod container in the deployment checks.)
    """
    from django.conf import settings
    assert 'corsheaders.middleware.CorsMiddleware' in settings.MIDDLEWARE
    assert isinstance(settings.CORS_ALLOWED_ORIGINS, list)
    assert all(o.startswith(('http://', 'https://')) for o in settings.CORS_ALLOWED_ORIGINS)


@pytest.mark.django_db
def test_register_password_not_in_response(api_client):
    resp = api_client.post('/api/auth/register/', {
        'username': 'noretpw', 'password': 'secret12345'}, format='json')
    assert resp.status_code == 201
    assert 'password' not in resp.data


@pytest.mark.django_db
def test_other_users_attempts_invisible(auth_client, api_client, examination, question_setup):
    from core.models import MockTest
    mock = MockTest.objects.create(title='Privacy Mock', examination=examination,
                                   total_questions=1, time_limit_minutes=5)
    q, _ = make_question(question_setup['single'])
    mock.questions.add(q)
    start = auth_client.post(f'/api/mock-tests/{mock.id}/start/')
    attempt_id = start.data['id']
    from core.models import User
    other = User.objects.create_user('privacy_other', 'p@example.com', 'pass12345')
    api_client.force_authenticate(user=other)
    resp = api_client.get('/api/test-attempts/')
    assert all(a['id'] != attempt_id for a in resp.data['results'])
