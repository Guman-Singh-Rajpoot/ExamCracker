"""Celery background tasks for ExamCracker."""
import logging
from datetime import timedelta

from celery import shared_task
from django.db import transaction
from django.utils import timezone

logger = logging.getLogger(__name__)


@shared_task(
    name='core.tasks.auto_close_expired_attempts',
    bind=True,
    max_retries=3,
    default_retry_delay=60,
)
def auto_close_expired_attempts(self):
    """
    Find in-progress mock-test attempts whose deadline has passed and finalize them.
    Uses atomic transactions per attempt so concurrent workers never double-process.
    """
    from .models import TestAttempt
    from .views.mocktests import finalize_attempt

    now = timezone.now()
    closed = 0
    try:
        candidate_ids = list(
            TestAttempt.objects.filter(status='in_progress').values_list('id', flat=True)
        )
        for attempt_id in candidate_ids:
            with transaction.atomic():
                attempt = (
                    TestAttempt.objects
                    .select_for_update(skip_locked=True)
                    .select_related('mock_test')
                    .filter(id=attempt_id, status='in_progress')
                    .first()
                )
                if not attempt:
                    continue
                deadline = attempt.start_time + timedelta(minutes=attempt.mock_test.time_limit_minutes)
                if now > deadline:
                    finalize_attempt(attempt, [], attempt.time_spent_seconds, mark_expired=True)
                    closed += 1
        logger.info('auto_close_expired_attempts closed %d attempt(s)', closed)
        return closed
    except Exception as exc:
        logger.exception('auto_close_expired_attempts failed: %s', exc)
        raise self.retry(exc=exc)


@shared_task(
    name='core.tasks.prune_old_admin_activity',
    bind=True,
    max_retries=3,
    default_retry_delay=60,
)
def prune_old_admin_activity(self, days=90):
    """Delete admin activity-log entries older than `days` (default 90)."""
    from .models import AdminActivity

    try:
        cutoff = timezone.now() - timedelta(days=days)
        deleted, _ = AdminActivity.objects.filter(created_at__lt=cutoff).delete()
        logger.info('prune_old_admin_activity removed %d row(s)', deleted)
        return deleted
    except Exception as exc:
        logger.exception('prune_old_admin_activity failed: %s', exc)
        raise self.retry(exc=exc)


@shared_task(
    name='core.tasks.expire_subscriptions',
    bind=True,
    max_retries=3,
    default_retry_delay=60,
)
def expire_subscriptions(self):
    """Idempotently mark active paid subscriptions past their expiry_date as expired."""
    from .models import UserSubscription

    try:
        now = timezone.now()
        with transaction.atomic():
            updated = UserSubscription.objects.filter(
                status='active',
                expiry_date__isnull=False,
                expiry_date__lte=now,
            ).update(status='expired', updated_at=now)
        logger.info('expire_subscriptions marked %d subscription(s) expired', updated)
        return updated
    except Exception as exc:
        logger.exception('expire_subscriptions failed: %s', exc)
        raise self.retry(exc=exc)
