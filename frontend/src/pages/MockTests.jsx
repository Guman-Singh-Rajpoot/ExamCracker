import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { endpoints } from "../api/client";
import QuestionRunner from "../components/QuestionRunner";
import { ErrorState, EmptyHint } from "./Dashboard";
import { Button, Card, Badge, StatCard, LoadingSpinner } from "../components/ui";
import { Icon } from "../components/Icon";

export default function MockTests() {
  const { testId, attemptId } = useParams();
  if (testId && attemptId) return <MockTestResult attemptId={attemptId} />;
  if (testId) return <MockTestSession testId={testId} />;
  return <MockTestList />;
}

function MockTestList() {
  const [tests, setTests] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    endpoints.mockTests("?page_size=100")
      .then((d) => {
        setTests(d.results ?? d);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, []);

  if (loading) return (
    <div className="max-w-5xl mx-auto py-10 flex items-center justify-center">
      <LoadingSpinner text="Loading mock tests..." />
    </div>
  );
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
          Mock Tests
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Full-length timed simulation. Negative marking applies. Auto-submits when the timer ends.
        </p>
      </div>
      {tests.length === 0 && (
        <Card className="p-12 text-center">
          <EmptyHint icon="mock" text="No mock tests published yet." />
        </Card>
      )}
      {tests.length > 0 && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {tests.map((t) => (
            <div key={t.id} className="card p-6 flex flex-col hover:border-primary-200 dark:hover:border-primary-900/50 hover:shadow-md transition-all group">
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide mb-3">
                <Badge variant="neutral" className="text-[10px]">{t.examination_name || "General"}</Badge>
                {t.is_sample && <Badge variant="warning" className="text-[10px]">Sample</Badge>}
              </div>
              <h2 className="font-bold text-lg leading-snug text-slate-800 dark:text-slate-100 mb-2 group-hover:text-primary-700 dark:group-hover:text-primary-400 transition-colors">
                {t.title}
              </h2>
              {t.description && <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 line-clamp-2">{t.description}</p>}
              <div className="flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400 mb-6">
                <span>{t.total_questions} questions</span>
                <span>&middot;</span>
                <span>{t.time_limit_minutes} minutes</span>
                <span>&middot;</span>
                <span>Passing {t.passing_marks} marks</span>
                {t.best_score != null && (
                  <>
                    <span>&middot;</span>
                    <span className="text-success-600 dark:text-success-400 font-semibold">Best: {Number(t.best_score).toFixed(1)}</span>
                  </>
                )}
              </div>
              {t.instructions && (
                <p className="text-[11px] text-slate-400 mb-6 border-t border-slate-100 dark:border-slate-800/60 pt-3 line-clamp-2">
                  {t.instructions}
                </p>
              )}
              <Button variant="primary" className="w-full py-3 mt-auto" onClick={() => navigate(`/mock-tests/${t.id}`)}>
                Attempt Mock Test
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MockTestSession({ testId }) {
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    endpoints.startMockTest(testId).then(setSession).catch((e) => setError(e.message));
  }, [testId]);

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!session) return (
    <div className="max-w-lg mx-auto py-10 flex items-center justify-center">
      <LoadingSpinner text="Starting test..." />
    </div>
  );

  const questions = session.questions;
  const timeLimit = session.time_limit_minutes;

  const handleSubmit = async ({ answers, time_spent_seconds }) => {
    const result = await endpoints.submitAttempt(session.id, {
      answers,
      time_spent_seconds,
    });
    const full = await endpoints.attemptFull(session.id);
    return { ...result, results: full.answers };
  };

  return (
    <div className="max-w-6xl mx-auto px-4">
      <QuestionRunner
        questions={questions}
        title={session.mock_test_title}
        timeLimitMinutes={timeLimit}
        onSubmit={handleSubmit}
        onExit={() => navigate("/mock-tests")}
      />
    </div>
  );
}

function MockTestResult({ attemptId }) {
  const [attempt, setAttempt] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    endpoints.attemptFull(attemptId).then(setAttempt).catch((e) => setError(e.message));
  }, [attemptId]);

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!attempt) return (
    <div className="max-w-lg mx-auto py-10 flex items-center justify-center">
      <LoadingSpinner text="Loading results..." />
    </div>
  );

  const subjects = attempt.subject_wise || {};
  const passed = attempt.status === "expired" ? null : (attempt.accuracy || 0) >= (attempt.mock_test?.passing_marks ? (attempt.mock_test.passing_marks / attempt.total_marks) * 100 : 50);
  const timeTaken = Math.round((attempt.time_spent_seconds || 0) / 60);

  const difficulties = [];
  (attempt.answers || []).forEach((r) => {
    const d = r.question?.difficulty?.name;
    if (d) {
      if (!difficulties.some((x) => x.name === d)) difficulties.push({ name: d, correct: 0, incorrect: 0, unattempted: 0 });
      const row = difficulties.find((x) => x.name === d);
      if (r.is_correct) row.correct += 1;
      else if (r.is_answered) row.incorrect += 1;
      else row.unattempted += 1;
    }
  });

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card className="p-8 sm:p-10 text-center">
        <div className={`w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-4 ${passed === false ? "bg-error-50 text-error-600" : "bg-success-100 text-success-600"}`}>
          <Icon name={passed === false ? "x" : "check"} className="w-8 h-8" strokeWidth={2.5} />
        </div>
        <h2 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 mb-1">
          {attempt.status === "expired" ? "Test Auto-Submitted" : "Test Submitted"}
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
          {attempt.mock_test_title} &middot;
          {attempt.status === "expired" ? " Auto-submitted (time expired)" : " Submitted"}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <StatCard label="Marks" value={`${Number(attempt.obtained_marks).toFixed(1)} / ${attempt.total_marks}`} icon="dashboard" tone="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200" />
          <StatCard label="Correct" value={attempt.correct_answers ?? 0} icon="check" tone="text-success-600 bg-success-50 dark:bg-success-900/20" />
          <StatCard label="Incorrect" value={attempt.incorrect_answers ?? 0} icon="x" tone="text-error-600 bg-error-50 dark:bg-error-900/20" />
          <StatCard label="Accuracy" value={`${attempt.accuracy ?? 0}%`} icon="performance" tone="text-primary-600 bg-primary-50 dark:bg-primary-900/20" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6">
          <StatCard label="Unattempted" value={attempt.unattempted ?? 0} icon="dashboard" tone="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200" />
          <StatCard label="Time spent" value={`${timeTaken} min`} icon="dashboard" tone="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200" />
          <StatCard label="Passing marks" value={attempt.mock_test?.passing_marks ?? 0} icon="dashboard" tone="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200" />
        </div>
        {passed !== undefined && (
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-bold mb-6">
            {passed ? (
              <span className="bg-success-100 text-success-700">PASSED</span>
            ) : (
              <span className="bg-error-100 text-error-700">NOT PASSED</span>
            )}
          </div>
        )}
        {attempt.rank != null && (
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
            Rank <strong>#{attempt.rank}</strong> &middot; Percentile <strong>{attempt.percentile}%</strong> ({attempt.total_attempts_on_test} attempts)
          </p>
        )}
        <div className="flex gap-3 justify-center">
          <Link to="/mock-tests" className="btn-ghost flex items-center gap-2 px-4 py-2.5">
            More Mock Tests <Icon name="chevronRight" className="w-4 h-4" />
          </Link>
          <Link to="/performance" className="btn-secondary flex items-center gap-2 px-4 py-2.5">
            View Performance
          </Link>
        </div>
      </Card>

      {Object.keys(subjects).length > 0 && (
        <Card className="p-6">
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-4">
            Subject-wise Performance
          </h2>
          <div className="space-y-3">
            {Object.entries(subjects).map(([name, s]) => {
              const total = s.correct + s.incorrect + s.unattempted;
              const pct = total ? Math.round((s.correct / total) * 100) : 0;
              return (
                <div key={name}>
                  <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                    <span className="truncate text-slate-600 dark:text-slate-300">{name}</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">{s.correct}/{total} &middot; {pct}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-primary-600 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {difficulties.length > 0 && (
        <Card className="p-6">
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-4">
            Difficulty-wise Performance
          </h2>
          <div className="space-y-3">
            {difficulties.map((d) => (
              <div key={d.name} className="flex items-center justify-between text-sm">
                <span className="font-semibold text-slate-700 dark:text-slate-200">{d.name}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {d.correct} correct · {d.incorrect} incorrect · {d.unattempted} unattempted
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="space-y-3">
        <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-3">
          Answer Review
        </h2>
        {(attempt.answers || []).map((r, i) => {
          const q = r.question;
          const selected = r.selected_option_ids || [];
          return (
            <div key={q.id} className="card p-5">
              <div className="flex items-center gap-2 mb-3 text-[11px] font-semibold">
                <span className="text-slate-400">Q{i + 1}</span>
                <span className={`px-2 py-0.5 rounded-full ${r.is_correct ? "bg-success-100 text-success-700" : r.is_answered ? "bg-error-100 text-error-700" : "bg-slate-100 text-slate-500"}`}>
                  {r.is_correct ? "Correct" : r.is_answered ? "Incorrect" : "Unattempted"} &middot; {r.marks_obtained > 0 ? "+" : ""}{Number(r.marks_obtained).toFixed(2)} marks
                </span>
              </div>
              <p className="font-semibold leading-snug text-slate-800 dark:text-slate-100 mb-3">{q.question_text}</p>
              <div className="mt-2 space-y-1.5">
                {q.options.map((opt) => {
                  const isSel = selected.includes(opt.id);
                  const isCorrect = opt.is_correct;
                  let cls = "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800";
                  if (isCorrect) cls = "border-success-500 bg-success-50 dark:bg-success-900/30";
                  else if (isSel) cls = "border-error-500 bg-error-50 dark:bg-error-900/30";
                  return (
                    <div key={opt.id} className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${cls}`}>
                      {isCorrect ? (
                        <Icon name="check" className="w-4 h-4 mt-0.5 text-success-600" />
                      ) : isSel ? (
                        <Icon name="x" className="w-4 h-4 mt-0.5 text-error-500" />
                      ) : (
                        <span className="w-4" />
                      )}
                      <span className="leading-snug">
                        {opt.option_text}
                        {opt.explanation && (
                          <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">{opt.explanation}</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
              {q.explanation && (
                <div className="mt-4 rounded-xl bg-primary-50 dark:bg-primary-900/20 border border-primary-100 dark:border-primary-900 p-3 text-sm">
                  <div className="font-bold text-primary-800 dark:text-primary-300 text-[10px] uppercase tracking-wide mb-1">Explanation</div>
                  <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{q.explanation.content}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}