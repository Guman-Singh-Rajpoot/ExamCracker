# Architecture — ExamCracker

## Stack

| Layer | Technology | Notes |
|---|---|---|
| Frontend | React 19, Vite, Tailwind CSS v4, React Router 7, Recharts | SPA; class-based dark mode; dev proxy for `/api` |
| Backend | Django 5, Django REST Framework, SimpleJWT | Single `core` app (consolidated), env-based settings |
| DB | SQLite (dev) / PostgreSQL 16 (prod via `DATABASE_URL`) | WhiteNoise for static files |
| Auth | JWT access/refresh in localStorage; role claim via `is_admin_role` | 60-min access, 7-day refresh, rotating |
| Deploy | Docker + nginx (frontend), gunicorn (backend), docker-compose | see `docker-compose.yml` |

## Data model (core/models.py)

```
User (AbstractUser, role: student|admin, language en|hi)
StudentProfile 1—1 User                  streaks, daily target, target exam
Examination                              M2M with Subject; 24 seeded exams
Subject    M2M Examination               ordered
Topic      N—1 Subject                   the 20 current-affairs categories map to topics here
Subtopic   N—1 Topic
QuestionType                             code, supports_multiple_answers, correct_marks,
                                         negative_marks, partial_marking, partial_marks_per_option
DifficultyLevel                          Easy / Medium / Hard
Question                                 bilingual text (question_text(_hi)),
                                         FK type/difficulty, M2M exams/subjects/topics/subtopics,
                                         FK CurrentAffair?, is_pyq, year, status (draft|under_review|published|archived),
                                         is_sample, source/source_url, image
QuestionOption  N—1 Question             bilingual text, is_correct, per-option explanation, order
QuestionExplanation 1—1 Question         bilingual content + background (current affairs context)
CurrentAffair                            bilingual title/summary/content, event_date, publication_date,
                                         source + source_url, exam_relevance, verification_status,
                                         M2M topics, is_sample
MockTest                                 FK examination?/subject?, explicit M2M questions (optional),
                                         total_questions, time_limit_minutes, passing_marks
TestAttempt     N—1 MockTest, N—1 User   status in_progress|submitted|expired; immutable history kept
StudentAnswer   N—1 TestAttempt?         attempt=NULL for practice mode; rows pre-created at attempt start
                M2M QuestionOption
Bookmark        u+q unique
RevisionSchedule u+q unique               SM-2: ease_factor, interval_days, next_revision
UserProgress    u+subject+topic           attempts, correct, accuracy
QuestionReport  u+q                       open|resolved|rejected
AdminActivity                             audit log of admin actions (import, status changes…)
```

Key invariants:

- **Attempts and answers are never deleted.** All grading history stays queryable for analytics.
- **Practice answers reuse `StudentAnswer` with `attempt=NULL`** — one code path for grading, progress updates and the incorrect notebook.
- **`TestAttempt` pre-creates `StudentAnswer` rows at start** so unattempted questions survive with correct unattempted counting, and so a mock test's question list is fixed at attempt time.
- **Multiple correct answers** are stored as `QuestionOption.is_correct` (many flags), not a single FK — matching the many-to-many answer format in the spec.
- **`is_sample=True`** marks development seed content; the UI badges it. Real PYQs have `is_pyq=True` + `year`.

## Grading engine (`core/grading.py`)

```
unanswered                      → 0.0
single-correct exact match      → +correct_marks else −negative_marks
multiple-correct exact set      → +correct_marks else
    partial_marking enabled     → +partial_marks_per_option per right option
                                  −negative_marks per wrong selected option (may go negative)
    partial_marking disabled    → −negative_marks
```

Max marks per question comes from its `QuestionType` row, so UPSC-style (2 marks, −0.66) or SSC-style (1, −0.25) configurations are data, not code.

## Request flows

**Practice session**: client fetches `GET /api/questions/practice_pool/?count=20&examination=3` (options serialized without `is_correct`) → user answers → `POST /api/practice/submit/` → server grades each answer, writes `StudentAnswer`, updates `UserProgress` (per subject/topic), calls SM-2 update per answered question, updates streak, returns review payload including explanations and per-option "why wrong" texts.

**Mock test**: `POST /api/mock-tests/{id}/start/` creates (or resumes) an in-progress `TestAttempt` + `StudentAnswer` per question (explicit list or random pool filtered by exam/subject). Client runs its own countdown (server also stores `start_time` + limit, and auto-finalizes with `status=expired` if submitted past the deadline). `POST /api/test-attempts/{id}/submit/` grades; response includes totals, subject/topic breakdown, rank & percentile (only when ≥5 attempts exist on that test).

**Revision**: every answered question updates its `RevisionSchedule` (correct → interval grows by SM-2; incorrect → interval resets to 1 day, ease drops). `GET /api/revision/queue/` returns due items; "Practice due now" calls practice_pool with explicit `ids=`.

**Admin publish flow**: draft → under_review → published/archived, enforced by `VALID_TRANSITIONS` in `core/views/admin.py`. Every transition writes `AdminActivity`. CSV import creates rows as `under_review` unconditionally — **nothing is published without human review**.

## Security

- DRF `IsAuthenticated` default; admin endpoints behind `IsAdminRole` (role=='admin' or staff/superuser) — regular students get 403.
- Ownership checks on attempts (queryset filters by `request.user`) — object-level 404 for others' data.
- JWT with rotating refresh tokens; `ROTATE_REFRESH_TOKENS` on.
- Uploaded images via `ImageField` → `MEDIA_ROOT`; user content rendered as React text nodes (auto-escaped) — no raw HTML injection sink.
- Rate throttling (`anon 60/min`, `user 600/min`) and HTTPS/HSTS/secure cookies when `DEBUG=false`.
- Secrets via environment only; `.env` git-ignored; `DEBUG=false` hard-requires `SECRET_KEY`.
- SQL injection avoided via ORM parameterization; search filters use `icontains` (parameterized).
- `source_url` on current affairs keeps every fact traceable to its publication.

## AI architecture hook (not implemented by default)

Contract for a future LLM integration (OpenAI-compatible):

```
AI-generate candidate questions/articles → stored with status='under_review', is_sample=False,
source='<model-id> (unverified)', verification_status='unverified'
→ human admin reviews in /admin → publishes or rejects → AdminActivity logs the decision.
```

The admin UI already has the review queue this workflow needs; `AI_FEATURES_ENABLED` + `OPENAI_API_KEY` are the feature gate. **The system must never auto-publish AI content** — this is a hard constraint, reflected in the publish-state machine.

## What is deliberately synchronous

Scheduled quiz publishing / weekly digests would use Celery + Redis in production (two queue-backed periodic tasks calling `core.services`). The code paths they would call exist and are pure functions; only the scheduler wiring is omitted so the dev setup stays zero-dependency.

## Known limitations / debt

- SQLite dev DB is file-based and not for production concurrency.
- Percentile/rank needs attempt volume; returns `null` below 5 attempts.
- Hindi UI covers nav/chrome; admin strings remain English (backend field-level bilingual support is complete).
- No email verification flow yet (`is_verified` flag exists).
- Frontend has no component test suite (backend API integration tests instead).
