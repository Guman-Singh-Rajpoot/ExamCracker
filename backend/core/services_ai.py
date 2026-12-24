"""AI Question Generation Agent supporting OpenAI, Gemini, and Groq."""
import hashlib
import json
import logging
import os
import urllib.error
import urllib.request

from django.conf import settings
from django.utils import timezone

from .models import (
    DifficultyLevel,
    Question,
    QuestionExplanation,
    QuestionGenerationJob,
    QuestionOption,
    QuestionType,
)

logger = logging.getLogger(__name__)

DEFAULT_MODELS = {
    "openai": "gpt-4o-mini",
    "groq": "llama-3.3-70b-versatile",
    "gemini": "gemini-2.0-flash",
}


def get_ai_config(provider_override=None):
    provider = (provider_override or os.environ.get("AI_PROVIDER") or "openai").strip().lower()
    api_key = (
        os.environ.get("AI_API_KEY")
        or (os.environ.get("GROQ_API_KEY") if provider == "groq" else "")
        or (os.environ.get("GEMINI_API_KEY") if provider == "gemini" else "")
        or getattr(settings, "OPENAI_API_KEY", "")
    ).strip()
    model = (os.environ.get("AI_MODEL") or DEFAULT_MODELS.get(provider, "gpt-4o-mini")).strip()
    return provider, api_key, model


def _build_prompt(job: QuestionGenerationJob) -> str:
    subj = job.subject.name if job.subject else "General Studies"
    topic = job.topic.name if job.topic else subj
    qtype = "multiple correct answers" if job.question_type == "multiple_choice" else "single correct answer"
    return (
        f"Generate {job.requested_count} original competitive-exam practice MCQs for {job.examination.name}.\n"
        f"Subject: {subj}. Topic: {topic}. Difficulty: {job.difficulty}. Type: {qtype}. Language: {job.language}.\n"
        "Rules:\n"
        "- Do NOT claim these are official previous-year questions.\n"
        "- Do NOT invent source URLs.\n"
        "- Return ONLY a JSON object: {\"questions\": [{\"question_text\": str, \"options\": [str, str, str, str], "
        "\"correct_indices\": [int], \"explanation\": str}]}.\n"
    )


def _call_provider(provider: str, api_key: str, model: str, prompt: str) -> str:
    if not api_key:
        raise ValueError(f"AI API key is not configured for provider '{provider}'.")

    if provider in ("openai", "groq"):
        url = (
            "https://api.groq.com/openai/v1/chat/completions"
            if provider == "groq"
            else "https://api.openai.com/v1/chat/completions"
        )
        payload = {
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "response_format": {"type": "json_object"},
            "temperature": 0.4,
        }
        headers = {"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"}
    elif provider == "gemini":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0.4},
        }
        headers = {"Content-Type": "application/json"}
    else:
        raise ValueError(f"Unsupported AI provider: {provider}")

    req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="ignore")[:300]
        raise RuntimeError(f"AI provider HTTP {exc.code}: {body}") from exc
    except Exception as exc:
        raise RuntimeError(f"AI provider request failed: {exc}") from exc

    if provider == "gemini":
        return data["candidates"][0]["content"]["parts"][0]["text"]
    return data["choices"][0]["message"]["content"]


def run_generation_job(job_id: int) -> QuestionGenerationJob:
    job = QuestionGenerationJob.objects.select_related("examination", "subject", "topic").get(id=job_id)
    provider, api_key, model = get_ai_config(job.provider)
    job.provider = provider
    job.model_name = model
    job.status = "processing"
    job.save(update_fields=["provider", "model_name", "status", "updated_at"])

    try:
        raw_text = _call_provider(provider, api_key, model, _build_prompt(job))
        parsed = json.loads(raw_text)
        items = parsed.get("questions") if isinstance(parsed, dict) else parsed
        if not isinstance(items, list):
            raise ValueError("AI response JSON must contain a 'questions' list.")

        qtype_obj, _ = QuestionType.objects.get_or_create(
            code=job.question_type,
            defaults={
                "name": "Multiple Choice" if job.question_type == "multiple_choice" else "Single Choice",
                "supports_multiple_answers": job.question_type == "multiple_choice",
            },
        )
        diff_obj, _ = DifficultyLevel.objects.get_or_create(name=job.difficulty, defaults={"order": 2})

        saved = 0
        for item in items[: job.requested_count]:
            q_text = (item.get("question_text") or "").strip()
            options = item.get("options") or []
            correct_indices = set(item.get("correct_indices") or [])
            explanation = (item.get("explanation") or "").strip()
            if not q_text or len(options) < 4 or not correct_indices:
                continue

            c_hash = hashlib.sha256(q_text.lower().encode("utf-8")).hexdigest()
            if Question.objects.filter(content_hash=c_hash).exists():
                continue

            q = Question.objects.create(
                question_text=q_text,
                question_type=qtype_obj,
                difficulty=diff_obj,
                status="draft",
                source_type="ai_generated",
                language=job.language,
                content_hash=c_hash,
                ai_generated_at=timezone.now(),
                source=f"AI-generated practice question ({provider}/{model}) – not an official previous-year question.",
                created_by=job.created_by,
            )
            q.examinations.add(job.examination)
            if job.subject:
                q.subjects.add(job.subject)
            if job.topic:
                q.topics.add(job.topic)

            for idx, opt_text in enumerate(options[:6]):
                QuestionOption.objects.create(
                    question=q,
                    option_text=str(opt_text).strip(),
                    order=idx + 1,
                    is_correct=(idx in correct_indices),
                )
            if explanation:
                QuestionExplanation.objects.create(question=q, explanation_text=explanation)
            saved += 1

        job.generated_count = saved
        job.status = "awaiting_review" if saved > 0 else "completed"
        job.save(update_fields=["generated_count", "status", "updated_at"])
    except Exception as exc:
        logger.exception("AI generation job %s failed", job.id)
        job.status = "failed"
        job.error_message = str(exc)[:1000]
        job.save(update_fields=["status", "error_message", "updated_at"])
    return job
