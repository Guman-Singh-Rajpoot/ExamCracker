"""Services for fetching real knowledge questions (OpenTDB) and real current affairs (RSS)."""
import html
import logging
import urllib.request
import xml.etree.ElementTree as ET
from datetime import date, datetime
from email.utils import parsedate_to_datetime
import json

from django.db import transaction
from django.utils import timezone

from .models import (
    CurrentAffair,
    DifficultyLevel,
    Examination,
    Question,
    QuestionExplanation,
    QuestionOption,
    QuestionType,
    Subject,
    Topic,
)

logger = logging.getLogger(__name__)

OPENTDB_URL = "https://opentdb.com/api.php?amount={amount}&type=multiple"
RSS_FEEDS = [
    ("Google News India", "https://news.google.com/rss?hl=en-IN&gl=IN&ceid=IN:en"),
    ("BBC World News", "https://feeds.bbci.co.uk/news/world/rss.xml"),
]


def _fetch_url(url: str, timeout: int = 12) -> bytes:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "ExamCracker/1.0 (+https://github.com/Guman-Singh-Rajpoot/ExamCracker)"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def sync_opentdb_questions(amount: int = 20) -> int:
    """Fetch real multiple-choice knowledge questions from Open Trivia Database."""
    raw = _fetch_url(OPENTDB_URL.format(amount=amount))
    payload = json.loads(raw.decode("utf-8"))
    if payload.get("response_code") != 0:
        logger.warning("OpenTDB returned response_code=%s", payload.get("response_code"))
        return 0

    qtype, _ = QuestionType.objects.get_or_create(
        code="mcq", defaults={"name": "Multiple Choice (Single)"}
    )
    diff_map = {}
    for code, name, order in [("easy", "Easy", 1), ("medium", "Medium", 2), ("hard", "Hard", 3)]:
        diff_obj, _ = DifficultyLevel.objects.get_or_create(
            name=name, defaults={"order": order}
        )
        diff_map[code] = diff_obj

    default_exam = Examination.objects.first()
    created_count = 0

    for item in payload.get("results", []):
        q_text = html.unescape(item.get("question", "")).strip()
        if not q_text or Question.objects.filter(question_text=q_text).exists():
            continue

        category = html.unescape(item.get("category", "General Knowledge")).strip()
        diff_code = item.get("difficulty", "medium").lower()
        difficulty = diff_map.get(diff_code, diff_map["medium"])
        correct_ans = html.unescape(item.get("correct_answer", "")).strip()
        incorrect_ans = [html.unescape(a).strip() for a in item.get("incorrect_answers", [])]
        if not correct_ans or not incorrect_ans:
            continue

        with transaction.atomic():
            import hashlib
            subj_name = category[:100]
            subj_code = hashlib.md5(category.encode("utf-8")).hexdigest()[:12].upper()
            subject = Subject.objects.filter(name=subj_name).first()
            if not subject:
                subject, _ = Subject.objects.get_or_create(
                    code=subj_code,
                    defaults={"name": subj_name},
                )
            topic, _ = Topic.objects.get_or_create(
                name=category[:150],
                subject=subject,
            )

            question = Question.objects.create(
                question_text=q_text,
                question_type=qtype,
                difficulty=difficulty,
                status="published",
                source="Open Trivia Database (OpenTDB)",
                source_url="https://opentdb.com/",
                is_sample=False,
            )
            question.subjects.add(subject)
            question.topics.add(topic)
            if default_exam:
                question.examinations.add(default_exam)

            options = [(correct_ans, True)] + [(ans, False) for ans in incorrect_ans]
            # Deterministic rotation based on question hash so correct answer isn't always first
            shift = abs(hash(q_text)) % len(options)
            options = options[shift:] + options[:shift]

            for idx, (opt_text, is_corr) in enumerate(options, start=1):
                QuestionOption.objects.create(
                    question=question,
                    option_text=opt_text[:1000],
                    order=idx,
                    is_correct=is_corr,
                    explanation="Correct answer." if is_corr else "Incorrect option.",
                )

            QuestionExplanation.objects.create(
                question=question,
                content=f"The correct answer is **{correct_ans}** (Category: {category}).",
                background="Sourced live from Open Trivia Database (OpenTDB).",
            )
            created_count += 1

    return created_count


def sync_rss_current_affairs(limit_per_feed: int = 10) -> int:
    """Fetch real current affairs news items from public RSS feeds."""
    created_count = 0
    for source_name, feed_url in RSS_FEEDS:
        try:
            raw = _fetch_url(feed_url)
            root = ET.fromstring(raw)
        except Exception as exc:
            logger.warning("Failed to fetch RSS feed %s: %s", feed_url, exc)
            continue

        items = root.findall(".//item")[:limit_per_feed]
        for item in items:
            title_el = item.find("title")
            link_el = item.find("link")
            desc_el = item.find("description")
            pub_el = item.find("pubDate")

            title = html.unescape(title_el.text.strip()) if title_el is not None and title_el.text else ""
            if not title or CurrentAffair.objects.filter(title=title[:500]).exists():
                continue

            link = link_el.text.strip() if link_el is not None and link_el.text else ""
            summary = html.unescape(desc_el.text.strip()) if desc_el is not None and desc_el.text else ""
            event_dt = timezone.localdate()
            if pub_el is not None and pub_el.text:
                try:
                    event_dt = parsedate_to_datetime(pub_el.text.strip()).date()
                except Exception:
                    event_dt = timezone.localdate()

            CurrentAffair.objects.create(
                title=title[:500],
                summary=summary[:2000],
                content=summary[:4000],
                event_date=event_dt,
                publication_date=event_dt,
                source=source_name,
                source_url=link[:200],
                exam_relevance="UPSC, SSC, Banking, State PSC",
                is_published=True,
                verification_status="source_verified",
                is_sample=False,
            )
            created_count += 1

    return created_count
