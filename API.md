# ExamCracker API Reference

Base URL: `/api` (dev: proxied by Vite at `http://localhost:5173/api`; direct: `http://127.0.0.1:8000/api`)
Auth: `Authorization: Bearer <access_token>` for all endpoints except `auth/login` and `auth/register`.
List endpoints are paginated (`page`, 20/page): `{count, next, previous, results: [...]}`.
Error format: `{"detail": "message"}` with 4xx/5xx status.

## Auth

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register/` | `{username, email, password, first_name?, last_name?, language?, target_exam_id?}` | Creates student + StudentProfile. 201. |
| POST | `/auth/login/` | `{username, password}` | `{access, refresh, user}` |
| POST | `/auth/refresh/` | `{refresh}` | `{access, refresh}` |
| GET/PATCH | `/auth/profile/` | partial user fields | current user |
| PATCH | `/auth/profile/student/` | `{target_exam_id?, daily_practice_target?, state?, ...}` | student profile fields |

## Taxonomy (GET; write = admin)

| Method | Path | Query params |
|---|---|---|
| GET/POST/PATCH/DELETE | `/examinations/` | `?category=ssc|banking|civil_services|railways|defence|teaching|police|other`, `?search=` |
| GET/POST/PATCH/DELETE | `/subjects/` | `?examination=<id>` |
| GET/POST/PATCH/DELETE | `/topics/` | `?subject=<id>`, `?search=` |
| GET/POST/PATCH/DELETE | `/subtopics/` | `?topic=<id>` |
| GET | `/question-types/` `/difficulty-levels/` | |

## Question bank

GET `/questions/` — students see `status=published` only; admins see all (+`?status=draft|under_review|published|archived`).
Filters: `examination`, `subject`, `topic`, `subtopic` (ids), `difficulty` (name), `type` (code), `language=hi`, `date_from`, `date_to` (current-affairs event_date range), `current_affair`, `pyq=true`, `year`, `search`.

Student list/retrieve serialize options **without** `is_correct`. Admin detail includes correctness + explanations.

| Method | Path | Notes |
|---|---|---|
| GET | `/questions/` | paginated list |
| POST | `/questions/` | admin create |
| GET | `/questions/{id}/` | review (admin) / practice-safe (student) |
| PUT/PATCH/DELETE | `/questions/{id}/` | admin |
| GET | `/questions/practice_pool/` | `?count=10..100` random published sample, **or** `?ids=1,2,3` explicit set; options carry no correctness flags |
| POST | `/question-reports/` | any user: `{question, reason, details?}` |
| GET/PATCH | `/question-reports/` | admin: list/resolve (`status=resolved`, `resolution_notes`) |

### Question create/update payload (admin)

```json
{
  "question_text": "...", "question_text_hi": "...",
  "question_type_id": 1, "difficulty_id": 2,
  "examination_ids": [1, 5], "subject_ids": [1, 8], "topic_ids": [3],
  "year": 2023, "is_pyq": true, "source": "UPSC CSE Prelims 2023, held 28 May 2023",
  "status": "under_review",
  "options": [
    {"option_text": "...", "is_correct": true, "order": 1},
    {"option_text": "...", "is_correct": false, "order": 2}
  ],
  "explanation": {"content": "why", "background": "current affairs context"}
}
```

## Practice

POST `/practice/submit/`

```json
{"answers": [{"question": 12, "selected_options": [101], "time_spent_seconds": 25, "is_marked_for_review": false}]}
```

→ `{total_marks, correct, incorrect, unattempted, streak, results: [{question (full review incl. explanations), selected_option_ids, is_correct, marks_obtained}]}`

## Current affairs

| Method | Path | Notes |
|---|---|---|
| GET | `/current-affairs/?date=YYYY-MM-DD` | one day |
| GET | `/current-affairs/?date_from=...&date_to=...` | range |
| GET | `/current-affairs/?month=YYYY-MM` | month practice sets |
| GET | `/current-affairs/?topic=<id>&search=...` | |
| GET | `/current-affairs/today/` | today only |
| GET | `/current-affairs/archive/` | `[{date, count}]` for the archive calendar |
| POST/PATCH/DELETE | `/current-affairs/` | admin CMS (fields: title/summary/content + `_hi` variants, event_date, publication_date, source, source_url, exam_relevance, verification_status, is_published) |

## Mock tests & attempts

| Method | Path | Notes |
|---|---|---|
| GET | `/mock-tests/` | `?examination=<id>`, `?subject=<id>` |
| POST/PATCH/DELETE | `/mock-tests/` | admin |
| POST | `/mock-tests/{id}/start/` | creates or resumes in-progress attempt → attempt payload with questions (no correctness flags) + `saved_answers` |
| GET | `/test-attempts/` | my attempts, `?mock_test=<id>` |
| GET | `/test-attempts/{id}/detail_full/` | in-progress: current state + deadline; finished: full review incl. options + explanations + subject/topic breakdown |
| POST | `/test-attempts/{id}/submit/` | `{answers: [{question, selected_options, time_spent_seconds, is_marked_for_review}], time_spent_seconds}` → auto-marks `expired` past deadline; returns `{obtained_marks, total_marks, correct_answers, incorrect_answers, unattempted, accuracy, subject_wise, topic_wise, rank, percentile, passed}` |

`rank`/`percentile` are `null` unless ≥5 completed attempts exist for that mock test. Other users' attempts 404.

## Dashboard & revision

| Method | Path | Notes |
|---|---|---|
| GET | `/dashboard/summary/` | totals, accuracy, streaks (current/longest), 14-day activity, today-answered vs target, strong/weak topics (≥5 attempts), recent 5 results, bookmarks/revision-due counts, recommended tests |
| GET | `/revision/incorrect/` | incorrect notebook (latest wrong per question) |
| GET | `/revision/bookmarks/` | bookmarked questions (full review payload) |
| POST | `/revision/toggle-bookmark/` | `{question}` → `{bookmarked: bool}` |
| GET | `/revision/queue/` | questions due now (SM-2) |

## Admin

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/stats/` | students, questions by status, open reports, answers today |
| GET | `/admin/users/` | latest 100 students + answer counts |
| GET | `/admin/activity/` | latest 100 AdminActivity rows |
| POST | `/admin/questions/{id}/set-status/` | `{status: draft|under_review|published|archived}`; transitions enforced |
| POST | `/admin/questions/import-csv/` | multipart `file=@questions.csv`. Imported as `under_review`. |

### CSV import columns

`question_text, question_text_hi, question_type` (code: `single_correct|multiple_correct|true_false|assertion_reason|statement_based|fill_blank|match_following`), `difficulty` (Easy|Medium|Hard), `year, is_pyq (true/false), topics` (semicolon-separated names), `subjects` (semicolon-separated names), `examination_codes` (semicolon-separated codes, e.g. `UPSC;SSC-CGL`), `explanation`, `option1 … option6`, `correct` (comma-separated option numbers, e.g. `1` or `1,3`).

utf-8-sig CSV; rows failing validation are skipped and reported: `{created: N, errors: [{row, error}]}`.

Sample rows (development only, clearly labelled):

```csv
question_text,question_type,difficulty,topics,subjects,examination_codes,option1,option2,option3,option4,correct,explanation
"[SAMPLE] Capital of India?",single_correct,Easy,Miscellaneous Static GK,Static General Knowledge,UPSC,Mumbai,New Delhi,Kolkata,Chennai,2,Seat of Union government.
```

## Question types & marking (seeded)

| code | multiple | correct | negative | partial | partial/option |
|---|---|---|---|---|---|
| single_correct | no | 1 | 0.25 | off | — |
| multiple_correct | yes | 2 | 0.5 | on | 0.5 |
| true_false | no | 1 | 0 | off | — |
| assertion_reason | no | 1 | 0.25 | off | — |
| statement_based | no | 1 | 0.25 | off | — |
| fill_blank | no | 1 | 0.25 | off | — |
| match_following | no | 1 | 0.25 | off | — |

Edit these in the Django admin (`/admin/core/questiontype/`) or via `question-types` API to implement UPSC (2/−0.66) or other schemes.

## Health

`GET /health/` → `{status: "ok"}` (unauthenticated).
