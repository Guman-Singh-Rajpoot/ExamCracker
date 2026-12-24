from django.conf import settings
from django.db import models
from django.contrib.auth.models import AbstractUser
from django.core.validators import MinValueValidator, MaxValueValidator


LANGUAGE_CHOICES = [('en', 'English'), ('hi', 'Hindi')]

EXAM_CATEGORY_CHOICES = [
    ('civil_services', 'Government & Civil Services'),
    ('ssc', 'SSC Examinations'),
    ('banking', 'Banking Examinations'),
    ('railways', 'Railway Examinations'),
    ('defence', 'Defence Examinations'),
    ('teaching', 'Teaching Examinations'),
    ('police', 'State Police Examinations'),
    ('other', 'Other Government Recruitment'),
]

QUESTION_STATUS_CHOICES = [
    ('draft', 'Draft'),
    ('under_review', 'Under Review'),
    ('published', 'Published'),
    ('archived', 'Archived'),
]


class User(AbstractUser):
    ROLE_CHOICES = [('student', 'Student'), ('admin', 'Admin')]
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default='student')
    language = models.CharField(max_length=2, choices=LANGUAGE_CHOICES, default='en')
    is_verified = models.BooleanField(default=False)

    def __str__(self):
        return f"{self.username} ({self.get_role_display()})"

    @property
    def is_admin_role(self):
        return self.role == 'admin' or self.is_staff or self.is_superuser


class StudentProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    target_exam = models.ForeignKey('Examination', on_delete=models.SET_NULL, null=True, blank=True, related_name='targeted_by')
    date_of_birth = models.DateField(null=True, blank=True)
    current_streak = models.IntegerField(default=0)
    longest_streak = models.IntegerField(default=0)
    daily_practice_target = models.IntegerField(default=10, validators=[MinValueValidator(1), MaxValueValidator(500)])
    state = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Profile<{self.user.username}>"


class Examination(models.Model):
    name = models.CharField(max_length=120, unique=True)
    code = models.CharField(max_length=30, unique=True)
    slug = models.SlugField(max_length=80, blank=True, db_index=True)
    category = models.CharField(max_length=30, choices=EXAM_CATEGORY_CHOICES, default='other')
    conducting_body = models.CharField(max_length=200, blank=True)
    official_url = models.URLField(blank=True)
    description = models.TextField(blank=True)
    eligibility = models.TextField(blank=True)
    exam_pattern = models.TextField(blank=True)
    syllabus = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)
    order = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['category', 'order', 'name']

    def __str__(self):
        return self.name


class Subject(models.Model):
    name = models.CharField(max_length=120, unique=True)
    code = models.CharField(max_length=30, unique=True)
    examinations = models.ManyToManyField(Examination, related_name='subjects', blank=True)
    description = models.TextField(blank=True)
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ['order', 'name']

    def __str__(self):
        return self.name


class Topic(models.Model):
    name = models.CharField(max_length=150)
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, related_name='topics')
    description = models.TextField(blank=True)
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ['order', 'name']
        unique_together = ['name', 'subject']

    def __str__(self):
        return self.name


class Subtopic(models.Model):
    name = models.CharField(max_length=150)
    topic = models.ForeignKey(Topic, on_delete=models.CASCADE, related_name='subtopics')
    description = models.TextField(blank=True)
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ['order', 'name']
        unique_together = ['name', 'topic']

    def __str__(self):
        return self.name


class QuestionType(models.Model):
    """
    Configurable marking scheme per question type.
    negative_marks is the amount deducted for a wrong answer (a positive number).
    With partial_marking enabled for multiple-correct questions, each correctly
    selected option earns partial_marks_per_option, each wrongly selected option
    deducts negative_marks.
    """
    code = models.CharField(max_length=30, unique=True)
    name = models.CharField(max_length=60)
    supports_multiple_answers = models.BooleanField(default=False)
    correct_marks = models.FloatField(default=1.0)
    negative_marks = models.FloatField(default=0.25)
    partial_marking = models.BooleanField(default=False)
    partial_marks_per_option = models.FloatField(default=0.25)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class DifficultyLevel(models.Model):
    name = models.CharField(max_length=20, unique=True)
    order = models.IntegerField(default=0)

    class Meta:
        ordering = ['order']

    def __str__(self):
        return self.name


class CurrentAffair(models.Model):
    VERIFICATION_CHOICES = [
        ('unverified', 'Unverified'),
        ('source_verified', 'Source Verified'),
        ('rejected', 'Rejected'),
    ]
    title = models.CharField(max_length=500)
    title_hi = models.CharField(max_length=500, blank=True)
    summary = models.TextField(blank=True)
    summary_hi = models.TextField(blank=True)
    content = models.TextField(blank=True)
    content_hi = models.TextField(blank=True)
    event_date = models.DateField(db_index=True)
    publication_date = models.DateField(null=True, blank=True)
    source = models.CharField(max_length=200)
    source_url = models.URLField(blank=True)
    category = models.CharField(max_length=50, default='national', db_index=True)
    important_facts = models.TextField(blank=True)
    content_hash = models.CharField(max_length=64, blank=True, db_index=True)
    exam_relevance = models.CharField(max_length=500, blank=True, help_text='Which exams/topics this item matters for')
    topics = models.ManyToManyField(Topic, related_name='current_affairs', blank=True)
    is_published = models.BooleanField(default=True)
    verification_status = models.CharField(max_length=20, choices=VERIFICATION_CHOICES, default='source_verified')
    is_sample = models.BooleanField(default=False, help_text='True for development seed data, NOT real news')
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='current_affairs_created')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-event_date', '-id']

    def __str__(self):
        return self.title


class Question(models.Model):
    question_text = models.TextField()
    question_text_hi = models.TextField(blank=True)
    question_type = models.ForeignKey(QuestionType, on_delete=models.PROTECT, related_name='questions')
    difficulty = models.ForeignKey(DifficultyLevel, on_delete=models.PROTECT, related_name='questions')
    examinations = models.ManyToManyField(Examination, related_name='questions', blank=True)
    subjects = models.ManyToManyField(Subject, related_name='questions', blank=True)
    topics = models.ManyToManyField(Topic, related_name='questions', blank=True)
    subtopics = models.ManyToManyField(Subtopic, related_name='questions', blank=True)
    current_affair = models.ForeignKey(CurrentAffair, on_delete=models.SET_NULL, null=True, blank=True, related_name='questions')
    year = models.IntegerField(null=True, blank=True, db_index=True, help_text='PYQ year, if this is a previous-year question')
    is_pyq = models.BooleanField(default=False, db_index=True)
    image = models.ImageField(upload_to='questions/', null=True, blank=True)
    status = models.CharField(max_length=20, choices=QUESTION_STATUS_CHOICES, default='draft', db_index=True)
    source_type = models.CharField(
        max_length=20,
        choices=[
            ('official_pyq', 'Official PYQ'),
            ('licensed', 'Licensed'),
            ('admin_verified', 'Admin Verified'),
            ('ai_generated', 'AI Generated'),
        ],
        default='admin_verified',
        db_index=True,
    )
    language = models.CharField(max_length=10, default='en')
    content_hash = models.CharField(max_length=64, blank=True, db_index=True)
    ai_generated_at = models.DateTimeField(null=True, blank=True)
    source = models.CharField(max_length=300, blank=True)
    source_url = models.URLField(blank=True)
    is_sample = models.BooleanField(default=False, help_text='True for development seed data')
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='questions_created')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['status', 'is_pyq']),
            models.Index(fields=['status', 'created_at']),
        ]

    def __str__(self):
        return self.question_text[:80]


class QuestionOption(models.Model):
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='options')
    option_text = models.CharField(max_length=1000)
    option_text_hi = models.CharField(max_length=1000, blank=True)
    order = models.IntegerField(default=0)
    is_correct = models.BooleanField(default=False)
    explanation = models.TextField(blank=True, help_text='Why this option is correct/incorrect')
    explanation_hi = models.TextField(blank=True)

    class Meta:
        ordering = ['order', 'id']

    def __str__(self):
        return f"Q{self.question_id} option {self.order}"


class QuestionExplanation(models.Model):
    question = models.OneToOneField(Question, on_delete=models.CASCADE, related_name='explanation')
    content = models.TextField()
    content_hi = models.TextField(blank=True)
    background = models.TextField(blank=True, help_text='Background / current affairs context')
    background_hi = models.TextField(blank=True)

    def __str__(self):
        return f"Explanation<Q{self.question_id}>"


class MockTest(models.Model):
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name='mock_tests', null=True, blank=True)
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, null=True, blank=True, related_name='mock_tests')
    instructions = models.TextField(blank=True)
    total_questions = models.IntegerField(default=25, validators=[MinValueValidator(1), MaxValueValidator(300)])
    time_limit_minutes = models.IntegerField(default=30, validators=[MinValueValidator(1)])
    passing_marks = models.FloatField(default=10.0)
    questions = models.ManyToManyField(Question, related_name='mock_tests', blank=True, help_text='Explicit question list; if empty, random published questions matching exam/subject are picked at attempt start')
    is_active = models.BooleanField(default=True)
    is_sample = models.BooleanField(default=False)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='mock_tests_created')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title


class TestAttempt(models.Model):
    STATUS_CHOICES = [('in_progress', 'In Progress'), ('submitted', 'Submitted'), ('expired', 'Expired (auto-submitted)')]
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='test_attempts')
    mock_test = models.ForeignKey(MockTest, on_delete=models.CASCADE, related_name='attempts')
    start_time = models.DateTimeField(auto_now_add=True)
    end_time = models.DateTimeField(null=True, blank=True)
    total_marks = models.FloatField(default=0)
    obtained_marks = models.FloatField(default=0)
    correct_answers = models.IntegerField(default=0)
    incorrect_answers = models.IntegerField(default=0)
    unattempted = models.IntegerField(default=0)
    accuracy = models.FloatField(default=0.0)
    time_spent_seconds = models.IntegerField(default=0)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='in_progress', db_index=True)

    class Meta:
        ordering = ['-start_time']
        indexes = [models.Index(fields=['student', 'status']), models.Index(fields=['mock_test', 'status'])]

    def __str__(self):
        return f"{self.student.username} - {self.mock_test.title} ({self.status})"


class StudentAnswer(models.Model):
    """
    One row per (attempt, question). Practice-mode answers have attempt=NULL.
    Rows are created when a mock-test attempt starts so unattempted questions are
    preserved; they are filled in on submit.
    """
    attempt = models.ForeignKey(TestAttempt, on_delete=models.CASCADE, related_name='answers', null=True, blank=True)
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='answers')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='student_answers')
    selected_options = models.ManyToManyField(QuestionOption, blank=True, related_name='student_answers')
    is_answered = models.BooleanField(default=False)
    is_correct = models.BooleanField(default=False)
    is_marked_for_review = models.BooleanField(default=False)
    marks_obtained = models.FloatField(default=0.0)
    time_spent_seconds = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        indexes = [models.Index(fields=['student', 'question']), models.Index(fields=['attempt', 'question'])]


class Bookmark(models.Model):
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='bookmarks')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='bookmarks')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ['student', 'question']


class RevisionSchedule(models.Model):
    """Spaced repetition (SM-2 style) per student per question."""
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='revision_schedules')
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='revision_schedules')
    next_revision = models.DateTimeField(db_index=True)
    times_revised = models.IntegerField(default=0)
    ease_factor = models.FloatField(default=2.5)
    interval_days = models.IntegerField(default=1)
    last_result = models.CharField(max_length=10, blank=True, choices=[('correct', 'Correct'), ('incorrect', 'Incorrect')])
    last_revised = models.DateTimeField(null=True, blank=True)

    class Meta:
        unique_together = ['student', 'question']


class UserProgress(models.Model):
    student = models.ForeignKey(User, on_delete=models.CASCADE, related_name='progress')
    subject = models.ForeignKey(Subject, on_delete=models.CASCADE, null=True, blank=True)
    topic = models.ForeignKey(Topic, on_delete=models.CASCADE, null=True, blank=True)
    correct_count = models.IntegerField(default=0)
    attempt_count = models.IntegerField(default=0)
    accuracy = models.FloatField(default=0.0)
    last_attempt = models.DateTimeField(null=True, blank=True)

    class Meta:
        # Uniqueness enforced in application code (nullable FKs make a plain
        # unique constraint unreliable across databases).
        indexes = [models.Index(fields=['student', 'subject', 'topic'])]


class QuestionReport(models.Model):
    STATUS_CHOICES = [('open', 'Open'), ('resolved', 'Resolved'), ('rejected', 'Rejected')]
    question = models.ForeignKey(Question, on_delete=models.CASCADE, related_name='reports')
    reporter = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='question_reports')
    reason = models.CharField(max_length=200)
    details = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='open', db_index=True)
    resolution_notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"Report<Q{self.question_id}:{self.status}>"


class AdminActivity(models.Model):
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='admin_activities')
    action = models.CharField(max_length=30)
    model_name = models.CharField(max_length=60)
    object_id = models.CharField(max_length=60, blank=True)
    object_repr = models.CharField(max_length=200, blank=True)
    changes = models.TextField(blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user}: {self.action} {self.model_name}"


class SubscriptionPlan(models.Model):
    """Configurable subscription tier with admin-editable limits and feature flags."""
    BILLING_CHOICES = [
        ('monthly', 'Monthly'),
    ]

    code = models.SlugField(max_length=32, unique=True)
    name = models.CharField(max_length=64)
    tagline = models.CharField(max_length=160, blank=True)
    description = models.TextField(blank=True)
    price_inr = models.PositiveIntegerField(default=0)
    billing_interval = models.CharField(max_length=16, choices=BILLING_CHOICES, default='monthly')
    is_active = models.BooleanField(default=True)
    is_popular = models.BooleanField(default=False)
    is_best_value = models.BooleanField(default=False)
    sort_order = models.PositiveIntegerField(default=0)
    limits = models.JSONField(default=dict, blank=True)
    features = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['sort_order', 'price_inr']

    def __str__(self):
        return f"{self.name} (₹{self.price_inr}/{self.billing_interval})"


class UserSubscription(models.Model):
    """Tracks a user's active, cancelled, or expired subscription."""
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('pending', 'Pending'),
        ('cancelled', 'Cancelled'),
        ('expired', 'Expired'),
        ('past_due', 'Past Due'),
    ]
    PROVIDER_CHOICES = [
        ('free', 'Free'),
        ('razorpay', 'Razorpay'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='subscriptions',
    )
    plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.PROTECT,
        related_name='subscriptions',
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='active', db_index=True)
    start_date = models.DateTimeField()
    expiry_date = models.DateTimeField(null=True, blank=True, db_index=True)
    billing_interval = models.CharField(max_length=16, default='monthly')
    payment_provider = models.CharField(max_length=24, choices=PROVIDER_CHOICES, default='free')
    payment_provider_reference = models.CharField(max_length=128, blank=True, db_index=True)
    cancel_at_period_end = models.BooleanField(default=False)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'status']),
        ]

    def __str__(self):
        return f"{self.user} -> {self.plan.code} ({self.status})"


class PaymentTransaction(models.Model):
    """Audit log of Razorpay orders and verified payment transactions."""
    STATUS_CHOICES = [
        ('created', 'Created'),
        ('authorized', 'Authorized'),
        ('captured', 'Captured'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='payment_transactions',
    )
    subscription = models.ForeignKey(
        UserSubscription,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='payments',
    )
    plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.PROTECT,
        related_name='payments',
    )
    amount_inr = models.PositiveIntegerField()
    currency = models.CharField(max_length=8, default='INR')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='created', db_index=True)
    razorpay_order_id = models.CharField(max_length=128, unique=True, null=True, blank=True)
    razorpay_payment_id = models.CharField(max_length=128, unique=True, null=True, blank=True)
    razorpay_signature = models.CharField(max_length=256, blank=True)
    failure_reason = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user} - ₹{self.amount_inr} ({self.status})"


class CurrentAffairSource(models.Model):
    name = models.CharField(max_length=150, unique=True)
    url = models.URLField()
    feed_url = models.URLField(blank=True)
    category = models.CharField(max_length=50, default='national')
    is_official = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)
    last_synced_at = models.DateTimeField(null=True, blank=True)
    last_status = models.CharField(max_length=40, default='pending')
    last_error = models.TextField(blank=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class ContentImportJob(models.Model):
    uploaded_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='import_jobs')
    file_name = models.CharField(max_length=255)
    total_rows = models.IntegerField(default=0)
    imported_rows = models.IntegerField(default=0)
    rejected_rows = models.IntegerField(default=0)
    errors_json = models.JSONField(default=list, blank=True)
    status = models.CharField(max_length=30, default='completed')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.file_name} ({self.imported_rows}/{self.total_rows})"


class AIQuestionGeneration(models.Model):
    current_affair = models.ForeignKey(CurrentAffair, on_delete=models.CASCADE, related_name='ai_generations')
    provider = models.CharField(max_length=50, default='gemini')
    generated_count = models.IntegerField(default=0)
    status = models.CharField(max_length=30, default='pending_review')
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"AI Gen for CA#{self.current_affair_id} ({self.generated_count})"


class QuestionGenerationJob(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('processing', 'Processing'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('awaiting_review', 'Awaiting Admin Review'),
    ]
    examination = models.ForeignKey(Examination, on_delete=models.CASCADE, related_name='generation_jobs')
    subject = models.ForeignKey(Subject, on_delete=models.SET_NULL, null=True, blank=True)
    topic = models.ForeignKey(Topic, on_delete=models.SET_NULL, null=True, blank=True)
    difficulty = models.CharField(max_length=20, default='Medium')
    question_type = models.CharField(max_length=30, default='single_choice')
    language = models.CharField(max_length=10, default='en')
    requested_count = models.IntegerField(default=5)
    generated_count = models.IntegerField(default=0)
    provider = models.CharField(max_length=30, default='openai')
    model_name = models.CharField(max_length=80, blank=True)
    status = models.CharField(max_length=25, choices=STATUS_CHOICES, default='pending', db_index=True)
    error_message = models.TextField(blank=True)
    created_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='ai_jobs')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Job#{self.id} {self.examination.name} ({self.status})"
