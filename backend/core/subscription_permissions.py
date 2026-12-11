"""Reusable subscription permission utilities, plan defaults, and usage limit checks."""
from datetime import timedelta
from django.conf import settings
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission

from .models import (
    Bookmark,
    StudentAnswer,
    SubscriptionPlan,
    TestAttempt,
    UserSubscription,
)


DEFAULT_PLANS = [
    {
        'code': 'free',
        'name': 'Free',
        'tagline': 'Explore ExamCracker at zero cost',
        'description': 'For students who want to explore ExamCracker with essential daily practice and current affairs.',
        'price_inr': 0,
        'billing_interval': 'monthly',
        'is_active': True,
        'is_popular': False,
        'is_best_value': False,
        'sort_order': 1,
        'limits': {
            'daily_practice_limit': 10,
            'monthly_mock_test_limit': 1,
            'bookmark_limit': 20,
            'can_access_pyq': False,
            'can_access_detailed_explanations': False,
            'can_access_advanced_analytics': False,
            'can_access_weak_topic_analysis': False,
            'can_access_smart_revision': False,
            'can_access_personalized_recommendations': False,
            'can_access_advanced_revision_scheduling': False,
            'can_access_all_exams': False,
            'ad_free': False,
            'priority_access': False,
        },
        'features': [
            'Access to limited daily current affairs',
            '10 daily practice questions',
            'Limited topic-wise MCQs',
            'Basic exam-wise question bank',
            '1 free mock test per month',
            'Basic performance dashboard',
            'Bookmark up to 20 questions',
            'Basic explanations',
            'Limited revision functionality',
        ],
    },
    {
        'code': 'premium',
        'name': 'Premium',
        'tagline': 'For serious competitive exam aspirants',
        'description': 'Built for dedicated students preparing for UPSC, SSC, Banking, Railways, and State PCS.',
        'price_inr': 199,
        'billing_interval': 'monthly',
        'is_active': True,
        'is_popular': True,
        'is_best_value': False,
        'sort_order': 2,
        'limits': {
            'daily_practice_limit': 50,
            'monthly_mock_test_limit': 10,
            'bookmark_limit': 500,
            'can_access_pyq': True,
            'can_access_detailed_explanations': True,
            'can_access_advanced_analytics': True,
            'can_access_weak_topic_analysis': True,
            'can_access_smart_revision': True,
            'can_access_personalized_recommendations': False,
            'can_access_advanced_revision_scheduling': False,
            'can_access_all_exams': True,
            'ad_free': True,
            'priority_access': False,
        },
        'features': [
            'Everything included in Free',
            '50 daily practice questions',
            'Unlimited topic-wise practice',
            'Expanded current affairs question bank',
            'Previous-year questions (PYQs)',
            '10 full mock tests per month',
            'Detailed explanations for questions',
            'Advanced performance analytics',
            'Weak-topic identification',
            'Bookmark up to 500 questions',
            'Smart revision system',
            'Exam-wise performance tracking',
            'Ad-free experience',
        ],
    },
    {
        'code': 'pro',
        'name': 'Pro',
        'tagline': 'Complete preparation toolkit with no limits',
        'description': 'For students who want complete preparation tools, unlimited mock tests, and personalized study insights.',
        'price_inr': 299,
        'billing_interval': 'monthly',
        'is_active': True,
        'is_popular': False,
        'is_best_value': True,
        'sort_order': 3,
        'limits': {
            'daily_practice_limit': 500,  # fair-use daily cap
            'monthly_mock_test_limit': None,  # unlimited
            'bookmark_limit': None,  # unlimited
            'can_access_pyq': True,
            'can_access_detailed_explanations': True,
            'can_access_advanced_analytics': True,
            'can_access_weak_topic_analysis': True,
            'can_access_smart_revision': True,
            'can_access_personalized_recommendations': True,
            'can_access_advanced_revision_scheduling': True,
            'can_access_all_exams': True,
            'ad_free': True,
            'priority_access': True,
        },
        'features': [
            'Everything included in Premium',
            'Unlimited practice questions (subject to fair-use limits)',
            'Unlimited mock tests',
            'Complete question bank access',
            'Advanced mock test analytics',
            'Detailed performance reports',
            'Personalized study recommendations',
            'Advanced weak-topic analysis',
            'Unlimited bookmarks',
            'Priority access to new features',
            'Advanced revision scheduling',
            'All supported examination categories',
            'Ad-free experience',
        ],
    },
]


def ai_features_available():
    """Only advertise AI features when both the flag and provider key are configured."""
    return bool(
        getattr(settings, 'AI_FEATURES_ENABLED', False)
        and getattr(settings, 'OPENAI_API_KEY', '')
    )


def ensure_default_plans():
    """Ensure the 3 canonical plans exist in the database without overwriting admin edits."""
    plans = {}
    for data in DEFAULT_PLANS:
        plan, _ = SubscriptionPlan.objects.get_or_create(
            code=data['code'],
            defaults=data,
        )
        plans[plan.code] = plan
    return plans


def get_free_plan():
    ensure_default_plans()
    return SubscriptionPlan.objects.get(code='free')


def get_user_active_subscription(user):
    """
    Return the user's current active UserSubscription.
    Automatically marks expired paid subscriptions as 'expired' and falls back to Free.
    """
    if not user or not user.is_authenticated:
        return None

    now = timezone.now()
    active_qs = (
        UserSubscription.objects
        .select_related('plan')
        .filter(user=user, status='active')
        .order_by('-created_at')
    )
    for sub in active_qs:
        if sub.expiry_date and sub.expiry_date <= now:
            sub.status = 'expired'
            sub.save(update_fields=['status', 'updated_at'])
            continue
        return sub

    # No active subscription found -> provision/return Free subscription
    free_plan = get_free_plan()
    free_sub = UserSubscription.objects.create(
        user=user,
        plan=free_plan,
        status='active',
        start_date=now,
        expiry_date=None,
        billing_interval='monthly',
        payment_provider='free',
    )
    return free_sub


def get_user_plan(user):
    if getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False):
        ensure_default_plans()
        return SubscriptionPlan.objects.get(code='pro')
    sub = get_user_active_subscription(user)
    return sub.plan if sub else get_free_plan()


def get_user_plan_limits(user):
    plan = get_user_plan(user)
    return plan.limits or {}


def get_user_usage_stats(user):
    """Return current usage counts and plan limits for the authenticated user."""
    now = timezone.now()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    daily_practice_used = StudentAnswer.objects.filter(
        student=user,
        attempt__isnull=True,
        created_at__gte=today_start,
    ).count()
    monthly_mock_tests_used = TestAttempt.objects.filter(
        student=user,
        start_time__gte=month_start,
    ).count()
    bookmarks_used = Bookmark.objects.filter(student=user).count()

    limits = get_user_plan_limits(user)
    return {
        'daily_practice_used': daily_practice_used,
        'daily_practice_limit': limits.get('daily_practice_limit'),
        'monthly_mock_tests_used': monthly_mock_tests_used,
        'monthly_mock_test_limit': limits.get('monthly_mock_test_limit'),
        'bookmarks_used': bookmarks_used,
        'bookmark_limit': limits.get('bookmark_limit'),
    }


def _raise_limit_error(detail, limit_type, current_usage, limit, upgrade_to='premium'):
    raise PermissionDenied(detail={
        'detail': detail,
        'code': 'PLAN_LIMIT_REACHED',
        'limit_type': limit_type,
        'current_usage': current_usage,
        'limit': limit,
        'upgrade_to': upgrade_to,
        'upgrade_url': '/pricing',
    })


def check_daily_practice_limit(user, incoming_count=1):
    if getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False):
        return
    limits = get_user_plan_limits(user)
    limit = limits.get('daily_practice_limit')
    if limit is None:
        return
    today_start = timezone.now().replace(hour=0, minute=0, second=0, microsecond=0)
    used = StudentAnswer.objects.filter(
        student=user,
        attempt__isnull=True,
        created_at__gte=today_start,
    ).count()
    if used >= limit or (used + incoming_count > limit and used > 0 and incoming_count > 1):
        plan = get_user_plan(user)
        next_plan = 'Pro' if plan.code == 'premium' else 'Premium'
        _raise_limit_error(
            detail=f'You have reached your daily question limit ({limit}/day). Upgrade to {next_plan} to continue.',
            limit_type='daily_practice',
            current_usage=used,
            limit=limit,
            upgrade_to=next_plan.lower(),
        )


def check_monthly_mock_test_limit(user):
    if getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False):
        return
    limits = get_user_plan_limits(user)
    limit = limits.get('monthly_mock_test_limit')
    if limit is None:
        return
    month_start = timezone.now().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    used = TestAttempt.objects.filter(student=user, start_time__gte=month_start).count()
    if used >= limit:
        plan = get_user_plan(user)
        next_plan = 'Pro' if plan.code == 'premium' else 'Premium'
        _raise_limit_error(
            detail=f'You have reached your monthly mock test limit ({limit}/month). Upgrade to {next_plan} to continue.',
            limit_type='monthly_mock_tests',
            current_usage=used,
            limit=limit,
            upgrade_to=next_plan.lower(),
        )


def check_bookmark_limit(user):
    if getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False):
        return
    limits = get_user_plan_limits(user)
    limit = limits.get('bookmark_limit')
    if limit is None:
        return
    used = Bookmark.objects.filter(student=user).count()
    if used >= limit:
        plan = get_user_plan(user)
        next_plan = 'Pro' if plan.code == 'premium' else 'Premium'
        _raise_limit_error(
            detail=f'You have reached your bookmark limit ({limit} questions). Upgrade to {next_plan} to bookmark more.',
            limit_type='bookmarks',
            current_usage=used,
            limit=limit,
            upgrade_to=next_plan.lower(),
        )


def require_plan_feature(user, feature_key, message=None):
    if getattr(user, 'is_staff', False) or getattr(user, 'is_superuser', False):
        return
    limits = get_user_plan_limits(user)
    if not limits.get(feature_key, False):
        raise PermissionDenied(detail={
            'detail': message or 'This feature requires an upgraded subscription plan.',
            'code': 'PLAN_FEATURE_LOCKED',
            'feature': feature_key,
            'upgrade_url': '/pricing',
        })


class HasPlanFeature(BasePermission):
    """DRF permission class factory for plan-gated endpoints."""

    def __init__(self, feature_key, message=None):
        self.feature_key = feature_key
        self.message = message

    def __call__(self):
        return self

    def has_permission(self, request, view):
        if not request.user or not request.user.is_authenticated:
            return False
        require_plan_feature(request.user, self.feature_key, self.message)
        return True
