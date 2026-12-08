import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { endpoints } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { Button, Card, StatCard, ProgressBar, EmptyState, ErrorState } from "../components/ui";
import { Icon } from "../components/Icon";

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    endpoints
      .dashboardSummary()
      .then((d) => {
        setData(d);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, []);

  if (loading) return <DashboardSkeleton />;
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!data) return <EmptyState icon="dashboard" title="No data available" description="Unable to load your dashboard summary." action={{ label: "Retry", to: "/dashboard" }} />;

  const targetPct = Math.min(
    100,
    Math.round((data.today_answered / (data.daily_practice_target || 1)) * 100),
  );

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const todayDate = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            {greeting},{" "}
            <span className="text-primary-700 dark:text-primary-400">
              {user?.first_name || user?.username}
            </span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{todayDate}</p>
        </div>
        <Link to="/practice" className="btn-secondary shrink-0 flex items-center justify-center gap-2">
          Start Practice <Icon name="chevronRight" className="w-4 h-4" />
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Questions Attempted"
          value={data.total_questions_attempted ?? 0}
          icon="practice"
          trend={{ up: (data.today_answered || 0) > 0, value: data.today_answered || 0, unit: "", label: "today" }}
        />
        <StatCard
          label="Accuracy"
          value={`${data.overall_accuracy ?? 0}%`}
          icon="performance"
          tone="text-success-600 bg-success-50 dark:bg-success-900/20"
        />
        <StatCard
          label="Tests Completed"
          value={data.total_tests_completed ?? 0}
          icon="mock"
        />
        <StatCard
          label="Study Streak"
          value={`${data.current_streak ?? 0} day${data.current_streak === 1 ? "" : "s"}`}
          icon="fire"
          tone="text-warning-600 bg-warning-50 dark:bg-warning-900/20"
        />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight">
                Weekly Activity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Questions answered over the last 14 days
              </p>
            </div>
            <span className="text-xs text-slate-400">Last 14 days</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.weekly_activity} margin={{ top: 8, right: 4, left: -14, bottom: 8 }}>
                <defs>
                  <linearGradient id="answered" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => d.slice(8)} interval={1} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: "#ffffff", border: "none", fontSize: 12, borderRadius: 12 }}
                  labelFormatter={(d) => `Date: ${d}`}
                />
                <Area type="monotone" dataKey="answered" stroke="#4f46e5" strokeWidth={2} fill="url(#answered)" name="Questions" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight">
              Today&rsquo;s Practice Target
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Stay on track with your daily goal
            </p>
          </div>
          <div className="flex-1 flex flex-col items-center justify-center">
            <div className="relative w-28 h-28 mb-3">
              <svg viewBox="0 0 36 36" className="w-28 h-28 -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="4" className="text-slate-200 dark:text-slate-800" />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#4f46e5"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={`${(targetPct / 100) * 97.4} 97.4`}
                  className="transition-all duration-1000"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <div className="text-xl font-extrabold text-slate-800 dark:text-slate-100">
                  {data.today_answered}
                  <span className="text-slate-400 text-sm font-medium">/{data.daily_practice_target}</span>
                </div>
                <div className="text-[9px] uppercase tracking-wide text-slate-500">questions</div>
              </div>
            </div>
            <ProgressBar value={targetPct} label="Daily target progress" showLabel />
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {data.today_answered >= data.daily_practice_target
                ? "Target achieved. Excellent!"
                : `${data.daily_practice_target - data.today_answered} more to hit your daily target`}
            </p>
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Card className="p-3 border-none bg-slate-50 dark:bg-slate-800/30">
              <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1">Bookmarks</div>
              <div className="text-lg font-bold text-slate-800 dark:text-slate-100">{data.bookmarks_count ?? 0}</div>
            </Card>
            <Link to="/revision" className="p-3 rounded-xl border border-primary-200 dark:border-primary-800/40 bg-primary-50 dark:bg-primary-900/10 hover:bg-primary-100 dark:hover:bg-primary-900/20 transition-colors text-center">
              <div className="text-lg font-bold text-primary-700 dark:text-primary-400">{data.due_revisions ?? 0}</div>
              <div className="text-[10px] text-primary-600 dark:text-primary-400 uppercase tracking-wider mt-0.5">Due for revision</div>
            </Link>
          </div>
        </Card>

        <Card className="lg:col-span-2 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight">Recent Mock Test Results</h2>
            <Link to="/performance" className="text-xs font-semibold text-primary-700 dark:text-primary-400 hover:underline">View all</Link>
          </div>
          {data.recent_results && data.recent_results.length > 0 ? (
            <div className="space-y-3">
              {data.recent_results.slice(0, 3).map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100/60 dark:border-slate-800/60">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate text-slate-800 dark:text-slate-100">{r.mock_test_title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {new Date(r.end_time || r.start_time).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · {r.status}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-extrabold text-primary-800 dark:text-primary-300">
                      {Number(r.obtained_marks).toFixed(1)}
                      <span className="text-slate-400 font-medium"> /{r.total_marks}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Accuracy {r.accuracy}%</div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6">
              <Icon name="mock" className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">No mock tests attempted yet.</p>
              <Button variant="primary" className="w-full" onClick={() => navigate("/mock-tests")}>Take your first mock test</Button>
            </div>
          )}
        </Card>

        <Card className="lg:col-span-1 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight">Recommended for You</h2>
            <Link to="/mock-tests" className="text-xs font-semibold text-primary-700 dark:text-primary-400 hover:underline">View all</Link>
          </div>
          {data.recommended_tests && data.recommended_tests.length > 0 ? (
            <div className="space-y-3">
              {data.recommended_tests.map((t) => (
                <Link
                  key={t.id}
                  to={`/mock-tests/${t.id}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/30 hover:border-primary-300 dark:hover:border-primary-900/40 transition-colors group"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-[10px] font-bold text-primary-700 dark:text-primary-400 uppercase tracking-wider mb-1">Mock Test</div>
                    <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug group-hover:text-primary-700 dark:group-hover:text-primary-400 transition-colors">{t.title}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{t.total_questions} questions · {t.time_limit_minutes} min</div>
                  </div>
                  <Icon name="chevronRight" className="w-4 h-4 text-slate-400 group-hover:text-primary-500 transition-colors" />
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">New mock tests recommended based on your performance.</p>
          )}
        </Card>

        {data.weak_topics && data.weak_topics.length > 0 && (
          <Card className="lg:col-span-1 p-6">
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight">Weak Topics</h2>
              <Link to="/revision" className="text-xs font-semibold text-primary-700 dark:text-primary-400 hover:underline">Revise</Link>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Focus your revision here</p>
            <div className="space-y-3">
              {data.weak_topics.slice(0, 4).map((p) => (
                <div key={p.id || p.topic_name || p.subject_name} className="group">
                  <div className="flex items-center justify-between text-xs mb-1.5 gap-2">
                    <span className="truncate text-slate-600 dark:text-slate-300 group-hover:text-primary-700 dark:group-hover:text-primary-400 transition-colors">{p.topic_name || p.subject_name || "Overall"}</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">{p.accuracy}%</span>
                  </div>
                  <ProgressBar value={p.accuracy} showLabel={false} />
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-72 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-28 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
        ))}
      </div>
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="h-80 lg:col-span-2 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
        <div className="h-80 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
        <div className="h-64 lg:col-span-2 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
        <div className="h-64 lg:col-span-1 bg-slate-200 dark:bg-slate-800 rounded-2xl animate-pulse" />
      </div>
    </div>
  );
}
export { Button, Card, StatCard, ProgressBar, EmptyState, ErrorState, EmptyHint } from "../components/ui";
export { Icon } from "../components/Icon";
