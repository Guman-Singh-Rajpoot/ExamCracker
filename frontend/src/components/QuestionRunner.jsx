import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./Icon";
import { useLang } from "../context/ThemeContext";
import { endpoints } from "../api/client";
import { Modal } from "./ui/Modal";
import { useToast } from "./ui/Toast";

export default function QuestionRunner({ questions, timeLimitMinutes = null, onSubmit, onExit, title }) {
  const { pick } = useLang();
  const { push } = useToast();
  const [index, setIndex] = useState(0);
  const [selections, setSelections] = useState({});
  const [review, setReview] = useState({});
  const [marked, setMarked] = useState({});
  const [phase, setPhase] = useState("answering");
  const [result, setResult] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(timeLimitMinutes ? timeLimitMinutes * 60 : null);
  const timeSpent = useRef({});
  const questionStart = useRef(Date.now());
  const submittedRef = useRef(false);

  const question = questions[index];
  const isMulti = Boolean(question?.question_type?.supports_multiple_answers);

  const accumulateTime = () => {
    const now = Date.now();
    const delta = (now - questionStart.current) / 1000;
    const qid = question?.id;
    if (qid != null) timeSpent.current[qid] = (timeSpent.current[qid] || 0) + delta;
    questionStart.current = now;
  };

  useEffect(() => {
    questionStart.current = Date.now();
    return () => accumulateTime();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    if (secondsLeft == null || phase !== "answering") return;
    if (secondsLeft <= 0) {
      handleSubmit(true);
      return;
    }
    const t = setInterval(() => setSecondsLeft((s) => (s == null ? s : s - 1)), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, phase]);

  const toggleOption = (optionId) => {
    const qid = question.id;
    setSelections((prev) => {
      const current = prev[qid] || [];
      if (isMulti) {
        return {
          ...prev,
          [qid]: current.includes(optionId) ? current.filter((x) => x !== optionId) : [...current, optionId],
        };
      }
      return { ...prev, [qid]: current[0] === optionId ? [] : [optionId] };
    });
  };

  const toggleReviewMark = () => setReview((prev) => ({ ...prev, [question.id]: !prev[question.id] }));

  const toggleBookmark = async () => {
    const qid = question.id;
    try {
      const res = await endpoints.toggleBookmark(qid);
      setMarked((prev) => ({ ...prev, [qid]: res.bookmarked }));
    } catch {
      /* non-fatal */
    }
  };

  const answeredCount = useMemo(
    () => questions.filter((q) => (selections[q.id] || []).length > 0).length,
    [questions, selections],
  );

  const progress = questions.length ? Math.round((answeredCount / questions.length) * 100) : 0;
  const [showConfirm, setShowConfirm] = useState(false);

  const handleSubmit = async (auto = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    accumulateTime();
    setPhase("submitting");
    const answers = questions.map((q) => ({
      question: q.id,
      selected_options: selections[q.id] || [],
      is_marked_for_review: Boolean(review[q.id]),
      time_spent_seconds: Math.round(timeSpent.current[q.id] || 0),
    }));
    try {
      const res = await onSubmit({
        answers,
        time_spent_seconds: Math.round(Object.values(timeSpent.current).reduce((a, b) => a + b, 0)),
        auto_submitted: auto,
      });
      setResult(res);
      setPhase("done");
    } catch (err) {
      setPhase("answering");
      submittedRef.current = false;
      push(err.message || "Submission failed. Please try again.", "error");
    }
  };

  if (phase === "done" && result) {
    return <ResultView result={result} onExit={onExit} pick={pick} />;
  }

  const minutes = secondsLeft != null ? Math.floor(secondsLeft / 60) : null;
  const seconds = secondsLeft != null ? secondsLeft % 60 : null;
  const lowTime = secondsLeft != null && secondsLeft <= 60;

  const submit = () => setShowConfirm(true);

  const saveAndNext = () => {
    if (index < questions.length - 1) {
      setIndex((i) => Math.min(questions.length - 1, i + 1));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row gap-5">
        <div className="flex-1 card p-5 sm:p-7">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4 mb-4">
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide truncate">{title}</div>
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                Question {index + 1} of {questions.length}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {secondsLeft != null && (
                <div
                  className={`px-3 py-1.5 rounded-xl font-mono text-sm font-bold ${
                    lowTime
                      ? "bg-error-50 text-error-700 dark:bg-error-950/40 animate-pulse"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                  }`}
                >
                  {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
                </div>
              )}
              <button
                onClick={toggleBookmark}
                className={`p-2 rounded-xl border transition-all ${
                  marked[question?.id]
                    ? "border-amber-400 bg-amber-50 text-amber-600 dark:bg-amber-950/40"
                    : "border-slate-200 dark:border-slate-700 text-slate-400 hover:text-amber-500"
                }`}
                title="Bookmark"
                aria-label="Bookmark question"
              >
                <Icon name="bookmarks" className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="mb-5">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
              <span>Progress</span>
              <span className="font-bold text-slate-700 dark:text-slate-200">{answeredCount}/{questions.length} answered</span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-primary-600 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] mb-4">
            <span className="px-2 py-0.5 rounded-full bg-primary-50 dark:bg-primary-950 text-primary-800 dark:text-primary-300 font-semibold">{question?.question_type?.name}</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">{question?.difficulty?.name}</span>
            {isMulti && <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 font-semibold">Select all that apply</span>}
            {question?.is_pyq && <span className="px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 font-semibold">PYQ {question?.year || ""}</span>}
            {question?.is_sample && <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">SAMPLE</span>}
          </div>

          <p className="text-lg font-semibold leading-snug whitespace-pre-line">{pick(question?.question_text, question?.question_text_hi)}</p>

          <div className="mt-5 space-y-2" role={isMulti ? "group" : "radiogroup"} aria-label="Answer options">
            {question?.options?.map((opt) => {
              const selected = (selections[question.id] || []).includes(opt.id);
              return (
                <button
                  key={opt.id}
                  onClick={() => toggleOption(opt.id)}
                  className={`w-full text-left flex items-start gap-3 rounded-xl border px-4 py-3 transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${
                    selected
                      ? "border-primary-600 bg-primary-50 dark:bg-primary-950/50 dark:border-primary-500 ring-1 ring-primary-600 dark:ring-primary-500"
                      : "border-slate-200 dark:border-slate-700 hover:border-primary-400 dark:hover:border-primary-600 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  }`}
                  aria-pressed={selected}
                >
                  <span className={`mt-0.5 w-5 h-5 shrink-0 flex items-center justify-center ${isMulti ? "rounded-md" : "rounded-full"} border ${
                    selected ? "bg-primary-600 border-primary-600 text-white" : "border-slate-300 dark:border-slate-600"
                  }`}>
                    {selected && <Icon name="check" className="w-3.5 h-3.5" strokeWidth={3} />}
                  </span>
                  <span className="text-[15px] leading-snug">{pick(opt.option_text, opt.option_text_hi)}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between gap-2 flex-wrap">
            <button className="btn-ghost" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
              <Icon name="arrowLeft" className="w-4 h-4" /> Previous
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleReviewMark}
                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  review[question?.id]
                    ? "border-orange-400 bg-orange-50 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300"
                    : "border-slate-200 dark:border-slate-700 text-slate-500"
                }`}
              >
                {review[question?.id] ? "Marked for review" : "Mark for review"}
              </button>
              {index < questions.length - 1 ? (
                <>
                  <button className="btn-outline" onClick={saveAndNext}>Save &amp; Next</button>
                  <button className="btn-primary" onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}>Next <Icon name="chevronRight" className="w-4 h-4" /></button>
                </>
              ) : (
                <button className="btn-primary !bg-accent-600 hover:!bg-accent-500" onClick={submit} disabled={phase === "submitting"}>
                  {phase === "submitting" ? "Submitting" : "Submit Test"}
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="lg:w-72 shrink-0 card p-5 h-fit">
          <div className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-2">Question Palette</div>
          <div className="grid grid-cols-6 lg:grid-cols-5 gap-1.5">
            {questions.map((q, i) => {
              const isAnswered = (selections[q.id] || []).length > 0;
              const isReview = review[q.id];
              return (
                <button
                  key={q.id}
                  onClick={() => setIndex(i)}
                  className={`aspect-square rounded-lg text-xs font-bold border transition-all focus:outline-none focus-visible:ring-2 ${
                    i === index ? "ring-2 ring-primary-600 border-primary-600" : "border-transparent"
                  } ${isReview ? "bg-orange-400 text-white" : isAnswered ? "bg-emerald-600 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400"}`}
                  aria-label={`Question ${i + 1}${isAnswered ? " answered" : ""}${isReview ? " marked for review" : ""}`}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
          <div className="mt-3 space-y-1 text-[10px] text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-600 inline-block" /> Answered</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-orange-400 inline-block" /> Marked for review</div>
            <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-slate-300 dark:bg-slate-700 inline-block" /> Not answered</div>
          </div>
          <button className="btn-primary w-full mt-4 !bg-accent-600 hover:!bg-accent-500" onClick={submit} disabled={phase === "submitting"}>
            {phase === "submitting" ? "Submitting" : `Submit (${answeredCount}/${questions.length} answered)`}
          </button>
        </div>
      </div>

      <Modal open={showConfirm} onClose={() => setShowConfirm(false)} title="Submit test?">
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-2">
          You have answered <strong>{answeredCount}</strong> of <strong>{questions.length}</strong> questions.
        </p>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
          Unanswered questions receive 0 marks. This action cannot be undone.
        </p>
        <div className="flex gap-3 justify-end">
          <button className="btn-ghost" onClick={() => setShowConfirm(false)}>Keep practicing</button>
          <button className="btn-primary !bg-accent-600 hover:!bg-accent-500" onClick={() => { setShowConfirm(false); handleSubmit(false); }}>Submit test</button>
        </div>
      </Modal>
    </div>
  );
}

function ResultView({ result, onExit, pick }) {
  const passed = result.passed;
  const results = result.results || [];
  const marksDisplay = result.obtained_marks != null
    ? `${Number(result.obtained_marks).toFixed(2)}/${result.total_marks}`
    : `${Number(result.total_marks ?? 0).toFixed(2)}`;

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="card p-6 text-center">
        <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center ${result.accuracy != null && result.accuracy >= 50 ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600"}`}>
          <Icon name="check" className="w-8 h-8" strokeWidth={2.5} />
        </div>
        <h2 className="text-2xl font-extrabold mt-3">Test Submitted</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 text-center">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
            <div className="text-xl font-extrabold text-slate-800 dark:text-slate-100">{marksDisplay}</div>
            <div className="text-[10px] uppercase tracking-wide text-slate-500 mt-0.5">Marks</div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
            <div className="text-xl font-extrabold text-emerald-600">{result.correct ?? result.correct_answers ?? 0}</div>
            <div className="text-[10px] uppercase tracking-wide text-slate-500 mt-0.5">Correct</div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
            <div className="text-xl font-extrabold text-red-500">{result.incorrect ?? result.incorrect_answers ?? 0}</div>
            <div className="text-[10px] uppercase tracking-wide text-slate-500 mt-0.5">Incorrect</div>
          </div>
          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3">
            <div className="text-xl font-extrabold text-primary-600">{result.accuracy ?? 0}%</div>
            <div className="text-[10px] uppercase tracking-wide text-slate-500 mt-0.5">Accuracy</div>
          </div>
        </div>
        {passed !== undefined && (
          <div className={`mt-4 inline-block px-4 py-1.5 rounded-full text-sm font-bold ${passed ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{passed ? "PASSED" : "NOT PASSED"}</div>
        )}
        {result.rank != null && (
          <p className="text-sm text-slate-500 mt-3">Rank <strong>#{result.rank}</strong> Percentile <strong>{result.percentile}%</strong> ({result.total_attempts_on_test} attempts)</p>
        )}
        {result.streak != null && (
          <p className="text-sm text-orange-600 mt-2 font-semibold">Study streak: {result.streak} day{result.streak === 1 ? "" : "s"}</p>
        )}
        <button className="btn-primary mt-5" onClick={onExit}>Back to Dashboard</button>
      </div>

      {(result.subject_wise || result.topic_wise) && (
        <div className="card p-5">
          <h3 className="font-bold text-slate-700 dark:text-slate-200 mb-3">Subject-wise Performance</h3>
          <BreakdownTable data={result.subject_wise || {}} />
          {result.topic_wise && Object.keys(result.topic_wise).length > 0 && (
            <>
              <h3 className="font-bold text-slate-700 dark:text-slate-200 mt-4 mb-3">Topic-wise Performance</h3>
              <BreakdownTable data={result.topic_wise} />
            </>
          )}
        </div>
      )}

      {results.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-bold text-lg px-1">Answer Review</h3>
          {results.map((r, i) => {
            const q = r.question;
            const selected = r.selected_option_ids || [];
            return (
              <div key={q.id} className="card p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-2 text-[11px] font-semibold">
                  <span className="text-slate-400">Q{i + 1}</span>
                  <span className={`px-2 py-0.5 rounded-full ${r.is_correct ? "bg-emerald-100 text-emerald-700" : r.is_answered ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500"}`}>
                    {r.is_correct ? "Correct" : r.is_answered ? "Incorrect" : "Unattempted"} &middot; {r.marks_obtained > 0 ? "+" : ""}{Number(r.marks_obtained).toFixed(2)} marks
                  </span>
                </div>
                <p className="font-semibold leading-snug whitespace-pre-line">{pick(q.question_text, q.question_text_hi)}</p>
                <div className="mt-2 space-y-1.5">
                  {q.options.map((opt) => {
                    const isSel = selected.includes(opt.id);
                    const isCorrect = opt.is_correct;
                    let cls = "border-slate-200 dark:border-slate-700";
                    if (isCorrect) cls = "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40";
                    else if (isSel) cls = "border-red-400 bg-red-50 dark:bg-red-950/40";
                    return (
                      <div key={opt.id} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${cls}`}>
                        {isCorrect ? <Icon name="check" className="w-4 h-4 mt-0.5 text-emerald-600" /> : isSel ? <Icon name="x" className="w-4 h-4 mt-0.5 text-red-500" /> : <span className="w-4" />}
                        <span>{pick(opt.option_text, opt.option_text_hi)}{opt.explanation ? <span className="block text-xs text-slate-500 dark:text-slate-400 mt-0.5">{opt.explanation}</span> : null}</span>
                      </div>
                    );
                  })}
                </div>
                {q.explanation && (
                  <div className="mt-3 rounded-xl bg-primary-50 dark:bg-primary-950/40 border border-primary-100 dark:border-primary-900 p-3 text-sm">
                    <div className="font-bold text-primary-800 dark:text-primary-300 text-xs uppercase tracking-wide mb-1">Explanation</div>
                    <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line">{pick(q.explanation.content, q.explanation.content_hi)}</p>
                    {q.explanation.background && <p className="text-slate-500 dark:text-slate-400 mt-2 text-xs border-t border-primary-100 dark:border-primary-900 pt-2"><span className="font-semibold">Background: </span>{q.explanation.background}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BreakdownTable({ data }) {
  const entries = Object.entries(data);
  if (entries.length === 0) return <p className="text-sm text-slate-500">No breakdown available.</p>;
  return (
    <div className="space-y-2">
      {entries.map(([name, s]) => {
        const total = s.correct + s.incorrect + s.unattempted;
        const pct = total ? Math.round((s.correct / total) * 100) : 0;
        return (
          <div key={name}>
            <div className="flex items-center justify-between text-xs mb-1 gap-2">
              <span className="truncate text-slate-600 dark:text-slate-300">{name}</span>
              <span className="font-bold shrink-0 text-slate-500">{s.correct}/{total} {pct}%{s.marks > 0 ? "+" : ""}{s.marks}m</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div className="h-full bg-primary-600 rounded-full" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}