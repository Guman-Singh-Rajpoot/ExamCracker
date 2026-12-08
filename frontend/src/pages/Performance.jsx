import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart,
  Bar,
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { endpoints } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { ErrorState, EmptyState, EmptyHint } from "./Dashboard";
import { Card, StatCard, LoadingSpinner } from "../components/ui";
import { Icon } from "../components/Icon";

export default function Performance() {
  const { user } = useAuth();
  const [summary, setSummary] = useState(null);
  const [attempts, setAttempts] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      endpoints.dashboardSummary().then(setSummary),
      endpoints.myAttempts("?page_size=100").then((d) =>
        setAttempts((d.results ?? d).filter((a) => a.status !== "in_progress")),
      ).catch(() => {}),
    ])
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="max-w-5xl mx-auto py-10 flex items-center justify-center">
      <LoadingSpinner text="Loading analytics..." />
    </div>
  );
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!summary) return <EmptyState icon="performance" title="No data available" description="Unable to load your performance summary." action={{ label: "Retry", to: "/performance" }} />;

  const trend = [...attempts]
    .reverse()
    .map((a, i) => ({
      name: `#${i + 1}`,
      accuracy: a.accuracy,
      marks: Number(a.obtained_marks),
    }));

  const subjectPerformance = Object.entries(
    attempts.reduce((acc, a) => {
      Object.entries(a.subject_wise || {}).forEach(([name, s]) => {
        if (!acc[name]) acc[name] = { correct: 0, incorrect: 0, unattempted: 0, subject: name };
        acc[name].correct += s.correct || 0;
        acc[name].incorrect += s.incorrect || 0;
        acc[name].unattempted += s.unattempted || 0;
      });
      return acc;
    }, {}),
  ).map(([name, s]) => ({ ...s, subject: name }));

  const weekly = summary.weekly_activity || [];

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">Performance Analytics</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Analytics across your practice and mock tests. Welcome back, {user?.first_name || user?.username}.</p>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Questions Attempted" value={summary.total_questions_attempted ?? 0} icon="practice" />
        <StatCard label="Tests Completed" value={summary.total_tests_completed ?? 0} icon="mock" />
        <StatCard label="Overall Accuracy" value={`${summary.overall_accuracy ?? 0}%`} icon="performance" tone="text-success-600 bg-success-50 dark:bg-success-900/20" />
        <StatCard label="Best Streak" value={`${summary.longest_streak ?? 0} day${summary.longest_streak === 1 ? "" : "s"}`} icon="fire" tone="text-warning-600 bg-warning-50 dark:bg-warning-900/20" />
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-5">Weekly Activity</h2>
          {weekly.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weekly} margin={{ top: 8, right: 4, left: -14, bottom: 8 }}>
                  <defs>
                    <linearGradient id="perfActivity" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => d.slice(8)} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ backgroundColor: "#ffffff", border: "none", fontSize: 12, borderRadius: 12 }} />
                  <Area type="monotone" dataKey="answered" stroke="#4f46e5" strokeWidth={2} fill="url(#perfActivity)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex flex-col items-center justify-center">
              <EmptyHint icon="performance" text="Complete some practice to see your weekly activity." action={{ label: "Practice now", to: "/practice" }} />
            </div>
          )}
        </Card>
        <Card className="p-6">
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-5">Accuracy Trend</h2>
          {trend.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center">
              <EmptyHint icon="mock" text="Complete a mock test to see your trend." action={{ label: "Attempt a mock test", to: "/mock-tests" }} />
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ left: -15 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#ffffff", border: "none", fontSize: 12, borderRadius: 12 }}
                    formatter={(v, k) => [k === "accuracy" ? `${v}%` : v, k === "accuracy" ? "Accuracy" : "Marks"]}
                  />
                  <Bar dataKey="accuracy" radius={[6, 6, 0, 0]}>
                    {trend.map((entry, i) => (
                      <Cell key={i} fill={entry.accuracy >= 60 ? "#22c55e" : entry.accuracy >= 35 ? "#f59e0b" : "#ef4444"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">Strong Topics</h2>
            <span className="text-xs font-semibold text-success-600 dark:text-success-400 bg-success-50 dark:bg-success-900/20 px-2 py-0.5 rounded-full">{summary.strong_topics?.length ?? 0}</span>
          </div>
          <div className="space-y-3">
            {(summary.strong_topics || []).map((t) => (
              <TopicRow key={`s${t.id}`} t={t} bar="bg-success-500" tone="text-success-600 dark:text-success-400" />
            ))}
            {(summary.strong_topics || []).length === 0 && <p className="text-xs text-slate-400">Not enough data yet.</p>}
          </div>
        </Card>
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-error-600 dark:text-error-400 uppercase tracking-wider">Weak Topics</h2>
            <span className="text-xs font-semibold text-error-600 dark:text-error-400 bg-error-50 dark:bg-error-900/20 px-2 py-0.5 rounded-full">{summary.weak_topics?.length ?? 0}</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Practice these to improve your score.</p>
          <div className="space-y-3">
            {(summary.weak_topics || []).map((t) => (
              <TopicRow key={`w${t.id}`} t={t} bar="bg-error-500" tone="text-error-600 dark:text-error-400" />
            ))}
            {(summary.weak_topics || []).length === 0 && <p className="text-xs text-slate-400">No weak topics identified yet.</p>}
          </div>
          <Link to="/practice" className="mt-4 inline-flex items-center gap-1 btn-ghost text-xs py-1.5">
            Practice weak areas <Icon name="chevronRight" className="w-3 h-3" />
          </Link>
        </Card>
      </div>
      <Card className="p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">All Recent Attempts</h2>
          <Link to="/mock-tests" className="text-xs font-semibold text-primary-700 dark:text-primary-400 hover:underline">Attempt a test</Link>
        </div>
        {attempts.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center">
            <EmptyHint icon="mock" text="No mock tests attempted yet." action={{ label: "Attempt a mock test", to: "/mock-tests" }} />
          </div>
        ) : (
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <th className="py-3 pr-4">Test</th>
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Marks</th>
                  <th className="py-3 pr-4">Accuracy</th>
                  <th className="py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-4 max-w-48 truncate font-medium text-slate-800 dark:text-slate-100">{a.mock_test_title}</td>
                    <td className="py-3 pr-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(a.end_time || a.start_time).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                    </td>
                    <td className="py-3 pr-4 font-bold text-slate-800 dark:text-slate-100">
                      {Number(a.obtained_marks).toFixed(1)}
                      <span className="text-slate-400 font-normal"> /{a.total_marks}</span>
                    </td>
                    <td className="py-3 pr-4">
                      <span className={`font-bold ${a.accuracy >= 60 ? "text-success-600 dark:text-success-400" : a.accuracy >= 35 ? "text-warning-600 dark:text-warning-400" : "text-error-600 dark:text-error-400"}`}>
                        {a.accuracy}%
                      </span>
                    </td>
                    <td className="py-3 capitalize text-slate-500 dark:text-slate-400">{a.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {subjectPerformance.length > 0 && (
        <Card className="p-6">
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-5">Subject-wise Breakdown</h2>
          <div className="space-y-4">
            {subjectPerformance.map((s) => {
              const total = s.correct + s.incorrect + s.unattempted;
              const pct = total ? Math.round((s.correct / total) * 100) : 0;
              return (
                <div key={s.subject}>
                  <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                    <span className="truncate text-slate-600 dark:text-slate-300 font-medium">{s.subject}</span>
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
    </div>
  );
}

function TopicRow({ t, bar, tone }) {
  return (
    <div className="mb-2">
      <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
        <span className="truncate text-slate-600 dark:text-slate-300">{t.topic_name || t.subject_name || "Overall"}</span>
        <span className={`font-bold ${tone}`}>{t.accuracy}%</span>
      </div>
      <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.min(100, t.accuracy)}%` }} />
      </div>
    </div>
  );
}