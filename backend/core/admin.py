from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth import get_user_model

from .models import (
    StudentProfile, Examination, Subject, Topic, Subtopic, QuestionType,
    DifficultyLevel, Question, QuestionOption, QuestionExplanation,
    CurrentAffair, MockTest, TestAttempt, StudentAnswer, Bookmark,
    RevisionSchedule, UserProgress, QuestionReport, AdminActivity,
)

User = get_user_model()


@admin.register(User)
class CustomUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (('ExamCracker', {'fields': ('role', 'language', 'is_verified')}),)
    list_display = ['username', 'email', 'role', 'is_staff', 'date_joined']
    list_filter = ['role', 'is_staff']


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ['user', 'target_exam', 'current_streak', 'daily_practice_target']
    search_fields = ['user__username']


class QuestionOptionInline(admin.TabularInline):
    model = QuestionOption
    extra = 4


class QuestionExplanationInline(admin.StackedInline):
    model = QuestionExplanation
    extra = 0


@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
    list_display = ['id', 'short_text', 'question_type', 'difficulty', 'status', 'is_pyq', 'year', 'is_sample', 'created_at']
    list_filter = ['status', 'is_sample', 'is_pyq', 'difficulty', 'question_type']
    search_fields = ['question_text', 'question_text_hi', 'source']
    filter_horizontal = ['examinations', 'subjects', 'topics', 'subtopics']
    inlines = [QuestionOptionInline, QuestionExplanationInline]
    actions = ['mark_published', 'mark_under_review', 'mark_archived']

    def short_text(self, obj):
        return obj.question_text[:80]
    short_text.short_description = 'Question'

    @admin.action(description='Publish selected questions')
    def mark_published(self, request, queryset):
        queryset.update(status='published')

    @admin.action(description='Move selected to Under Review')
    def mark_under_review(self, request, queryset):
        queryset.update(status='under_review')

    @admin.action(description='Archive selected questions')
    def mark_archived(self, request, queryset):
        queryset.update(status='archived')


@admin.register(CurrentAffair)
class CurrentAffairAdmin(admin.ModelAdmin):
    list_display = ['title', 'event_date', 'source', 'verification_status', 'is_published', 'is_sample']
    list_filter = ['is_published', 'verification_status', 'is_sample', 'event_date']
    search_fields = ['title', 'source']
    date_hierarchy = 'event_date'


@admin.register(MockTest)
class MockTestAdmin(admin.ModelAdmin):
    list_display = ['title', 'examination', 'total_questions', 'time_limit_minutes', 'is_active', 'is_sample']
    list_filter = ['is_active', 'is_sample', 'examination']


@admin.register(Examination)
class ExaminationAdmin(admin.ModelAdmin):
    list_display = ['name', 'code', 'category', 'is_active', 'order']
    list_filter = ['category', 'is_active']
    search_fields = ['name', 'code']


@admin.register(Subject)
class SubjectAdmin(admin.ModelAdmin):
    list_display = ['name', 'code', 'order']
    filter_horizontal = ['examinations']


@admin.register(Topic)
class TopicAdmin(admin.ModelAdmin):
    list_display = ['name', 'subject', 'order']
    list_filter = ['subject']


admin.site.register(Subtopic)
admin.site.register(QuestionType)
admin.site.register(DifficultyLevel)
admin.site.register(TestAttempt)
admin.site.register(StudentAnswer)
admin.site.register(Bookmark)
admin.site.register(RevisionSchedule)
admin.site.register(UserProgress)


@admin.register(QuestionReport)
class QuestionReportAdmin(admin.ModelAdmin):
    list_display = ['question', 'reporter', 'reason', 'status', 'created_at']
    list_filter = ['status']


@admin.register(AdminActivity)
class AdminActivityAdmin(admin.ModelAdmin):
    list_display = ['created_at', 'user', 'action', 'model_name', 'object_repr']
    readonly_fields = ['created_at']
