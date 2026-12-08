"""Current affairs endpoints: today/archive/list filters/admin creation."""
from datetime import date, timedelta

import pytest

from core.models import CurrentAffair


def make_affair(title, event_date, published=True, topics=None):
    return CurrentAffair.objects.create(
        title=title, event_date=event_date, source='Pytest Source', is_published=published)


@pytest.mark.django_db
def test_today_returns_todays_items(auth_client):
    make_affair('[SAMPLE] Today item', date.today())
    make_affair('[SAMPLE] Yesterday item', date.today() - timedelta(days=1))
    resp = auth_client.get('/api/current-affairs/today/')
    assert resp.status_code == 200
    assert len(resp.data) == 1
    assert resp.data[0]['title'] == '[SAMPLE] Today item'


@pytest.mark.django_db
def test_archive_lists_dates_with_counts(auth_client):
    d = date.today()
    make_affair('A1', d)
    make_affair('A2', d)
    make_affair('A3', d - timedelta(days=3))
    resp = auth_client.get('/api/current-affairs/archive/')
    assert resp.status_code == 200
    counts = {row['date']: row['count'] for row in resp.data}
    assert counts[d.isoformat()] == 2
    assert counts[(d - timedelta(days=3)).isoformat()] == 1


@pytest.mark.django_db
def test_list_filters_by_date_range_and_search(auth_client):
    d = date.today()
    make_affair('RBI keeps repo rate steady', d)
    make_affair('Monsoon covers India', d - timedelta(days=40))
    resp = auth_client.get(f'/api/current-affairs/?date_from={d.isoformat()}&date_to={d.isoformat()}')
    assert all(item['event_date'] == d.isoformat() for item in resp.data['results'])
    resp = auth_client.get('/api/current-affairs/?search=RBI')
    assert any('RBI' in item['title'] for item in resp.data['results'])
    resp = auth_client.get('/api/current-affairs/?search=zzzznothing')
    assert resp.data['count'] == 0


@pytest.mark.django_db
def test_month_filter(auth_client):
    d = date(2026, 11, 15)
    make_affair('November item', d)
    resp = auth_client.get('/api/current-affairs/?month=2026-11')
    assert any(i['title'] == 'November item' for i in resp.data['results'])
    resp = auth_client.get('/api/current-affairs/?month=2025-10')
    assert all(i['title'] != 'November item' for i in resp.data['results'])


@pytest.mark.django_db
def test_unpublished_hidden_from_students(auth_client, admin_client):
    make_affair('[SAMPLE] Hidden', date.today(), published=False)
    resp = auth_client.get('/api/current-affairs/')
    assert all('Hidden' not in i['title'] for i in resp.data['results'])
    resp = admin_client.get('/api/current-affairs/')
    assert any('Hidden' in i['title'] for i in resp.data['results'])


@pytest.mark.django_db
def test_student_cannot_create_affair(auth_client):
    resp = auth_client.post('/api/current-affairs/', {
        'title': 'Injected', 'event_date': date.today().isoformat(),
        'source': 'x'}, format='json')
    assert resp.status_code == 403


@pytest.mark.django_db
def test_admin_can_create_affair(admin_client):
    resp = admin_client.post('/api/current-affairs/', {
        'title': '[SAMPLE] Admin affair', 'event_date': date.today().isoformat(),
        'source': 'Pytest'}, format='json')
    assert resp.status_code == 201, resp.content
