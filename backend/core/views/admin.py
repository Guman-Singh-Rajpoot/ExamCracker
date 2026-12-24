import csv
import io

from rest_framework.views import APIView
from rest_framework.response import Response

from django.contrib.auth import get_user_model
from django.db.models import Count
from django.utils import timezone

import openpyxl

from ..models import (
    Question, QuestionOption, QuestionExplanation, QuestionType, DifficultyLevel,
    Topic, Subject, Examination, AdminActivity, QuestionReport, StudentAnswer,
    MockTest,
)
from ..permissions import IsAdminRole
from ..serializers import QuestionReviewSerializer

User = get_user_model()

VALID_TRANSITIONS = {
    'draft': ['under_review', 'published', 'archived'],
    'under_review': ['draft', 'published', 'archived'],
    'published': ['archived', 'draft'],
    'archived': ['draft'],
}


def log_activity(user, action, model_name, object_id='', object_repr='', changes='', ip=None):
    AdminActivity.objects.create(
        user=user, action=action, model_name=model_name,
        object_id=str(object_id), object_repr=object_repr[:200],
        changes=changes[:5000], ip_address=ip,
    )


class AdminStatsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        by_status = dict(Question.objects.values_list('status').annotate(c=Count('id')))
        open_reports = QuestionReport.objects.filter(status='open').count()
        return Response({
            'total_students': User.objects.filter(role='student').count(),
            'total_questions': Question.objects.count(),
            'questions_by_status': by_status,
            'published_questions': by_status.get('published', 0),
            'open_reports': open_reports,
            'total_mock_tests': MockTest.objects.count(),
            'answers_today': StudentAnswer.objects.filter(created_at__date=timezone.localdate()).count(),
        })


class AdminUserListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        users = User.objects.annotate(answer_count=Count('answers')).order_by('-date_joined')[:100]
        return Response([
            {'id': u.id, 'username': u.username, 'email': u.email, 'role': u.role,
             'date_joined': u.date_joined.isoformat(), 'answer_count': u.answer_count}
            for u in users
        ])


class QuestionSetStatusView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request, pk):
        new_status = request.data.get('status')
        if new_status not in VALID_TRANSITIONS:
            return Response({'detail': 'Invalid status.'}, status=400)
        try:
            question = Question.objects.get(pk=pk)
        except Question.DoesNotExist:
            return Response({'detail': 'Question not found.'}, status=404)
        if new_status not in VALID_TRANSITIONS.get(question.status, []):
            return Response({'detail': f'Cannot transition {question.status} -> {new_status}.'}, status=400)
        old = question.status
        question.status = new_status
        question.save(update_fields=['status', 'updated_at'])
        log_activity(request.user, f'STATUS:{old}->{new_status}', 'Question', question.id, question.question_text[:180], ip=request.META.get('REMOTE_ADDR'))
        return Response(QuestionReviewSerializer(question).data)


CSV_COLUMNS = ('question_text, question_text_hi, question_type (code), difficulty (name), '
               'year, is_pyq, topics (; separated names), subjects (; separated names), '
               'examination_codes (; separated), explanation, '
               'option1..option6, correct (comma separated option numbers, e.g. "1" or "1,3")')


def iter_csv_rows(raw_bytes):
    text = raw_bytes.decode('utf-8-sig')
    for line_no, row in enumerate(csv.DictReader(io.StringIO(text)), start=2):
        yield line_no, row


def iter_xlsx_rows(raw_bytes):
    workbook = openpyxl.load_workbook(io.BytesIO(raw_bytes), read_only=True, data_only=True)
    sheet = workbook.active
    rows = sheet.iter_rows(values_only=True)
    try:
        headers = [str(h).strip() if h is not None else '' for h in next(rows)]
    except StopIteration:
        return
    for offset, values in enumerate(rows, start=2):
        row = dict(zip(headers, [('' if v is None else str(v)).strip() for v in values]))
        yield offset, row
    workbook.close()


class QuestionCSVImportView(APIView):
    """
    POST multipart file=... (.csv or .xlsx)
    Columns:
    """ + CSV_COLUMNS + """
    All imported questions are created with status='under_review'.
    """
    permission_classes = [IsAdminRole]
    MAX_UPLOAD_BYTES = 5 * 1024 * 1024  # 5 MB

    def post(self, request):
        upload = request.FILES.get('file')
        if upload is None:
            return Response({'detail': 'No file uploaded. Field name must be "file".'}, status=400)
        if upload.size > self.MAX_UPLOAD_BYTES:
            return Response({'detail': 'File too large. Maximum 5 MB.'}, status=400)

        filename = (upload.name or '').lower()
        raw = upload.read()
        try:
            if filename.endswith('.xlsx'):
                row_iter = iter_xlsx_rows(raw)
            elif filename.endswith('.csv') or not filename:
                row_iter = iter_csv_rows(raw)
            else:
                return Response({'detail': 'Unsupported file type. Use .csv or .xlsx.'}, status=400)
            # Force eager decode to surface encoding errors before the loop
            rows = list(row_iter)
        except UnicodeDecodeError:
            return Response({'detail': 'File must be UTF-8 encoded CSV.'}, status=400)
        except Exception as exc:
            return Response({'detail': f'Could not parse file: {exc}'}, status=400)

        created, errors = 0, []
        types = {t.code: t for t in QuestionType.objects.all()}
        difficulties = {d.name.lower(): d for d in DifficultyLevel.objects.all()}
        exams = {e.code: e for e in Examination.objects.all()}
        subjects = {s.name.lower(): s for s in Subject.objects.all()}
        topics = {t.name.lower(): t for t in Topic.objects.all()}

        for line_no, row in rows:
            try:
                q_type = types.get((row.get('question_type') or '').strip().lower()) or types.get('single_correct')
                difficulty = difficulties.get((row.get('difficulty') or 'medium').strip().lower())
                if difficulty is None:
                    raise ValueError('unknown difficulty')
                option_texts = [ (row.get(f'option{i}') or '').strip() for i in range(1, 7) ]
                option_texts = [o for o in option_texts if o]
                if len(option_texts) < 2:
                    raise ValueError('at least 2 options required')
                correct_idx = [int(x) for x in (row.get('correct') or '1').split(',') if x.strip()]
                if not correct_idx or any(i < 1 or i > len(option_texts) for i in correct_idx):
                    raise ValueError('invalid "correct" option numbers')
                explanation = (row.get('explanation') or '').strip()

                q = Question.objects.create(
                    question_text=(row.get('question_text') or '').strip(),
                    question_text_hi=(row.get('question_text_hi') or '').strip(),
                    question_type=q_type,
                    difficulty=difficulty,
                    year=int(row['year']) if (row.get('year') or '').strip().isdigit() else None,
                    is_pyq=(row.get('is_pyq') or '').strip().lower() in ('true', '1', 'yes'),
                    status='under_review',
                    created_by=request.user,
                )
                for i, opt in enumerate(option_texts, start=1):
                    QuestionOption.objects.create(question=q, option_text=opt, order=i, is_correct=i in correct_idx)
                for name in (row.get('examination_codes') or '').split(';'):
                    exam = exams.get(name.strip())
                    if exam:
                        q.examinations.add(exam)
                for name in (row.get('subjects') or '').split(';'):
                    subject = subjects.get(name.strip().lower())
                    if subject:
                        q.subjects.add(subject)
                for name in (row.get('topics') or '').split(';'):
                    topic = topics.get(name.strip().lower())
                    if topic:
                        q.topics.add(topic)
                if explanation:
                    QuestionExplanation.objects.create(question=q, content=explanation)
                created += 1
            except Exception as exc:  # collect row errors, keep importing
                errors.append({'row': line_no, 'error': str(exc)})

        log_activity(request.user, 'CSV_IMPORT', 'Question', '', f'{created} questions imported', changes=str(errors[:20]), ip=request.META.get('REMOTE_ADDR'))
        return Response({'created': created, 'errors': errors})


class ActivityLogView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        activities = AdminActivity.objects.select_related('user')[:100]
        return Response([
            {'id': a.id, 'user': a.user.username if a.user else None, 'action': a.action,
             'model_name': a.model_name, 'object_repr': a.object_repr,
             'changes': a.changes, 'created_at': a.created_at.isoformat()}
            for a in activities
        ])


class AIGenerateQuestionsView(APIView):
    """Admin endpoint to trigger AI question generation."""
    permission_classes = [IsAdminRole]

    def post(self, request):
        from ..models import Examination, QuestionGenerationJob, Subject, Topic
        from ..services_ai import run_generation_job

        exam_id = request.data.get('examination')
        if not exam_id:
            return Response({'detail': 'examination is required.'}, status=400)
        exam = Examination.objects.filter(id=exam_id).first()
        if not exam:
            return Response({'detail': 'Examination not found.'}, status=404)

        subject = Subject.objects.filter(id=request.data.get('subject')).first() if request.data.get('subject') else None
        topic = Topic.objects.filter(id=request.data.get('topic')).first() if request.data.get('topic') else None
        count = max(1, min(int(request.data.get('count', 5)), 25))

        job = QuestionGenerationJob.objects.create(
            examination=exam,
            subject=subject,
            topic=topic,
            difficulty=request.data.get('difficulty', 'Medium'),
            question_type=request.data.get('question_type', 'single_choice'),
            language=request.data.get('language', 'en'),
            requested_count=count,
            provider=request.data.get('provider', 'openai'),
            created_by=request.user,
        )
        run_generation_job(job.id)
        job.refresh_from_db()
        return Response({
            'id': job.id,
            'status': job.status,
            'provider': job.provider,
            'model_name': job.model_name,
            'requested_count': job.requested_count,
            'generated_count': job.generated_count,
            'error_message': job.error_message,
        }, status=201 if job.status != 'failed' else 200)


class AIJobListView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        from ..models import QuestionGenerationJob
        jobs = QuestionGenerationJob.objects.select_related('examination', 'subject', 'topic')[:50]
        return Response([
            {
                'id': j.id,
                'examination_name': j.examination.name,
                'subject_name': j.subject.name if j.subject else None,
                'topic_name': j.topic.name if j.topic else None,
                'difficulty': j.difficulty,
                'question_type': j.question_type,
                'language': j.language,
                'provider': j.provider,
                'model_name': j.model_name,
                'requested_count': j.requested_count,
                'generated_count': j.generated_count,
                'status': j.status,
                'error_message': j.error_message,
                'created_at': j.created_at,
            }
            for j in jobs
        ])


class AIJobDetailView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request, pk):
        from ..models import QuestionGenerationJob
        j = QuestionGenerationJob.objects.select_related('examination', 'subject', 'topic').filter(id=pk).first()
        if not j:
            return Response({'detail': 'Job not found.'}, status=404)
        return Response({
            'id': j.id,
            'examination_name': j.examination.name,
            'subject_name': j.subject.name if j.subject else None,
            'topic_name': j.topic.name if j.topic else None,
            'status': j.status,
            'provider': j.provider,
            'model_name': j.model_name,
            'requested_count': j.requested_count,
            'generated_count': j.generated_count,
            'error_message': j.error_message,
            'created_at': j.created_at,
        })
