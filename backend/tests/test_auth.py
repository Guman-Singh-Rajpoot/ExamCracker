"""Authentication, registration, JWT lifecycle, profile management."""
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework_simplejwt.tokens import AccessToken

from core.models import User, StudentProfile


@pytest.mark.django_db
def test_register_creates_student_with_hashed_password(api_client):
    resp = api_client.post('/api/auth/register/', {
        'username': 'newbie', 'email': 'n@example.com', 'password': 'secret12345',
    }, format='json')
    assert resp.status_code == 201, resp.content
    user = User.objects.get(username='newbie')
    assert user.role == 'student'
    assert user.check_password('secret12345')
    assert 'password' not in resp.data
    assert hasattr(user, 'profile')


@pytest.mark.django_db
def test_register_rejects_short_password(api_client):
    resp = api_client.post('/api/auth/register/', {
        'username': 'weakpw', 'password': 'short'}, format='json')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_register_rejects_missing_fields(api_client):
    resp = api_client.post('/api/auth/register/', {}, format='json')
    assert resp.status_code == 400
    resp = api_client.post('/api/auth/register/', {'username': 'onlyname'}, format='json')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_register_rejects_duplicate_username(api_client, user):
    resp = api_client.post('/api/auth/register/', {
        'username': user.username, 'password': 'secret12345'}, format='json')
    assert resp.status_code == 400


@pytest.mark.django_db
def test_register_cannot_self_assign_admin_role(api_client):
    resp = api_client.post('/api/auth/register/', {
        'username': 'sneaky', 'password': 'secret12345', 'role': 'admin', 'is_staff': True}, format='json')
    assert resp.status_code == 201, resp.content
    user = User.objects.get(username='sneaky')
    assert user.role == 'student'
    assert not user.is_staff


@pytest.mark.django_db
def test_login_returns_jwt_and_user_payload(api_client, user):
    resp = api_client.post('/api/auth/login/', {
        'username': user.username, 'password': 'pass12345'}, format='json')
    assert resp.status_code == 200
    assert 'access' in resp.data and 'refresh' in resp.data
    assert resp.data['user']['username'] == user.username


@pytest.mark.django_db
def test_login_wrong_password(api_client, user):
    resp = api_client.post('/api/auth/login/', {
        'username': user.username, 'password': 'wrongpass99'}, format='json')
    assert resp.status_code == 401


@pytest.mark.django_db
def test_refresh_rotates_access_token(api_client, user):
    login = api_client.post('/api/auth/login/', {
        'username': user.username, 'password': 'pass12345'}, format='json')
    resp = api_client.post('/api/auth/refresh/', {'refresh': login.data['refresh']}, format='json')
    assert resp.status_code == 200
    assert 'access' in resp.data


@pytest.mark.django_db
def test_refresh_with_garbage_token(api_client):
    resp = api_client.post('/api/auth/refresh/', {'refresh': 'not-a-token'}, format='json')
    assert resp.status_code == 401


@pytest.mark.django_db
def test_expired_access_token_is_rejected(api_client, user):
    token = AccessToken.for_user(user)
    token.set_exp(from_time=timezone.now() - timedelta(hours=2))
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
    resp = api_client.get('/api/auth/profile/')
    assert resp.status_code == 401


@pytest.mark.django_db
def test_tampered_signature_is_rejected(api_client, user):
    token = str(AccessToken.for_user(user))
    header, payload, _sig = token.rsplit('.', 2)
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {header}.{payload}.invalidsig')
    resp = api_client.get('/api/auth/profile/')
    assert resp.status_code == 401


@pytest.mark.django_db
def test_profile_requires_auth(api_client):
    assert api_client.get('/api/auth/profile/').status_code == 401


@pytest.mark.django_db
def test_profile_update_cannot_escalate_role(auth_client, user):
    resp = auth_client.patch('/api/auth/profile/', {'role': 'admin', 'first_name': 'New'}, format='json')
    assert resp.status_code == 200
    user.refresh_from_db()
    assert user.role == 'student'
    assert user.first_name == 'New'


@pytest.mark.django_db
def test_student_profile_update(auth_client, user):
    resp = auth_client.patch('/api/auth/profile/student/', {
        'daily_practice_target': 25, 'state': 'Maharashtra'}, format='json')
    assert resp.status_code == 200, resp.content
    profile = StudentProfile.objects.get(user=user)
    assert profile.daily_practice_target == 25
    assert profile.state == 'Maharashtra'


@pytest.mark.django_db
def test_auth_me_endpoint(auth_client, api_client, user):
    assert api_client.get('/api/auth/me/').status_code == 401
    resp = auth_client.get('/api/auth/me/')
    assert resp.status_code == 200
    assert resp.data['username'] == user.username


@pytest.mark.django_db
def test_logout_endpoint(api_client):
    resp = api_client.post('/api/auth/logout/', {}, format='json')
    assert resp.status_code == 200
    assert resp.data['detail'] == 'Successfully logged out.'


@pytest.mark.django_db
def test_missing_endpoint_returns_json_404(api_client):
    resp = api_client.get('/api/nonexistent-endpoint/')
    assert resp.status_code == 404
    assert resp.json() == {'detail': 'Not found.'}
