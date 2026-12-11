"""Subscription, Razorpay payment, webhook, and admin plan configuration views."""
import base64
import hashlib
import hmac
import json
import time
import urllib.error
import urllib.request
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from ..models import PaymentTransaction, SubscriptionPlan, UserSubscription
from ..permissions import IsAdminRole
from ..subscription_permissions import (
    ai_features_available,
    ensure_default_plans,
    get_user_active_subscription,
    get_user_usage_stats,
)


def _serialize_plan(plan):
    features = list(plan.features or [])
    if plan.code == 'pro' and ai_features_available():
        features.append('AI-assisted practice and revision')
    return {
        'id': plan.id,
        'code': plan.code,
        'name': plan.name,
        'tagline': plan.tagline,
        'description': plan.description,
        'price_inr': plan.price_inr,
        'billing_interval': plan.billing_interval,
        'is_active': plan.is_active,
        'is_popular': plan.is_popular,
        'is_best_value': plan.is_best_value,
        'sort_order': plan.sort_order,
        'limits': plan.limits or {},
        'features': features,
        'ai_available': plan.code == 'pro' and ai_features_available(),
    }


def _serialize_subscription(sub):
    if not sub:
        return None
    return {
        'id': sub.id,
        'user_id': sub.user_id,
        'plan': _serialize_plan(sub.plan),
        'status': sub.status,
        'start_date': sub.start_date.isoformat() if sub.start_date else None,
        'expiry_date': sub.expiry_date.isoformat() if sub.expiry_date else None,
        'billing_interval': sub.billing_interval,
        'payment_provider': sub.payment_provider,
        'payment_provider_reference': sub.payment_provider_reference,
        'cancel_at_period_end': sub.cancel_at_period_end,
        'cancelled_at': sub.cancelled_at.isoformat() if sub.cancelled_at else None,
        'created_at': sub.created_at.isoformat(),
        'updated_at': sub.updated_at.isoformat(),
    }


def _serialize_payment(tx):
    return {
        'id': tx.id,
        'plan_code': tx.plan.code,
        'plan_name': tx.plan.name,
        'amount_inr': tx.amount_inr,
        'currency': tx.currency,
        'status': tx.status,
        'razorpay_order_id': tx.razorpay_order_id,
        'razorpay_payment_id': tx.razorpay_payment_id,
        'failure_reason': tx.failure_reason,
        'created_at': tx.created_at.isoformat(),
    }


def _razorpay_configured():
    return bool(
        getattr(settings, 'RAZORPAY_KEY_ID', '')
        and getattr(settings, 'RAZORPAY_KEY_SECRET', '')
    )


def _activate_subscription_for_payment(tx, payment_id, signature=''):
    """Idempotently activate a 30-day paid subscription for a verified payment."""
    with transaction.atomic():
        now = timezone.now()
        # Expire any existing active subscriptions for this user
        UserSubscription.objects.filter(
            user=tx.user,
            status='active',
        ).update(status='expired', updated_at=now)

        sub = UserSubscription.objects.create(
            user=tx.user,
            plan=tx.plan,
            status='active',
            start_date=now,
            expiry_date=now + timedelta(days=30),
            billing_interval=tx.plan.billing_interval,
            payment_provider='razorpay',
            payment_provider_reference=payment_id,
        )
        tx.status = 'captured'
        tx.razorpay_payment_id = payment_id
        if signature:
            tx.razorpay_signature = signature
        tx.subscription = sub
        tx.save(update_fields=[
            'status', 'razorpay_payment_id', 'razorpay_signature', 'subscription', 'updated_at'
        ])
        return sub


class SubscriptionPlanListView(APIView):
    """GET /api/subscriptions/plans/ - Public list of active subscription plans."""
    permission_classes = [AllowAny]
    authentication_classes = []

    def get(self, request):
        ensure_default_plans()
        plans = SubscriptionPlan.objects.filter(is_active=True).order_by('sort_order', 'price_inr')
        return Response([_serialize_plan(p) for p in plans])


class CurrentSubscriptionView(APIView):
    """GET /api/subscriptions/current/ - Current user's subscription, usage, and gateway status."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        sub = get_user_active_subscription(request.user)
        usage = get_user_usage_stats(request.user)
        return Response({
            'subscription': _serialize_subscription(sub),
            'usage': usage,
            'razorpay_configured': _razorpay_configured(),
        })


class CreateRazorpayOrderView(APIView):
    """POST /api/subscriptions/create-order/ - Create a Razorpay order for Premium or Pro."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        plan_code = (request.data.get('plan_code') or '').strip().lower()
        if plan_code not in ('premium', 'pro'):
            return Response(
                {'detail': 'Please select a valid paid plan (premium or pro).'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ensure_default_plans()
        try:
            plan = SubscriptionPlan.objects.get(code=plan_code, is_active=True)
        except SubscriptionPlan.DoesNotExist:
            return Response({'detail': 'Selected plan is not available.'}, status=status.HTTP_404_NOT_FOUND)

        if not _razorpay_configured():
            return Response(
                {
                    'detail': 'Razorpay test credentials are not configured on the server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your environment.',
                    'code': 'RAZORPAY_NOT_CONFIGURED',
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        amount_paise = plan.price_inr * 100
        receipt = f'ec_{request.user.id}_{plan.code}_{int(time.time())}'
        payload = json.dumps({
            'amount': amount_paise,
            'currency': 'INR',
            'receipt': receipt,
            'notes': {
                'user_id': str(request.user.id),
                'plan_code': plan.code,
            },
        }).encode('utf-8')

        auth_str = f'{settings.RAZORPAY_KEY_ID}:{settings.RAZORPAY_KEY_SECRET}'
        auth_b64 = base64.b64encode(auth_str.encode('utf-8')).decode('ascii')
        req = urllib.request.Request(
            'https://api.razorpay.com/v1/orders',
            data=payload,
            headers={
                'Content-Type': 'application/json',
                'Authorization': f'Basic {auth_b64}',
            },
            method='POST',
        )

        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                order_data = json.loads(resp.read().decode('utf-8'))
        except urllib.error.HTTPError as exc:
            err_body = exc.read().decode('utf-8', errors='ignore')
            return Response(
                {'detail': f'Razorpay order creation failed: {err_body}'},
                status=status.HTTP_502_BAD_GATEWAY,
            )
        except Exception as exc:
            return Response(
                {'detail': f'Unable to reach Razorpay: {exc}'},
                status=status.HTTP_502_BAD_GATEWAY,
            )

        PaymentTransaction.objects.create(
            user=request.user,
            plan=plan,
            amount_inr=plan.price_inr,
            currency='INR',
            status='created',
            razorpay_order_id=order_data['id'],
            metadata={'receipt': receipt},
        )

        return Response({
            'order_id': order_data['id'],
            'amount': amount_paise,
            'amount_inr': plan.price_inr,
            'currency': 'INR',
            'key_id': settings.RAZORPAY_KEY_ID,
            'plan': _serialize_plan(plan),
        }, status=status.HTTP_201_CREATED)


class VerifyRazorpayPaymentView(APIView):
    """POST /api/subscriptions/verify-payment/ - Verify Razorpay signature and activate plan."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        order_id = (request.data.get('razorpay_order_id') or '').strip()
        payment_id = (request.data.get('razorpay_payment_id') or '').strip()
        signature = (request.data.get('razorpay_signature') or '').strip()

        if not order_id or not payment_id or not signature:
            return Response(
                {'detail': 'razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not _razorpay_configured():
            return Response(
                {'detail': 'Razorpay credentials are not configured.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        try:
            tx = PaymentTransaction.objects.select_related('plan', 'subscription').get(
                razorpay_order_id=order_id,
                user=request.user,
            )
        except PaymentTransaction.DoesNotExist:
            return Response({'detail': 'Payment order not found.'}, status=status.HTTP_404_NOT_FOUND)

        # Duplicate payment prevention (idempotent return)
        if tx.status == 'captured' and tx.razorpay_payment_id == payment_id:
            return Response({
                'detail': 'Payment already verified.',
                'subscription': _serialize_subscription(tx.subscription),
            })

        expected_sig = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode('utf-8'),
            f'{order_id}|{payment_id}'.encode('utf-8'),
            hashlib.sha256,
        ).hexdigest()

        if not hmac.compare_digest(expected_sig, signature):
            tx.status = 'failed'
            tx.failure_reason = 'Signature verification failed'
            tx.save(update_fields=['status', 'failure_reason', 'updated_at'])
            return Response(
                {'detail': 'Payment signature verification failed.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        sub = _activate_subscription_for_payment(tx, payment_id, signature)
        return Response({
            'detail': f'Successfully upgraded to {tx.plan.name}!',
            'subscription': _serialize_subscription(sub),
        })


class RazorpayWebhookView(APIView):
    """POST /api/subscriptions/webhook/ - Handle Razorpay webhook events securely."""
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        webhook_secret = getattr(settings, 'RAZORPAY_WEBHOOK_SECRET', '')
        if not webhook_secret:
            return Response(
                {'detail': 'Webhook secret not configured.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        sig_header = request.headers.get('X-Razorpay-Signature', '')
        expected = hmac.new(
            webhook_secret.encode('utf-8'),
            request.body,
            hashlib.sha256,
        ).hexdigest()

        if not sig_header or not hmac.compare_digest(expected, sig_header):
            return Response({'detail': 'Invalid webhook signature.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            event = json.loads(request.body.decode('utf-8'))
        except ValueError:
            return Response({'detail': 'Invalid JSON payload.'}, status=status.HTTP_400_BAD_REQUEST)

        event_type = event.get('event')
        payment_entity = (event.get('payload') or {}).get('payment', {}).get('entity', {})
        order_id = payment_entity.get('order_id')
        payment_id = payment_entity.get('id')

        if order_id:
            tx = PaymentTransaction.objects.select_related('plan', 'user').filter(
                razorpay_order_id=order_id
            ).first()
            if tx:
                if event_type == 'payment.captured' and tx.status != 'captured' and payment_id:
                    _activate_subscription_for_payment(tx, payment_id)
                elif event_type == 'payment.failed' and tx.status == 'created':
                    tx.status = 'failed'
                    tx.failure_reason = payment_entity.get('error_description') or 'Payment failed'
                    tx.save(update_fields=['status', 'failure_reason', 'updated_at'])

        return Response({'status': 'ok'})


class CancelSubscriptionView(APIView):
    """POST /api/subscriptions/cancel/ - Cancel auto-renewal at period end."""
    permission_classes = [IsAuthenticated]

    def post(self, request):
        sub = get_user_active_subscription(request.user)
        if not sub or sub.plan.code == 'free':
            return Response(
                {'detail': 'You are currently on the Free plan.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if sub.cancel_at_period_end:
            return Response({
                'detail': 'Subscription is already scheduled for cancellation at period end.',
                'subscription': _serialize_subscription(sub),
            })

        sub.cancel_at_period_end = True
        sub.cancelled_at = timezone.now()
        sub.save(update_fields=['cancel_at_period_end', 'cancelled_at', 'updated_at'])
        return Response({
            'detail': 'Your subscription will remain active until the end of the current billing period.',
            'subscription': _serialize_subscription(sub),
        })


class PaymentHistoryView(APIView):
    """GET /api/subscriptions/payments/ - User's payment transaction history."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        txs = (
            PaymentTransaction.objects
            .filter(user=request.user)
            .select_related('plan')
            .order_by('-created_at')[:50]
        )
        return Response([_serialize_payment(tx) for tx in txs])


class AdminPlanUpdateView(APIView):
    """PATCH /api/admin/plans/<int:pk>/ - Allow admin to update plan limits and pricing."""
    permission_classes = [IsAuthenticated, IsAdminRole]

    def patch(self, request, pk):
        try:
            plan = SubscriptionPlan.objects.get(pk=pk)
        except SubscriptionPlan.DoesNotExist:
            return Response({'detail': 'Plan not found.'}, status=status.HTTP_404_NOT_FOUND)

        for field in ('name', 'tagline', 'description', 'price_inr', 'is_active', 'is_popular', 'is_best_value'):
            if field in request.data:
                setattr(plan, field, request.data[field])
        if 'limits' in request.data and isinstance(request.data['limits'], dict):
            merged = dict(plan.limits or {})
            merged.update(request.data['limits'])
            plan.limits = merged
        if 'features' in request.data and isinstance(request.data['features'], list):
            plan.features = request.data['features']
        plan.save()
        return Response(_serialize_plan(plan))
