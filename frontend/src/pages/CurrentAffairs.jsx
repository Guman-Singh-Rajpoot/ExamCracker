import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { endpoints } from "../api/client";
import { useLang } from "../context/ThemeContext";
import { ErrorState } from "./Dashboard";
import { Icon } from "../components/Icon";
import { Button, Card, Badge, Dropdown, LoadingSpinner } from "../components/ui";

export default function CurrentAffairs() {
  const { pick } = useLang();
  const navigate = useNavigate();
  const [tab, setTab] = useState("today");
  const [today, setToday] = useState(null);
  const [archive, setArchive] = useState(null);
  const [items, setItems] = useState(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedMonth, setSelectedMonth] = useState("");
  const [error, setError] = useState("");
  const [count, setCount] = useState(10);
  const [loading, setLoading] = useState(false);
  const [topic, setTopic] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    Promise.allSettled([
      endpoints.affairsToday().then(setToday).catch((e) => setError(e.message)),
      endpoints.affairsArchive().then(setArchive).catch(() => {}),
    ]).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (tab === "archive" && selectedDate) {
      setItems(null);
      endpoints.currentAffairs(`?date=${selectedDate}`).then((d) => setItems(d.results ?? d)).catch((e) => setError(e.message));
    }
  }, [tab, selectedDate]);

  useEffect(() => {
    if (tab === "select" && selectedMonth) {
      setItems(null);
      endpoints.currentAffairs(`?month=${selectedMonth}`).then((d) => setItems(d.results ?? d)).catch((e) => setError(e.message));
    }
  }, [tab, selectedMonth]);

  const practiceFrom = (date) => {
    navigate(`/practice?count=${count}&date_from=${date}&date_to=${date}&title=Current%20Affairs%20${date}`);
  };

  const practiceMonth = () => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const last = new Date(y, m, 0).getDate();
    navigate(`/practice?count=${count}&date_from=${selectedMonth}-01&date_to=${selectedMonth}-${String(last).padStart(2, "0")}&title=Monthly%20Current%20Affairs%20-%20${selectedMonth}`);
  };

  const months = useMemo(() => [...new Set((archive || []).map((a) => a.date.slice(0, 7)))].sort().reverse(), [archive]);

  const categories = useMemo(() => {
    const set = new Set();
    (today || []).forEach((a) => (a.topic_names || []).forEach((t) => set.add(t)));
    return [...set];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  const filteredToday = (today || []).filter((a) => {
    const q = search.trim().toLowerCase();
    const matchesSearch = !q || `${a.title} ${a.summary} ${a.source}`.toLowerCase().includes(q);
    const matchesTopic = !topic || (a.topic_names || []).includes(topic);
    return matchesSearch && matchesTopic;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Daily Current Affairs
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Verified news items with exam relevance. Date-wise archive included.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Dropdown
            label="Quiz size"
            options={[10, 20, 30, 50].map((n) => ({ value: n, label: `${n} questions` }))}
            value={count}
            onChange={(v) => setCount(Number(v))}
            className="w-48"
          />
        </div>
      </div>

      <div className="flex gap-1 p-1 rounded-2xl bg-slate-200/60 dark:bg-slate-800 w-fit overflow-x-auto">
        {[
          ["today", "Today’s News"],
          ["archive", "Date Archive"],
          ["select", "Monthly Practice"],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${
              tab === key
                ? "bg-white dark:bg-slate-900 shadow text-primary-700 dark:text-primary-300"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && <div className="h-96 flex items-center justify-center"><LoadingSpinner text="Loading current affairs..." /></div>}

      {tab === "today" && (
        <>
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              className="input sm:max-w-56"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <div className="relative flex-1">
              <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                className="input pl-9"
                placeholder="Search current affairs…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search current affairs"
              />
            </div>
          </div>
          <AffairList affairs={filteredToday} pick={pick} onPractice={practiceFrom} count={count} />
          <p className="text-[10px] text-slate-400 px-1 mt-4">
            All items link to their original source. Entries marked as sample are not real news.
          </p>
        </>
      )}

      {tab === "archive" && (
        <div className="grid md:grid-cols-12 gap-6">
          <div className="md:col-span-5 card p-5 h-fit">
            <h2 className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider mb-4">
              Available dates
            </h2>
            <div className="max-h-[600px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {(archive || []).length === 0 && (
                <p className="text-sm text-slate-500 py-8 text-center">No archived items yet.</p>
              )}
              {(archive || []).map((a) => (
                <button
                  key={a.date}
                  onClick={() => setSelectedDate(a.date)}
                  className={`w-full flex items-center justify-between py-3 px-3 rounded-xl text-sm transition-colors ${
                    selectedDate === a.date
                      ? "bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 font-semibold border border-primary-100/50 dark:border-primary-900/30"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/30 border border-transparent"
                  }`}
                >
                  <span>{new Date(a.date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 font-medium">{a.count} items</span>
                </button>
              ))}
            </div>
            {selectedDate && (
              <Button variant="primary" className="w-full mt-4" onClick={() => practiceFrom(selectedDate)}>
                Practice {count} questions for this date
              </Button>
            )}
          </div>
          <div className="md:col-span-7">
            {selectedDate ? <AffairList affairs={items} pick={pick} onPractice={practiceFrom} count={count} /> : <Card className="h-full flex flex-col justify-center p-12 text-center">
              <Icon name="affairs" className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-4" />
              <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-2">Select a date</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto">Pick a date on the left to view its news items and related MCQs.</p>
            </Card>}
          </div>
        </div>
      )}

      {tab === "select" && (
        <Card className="p-8 max-w-xl mx-auto">
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider mb-2">Monthly / weekly revision practice</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
            Pick a month with current affairs data, then practice a mixed question set from that period.
          </p>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Month</label>
              <select
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
              >
                <option value="">Select month</option>
                {months.map((m) => (
                  <option key={m} value={m}>
                    {new Date(`${m}-02`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                  </option>
                ))}
              </select>
            </div>
            {selectedMonth && (
              <>
                <div className="text-xs text-slate-500 dark:text-slate-400">{(items || []).length} verified items available for this month.</div>
                <Button variant="primary" className="w-full" onClick={practiceMonth}>Practice {count} questions from this month</Button>
              </>
            )}
            <div className="text-[10px] text-slate-400 border-t border-slate-200 dark:border-slate-800 pt-4 mt-4">
              Weekly quizzes: pick the month and practice; monthly revision works the same way at larger sizes.
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

function AffairList({ affairs, pick, onPractice, count }) {
  if (affairs === null) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-28 bg-slate-200 dark:bg-slate-800 rounded-xl animate-pulse" />
        ))}
      </div>
    );
  }
  if (affairs.length === 0) {
    return (
      <Card className="p-10 text-center">
        <Icon name="affairs" className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-4" />
        <p className="font-semibold text-slate-600 dark:text-slate-300 mt-2">No items for this date yet.</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">New verified current affairs are published here daily. Check back tomorrow.</p>
      </Card>
    );
  }
  return (
    <div className="space-y-3">
      {affairs.map((a) => (
        <article key={a.id} className="card p-5 hover:shadow-md transition-shadow">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold mb-2">
            <Badge variant="primary" className="text-[10px]">{new Date(a.event_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</Badge>
            {a.is_sample && <Badge variant="warning" className="text-[10px]">Sample not real news</Badge>}
            {a.verification_status === "source_verified" && !a.is_sample && (
              <Badge variant="success" className="text-[10px]">Source verified</Badge>
            )}
            {a.topic_names?.slice(0, 3).map((t) => (
              <Badge key={t} variant="neutral" className="text-[10px]">{t}</Badge>
            ))}
          </div>
          <h2 className="font-bold text-slate-800 dark:text-slate-100 leading-snug mb-2">{pick(a.title, a.title_hi)}</h2>
          {a.summary && <p className="text-sm text-slate-600 dark:text-slate-300 mb-4 leading-relaxed">{pick(a.summary, a.summary_hi)}</p>}
          {a.content && (
            <div className="mb-4 rounded-xl bg-primary-50 dark:bg-primary-900/20 border border-primary-100 dark:border-primary-900/30 p-3 text-sm">
              <div className="font-bold text-primary-800 dark:text-primary-300 text-[10px] uppercase tracking-wide mb-1">Explanation</div>
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{pick(a.content, a.content_hi)}</p>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <span>Source:</span>
              {a.source_url ? (
                <a href={a.source_url} target="_blank" rel="noreferrer" className="text-primary-700 dark:text-primary-400 hover:underline font-medium">{a.source}</a>
              ) : (
                <span>{a.source}</span>
              )}
              <span className="mx-1">&middot;</span>
              {a.question_count} related MCQ{a.question_count === 1 ? "" : "s"}
              {a.exam_relevance && <><span className="mx-1">&middot;</span>{a.exam_relevance}</>}
            </div>
            <button className="text-primary-700 dark:text-primary-400 font-semibold hover:underline flex items-center gap-1" onClick={() => onPractice(a.event_date)}>
              Practice MCQs <Icon name="chevronRight" className="w-3 h-3" />
            </button>
          </div>
          <Button variant="primary" className="w-full mt-4 py-2.5" onClick={() => onPractice(a.event_date)}>Start {count}-Question Quiz</Button>
        </article>
      ))}
    </div>
  );
}