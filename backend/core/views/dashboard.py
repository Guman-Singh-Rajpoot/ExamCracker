from datetime import timedelta

from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from django.utils import timezone

from ..models import (
    StudentAnswer, TestAttempt, Bookmark, RevisionSchedule, UserProgress,
    StudentProfile, MockTest, Question,
)
from ..serializers import (
    QuestionReviewSerializer, UserProgressSerializer, TestAttemptListSerializer,
    MockTestSerializer,
)
from ..subscription_permissions import check_bookmark_limit
)


class DashboardSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        profile, _ = StudentProfile.objects.get_or_create(user=user)
        answers = StudentAnswer.objects.filter(student=user, is_answered=True)
        attempts = TestAttempt.objects.filter(student=user, status__in=['submitted', 'expired'])

        total_answered = answers.count()
        correct = answers.filter(is_correct=True).count()
        accuracy = round(100.0 * correct / total_answered, 2) if total_answered else 0.0

        # weekly activity (last 14 days)
        today = timezone.localdate()
        activity = []
        for i in range(13, -1, -1):
            day = today - timedelta(days=i)
            count = StudentAnswer.objects.filter(student=user, created_at__date=day, is_answered=True).count()
            activity.append({'date': day.isoformat(), 'answered': count})

        today_count = StudentAnswer.objects.filter(student=user, created_at__date=today, is_answered=True).count()

        strong = list(UserProgress.objects.filter(student=user, attempt_count__gte=5).order_by('-accuracy')[:5])
        weak = list(UserProgress.objects.filter(student=user, attempt_count__gte=5).order_by('accuracy')[:5])

        recent_results = TestAttemptListSerializer(attempts.order_by('-end_time')[:5], many=True).data
        due_revisions = RevisionSchedule.objects.filter(student=user, next_revision__lte=timezone.now()).count()
        bookmarks_count = Bookmark.objects.filter(student=user).count()

        attempted_test_ids = attempts.values_list('mock_test_id', flat=True).distinct()
        recommended = MockTest.objects.filter(is_active=True).exclude(id__in=attempted_test_ids).order_by('?')[:3]

        return Response({
            'total_questions_attempted': total_answered,
            'total_tests_completed': attempts.count(),
            'overall_accuracy': accuracy,
            'current_streak': profile.current_streak,
            'longest_streak': profile.longest_streak,
            'daily_practice_target': profile.daily_practice_target,
            'today_answered': today_count,
            'weekly_activity': activity,
            'strong_topics': UserProgressSerializer(strong, many=True).data,
            'weak_topics': UserProgressSerializer(weak, many=True).data,
            'recent_results': recent_results,
            'bookmarks_count': bookmarks_count,
            'due_revisions': due_revisions,
            'recommended_tests': MockTestSerializer(recommended, many=True, context={'request': request}).data,
        })


class IncorrectNotebookView(APIView):
    """Latest incorrect answer per question (the 'incorrect notebook')."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        answers = (StudentAnswer.objects
                   .filter(student=request.user, is_answered=True, is_correct=False)
                   .select_related('question')
                   .order_by('-created_at'))
        seen, items = set(), []
        for a in answers:
            if a.question_id in seen:
                continue
            seen.add(a.question_id)
            items.append(a)
        limit = int(request.query_params.get('limit', 50))
        items = items[:limit]
        return Response([
            {'id': a.id, 'question': QuestionReviewSerializer(a.question).data,
             'selected_option_ids': list(a.selected_options.values_list('id', flat=True)),
             'answered_at': a.created_at.isoformat()}
            for a in items
        ])


class BookmarkListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        bookmarks = (Bookmark.objects.filter(student=request.user)
                     .select_related('question').prefetch_related('question__options', 'question__topics', 'question__subjects')
                     .order_by('-created_at'))
        return Response([
            {'id': b.id, 'created_at': b.created_at.isoformat(),
             'question': QuestionReviewSerializer(b.question).data}
            for b in bookmarks
        ])


class BookmarkToggleView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        question_id = request.data.get('question')
        if not question_id:
            return Response({'detail': 'question is required.'}, status=400)
        try:
            question = Question.objects.get(id=question_id)
        except Question.DoesNotExist:
            return Response({'detail': 'Question not found.'}, status=404)
        existing = Bookmark.objects.filter(student=request.user, question=question).first()
        if existing:
            existing.delete()
            return Response({'bookmarked': False, 'question': question.id})
        check_bookmark_limit(request.user)
        Bookmark.objects.create(student=request.user, question=question)
        return Response({'bookmarked': True, 'question': question.id}, status=201)


class RevisionQueueView(APIView):
    """Questions due for spaced-repetition revision."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        now = timezone.now()
        schedules = (RevisionSchedule.objects.filter(student=request.user, next_revision__lte=now)
                     .select_related('question').prefetch_related('question__options', 'question__topics')
                     .order_by('next_revision'))
        from ..serializers import QuestionPracticeSerializer
        return Response([
            {'id': s.id, 'next_revision': s.next_revision.isoformat(),
             'times_revised': s.times_revised, 'ease_factor': s.ease_factor,
             'interval_days': s.interval_days, 'last_result': s.last_result,
             'question': QuestionPracticeSerializer(s.question).data}
            for s in schedules
        ])
