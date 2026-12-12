"""Tests for subscription plans, limit enforcement, Razorpay verification, webhooks, and Celery tasks."""
import hashlib
import hmac
import json
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone
from rest_framework.test import APITestCase

from core.models import (
    Bookmark,
    PaymentTransaction,
    Question,
    QuestionType,
    DifficultyLevel,
    StudentAnswer,
    SubscriptionPlan,
    UserSubscription,
)
from core.subscription_permissions import ensure_default_plans
from core.tasks import expire_subscriptions, prune_old_admin_activity

User = get_user_model()


class SubscriptionAndPaymentTests(APITestCase):
    def setUp(self):
        ensure_default_plans()
        self.user = User.objects.create_user(
            username='student1',
            email='student1@example.com',
            password='StrongPassword123!',
        )
        self.qtype = QuestionType.objects.create(name='MCQ', code='mcq', correct_marks=2.0, negative_marks=0.5)
        self.diff = DifficultyLevel.objects.create(name='Medium', code='medium', level=2)
        self.question = Question.objects.create(
            question_text='Sample question?',
            question_type=self.qtype,
            difficulty=self.diff,
            status='published',
            is_pyq=True,
        )

    def test_health_endpoint_public_200(self):
        resp = self.client.get('/api/health/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['status'], 'ok')

    def test_plans_endpoint_returns_three_plans(self):
        resp = self.client.get('/api/subscriptions/plans/')
        self.assertEqual(resp.status_code, 200)
        codes = [p['code'] for p in resp.data]
        self.assertEqual(codes, ['free', 'premium', 'pro'])
        prices = {p['code']: p['price_inr'] for p in resp.data}
        self.assertEqual(prices, {'free': 0, 'premium': 199, 'pro': 299})

    def test_free_user_daily_practice_limit_enforced(self):
        self.client.force_authenticate(user=self.user)
        for _ in range(10):
            StudentAnswer.objects.create(
                student=self.user,
                question=self.question,
                attempt=None,
                is_answered=True,
                is_correct=True,
            )
        resp = self.client.post(
            '/api/practice/submit/',
            {'answers': [{'question': self.question.id, 'selected_options': []}]},
            format='json',
        )
        self.assertEqual(resp.status_code, 403)
        self.assertEqual(resp.data['code'], 'PLAN_LIMIT_REACHED')

    def test_free_user_pyq_blocked(self):
        self.client.force_authenticate(user=self.user)
        resp = self.client.get('/api/questions/?pyq=true')
        self.assertEqual(resp.status_code, 403)
        self.assertEqual(resp.data['code'], 'PLAN_FEATURE_LOCKED')

    @override_settings(RAZORPAY_KEY_ID='rzp_test_123', RAZORPAY_KEY_SECRET='secret_xyz')
    def test_razorpay_verify_payment_activates_and_prevents_duplicates(self):
        self.client.force_authenticate(user=self.user)
        premium = SubscriptionPlan.objects.get(code='premium')
        tx = PaymentTransaction.objects.create(
            user=self.user,
            plan=premium,
            amount_inr=199,
            currency='INR',
            status='created',
            razorpay_order_id='order_test_1',
        )
        payment_id = 'pay_test_1'
        sig = hmac.new(
            b'secret_xyz',
            f'{tx.razorpay_order_id}|{payment_id}'.encode('utf-8'),
            hashlib.sha256,
        ).hexdigest()

        resp = self.client.post(
            '/api/subscriptions/verify-payment/',
            {
                'razorpay_order_id': tx.razorpay_order_id,
                'razorpay_payment_id': payment_id,
                'razorpay_signature': sig,
            },
            format='json',
        )
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['subscription']['plan']['code'], 'premium')

        # Duplicate verification is idempotent
        resp2 = self.client.post(
            '/api/subscriptions/verify-payment/',
            {
                'razorpay_order_id': tx.razorpay_order_id,
                'razorpay_payment_id': payment_id,
                'razorpay_signature': sig,
            },
            format='json',
        )
        self.assertEqual(resp2.status_code, 200)
        self.assertEqual(UserSubscription.objects.filter(user=self.user, status='active').count(), 1)

    @override_settings(RAZORPAY_WEBHOOK_SECRET='whsec_test_123')
    def test_razorpay_webhook_signature_and_idempotency(self):
        pro = SubscriptionPlan.objects.get(code='pro')
        PaymentTransaction.objects.create(
            user=self.user,
            plan=pro,
            amount_inr=299,
            currency='INR',
            status='created',
            razorpay_order_id='order_wh_1',
        )
        body = json.dumps({
            'event': 'payment.captured',
            'payload': {'payment': {'entity': {'id': 'pay_wh_1', 'order_id': 'order_wh_1'}}},
        }).encode('utf-8')
        sig = hmac.new(b'whsec_test_123', body, hashlib.sha256).hexdigest()

        resp = self.client.post(
            '/api/subscriptions/webhook/',
            data=body,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE=sig,
        )
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(
            UserSubscription.objects.filter(user=self.user, plan=pro, status='active').exists()
        )

        # Invalid signature rejected
        bad_resp = self.client.post(
            '/api/subscriptions/webhook/',
            data=body,
            content_type='application/json',
            HTTP_X_RAZORPAY_SIGNATURE='invalid',
        )
        self.assertEqual(bad_resp.status_code, 400)

    def test_celery_expire_subscriptions_and_beat_schedule(self):
        premium = SubscriptionPlan.objects.get(code='premium')
        sub = UserSubscription.objects.create(
            user=self.user,
            plan=premium,
            status='active',
            start_date=timezone.now() - timedelta(days=31),
            expiry_date=timezone.now() - timedelta(days=1),
            payment_provider='razorpay',
        )
        count = expire_subscriptions()
        self.assertEqual(count, 1)
        sub.refresh_from_db()
        self.assertEqual(sub.status, 'expired')

        # Second run is idempotent
        self.assertEqual(expire_subscriptions(), 0)
        self.assertIn('expire-subscriptions', settings.CELERY_BEAT_SCHEDULE)
        self.assertIn('auto-close-expired-attempts', settings.CELERY_BEAT_SCHEDULE)
        self.assertIn('prune-old-admin-activity', settings.CELERY_BEAT_SCHEDULE)
        self.assertEqual(prune_old_admin_activity(), 0)
