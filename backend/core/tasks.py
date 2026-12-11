"""Celery tasks for asynchronous and scheduled work."""
import logging
from datetime import timedelta

from celery import shared_task

from django.utils import timezone

logger = logging.getLogger(__name__)


@shared_task(name='core.tasks.auto_close_expired_attempts')
def auto_close_expired_attempts():
    """Grade and close mock-test attempts whose time limit has elapsed.

    Submitted from the student's browser should normally handle this, but attempts
    abandoned mid-exam must be finalized server-side so their answers count and
    students don't have zombie 'in_progress' attempts blocking new ones.
    """
    from .models import TestAttempt
    from .views.mocktests import finalize_attempt

    now = timezone.now()
    closed = 0
    for attempt in TestAttempt.objects.filter(status='in_progress').select_related('mock_test'):
        deadline = attempt.start_time + timedelta(minutes=attempt.mock_test.time_limit_minutes)
        if now > deadline:
            finalize_attempt(attempt, [], attempt.time_spent_seconds, mark_expired=True)
            closed += 1
    logger.info('auto_close_expired_attempts closed %d attempt(s)', closed)
    return closed


@shared_task(name='core.tasks.prune_old_admin_activity')
def prune_old_admin_activity(days=90):
    """Delete admin activity-log entries older than `days` (default 90)."""
    from .models import AdminActivity

    cutoff = timezone.now() - timedelta(days=days)
    deleted, _ = AdminActivity.objects.filter(created_at__lt=cutoff).delete()
    logger.info('prune_old_admin_activity removed %d row(s)', deleted)
    return deleted


@shared_task(name='core.tasks.expire_subscriptions')
def expire_subscriptions():
    """Mark active paid subscriptions past their expiry_date as expired."""
    from .models import UserSubscription

    now = timezone.now()
    updated = UserSubscription.objects.filter(
        status='active',
        expiry_date__isnull=False,
        expiry_date__lte=now,
    ).update(status='expired', updated_at=now)
    logger.info('expire_subscriptions marked %d subscription(s) expired', updated)
    return updated
