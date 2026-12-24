import random

from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from django.db.models import Q, Count
from django.utils import timezone

from ..models import (
    Examination, Subject, Topic, Subtopic, QuestionType, DifficultyLevel,
    Question, QuestionReport,
)
from ..serializers import (
    ExaminationSerializer, SubjectSerializer, TopicSerializer, SubtopicSerializer,
    QuestionTypeSerializer, DifficultyLevelSerializer,
    QuestionPracticeSerializer, QuestionReviewSerializer, QuestionCreateUpdateSerializer,
    QuestionReportSerializer,
)
from ..permissions import IsAdminRole, IsAdminOrReadOnly


class ExaminationViewSet(viewsets.ModelViewSet):
    serializer_class = ExaminationSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = Examination.objects.annotate(
            published_count=Count('questions', filter=Q(questions__status='published'))
        )
        category = self.request.query_params.get('category')
        if category:
            qs = qs.filter(category=category)
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(name__icontains=search)
        user = self.request.user
        if not (user.is_authenticated and user.is_admin_role):
            qs = qs.filter(is_active=True)
        return qs.order_by('category', 'order', 'name')


class SubjectViewSet(viewsets.ModelViewSet):
    serializer_class = SubjectSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = Subject.objects.all()
        exam = safe_int(self.request.query_params.get('examination'))
        if exam is not None:
            qs = qs.filter(examinations__id=exam)
        return qs.order_by('order', 'name').distinct()


class TopicViewSet(viewsets.ModelViewSet):
    serializer_class = TopicSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = Topic.objects.select_related('subject')
        subject = safe_int(self.request.query_params.get('subject'))
        if subject is not None:
            qs = qs.filter(subject_id=subject)
        search = self.request.query_params.get('search')
        if search:
            qs = qs.filter(name__icontains=search)
        return qs.order_by('order', 'name')


class SubtopicViewSet(viewsets.ModelViewSet):
    serializer_class = SubtopicSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = Subtopic.objects.all()
        topic = safe_int(self.request.query_params.get('topic'))
        if topic is not None:
            qs = qs.filter(topic_id=topic)
        return qs.order_by('order', 'name')


class QuestionTypeViewSet(viewsets.ModelViewSet):
    serializer_class = QuestionTypeSerializer
    permission_classes = [IsAdminOrReadOnly]
    queryset = QuestionType.objects.all()


class DifficultyLevelViewSet(viewsets.ModelViewSet):
    serializer_class = DifficultyLevelSerializer
    permission_classes = [IsAdminOrReadOnly]
    queryset = DifficultyLevel.objects.all().order_by('order')


def safe_int(value):
    try:
        return int(str(value).strip())
    except (TypeError, ValueError):
        return None


def filter_questions(qs, params):
    examination = safe_int(params.get('examination'))
    if examination is not None:
        qs = qs.filter(examinations__id=examination)
    subject = safe_int(params.get('subject'))
    if subject is not None:
        qs = qs.filter(subjects__id=subject)
    topic = safe_int(params.get('topic'))
    if topic is not None:
        qs = qs.filter(topics__id=topic)
    subtopic = safe_int(params.get('subtopic'))
    if subtopic is not None:
        qs = qs.filter(subtopics__id=subtopic)
    difficulty = params.get('difficulty')
    if difficulty:
        qs = qs.filter(difficulty__name__iexact=difficulty)
    qtype = params.get('type')
    if qtype:
        qs = qs.filter(question_type__code=qtype)
    language = params.get('language')
    if language == 'hi':
        qs = qs.exclude(question_text_hi='')
    from django.utils.dateparse import parse_date
    date_from = parse_date(params.get('date_from') or '')
    if date_from:
        qs = qs.filter(current_affair__event_date__gte=date_from)
    date_to = parse_date(params.get('date_to') or '')
    if date_to:
        qs = qs.filter(current_affair__event_date__lte=date_to)
    current_affair = safe_int(params.get('current_affair'))
    if current_affair is not None:
        qs = qs.filter(current_affair_id=current_affair)
    if params.get('pyq') in ('true', '1'):
        qs = qs.filter(is_pyq=True)
    year = safe_int(params.get('year'))
    if year is not None:
        qs = qs.filter(year=year)
    search = params.get('search')
    if search:
        qs = qs.filter(Q(question_text__icontains=search) | Q(question_text_hi__icontains=search))
    return qs.distinct()


class QuestionViewSet(viewsets.ModelViewSet):
    """
    Students: list/retrieve published questions only, options without answers.
    Admins: full CRUD with status workflow.
    """
    permission_classes = [IsAuthenticated]

    def get_permissions(self):
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAdminRole()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        qs = Question.objects.select_related('question_type', 'difficulty').prefetch_related(
            'options', 'topics', 'subjects', 'examinations')
        if not user.is_admin_role:
            qs = qs.filter(status='published')
            if self.request.query_params.get('pyq') in ('true', '1'):
                from ..subscription_permissions import require_plan_feature
                require_plan_feature(
                    user,
                    'can_access_pyq',
                    'Previous-year questions (PYQs) require Premium or Pro. Upgrade to continue.',
                )
        else:
            status_param = self.request.query_params.get('status')
            if status_param:
                qs = qs.filter(status=status_param)
        return filter_questions(qs, self.request.query_params)

    def get_serializer_class(self):
        if self.action in ('create', 'update', 'partial_update'):
            return QuestionCreateUpdateSerializer
        if self.request.user.is_admin_role:
            return QuestionReviewSerializer
        return QuestionPracticeSerializer

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user, is_sample=False)

    @action(detail=False, methods=['get'])
    def practice_pool(self, request):
        """Random sample (?count=10, max 100) or explicit ?ids=1,2,3 list of published questions."""
        ids_param = request.query_params.get('ids')
        if ids_param:
            ids = [int(x) for x in ids_param.split(',') if x.strip().isdigit()][:50]
            selected = Question.objects.filter(id__in=ids, status='published').select_related(
                'question_type', 'difficulty').prefetch_related('options', 'topics', 'subjects', 'examinations')
            serializer = QuestionPracticeSerializer(selected, many=True)
            return Response(serializer.data)
        qs = self.get_queryset().filter(status='published')
        count = min(int(request.query_params.get('count', 10)), 100)
        ids = list(qs.values_list('id', flat=True))
        random.shuffle(ids)
        selected = Question.objects.filter(id__in=ids[:count]).select_related(
            'question_type', 'difficulty').prefetch_related('options', 'topics', 'subjects', 'examinations')
        serializer = QuestionPracticeSerializer(selected, many=True)
        return Response(serializer.data)


class QuestionReportViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]
    serializer_class = QuestionReportSerializer

    def get_queryset(self):
        user = self.request.user
        if user.is_admin_role:
            qs = QuestionReport.objects.select_related('question', 'reporter')
            status_param = self.request.query_params.get('status')
            if status_param:
                qs = qs.filter(status=status_param)
            return qs.order_by('-created_at')
        return QuestionReport.objects.filter(reporter=user).order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(reporter=self.request.user)

    def perform_update(self, serializer):
        instance = serializer.save()
        if instance.status in ('resolved', 'rejected') and instance.resolved_at is None:
            instance.resolved_at = timezone.now()
            instance.save(update_fields=['resolved_at'])

    def get_permissions(self):
        if self.action in ('update', 'partial_update', 'destroy'):
            return [IsAdminRole()]
        return [IsAuthenticated()]


from rest_framework.permissions import AllowAny
from rest_framework.views import APIView


class ExamCategoryListView(APIView):
    """Publicly list examination categories with exam and verified question counts."""
    permission_classes = [AllowAny]

    def get(self, request):
        from ..models import EXAM_CATEGORY_CHOICES
        rows = []
        for code, label in EXAM_CATEGORY_CHOICES:
            exams = Examination.objects.filter(category=code, is_active=True)
            q_count = Question.objects.filter(
                examinations__category=code, status='published'
            ).distinct().count()
            rows.append({
                'code': code,
                'name': label,
                'exam_count': exams.count(),
                'question_count': q_count,
            })
        return Response(rows)
