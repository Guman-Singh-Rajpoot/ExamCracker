import random
from datetime import timedelta

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from django.utils import timezone

from ..models import MockTest, TestAttempt, StudentAnswer, Question
from ..serializers import (
    MockTestSerializer, TestAttemptListSerializer, TestAttemptDetailSerializer,
    QuestionPracticeSerializer,
)
from ..grading import grade_question
from ..services import update_user_progress, update_streak, coerce_option_ids, coerce_int
from ..permissions import IsAdminOrReadOnly


def pick_questions(test, count):
    if test.questions.exists():
        qs = list(test.questions.filter(status='published'))
        return qs[:count]
    qs = Question.objects.filter(status='published')
    if test.examination_id:
        qs = qs.filter(examinations__id=test.examination_id)
    if test.subject_id:
        qs = qs.filter(subjects__id=test.subject_id)
    ids = list(qs.distinct().values_list('id', flat=True))
    random.shuffle(ids)
    qs = Question.objects.filter(id__in=ids[:count]).select_related(
        'question_type', 'difficulty').prefetch_related('options', 'topics', 'subjects')
    return list(qs)


def attempt_payload(attempt, user):
    questions = [a.question for a in attempt.answers.select_related(
        'question__question_type', 'question__difficulty').prefetch_related(
        'selected_options', 'question__options', 'question__topics', 'question__subjects')]
    deadline = attempt.start_time + timedelta(minutes=attempt.mock_test.time_limit_minutes)
    base = {
        'id': attempt.id,
        'mock_test': attempt.mock_test_id,
        'mock_test_title': attempt.mock_test.title,
        'status': attempt.status,
        'start_time': attempt.start_time.isoformat(),
        'deadline': deadline.isoformat(),
        'time_limit_minutes': attempt.mock_test.time_limit_minutes,
        'server_now': timezone.now().isoformat(),
    }
    if attempt.status == 'in_progress':
        saved = {a.question_id: list(a.selected_options.values_list('id', flat=True)) for a in attempt.answers.all()}
        review = {a.question_id: a.is_marked_for_review for a in attempt.answers.all()}
        base['questions'] = QuestionPracticeSerializer(questions, many=True).data
        base['saved_answers'] = {str(k): v for k, v in saved.items()}
        base['marked_for_review'] = {str(k): v for k, v in review.items()}
    return base


def finalize_attempt(attempt, submitted_answers, time_spent_seconds, mark_expired=False):
    submitted = {}
    for item in submitted_answers or []:
        if not isinstance(item, dict):
            continue
        try:
            submitted[int(item['question'])] = item
        except (KeyError, TypeError, ValueError):
            continue

    total_marks = 0.0
    obtained = 0.0
    correct = incorrect = 0
    per_subject = {}
    per_topic = {}

    for answer in attempt.answers.select_related('question__question_type').prefetch_related('question__options', 'question__subjects', 'question__topics'):
        question = answer.question
        item = submitted.get(question.id)
        max_marks = question.question_type.correct_marks
        total_marks += max_marks

        if item is None:
            grade = {'is_answered': False, 'is_correct': False, 'marks_obtained': 0.0}
            selected = []
        else:
            selected = coerce_option_ids(question, item.get('selected_options'))
            grade = grade_question(question, selected)

        answer.is_answered = grade['is_answered']
        answer.is_correct = grade['is_correct']
        answer.marks_obtained = grade['marks_obtained']
        answer.time_spent_seconds = coerce_int(item.get('time_spent_seconds'), 0) if item else 0
        answer.is_marked_for_review = bool((item or {}).get('is_marked_for_review', False))
        answer.save()
        answer.selected_options.set(selected)

        obtained += grade['marks_obtained']
        if grade['is_answered']:
            if grade['is_correct']:
                correct += 1
            else:
                incorrect += 1
        update_user_progress(attempt.student, question, grade['is_correct'])

        for subject in question.subjects.all():
            s = per_subject.setdefault(subject.name, {'correct': 0, 'incorrect': 0, 'unattempted': 0, 'marks': 0.0})
            if not grade['is_answered']:
                s['unattempted'] += 1
            elif grade['is_correct']:
                s['correct'] += 1
            else:
                s['incorrect'] += 1
            s['marks'] = round(s['marks'] + grade['marks_obtained'], 2)
        for topic in question.topics.all():
            t = per_topic.setdefault(topic.name, {'correct': 0, 'incorrect': 0, 'unattempted': 0, 'marks': 0.0})
            if not grade['is_answered']:
                t['unattempted'] += 1
            elif grade['is_correct']:
                t['correct'] += 1
            else:
                t['incorrect'] += 1
            t['marks'] = round(t['marks'] + grade['marks_obtained'], 2)

    attempted = correct + incorrect
    accuracy = round(100.0 * correct / attempted, 2) if attempted else 0.0
    attempt.total_marks = round(total_marks, 2)
    attempt.obtained_marks = round(obtained, 2)
    attempt.correct_answers = correct
    attempt.incorrect_answers = incorrect
    attempt.unattempted = attempt.answers.count() - attempted
    attempt.accuracy = accuracy
    attempt.time_spent_seconds = int(time_spent_seconds or sum(a.time_spent_seconds for a in attempt.answers.all()))
    attempt.status = 'expired' if mark_expired else 'submitted'
    attempt.end_time = timezone.now()
    attempt.save()
    update_streak(attempt.student)

    completed = TestAttempt.objects.filter(mock_test=attempt.mock_test, status__in=['submitted', 'expired'])
    rank = completed.filter(obtained_marks__gt=attempt.obtained_marks).count() + 1
    percentile = round(100.0 * completed.filter(obtained_marks__lt=attempt.obtained_marks).count() / completed.count(), 1) if completed.count() >= 5 else None

    return {
        'attempt_id': attempt.id,
        'status': attempt.status,
        'total_marks': attempt.total_marks,
        'obtained_marks': attempt.obtained_marks,
        'correct_answers': attempt.correct_answers,
        'incorrect_answers': attempt.incorrect_answers,
        'unattempted': attempt.unattempted,
        'accuracy': attempt.accuracy,
        'time_spent_seconds': attempt.time_spent_seconds,
        'passing_marks': attempt.mock_test.passing_marks,
        'passed': attempt.obtained_marks >= attempt.mock_test.passing_marks,
        'subject_wise': per_subject,
        'topic_wise': per_topic,
        'rank': rank if completed.count() >= 5 else None,
        'percentile': percentile,
        'total_attempts_on_test': completed.count(),
    }


class MockTestViewSet(viewsets.ModelViewSet):
    serializer_class = MockTestSerializer
    permission_classes = [IsAdminOrReadOnly]

    def get_queryset(self):
        qs = MockTest.objects.select_related('examination', 'subject').prefetch_related('questions')
        user = self.request.user
        if not (user.is_authenticated and user.is_admin_role):
            qs = qs.filter(is_active=True)
        examination = self.request.query_params.get('examination')
        if examination:
            try:
                qs = qs.filter(examination_id=int(examination))
            except (TypeError, ValueError):
                pass
        subject = self.request.query_params.get('subject')
        if subject:
            try:
                qs = qs.filter(subject_id=int(subject))
            except (TypeError, ValueError):
                pass
        return qs.order_by('-created_at')

    def get_permissions(self):
        if self.action == 'start':
            return [IsAuthenticated()]
        return super().get_permissions()

    def get_serializer_context(self):
        return {'request': self.request}

    @action(detail=True, methods=['post'])
    def start(self, request, pk=None):
        test = self.get_object()
        existing = TestAttempt.objects.filter(student=request.user, mock_test=test, status='in_progress').first()
        if existing:
            return Response(attempt_payload(existing, request.user))
        from ..subscription_permissions import check_monthly_mock_test_limit
        check_monthly_mock_test_limit(request.user)
        questions = pick_questions(test, test.total_questions)
        if not questions:
            return Response({'detail': 'No published questions available for this test yet.'}, status=status.HTTP_400_BAD_REQUEST)
        attempt = TestAttempt.objects.create(student=request.user, mock_test=test)
        for q in questions:
            StudentAnswer.objects.create(attempt=attempt, student=request.user, question=q)
        return Response(attempt_payload(attempt, request.user), status=status.HTTP_201_CREATED)


class TestAttemptViewSet(viewsets.ReadOnlyModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = TestAttempt.objects.filter(student=self.request.user).select_related('mock_test')
        mock_test = self.request.query_params.get('mock_test')
        if mock_test:
            try:
                qs = qs.filter(mock_test_id=int(mock_test))
            except (TypeError, ValueError):
                pass
        return qs.order_by('-start_time')

    def get_serializer_class(self):
        return TestAttemptListSerializer

    @action(detail=True, methods=['get'])
    def detail_full(self, request, pk=None):
        attempt = self.get_object()
        if attempt.status == 'in_progress':
            deadline = attempt.start_time + timedelta(minutes=attempt.mock_test.time_limit_minutes)
            if timezone.now() > deadline:
                result = finalize_attempt(attempt, [], attempt.time_spent_seconds, mark_expired=True)
                return Response({'status': 'expired', 'result': result})
            return Response(attempt_payload(attempt, request.user))
        return Response(TestAttemptDetailSerializer(attempt).data)

    @action(detail=True, methods=['post'])
    def submit(self, request, pk=None):
        attempt = self.get_object()
        if attempt.status != 'in_progress':
            return Response({'detail': 'Attempt already submitted.'}, status=status.HTTP_400_BAD_REQUEST)
        deadline = attempt.start_time + timedelta(minutes=attempt.mock_test.time_limit_minutes)
        expired = timezone.now() > deadline
        result = finalize_attempt(
            attempt, request.data.get('answers', []),
            request.data.get('time_spent_seconds'), mark_expired=expired)
        return Response(result)
