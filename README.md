# ExamCracker — Current Affairs & Competitive Exam Preparation Platform

A full-stack web application for Indian competitive examination aspirants: daily current affairs practice, topic-wise MCQs, multiple-correct-answer questions, timed mock tests, spaced-repetition revision and an admin CMS for content management.

> **Content integrity notice**: all bundled question content is **development sample data** (`is_sample=True`, clearly labelled in the UI). Sample current-affairs entries are placeholders titled `[SAMPLE]` and say "NOT REAL NEWS". Real content must enter via the admin CMS or CSV import with source attribution (PIB, RBI, ISRO, ministry sites, notifications, etc.). Nothing in this repository claims to be verified live current affairs.

## What works today

- Email/username + password auth with JWT (access/refresh), student & admin roles
- Exam-wise question bank (24 exams across civil services, SSC, banking, railways, defence, teaching, police) with subjects, topics, PYQ flag + year filters, draft → under-review → published → archived workflow
- Practice engine: single-correct, multiple-correct (partial marking), true/false, assertion-reason, statement-based, fill-in-the-blank, match-the-following — per-type configurable marking (negative + partial marks), bookmarks, mark-for-review, instant grading, full explanation after submit
- Daily current affairs: today view, date-wise archive, month-range practice sets of 10/20/30/50 questions, exam-relevance tags, source attribution
- Mock tests: timed full-length simulation, question palette, auto-submit on expiry, subject-wise & topic-wise breakdown, percentile/rank when ≥5 attempts exist
- Student dashboard: attempts, accuracy, streaks, 14-day activity chart, strong/weak topics, recent results, recommended tests; Performance page with trend chart and full attempt history
- Smart revision: incorrect-answer notebook, bookmark notebook, SM-2-style spaced repetition queue
- Admin panel: overview stats, question bank with publish/archive/delete, add-question form, CSV bulk import (→ under review), reported-question resolution, admin activity log, student list
- English/Hindi UI toggle, light/dark mode, mobile-first responsive layout (sidebar + bottom nav)

## Honest scope notes

- **AI features are architecture hooks, not fake implementations.** `AI_FEATURES_ENABLED`, `OPENAI_API_KEY` are read in settings; a documented provider interface and admin verification workflow exist as the design contract (see ARCHITECTURE.md). No AI generation is wired to an LLM by default, and any AI-generated question **must** pass admin review before publishing.
- **Not built**: payment/subscriptions, WhatsApp notifications, video content, OCR/PDF import of PDFs (CSV/Excel-ready pipeline exists).
- **Redis/Celery** are documented as the production task queue for scheduled quiz publishing; the codebase runs synchronously by default (fine for self-host/dev).
- Bilingual question content fields exist end-to-end (`*_hi`); full Hindi UI translation covers navigation and common chrome, not every admin string.

## Quick start (development)

Requirements: Python 3.12+, Node 20+.

```bash
# Backend (SQLite, zero external services)
cd backend
python -m venv .venv && .venv\Scripts\activate      # Windows
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_dev_data                     # dev-only sample data
python manage.py runserver                          # http://127.0.0.1:8000

# Frontend (new terminal)
cd frontend
npm install
npm run dev                                          # http://localhost:5173
```

The Vite dev server proxies `/api` and `/media` to `127.0.0.1:8000`, so no CORS setup is needed in development.

Development accounts (seed): student `demo_student / student123`, admin `admin / admin123`.

## Production (Docker)

```bash
docker compose up --build
# frontend http://localhost:8080  ·  backend http://localhost:8000  ·  postgres 16
```

Set real `SECRET_KEY`, `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, and `DATABASE_URL` first (see `backend/.env.example`). With `DEBUG=false` the app enforces SSL redirect, secure cookies, HSTS, sane content-type handling and API rate throttling.

## Tests

```bash
cd backend
python manage.py test          # 14 tests: grading engine, auth, practice, mock tests, current affairs, admin
cd frontend
npm run build && npm run lint
```

## Project layout

```
backend/        Django 5 + DRF API (config/, core/{models,serializers,views/,grading,services,management})
frontend/       React 19 + Vite + Tailwind v4 (src/{api,context,components,pages})
ARCHITECTURE.md data model, flows, security, design decisions
API.md          HTTP API reference
```

See **ARCHITECTURE.md** for the data model, request flows and design decisions, and **API.md** for the HTTP API reference.

## Content operations (adding real questions)

1. Admin logs in → `/admin` → **CSV Import** (columns documented in the app and API.md) or **Add Question**.
2. Imported/added questions land in `under_review`.
3. An admin reviews them in **Question Bank** and publishes.
4. A question should carry: source + source URL, exam relevance, topics, difficulty, PYQ year if applicable, and bilingual text where possible.
