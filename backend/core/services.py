"""Shared services: progress tracking, streaks, spaced repetition."""
from datetime import timedelta

from django.utils import timezone

from .models import StudentProfile, UserProgress, RevisionSchedule


def coerce_option_ids(question, ids):
    """Return only ids that exist on this question; never trust client input."""
    valid = set(question.options.values_list('id', flat=True))
    out = []
    for raw in ids or []:
        try:
            iv = int(raw)
        except (TypeError, ValueError):
            continue
        if iv in valid:
            out.append(iv)
    return out


def coerce_int(value, default=0):
    try:
        return int(value)
    except (TypeError, ValueError):
        return default


def get_or_create_profile(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return profile


def update_user_progress(user, question, is_correct):
    topics = list(question.topics.values_list('id', flat=True)) or [None]
    subjects = list(question.subjects.values_list('id', flat=True)) or [None]
    now = timezone.now()
    pairs = set()
    for sid in subjects:
        for tid in topics:
            pairs.add((sid, tid))
    for subject_id, topic_id in pairs:
        progress = UserProgress.objects.filter(
            student=user, subject_id=subject_id, topic_id=topic_id).first()
        if progress is None:
            progress = UserProgress(student=user, subject_id=subject_id, topic_id=topic_id)
        progress.attempt_count += 1
        if is_correct:
            progress.correct_count += 1
        progress.accuracy = round(100.0 * progress.correct_count / progress.attempt_count, 2)
        progress.last_attempt = now
        progress.save()


def update_streak(user):
    profile = get_or_create_profile(user)
    dates = set()
    for a in user.answers.values_list('created_at', flat=True):
        dates.add(timezone.localtime(a).date())
    for a in user.test_attempts.filter(status='submitted').values_list('end_time', flat=True):
        if a:
            dates.add(timezone.localtime(a).date())
    today = timezone.localdate()
    streak = 0
    day = today
    while day in dates:
        streak += 1
        day -= timedelta(days=1)
    longest = max(profile.longest_streak, streak)
    # if practiced today but yesterday not in dates, streak counts only consecutive up to today
    if today not in dates:
        # streak as of yesterday
        day = today - timedelta(days=1)
        streak = 0
        while day in dates:
            streak += 1
            day -= timedelta(days=1)
    profile.current_streak = streak
    profile.longest_streak = max(longest, streak)
    profile.save(update_fields=['current_streak', 'longest_streak', 'updated_at'])
    return profile.current_streak


def record_revision_result(user, question, was_correct):
    """SM-2-ish spaced repetition update."""
    now = timezone.now()
    schedule, _ = RevisionSchedule.objects.get_or_create(
        student=user, question=question,
        defaults={'next_revision': now, 'times_revised': 0},
    )
    if was_correct:
        schedule.times_revised += 1
        if schedule.times_revised == 1:
            schedule.interval_days = 1
        elif schedule.times_revised == 2:
            schedule.interval_days = 3
        else:
            schedule.interval_days = max(1, round(schedule.interval_days * schedule.ease_factor))
        schedule.ease_factor = min(3.0, schedule.ease_factor + 0.1)
        schedule.last_result = 'correct'
    else:
        schedule.interval_days = 1
        schedule.ease_factor = max(1.3, schedule.ease_factor - 0.2)
        schedule.last_result = 'incorrect'
    schedule.last_revised = now
    schedule.next_revision = now + timedelta(days=schedule.interval_days)
    schedule.save()
    return schedule
