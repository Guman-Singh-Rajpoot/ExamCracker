from django.contrib import admin
from django.http import JsonResponse
from django.urls import path, include
from django.views.generic import TemplateView
from django.conf import settings
from django.conf.urls.static import static
from rest_framework.routers import DefaultRouter
from rest_framework.views import APIView
from rest_framework.response import Response

from core import views


class HealthView(APIView):
    permission_classes = []
    authentication_classes = []

    def get(self, request):
        from django.db import connection
        from django.conf import settings as dj_settings
        try:
            with connection.cursor() as cursor:
                cursor.execute('SELECT 1')
            db = 'ok'
        except Exception:
            db = 'unavailable'
        redis_state = 'not-configured'
        if getattr(dj_settings, 'REDIS_URL', ''):
            try:
                import redis as redis_lib
                redis_lib.from_url(dj_settings.REDIS_URL, socket_connect_timeout=2).ping()
                redis_state = 'ok'
            except Exception:
                redis_state = 'unavailable'
        payload = {
            'status': 'ok',
            'service': 'examcracker-api',
            'dependencies': {
                'database': db,
                'redis': redis_state,
            },
        }
        return Response(payload, status=200)


router = DefaultRouter()
router.register('examinations', views.ExaminationViewSet, basename='examination')
router.register('subjects', views.SubjectViewSet, basename='subject')
router.register('topics', views.TopicViewSet, basename='topic')
router.register('subtopics', views.SubtopicViewSet, basename='subtopic')
router.register('question-types', views.QuestionTypeViewSet, basename='question-type')
router.register('difficulty-levels', views.DifficultyLevelViewSet, basename='difficulty-level')
router.register('questions', views.QuestionViewSet, basename='question')
router.register('question-reports', views.QuestionReportViewSet, basename='question-report')
router.register('current-affairs', views.CurrentAffairViewSet, basename='current-affair')
router.register('mock-tests', views.MockTestViewSet, basename='mock-test')
router.register('test-attempts', views.TestAttemptViewSet, basename='test-attempt')

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/health/', HealthView.as_view()),
    path('api/docs/', TemplateView.as_view(template_name='api_docs.html'), name='api-docs'),
    path('api/', include(router.urls)),

    path('api/auth/register/', views.RegisterView.as_view(), name='register'),
    path('api/auth/login/', views.LoginView.as_view(), name='login'),
    path('api/auth/logout/', views.LogoutView.as_view(), name='logout'),
    path('api/auth/refresh/', views.ThrottledTokenRefreshView.as_view(), name='token-refresh'),
    path('api/auth/me/', views.ProfileView.as_view(), name='auth-me'),
    path('api/auth/profile/', views.ProfileView.as_view(), name='profile'),
    path('api/auth/profile/student/', views.ProfileUpdateView.as_view(), name='profile-student'),

    path('api/practice/submit/', views.PracticeSubmitView.as_view(), name='practice-submit'),
    path('api/exam-categories/', views.ExamCategoryListView.as_view(), name='exam-categories'),
    path('api/ai/generate-questions/', views.AIGenerateQuestionsView.as_view(), name='ai-generate-questions'),
    path('api/ai/jobs/', views.AIJobListView.as_view(), name='ai-jobs'),
    path('api/ai/jobs/<int:pk>/', views.AIJobDetailView.as_view(), name='ai-job-detail'),

    path('api/dashboard/summary/', views.DashboardSummaryView.as_view(), name='dashboard-summary'),
    path('api/revision/incorrect/', views.IncorrectNotebookView.as_view(), name='revision-incorrect'),
    path('api/revision/bookmarks/', views.BookmarkListView.as_view(), name='revision-bookmarks'),
    path('api/revision/toggle-bookmark/', views.BookmarkToggleView.as_view(), name='toggle-bookmark'),
    path('api/revision/queue/', views.RevisionQueueView.as_view(), name='revision-queue'),

    path('api/admin/stats/', views.AdminStatsView.as_view(), name='admin-stats'),
    path('api/admin/users/', views.AdminUserListView.as_view(), name='admin-users'),
    path('api/admin/questions/<int:pk>/set-status/', views.QuestionSetStatusView.as_view(), name='question-set-status'),
    path('api/admin/questions/import-csv/', views.QuestionCSVImportView.as_view(), name='question-import-csv'),
    path('api/admin/activity/', views.ActivityLogView.as_view(), name='admin-activity'),
    path('api/admin/plans/<int:pk>/', views.AdminPlanUpdateView.as_view(), name='admin-plan-update'),

    path('api/subscriptions/plans/', views.SubscriptionPlanListView.as_view(), name='subscription-plans'),
    path('api/subscriptions/current/', views.CurrentSubscriptionView.as_view(), name='subscription-current'),
    path('api/subscriptions/create-order/', views.CreateRazorpayOrderView.as_view(), name='subscription-create-order'),
    path('api/subscriptions/verify-payment/', views.VerifyRazorpayPaymentView.as_view(), name='subscription-verify-payment'),
    path('api/subscriptions/webhook/', views.RazorpayWebhookView.as_view(), name='subscription-webhook'),
    path('api/subscriptions/cancel/', views.CancelSubscriptionView.as_view(), name='subscription-cancel'),
    path('api/subscriptions/payments/', views.PaymentHistoryView.as_view(), name='subscription-payments'),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)


def api_not_found(request, exception=None):
    return JsonResponse({'detail': 'Not found.'}, status=404)


handler404 = api_not_found
