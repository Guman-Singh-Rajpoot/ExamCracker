import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { endpoints } from "../../api/client";
import { ErrorState, EmptyHint } from "../Dashboard";
import { Icon } from "../../components/Icon";
import {
  Button,
  Card,
  StatCard,
  Badge,
  LoadingSpinner,
  Modal,
} from "../../components/ui";

const STATUS_STYLE = {
  draft: { badge: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300" },
  under_review: { badge: "bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" },
  published: { badge: "bg-success-100 text-success-800 dark:bg-success-900/40 dark:text-success-300" },
  archived: { badge: "bg-error-100 text-error-800 dark:bg-error-900/40 dark:text-error-300" },
};

export default function AdminDashboard() {
  const [tab, setTab] = useState("overview");
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [deleteModal, setDeleteModal] = useState({ open: false, id: null });
  const [refreshKey, setRefreshKey] = useState(0);

  const loadStats = useCallback(() => {
    endpoints.adminStats().then(setStats).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const handleDelete = async () => {
    if (!deleteModal.id) return;
    try {
      await endpoints.adminDeleteQuestion(deleteModal.id);
      setDeleteModal({ open: false, id: null });
      setRefreshKey((k) => k + 1);
      loadStats();
    } catch (e) {
      setError(e.message);
    }
  };

  const tabs = [
    ["overview", "Overview"],
    ["questions", "Question Bank"],
    ["add", "Add Question"],
    ["import", "CSV Import"],
    ["reports", "Reported Questions"],
    ["activity", "Activity Log"],
    ["users", "Students"],
  ];

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
            Admin Panel
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Content management, publishing workflow and student oversight.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/dashboard" className="btn-ghost text-xs px-3 py-1.5">Back to Dashboard</Link>
        </div>
      </div>

      <div className="flex gap-1 overflow-x-auto pb-2">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${
              tab === key
                ? "bg-primary-700 text-white shadow-sm shadow-primary-700/30"
                : "bg-slate-100 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700/30"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" && <Overview stats={stats} />}
      {tab === "questions" && <QuestionBank refreshKey={refreshKey} onStatsChange={loadStats} onDelete={(id) => setDeleteModal({ open: true, id })} />}
      {tab === "add" && <AddQuestion onDone={() => { loadStats(); setTab("questions"); }} />}
      {tab === "import" && <CsvImport onImported={loadStats} />}
      {tab === "reports" && <ReportedQuestions />}
      {tab === "activity" && <ActivityLog />}
      {tab === "users" && <Students />}

      <Modal open={deleteModal.open} onClose={() => setDeleteModal({ open: false, id: null })} title="Delete Question">
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-6">
          Are you sure you want to delete this question? This action cannot be undone.
        </p>
        <div className="flex gap-3 justify-end">
          <Button variant="ghost" onClick={() => setDeleteModal({ open: false, id: null })}>Cancel</Button>
          <Button variant="danger" onClick={handleDelete} disabled={!deleteModal.id}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function Overview({ stats }) {
  if (!stats) return (
    <div className="h-64 flex items-center justify-center"><LoadingSpinner text="Loading stats..." /></div>
  );
  const byStatus = stats.questions_by_status || {};
  const cards = [
    ["Total students", stats.total_students ?? 0, "dashboard", "text-primary-600 bg-primary-50 dark:bg-primary-900/20"],
    ["Total questions", stats.total_questions ?? 0, "practice", "text-secondary-600 bg-secondary-50 dark:bg-secondary-900/20"],
    ["Published", byStatus.published ?? 0, "check", "text-success-600 bg-success-50 dark:bg-success-900/20"],
    ["Under review", byStatus.under_review ?? 0, "dashboard", "text-warning-600 bg-warning-50 dark:bg-warning-900/20"],
    ["Drafts", byStatus.draft ?? 0, "dashboard", "text-slate-600 bg-slate-50 dark:bg-slate-800/20"],
    ["Open reports", stats.open_reports ?? 0, "x", "text-error-600 bg-error-50 dark:bg-error-900/20"],
    ["Mock tests", stats.total_mock_tests ?? 0, "mock", "text-primary-600 bg-primary-50 dark:bg-primary-900/20"],
    ["Answers today", stats.answers_today ?? 0, "dashboard", "text-secondary-600 bg-secondary-50 dark:bg-secondary-900/20"],
  ];
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map(([label, value, icon, tone]) => (
        <StatCard key={label} label={label} value={value} icon={icon} tone={tone} />
      ))}
    </div>
  );
}

function QuestionBank({ refreshKey, onStatsChange, onDelete }) {
  const [statusFilter, setStatusFilter] = useState("under_review");
  const [questions, setQuestions] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const load = useCallback(() => {
    const params = new URLSearchParams({
      status: statusFilter,
      page: String(page),
      page_size: String(pageSize),
    });
    if (search.trim()) params.set("search", search.trim());
    endpoints
      .questions(`?${params.toString()}`)
      .then((d) => {
        const results = d.results ?? d;
        setQuestions(results);
        setTotalCount(d.count ?? results.length);
      })
      .catch((e) => setError(e.message));
  }, [statusFilter, page, search]);

  useEffect(() => { load(); }, [load, refreshKey]);

  const setStatus = async (id, status) => {
    setBusyId(id);
    try {
      await endpoints.adminSetStatus(id, status);
      load();
      onStatsChange?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  const pages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight">Question Bank</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Manage and publish questions in the bank.</p>
        </div>
        <div className="flex gap-2">
          {["draft", "under_review", "published", "archived"].map((s) => (
            <button
              key={s}
              onClick={() => { setStatusFilter(s); setPage(1); }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                statusFilter === s
                  ? STATUS_STYLE[s].badge + " ring-2 ring-primary-500"
                  : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              }`}
            >
              {s.replace("_", " ")}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-4 max-w-sm">
        <div className="relative">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search question bank…"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
      </div>
      {!questions ? (
        <div className="h-64 flex items-center justify-center"><LoadingSpinner text="Loading questions..." /></div>
      ) : questions.length === 0 ? (
        <EmptyHint icon="practice" text={`No questions with status "${statusFilter.replace("_", " ")}".`} />
      ) : (
        <>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[70vh] overflow-y-auto">
            {questions.map((q) => (
              <div key={q.id} className="py-4 flex items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap gap-2 text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                    <Badge variant="neutral" className="text-[10px]">{q.question_type?.name}</Badge>
                    <Badge variant="neutral" className="text-[10px]">{q.difficulty?.name}</Badge>
                    {q.year && <Badge variant="neutral" className="text-[10px]">PYQ {q.year}</Badge>}
                    {q.is_sample && <Badge variant="warning" className="text-[10px]">Sample</Badge>}
                  </div>
                  <p className="text-sm font-medium leading-snug text-slate-800 dark:text-slate-100 line-clamp-2 whitespace-pre-line">
                    {q.question_text}
                  </p>
                </div>
                <div className="flex flex-col gap-2 shrink-0">
                  {statusFilter !== "published" && (
                    <Button variant="secondary" size="sm" disabled={busyId === q.id} onClick={() => setStatus(q.id, "published")}>Publish</Button>
                  )}
                  {statusFilter !== "under_review" && (
                    <Button variant="ghost" size="sm" disabled={busyId === q.id} onClick={() => setStatus(q.id, "under_review")}>Review</Button>
                  )}
                  {statusFilter !== "archived" && (
                    <Button variant="ghost" size="sm" disabled={busyId === q.id} onClick={() => setStatus(q.id, "archived")}>Archive</Button>
                  )}
                  <Button variant="danger" size="sm" disabled={busyId === q.id} onClick={() => onDelete(q.id)}>Delete</Button>
                </div>
              </div>
            ))}
          </div>
          {pages > 1 && (
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
              <span className="text-xs text-slate-500 dark:text-slate-400">Page {page} of {pages}</span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))}>Next</Button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function AddQuestion({ onDone }) {
  const [types, setTypes] = useState([]);
  const [difficulties, setDifficulties] = useState([]);
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [form, setForm] = useState({
    question_text: "",
    question_text_hi: "",
    question_type_id: "",
    difficulty_id: "",
    year: "",
    is_pyq: false,
    source: "",
    status: "draft",
  });
  const [options, setOptions] = useState([
    { option_text: "", is_correct: true },
    { option_text: "", is_correct: false },
    { option_text: "", is_correct: false },
    { option_text: "", is_correct: false },
  ]);
  const [explanation, setExplanation] = useState("");
  const [examIds, setExamIds] = useState([]);
  const [subjectIds, setSubjectIds] = useState([]);
  const [topicIds, setTopicIds] = useState([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    endpoints.questionTypes().then((d) => {
      const list = d.results ?? d;
      setTypes(list);
      if (list.length) setForm((f) => ({ ...f, question_type_id: list[0].id }));
    }).catch(() => {});
    endpoints.difficultyLevels().then((d) => {
      const list = d.results ?? d;
      setDifficulties(list);
      const medium = list.find((x) => x.name === "Medium");
      if (medium) setForm((f) => ({ ...f, difficulty_id: medium.id }));
    }).catch(() => {});
    endpoints.examinations("?page_size=100").then((d) => setExams(d.results ?? d)).catch(() => {});
    endpoints.subjects("?page_size=100").then((d) => setSubjects(d.results ?? d)).catch(() => {});
    endpoints.topics("?page_size=100").then((d) => setTopics(d.results ?? d)).catch(() => {});
  }, []);

  const selectedType = types.find((t) => String(t.id) === String(form.question_type_id));
  const toggleCorrect = (index) => {
    setOptions((prev) => {
      if (selectedType && !selectedType.supports_multiple_answers) {
        return prev.map((o, i) => ({ ...o, is_correct: i === index }));
      }
      return prev.map((o, i) => (i === index ? { ...o, is_correct: !o.is_correct } : o));
    });
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMsg("");
    try {
      await endpoints.adminCreateQuestion({
        question_text: form.question_text,
        question_text_hi: form.question_text_hi,
        question_type_id: form.question_type_id,
        difficulty_id: form.difficulty_id,
        examination_ids: examIds.map(Number),
        subject_ids: subjectIds.map(Number),
        topic_ids: topicIds.map(Number),
        year: form.year ? Number(form.year) : null,
        is_pyq: form.is_pyq,
        source: form.source,
        status: form.status,
        options: options
          .filter((o) => o.option_text.trim())
          .map((o, i) => ({
            option_text: o.option_text,
            is_correct: o.is_correct,
            order: i + 1,
          })),
        explanation: explanation ? { content: explanation } : undefined,
      });
      setMsg("Question created as " + form.status.replace("_", " ") + ".");
      onDone();
    } catch (err) {
      const detail = err.data && typeof err.data === "object" ? JSON.stringify(err.data) : err.message;
      setError(detail || "Failed to create question.");
    } finally {
      setBusy(false);
    }
  };

  const multi = selectedType?.supports_multiple_answers;

  return (
    <form onSubmit={submit} className="card p-6 sm:p-8 space-y-5 max-w-3xl">
      <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight">Add Question</h2>
      {msg && (
        <div className="rounded-xl bg-success-50 dark:bg-success-900/20 border border-success-200 dark:border-success-900/30 p-4 text-sm text-success-700 dark:text-success-300">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl bg-error-50 dark:bg-error-900/20 border border-error-200 dark:border-error-900/30 p-4 text-xs text-error-700 dark:text-error-300 break-all">
          {error}
        </div>
      )}
      <div>
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">
          Question (English) *
        </label>
        <textarea className="input mt-1" required rows={3} value={form.question_text} onChange={(e) => setForm({ ...form, question_text: e.target.value })} />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">
          Question (Hindi)
        </label>
        <textarea className="input mt-1" rows={3} value={form.question_text_hi} onChange={(e) => setForm({ ...form, question_text_hi: e.target.value })} />
      </div>
      <div className="grid sm:grid-cols-4 gap-4">
        <div className="col-span-2 sm:col-span-4">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">
            Type *
          </label>
          <select className="input mt-1" value={form.question_type_id} onChange={(e) => setForm({ ...form, question_type_id: e.target.value })}>
            {types.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Difficulty</label>
          <select className="input mt-1" value={form.difficulty_id} onChange={(e) => setForm({ ...form, difficulty_id: e.target.value })}>
            {difficulties.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Status</label>
          <select className="input mt-1" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            {["draft", "under_review", "published"].map((s) => (
              <option key={s} value={s}>{s.replace("_", " ")}</option>
            ))}
          </select>
        </div>
      </div>
      <fieldset className="border border-slate-200 dark:border-slate-700 rounded-xl p-4">
        <legend className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider px-2">
          Options {multi ? "(select ALL correct)" : "(select the one correct)"} *
        </legend>
        <div className="mt-3 space-y-3">
          {options.map((opt, i) => (
            <div key={i} className="flex items-center gap-3">
              <input type="checkbox" checked={opt.is_correct} onChange={() => toggleCorrect(i)} className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-primary-600 focus:ring-primary-500 bg-white dark:bg-slate-800" aria-label={`Option ${i + 1} correct`} />
              <input className="flex-1 input" placeholder={`Option ${i + 1}${i > 3 ? " (optional)" : ""}`} value={opt.option_text} onChange={(e) => setOptions(options.map((o, j) => (j === i ? { ...o, option_text: e.target.value } : o)))} />
              {options.length > 2 && (
                <button type="button" onClick={() => setOptions(options.filter((_, j) => j !== i))} className="p-1.5 text-slate-400 hover:text-error-500 transition-colors" aria-label="Remove option">
                  <Icon name="x" className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
          {options.length < 6 && (
            <button type="button" className="text-xs text-primary-700 dark:text-primary-400 font-semibold mt-3 flex items-center gap-1" onClick={() => setOptions([...options, { option_text: "", is_correct: false }])}>
              + Add option <Icon name="chevronRight" className="w-3 h-3" />
            </button>
          )}
        </div>
      </fieldset>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">PYQ year</label>
          <input className="input mt-1" type="number" placeholder="e.g. 2023" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value, is_pyq: Boolean(e.target.value) || form.is_pyq })} />
        </div>
        <div className="flex items-center gap-2">
          <input type="checkbox" className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 text-primary-600 focus:ring-primary-500 bg-white dark:bg-slate-800" checked={form.is_pyq} onChange={(e) => setForm({ ...form, is_pyq: e.target.checked })} />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">This is a previous-year question</span>
        </div>
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        <MultiSelect label="Examinations" items={exams} selected={examIds} onChange={setExamIds} display={(e) => e.name} keyField="id" />
        <MultiSelect label="Subjects" items={subjects} selected={subjectIds} onChange={setSubjectIds} display={(s) => s.name} keyField="id" />
        <MultiSelect label="Topics" items={topics} selected={topicIds} onChange={setTopicIds} display={(t) => t.name} keyField="id" />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Source / reference</label>
        <input className="input mt-1" placeholder="e.g. PIB release, official notification, NCERT" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} />
      </div>
      <div>
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Explanation</label>
        <textarea className="input mt-1" rows={3} value={explanation} onChange={(e) => setExplanation(e.target.value)} />
      </div>
      <Button type="submit" variant="primary" className="w-full py-3" disabled={busy}>
        {busy ? "Saving" : "Create Question"}
      </Button>
    </form>
  );
}

function MultiSelect({ label, items, selected, onChange, display, keyField }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">{label}</label>
      <select multiple className="input mt-1 h-32 text-xs" value={selected.map(String)} onChange={(e) => onChange(Array.from(e.target.selectedOptions).map((o) => o.value))}>
        {items.map((item) => (
          <option key={item[keyField]} value={item[keyField]}>{display(item)}</option>
        ))}
      </select>
    </div>
  );
}

function CsvImport({ onImported }) {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const res = await endpoints.adminImportCsv(file);
      setResult(res);
      onImported?.();
    } catch (err) {
      setError(err.message || "Import failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-6 sm:p-8 max-w-3xl space-y-5">
      <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight">Bulk Import Questions (CSV)</h2>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        UTF-8 CSV. Columns:
        <code className="text-[10px] text-slate-600 dark:text-slate-400">
          question_text, question_text_hi, question_type, difficulty, year, is_pyq, topics, subjects, examination_codes, explanation, option1..option6, correct
        </code>{" "}
        . <code className="text-[10px] text-slate-600 dark:text-slate-400">correct</code> is comma-separated option numbers (e.g. <code className="text-[10px] text-slate-600 dark:text-slate-400">1</code> or <code className="text-[10px] text-slate-600 dark:text-slate-400">1,3</code>).
        Topics/subjects are semicolon-separated names; examination codes are semicolon-separated (e.g. <code className="text-[10px] text-slate-600 dark:text-slate-400">UPSC;SSC-CGL</code>).
        Imported questions enter as <strong className="text-slate-700 dark:text-slate-200">Under Review</strong>.
      </p>
      <input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files[0])} className="input mt-1" required />
      <Button type="submit" variant="primary" className="w-full py-3" disabled={busy || !file}>
        {busy ? "Importing" : "Import CSV"}
      </Button>
      {error && (
        <div className="rounded-xl bg-error-50 dark:bg-error-900/20 border border-error-200 dark:border-error-900/30 p-4 text-xs text-error-700 dark:text-error-300">
          {error}
        </div>
      )}
      {result && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 text-sm bg-slate-50 dark:bg-slate-800/30">
          <div className="font-bold text-success-700 dark:text-success-300 mb-1">
            {result.created} questions imported (status: Under Review)
          </div>
          {result.errors?.length > 0 && (
            <div className="mt-3">
              <div className="font-semibold text-error-600 dark:text-error-400 text-xs mb-1">
                {result.errors.length} row(s) failed:
              </div>
              <ul className="text-xs text-slate-500 dark:text-slate-400 list-disc pl-4 mt-1 max-h-40 overflow-y-auto">
                {result.errors.map((e) => (
                  <li key={e.row}>Row {e.row}: {e.error}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </form>
  );
}

function ReportedQuestions() {
  const [reports, setReports] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    endpoints.adminReports("open").then((d) => setReports(d.results ?? d)).catch((e) => setError(e.message));
  }, []);
  useEffect(() => { load(); }, [load]);

  const resolve = async (id) => {
    await endpoints.adminResolveReport(id, {
      status: "resolved",
      resolution_notes: "Reviewed via admin panel.",
    });
    load();
  };

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight mb-5">Open Reports</h2>
      {!reports ? (
        <div className="h-40 flex items-center justify-center"><LoadingSpinner text="Loading reports..." /></div>
      ) : reports.length === 0 ? (
        <EmptyHint icon="check" text="No open reports." />
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {reports.map((r) => (
            <div key={r.id} className="py-4 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[10px] font-bold text-error-600 dark:text-error-400 uppercase tracking-wide">
                  {r.reason} &middot; by {r.reporter_username}
                </div>
                {r.details && (
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">{r.details}</p>
                )}
                <p className="text-[10px] text-slate-400 mt-1">Question #{r.question} &middot; {new Date(r.created_at).toLocaleString("en-IN")}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => resolve(r.id)}>Resolve</Button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function ActivityLog() {
  const [items, setItems] = useState(null);
  useEffect(() => {
    endpoints.adminActivity().then(setItems).catch(() => setItems([]));
  }, []);
  if (!items) return <div className="h-40 flex items-center justify-center"><LoadingSpinner text="Loading activity..." /></div>;
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight mb-4">Admin Activity (latest 100)</h2>
      {items.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">No activity recorded yet.</p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[70vh] overflow-y-auto">
          {items.map((a) => (
            <div key={a.id} className="py-3 text-xs flex flex-wrap gap-x-3 gap-y-0.5">
              <span className="text-slate-400 w-40 shrink-0">{new Date(a.created_at).toLocaleString("en-IN")}</span>
              <span className="font-semibold text-primary-800 dark:text-primary-300">{a.user}</span>
              <span className="text-slate-600 dark:text-slate-300">{a.action} &middot; {a.model_name}</span>
              {a.object_repr && <span className="text-slate-400 truncate max-w-64">{a.object_repr}</span>}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function Students() {
  const [users, setUsers] = useState(null);
  useEffect(() => {
    endpoints.adminUsers().then(setUsers).catch(() => setUsers([]));
  }, []);
  if (!users) return <div className="h-40 flex items-center justify-center"><LoadingSpinner text="Loading students..." /></div>;
  return (
    <Card className="p-5 sm:p-6 overflow-x-auto">
      <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200 tracking-tight mb-4">Students</h2>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wider text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <th className="py-3 pr-4">Username</th>
            <th className="py-3 pr-4">Email</th>
            <th className="py-3 pr-4">Joined</th>
            <th className="py-3 pr-4">Answers</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {users.map((u) => (
            <tr key={u.id}>
              <td className="py-3 pr-4 font-medium text-slate-800 dark:text-slate-100">{u.username}</td>
              <td className="py-3 pr-4 text-slate-500 dark:text-slate-400">{u.email}</td>
              <td className="py-3 pr-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">{new Date(u.date_joined).toLocaleDateString("en-IN")}</td>
              <td className="py-3 font-bold text-slate-800 dark:text-slate-100">{u.answer_count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}