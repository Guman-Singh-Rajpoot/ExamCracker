from rest_framework import serializers
from django.contrib.auth import get_user_model
from .models import (
    StudentProfile, Examination, Subject, Topic, Subtopic, QuestionType,
    DifficultyLevel, Question, QuestionOption, QuestionExplanation,
    CurrentAffair, MockTest, TestAttempt, StudentAnswer, Bookmark,
    RevisionSchedule, UserProgress, QuestionReport, AdminActivity,
)

User = get_user_model()


# ---------- Auth / profile ----------

class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    target_exam_id = serializers.PrimaryKeyRelatedField(
        source='profile_target_exam', queryset=Examination.objects.filter(is_active=True),
        required=False, allow_null=True,
    )

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'password', 'first_name', 'last_name',
                  'language', 'target_exam_id']

    def create(self, validated_data):
        from django.db import transaction
        target_exam = validated_data.pop('profile_target_exam', None)
        password = validated_data.pop('password')
        with transaction.atomic():
            user = User(**validated_data)
            user.set_password(password)
            user.role = 'student'
            user.save()
            StudentProfile.objects.create(user=user, target_exam=target_exam)
        return user


class StudentProfileSerializer(serializers.ModelSerializer):
    target_exam = serializers.StringRelatedField(read_only=True)
    target_exam_id = serializers.PrimaryKeyRelatedField(
        source='target_exam', queryset=Examination.objects.all(), required=False, allow_null=True)

    class Meta:
        model = StudentProfile
        fields = ['target_exam', 'target_exam_id', 'date_of_birth', 'current_streak',
                  'longest_streak', 'daily_practice_target', 'state']


class UserSerializer(serializers.ModelSerializer):
    profile = StudentProfileSerializer(read_only=True)
    is_admin = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'role',
                  'language', 'is_verified', 'is_admin', 'profile', 'date_joined']
        read_only_fields = ['id', 'username', 'role', 'is_verified', 'date_joined']

    def get_is_admin(self, obj):
        return obj.is_admin_role


# ---------- Taxonomy ----------

class ExaminationSerializer(serializers.ModelSerializer):
    question_count = serializers.SerializerMethodField()

    class Meta:
        model = Examination
        fields = ['id', 'name', 'code', 'category', 'conducting_body', 'official_url',
                  'description', 'eligibility', 'exam_pattern', 'syllabus',
                  'is_active', 'order', 'question_count']

    def get_question_count(self, obj):
        return obj.questions.filter(status='published').count()


class SubjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subject
        fields = ['id', 'name', 'code', 'examinations', 'description', 'order']


class TopicSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source='subject.name', read_only=True)

    class Meta:
        model = Topic
        fields = ['id', 'name', 'subject', 'subject_name', 'description', 'order']


class SubtopicSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subtopic
        fields = ['id', 'name', 'topic', 'description', 'order']


class QuestionTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuestionType
        fields = '__all__'


class DifficultyLevelSerializer(serializers.ModelSerializer):
    class Meta:
        model = DifficultyLevel
        fields = '__all__'


# ---------- Questions ----------

class QuestionOptionAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuestionOption
        fields = ['id', 'option_text', 'option_text_hi', 'order', 'is_correct',
                  'explanation', 'explanation_hi']


class QuestionOptionStudentSerializer(serializers.ModelSerializer):
    """Options as seen while answering — correctness hidden."""

    class Meta:
        model = QuestionOption
        fields = ['id', 'option_text', 'option_text_hi', 'order']


class QuestionExplanationSerializer(serializers.ModelSerializer):
    class Meta:
        model = QuestionExplanation
        fields = ['content', 'content_hi', 'background', 'background_hi']


class QuestionBaseSerializer(serializers.ModelSerializer):
    question_type = QuestionTypeSerializer(read_only=True)
    difficulty = DifficultyLevelSerializer(read_only=True)
    topics = TopicSerializer(many=True, read_only=True)
    subjects = SubjectSerializer(many=True, read_only=True)
    examinations = ExaminationSerializer(many=True, read_only=True)

    class Meta:
        model = Question
        fields = ['id', 'question_text', 'question_text_hi', 'question_type',
                  'difficulty', 'examinations', 'subjects', 'topics', 'year',
                  'is_pyq', 'image', 'status', 'source', 'source_url',
                  'is_sample', 'created_at']


class QuestionPracticeSerializer(QuestionBaseSerializer):
    """For taking tests/practice: options hidden of correctness."""
    options = QuestionOptionStudentSerializer(many=True, read_only=True)

    class Meta(QuestionBaseSerializer.Meta):
        fields = QuestionBaseSerializer.Meta.fields + ['options']


class QuestionReviewSerializer(QuestionBaseSerializer):
    """Full view after submission / for admin: correctness + explanations."""
    options = QuestionOptionAdminSerializer(many=True, read_only=True)
    explanation = QuestionExplanationSerializer(read_only=True)

    class Meta(QuestionBaseSerializer.Meta):
        fields = QuestionBaseSerializer.Meta.fields + ['options', 'explanation']


class QuestionCreateUpdateSerializer(serializers.ModelSerializer):
    options = QuestionOptionAdminSerializer(many=True)
    explanation = QuestionExplanationSerializer(required=False)
    topic_ids = serializers.PrimaryKeyRelatedField(source='topics', queryset=Topic.objects.all(), many=True, required=False, write_only=True)
    subject_ids = serializers.PrimaryKeyRelatedField(source='subjects', queryset=Subject.objects.all(), many=True, required=False, write_only=True)
    examination_ids = serializers.PrimaryKeyRelatedField(source='examinations', queryset=Examination.objects.all(), many=True, required=False, write_only=True)
    question_type_id = serializers.PrimaryKeyRelatedField(source='question_type', queryset=QuestionType.objects.all(), write_only=True)
    difficulty_id = serializers.PrimaryKeyRelatedField(source='difficulty', queryset=DifficultyLevel.objects.all(), write_only=True)

    class Meta:
        model = Question
        fields = ['id', 'question_text', 'question_text_hi', 'question_type_id',
                  'difficulty_id', 'examination_ids', 'subject_ids', 'topic_ids',
                  'year', 'is_pyq', 'source', 'source_url', 'status', 'image',
                  'options', 'explanation']

    def validate_image(self, image):
        if image is None:
            return image
        if image.size > 5 * 1024 * 1024:
            raise serializers.ValidationError('Image too large. Maximum 5 MB.')
        content_type = getattr(image, 'content_type', '') or ''
        allowed_types = {'image/jpeg', 'image/png', 'image/gif', 'image/webp'}
        if content_type and content_type not in allowed_types:
            raise serializers.ValidationError('Unsupported image type. Use JPEG, PNG, GIF or WebP.')
        name = getattr(image, 'name', '') or ''
        if name and not name.lower().endswith(('.jpg', '.jpeg', '.png', '.gif', '.webp')):
            raise serializers.ValidationError('Unsupported image extension.')
        return image

    def validate_options(self, options):
        if not options:
            raise serializers.ValidationError('At least two options are required.')
        correct = [o for o in options if o.get('is_correct')]
        if not correct:
            raise serializers.ValidationError('At least one option must be marked correct.')
        return options

    def create(self, validated_data):
        options_data = validated_data.pop('options')
        explanation_data = validated_data.pop('explanation', None)
        topics = validated_data.pop('topics', [])
        subjects = validated_data.pop('subjects', [])
        examinations = validated_data.pop('examinations', [])
        question = Question.objects.create(**validated_data)
        question.topics.set(topics)
        question.subjects.set(subjects)
        question.examinations.set(examinations)
        for i, opt in enumerate(options_data):
            QuestionOption.objects.create(question=question, order=opt.get('order', i), **{k: v for k, v in opt.items() if k != 'order'})
        if explanation_data:
            QuestionExplanation.objects.create(question=question, **explanation_data)
        return question

    def update(self, instance, validated_data):
        options_data = validated_data.pop('options', None)
        explanation_data = validated_data.pop('explanation', None)
        topics = validated_data.pop('topics', None)
        subjects = validated_data.pop('subjects', None)
        examinations = validated_data.pop('examinations', None)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        if topics is not None:
            instance.topics.set(topics)
        if subjects is not None:
            instance.subjects.set(subjects)
        if examinations is not None:
            instance.examinations.set(examinations)
        if options_data is not None:
            instance.options.all().delete()
            for i, opt in enumerate(options_data):
                QuestionOption.objects.create(question=instance, order=opt.get('order', i), **{k: v for k, v in opt.items() if k != 'order'})
        if explanation_data is not None:
            QuestionExplanation.objects.update_or_create(question=instance, defaults=explanation_data)
        return instance


# ---------- Current affairs ----------

class CurrentAffairSerializer(serializers.ModelSerializer):
    topic_names = serializers.SerializerMethodField()
    question_count = serializers.SerializerMethodField()

    class Meta:
        model = CurrentAffair
        fields = ['id', 'title', 'title_hi', 'summary', 'summary_hi', 'content',
                  'content_hi', 'event_date', 'publication_date', 'source',
                  'source_url', 'exam_relevance', 'topics', 'topic_names',
                  'is_published', 'verification_status', 'is_sample',
                  'question_count', 'created_at']
        read_only_fields = ['created_at']

    def get_topic_names(self, obj):
        return list(obj.topics.values_list('name', flat=True))

    def get_question_count(self, obj):
        return obj.questions.filter(status='published').count()


# ---------- Mock tests / attempts ----------

class MockTestSerializer(serializers.ModelSerializer):
    examination_name = serializers.CharField(source='examination.name', read_only=True, default=None)
    attempt_count = serializers.IntegerField(source='attempts.count', read_only=True)
    best_score = serializers.SerializerMethodField()

    class Meta:
        model = MockTest
        fields = ['id', 'title', 'description', 'examination', 'examination_name',
                  'subject', 'instructions', 'total_questions', 'time_limit_minutes',
                  'passing_marks', 'is_active', 'is_sample', 'attempt_count', 'best_score']

    def get_best_score(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        best = obj.attempts.filter(student=request.user, status__in=['submitted', 'expired']).order_by('-obtained_marks').first()
        return best.obtained_marks if best else None


class StudentAnswerSerializer(serializers.ModelSerializer):
    selected_options = serializers.PrimaryKeyRelatedField(many=True, queryset=QuestionOption.objects.all(), required=False)

    class Meta:
        model = StudentAnswer
        fields = ['id', 'question', 'selected_options', 'is_answered', 'is_correct',
                  'is_marked_for_review', 'marks_obtained', 'time_spent_seconds']


class TestAttemptListSerializer(serializers.ModelSerializer):
    mock_test_title = serializers.CharField(source='mock_test.title', read_only=True)

    class Meta:
        model = TestAttempt
        fields = ['id', 'mock_test', 'mock_test_title', 'start_time', 'end_time',
                  'total_marks', 'obtained_marks', 'correct_answers',
                  'incorrect_answers', 'unattempted', 'accuracy',
                  'time_spent_seconds', 'status']


class TestAttemptDetailSerializer(TestAttemptListSerializer):
    answers = serializers.SerializerMethodField()

    class Meta(TestAttemptListSerializer.Meta):
        fields = TestAttemptListSerializer.Meta.fields + ['answers']

    def get_answers(self, obj):
        answers = obj.answers.select_related('question').prefetch_related(
            'selected_options', 'question__options', 'question__question_type',
            'question__difficulty', 'question__explanation',
        )
        out = []
        for a in answers:
            out.append({
                'question': QuestionReviewSerializer(a.question).data,
                'selected_option_ids': list(a.selected_options.values_list('id', flat=True)),
                'is_answered': a.is_answered,
                'is_correct': a.is_correct,
                'marks_obtained': a.marks_obtained,
                'time_spent_seconds': a.time_spent_seconds,
            })
        return out


# ---------- Bookmarks / revision / progress ----------

class BookmarkSerializer(serializers.ModelSerializer):
    class Meta:
        model = Bookmark
        fields = ['id', 'question', 'created_at']
        read_only_fields = ['created_at']


class RevisionScheduleSerializer(serializers.ModelSerializer):
    question = QuestionReviewSerializer(read_only=True)

    class Meta:
        model = RevisionSchedule
        fields = ['id', 'question', 'next_revision', 'times_revised',
                  'ease_factor', 'interval_days', 'last_result', 'last_revised']


class UserProgressSerializer(serializers.ModelSerializer):
    subject_name = serializers.CharField(source='subject.name', read_only=True, default=None)
    topic_name = serializers.CharField(source='topic.name', read_only=True, default=None)

    class Meta:
        model = UserProgress
        fields = ['id', 'subject', 'subject_name', 'topic', 'topic_name',
                  'correct_count', 'attempt_count', 'accuracy', 'last_attempt']


class QuestionReportSerializer(serializers.ModelSerializer):
    reporter_username = serializers.CharField(source='reporter.username', read_only=True)
    reporter = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = QuestionReport
        fields = ['id', 'question', 'reporter', 'reporter_username', 'reason',
                  'details', 'status', 'resolution_notes', 'created_at', 'resolved_at']
        read_only_fields = ['reporter', 'created_at']

    def validate_status(self, value):
        if value not in ('open', 'resolved', 'rejected'):
            raise serializers.ValidationError('status must be open, resolved or rejected.')
        return value


class AdminActivitySerializer(serializers.ModelSerializer):
    user_username = serializers.CharField(source='user.username', read_only=True, default=None)

    class Meta:
        model = AdminActivity
        fields = ['id', 'user', 'user_username', 'action', 'model_name', 'object_id',
                  'object_repr', 'changes', 'ip_address', 'created_at']
