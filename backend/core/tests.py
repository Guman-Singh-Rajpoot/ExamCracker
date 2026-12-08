from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from .models import (
    User, StudentProfile, Examination, QuestionType,
    DifficultyLevel, Question, QuestionOption, CurrentAffair, MockTest,
)
from .grading import grade_question


def make_question(qtype_code='single_correct', options=(('A', True), ('B', False), ('C', False), ('D', False)),
                  multi=False, difficulty='Easy', text='Test question?'):
    q_type, _ = QuestionType.objects.get_or_create(
        code=qtype_code,
        defaults=dict(name=qtype_code.replace('_', ' ').title(), supports_multiple_answers=multi,
                      correct_marks=2.0 if multi else 1.0, negative_marks=0.5 if multi else 0.25,
                      partial_marking=multi, partial_marks_per_option=0.5))
    diff, _ = DifficultyLevel.objects.get_or_create(name=difficulty, defaults={'order': 0})
    q = Question.objects.create(question_text=text, question_type=q_type, difficulty=diff, status='published')
    opts = []
    for i, (text_opt, is_correct) in enumerate(options, start=1):
        opts.append(QuestionOption.objects.create(question=q, option_text=text_opt, order=i, is_correct=is_correct))
    return q, opts


class GradingTests(TestCase):
    def setUp(self):
        QuestionType.objects.get_or_create(
            code='single_correct',
            defaults=dict(name='Single', supports_multiple_answers=False, correct_marks=1.0, negative_marks=0.25))

    def test_single_correct_grade(self):
        q, opts = make_question('single_correct')
        correct = opts[0]
        wrong = opts[1]
        self.assertEqual(grade_question(q, [correct.id])['marks_obtained'], 1.0)
        self.assertEqual(grade_question(q, [wrong.id])['marks_obtained'], -0.25)
        self.assertFalse(grade_question(q, [])['is_answered'])
        self.assertEqual(grade_question(q, [])['marks_obtained'], 0.0)

    def test_multiple_correct_partial_marking(self):
        options = [('A', True), ('B', True), ('C', False), ('D', False)]
        q, opts = make_question('multiple_correct', options, multi=True)
        # exact match -> full 2.0
        self.assertEqual(grade_question(q, [opts[0].id, opts[1].id])['marks_obtained'], 2.0)
        # one correct selected -> +0.5
        self.assertEqual(grade_question(q, [opts[0].id])['marks_obtained'], 0.5)
        # one correct + one wrong -> 0.5 - 0.5 = 0.0
        self.assertEqual(grade_question(q, [opts[0].id, opts[2].id])['marks_obtained'], 0.0)
        # only wrong -> -0.5
        self.assertEqual(grade_question(q, [opts[2].id])['marks_obtained'], -0.5)

    def test_unanswered_zero(self):
        q, opts = make_question('multiple_correct', [('A', True), ('B', True)], multi=True)
        self.assertEqual(grade_question(q, [])['marks_obtained'], 0.0)


class APITestBase(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user('student1', 's@example.com', 'pass1234', role='student')
        StudentProfile.objects.create(user=self.user)

    def auth(self, user=None):
        user = user or self.user
        resp = self.client.post('/api/auth/login/', {'username': user.username, 'password': 'pass1234'}, format='json')
        self.assertEqual(resp.status_code, 200, resp.content)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {resp.data['access']}")
        return resp


class AuthTests(APITestBase):
    def test_register_and_login(self):
        resp = self.client.post('/api/auth/register/', {
            'username': 'newbie', 'email': 'n@example.com', 'password': 'secret123'}, format='json')
        self.assertEqual(resp.status_code, 201, resp.content)
        resp = self.client.post('/api/auth/login/', {'username': 'newbie', 'password': 'secret123'}, format='json')
        self.assertEqual(resp.status_code, 200)
        self.assertIn('access', resp.data)
        self.assertEqual(resp.data['user']['username'], 'newbie')

    def test_profile_requires_auth(self):
        self.client.credentials()
        resp = self.client.get('/api/auth/profile/')
        self.assertEqual(resp.status_code, 401)

    def test_profile_returns_user(self):
        self.auth()
        resp = self.client.get('/api/auth/profile/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['username'], 'student1')


class PracticeFlowTests(APITestBase):
    def test_practice_submit_grades_and_updates_progress(self):
        self.auth()
        q, opts = make_question('single_correct')
        resp = self.client.post('/api/practice/submit/', {
            'answers': [{'question': q.id, 'selected_options': [opts[0].id], 'time_spent_seconds': 5}]
        }, format='json')
        self.assertEqual(resp.status_code, 200, resp.content)
        self.assertEqual(resp.data['correct'], 1)
        self.assertEqual(resp.data['total_marks'], 1.0)
        self.assertEqual(StudentProfile.objects.get(user=self.user).current_streak, 1)
        review = resp.data['results'][0]['question']
        # review payload reveals correctness after submit
        correct_flags = [o['is_correct'] for o in review['options']]
        self.assertIn(True, correct_flags)

    def test_practice_pool_hides_answers(self):
        self.auth()
        make_question('single_correct')
        resp = self.client.get('/api/questions/practice_pool/?count=5')
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data)
        self.assertNotIn('is_correct', resp.data[0]['options'][0])


class MockTestFlowTests(APITestBase):
    def test_start_submit_and_result(self):
        self.auth()
        exam = Examination.objects.create(name='Test Exam', code='TE-1', category='ssc')
        q, opts = make_question('single_correct')
        q.examinations.add(exam)
        mock = MockTest.objects.create(title='Sample Mock', examination=exam, total_questions=1,
                                       time_limit_minutes=10, passing_marks=0.5)
        mock.questions.add(q)

        resp = self.client.post(f'/api/mock-tests/{mock.id}/start/')
        self.assertEqual(resp.status_code, 201, resp.content)
        attempt_id = resp.data['id']
        questions = resp.data['questions']
        self.assertEqual(len(questions), 1)
        # in-progress payload must not leak correctness
        self.assertNotIn('is_correct', questions[0]['options'][0])

        option_id = questions[0]['options'][0]['id']
        resp = self.client.post(f'/api/test-attempts/{attempt_id}/submit/', {
            'answers': [{'question': q.id, 'selected_options': [option_id], 'time_spent_seconds': 7}],
            'time_spent_seconds': 7,
        }, format='json')
        self.assertEqual(resp.status_code, 200, resp.content)
        self.assertIn(resp.data['status'], ('submitted', 'expired'))
        self.assertEqual(resp.data['correct_answers'] + resp.data['unattempted'], 1)

    def test_attempts_are_private(self):
        self.auth()
        q, _ = make_question('single_correct')
        mock = MockTest.objects.create(title='Mine', total_questions=1, time_limit_minutes=5)
        mock.questions.add(q)
        resp = self.client.post(f'/api/mock-tests/{mock.id}/start/')
        attempt_id = resp.data['id']
        other = User.objects.create_user('otherguy', 'o@example.com', 'pass1234')
        self.auth(other)
        resp = self.client.get(f'/api/test-attempts/{attempt_id}/detail_full/')
        self.assertEqual(resp.status_code, 404)


class CurrentAffairsTests(APITestBase):
    def test_today_and_archive(self):
        self.auth()
        today = timezone.localdate()
        CurrentAffair.objects.create(title='[SAMPLE] Test item', event_date=today,
                                     source='ExamCracker Dev Seed (NOT REAL NEWS)', is_sample=True)
        resp = self.client.get('/api/current-affairs/today/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data), 1)
        resp = self.client.get('/api/current-affairs/archive/')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data[0]['date'], today.isoformat())


class AdminTests(APITestBase):
    def test_student_cannot_create_question(self):
        self.auth()
        resp = self.client.post('/api/questions/', {'question_text': 'x'}, format='json')
        self.assertEqual(resp.status_code, 403)

    def test_admin_stats_requires_admin(self):
        self.auth()
        resp = self.client.get('/api/admin/stats/')
        self.assertEqual(resp.status_code, 403)
        admin = User.objects.create_superuser('boss', 'b@example.com', 'pass1234')
        admin.role = 'admin'
        admin.save()
        self.auth(admin)
        resp = self.client.get('/api/admin/stats/')
        self.assertEqual(resp.status_code, 200)

    def test_question_status_flow(self):
        admin = User.objects.create_superuser('boss2', 'b2@example.com', 'pass1234')
        admin.role = 'admin'
        admin.save()
        self.auth(admin)
        q, _ = make_question('single_correct')
        q.status = 'draft'
        q.save()
        resp = self.client.post(f'/api/admin/questions/{q.id}/set-status/', {'status': 'published'}, format='json')
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data['status'], 'published')
        resp = self.client.post(f'/api/admin/questions/{q.id}/set-status/', {'status': 'nonsense'}, format='json')
        self.assertEqual(resp.status_code, 400)
