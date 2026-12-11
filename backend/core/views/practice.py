from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated


from ..models import Question, StudentAnswer
from ..serializers import QuestionReviewSerializer
from ..grading import grade_question
from ..services import update_user_progress, update_streak, record_revision_result, coerce_option_ids, coerce_int
from ..subscription_permissions import check_daily_practice_limit


class PracticeSubmitView(APIView):
    """
    POST /api/practice/submit/
    Body: {answers: [{question, selected_options: [id...], time_spent_seconds, is_marked_for_review}]}
    Grades immediately, persists answers (attempt=NULL), updates progress/streak/revision.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        answers = request.data.get('answers')
        if not isinstance(answers, list) or not answers:
            return Response({'detail': 'No answers submitted.'}, status=status.HTTP_400_BAD_REQUEST)
        if any(not isinstance(a, dict) for a in answers):
            return Response({'detail': 'Each answer must be an object.'}, status=status.HTTP_400_BAD_REQUEST)

        check_daily_practice_limit(request.user, incoming_count=len(answers))

        question_ids = [a.get('question') for a in answers]
        questions = {
            q.id: q for q in Question.objects.filter(id__in=question_ids)
            .select_related('question_type').prefetch_related('options', 'topics', 'subjects')
        }

        results = []
        total_marks = 0.0
        correct = incorrect = unattempted = 0
        for item in answers:
            qid = item.get('question')
            question = questions.get(qid)
            if question is None:
                continue
            selected = coerce_option_ids(question, item.get('selected_options'))
            grade = grade_question(question, selected)

            answer = StudentAnswer.objects.create(
                attempt=None, student=request.user, question=question,
                is_answered=grade['is_answered'],
                is_correct=grade['is_correct'],
                is_marked_for_review=bool(item.get('is_marked_for_review', False)),
                marks_obtained=grade['marks_obtained'],
                time_spent_seconds=coerce_int(item.get('time_spent_seconds'), 0),
            )
            answer.selected_options.set(selected)

            update_user_progress(request.user, question, grade['is_correct'])
            if grade['is_answered']:
                record_revision_result(request.user, question, grade['is_correct'])
            total_marks += grade['marks_obtained']
            if not grade['is_answered']:
                unattempted += 1
            elif grade['is_correct']:
                correct += 1
            else:
                incorrect += 1

            results.append({
                'question': QuestionReviewSerializer(question).data,
                'selected_option_ids': list(selected),
                'is_answered': grade['is_answered'],
                'is_correct': grade['is_correct'],
                'marks_obtained': grade['marks_obtained'],
            })

        streak = update_streak(request.user)
        return Response({
            'total_marks': total_marks,
            'correct': correct,
            'incorrect': incorrect,
            'unattempted': unattempted,
            'streak': streak,
            'results': results,
        })
