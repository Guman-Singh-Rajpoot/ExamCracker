import { useEffect, useState } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { endpoints } from "../api/client";
import QuestionRunner from "../components/QuestionRunner";
import { ErrorState, EmptyHint } from "./Dashboard";
import { Icon } from "../components/Icon";
import { Button, Card, LoadingSpinner } from "../components/ui";

export default function Practice() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isSession = searchParams.get("count") || searchParams.get("ids");
  if (isSession) {
    return (
      <PracticeSession
        searchParams={searchParams}
        onExit={() => navigate("/dashboard")}
      />
    );
  }
  return <PracticeBuilder />;
}

function PracticeBuilder() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [types, setTypes] = useState([]);
  const [filters, setFilters] = useState({
    category: "",
    examination: "",
    subject: "",
    topic: "",
    difficulty: "",
    type: "",
    count: 10,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    Promise.all([
      endpoints.examCategories(),
      endpoints.examinations("?page_size=100"),
      endpoints.subjects("?page_size=100"),
      endpoints.questionTypes(),
      endpoints.difficultyLevels(),
    ])
      .then(([cats, ex, su, qt]) => {
        setCategories(cats.results ?? cats);
        setExams(ex.results ?? ex);
        setSubjects(su.results ?? su);
        setTypes(qt.results ?? qt);
        setLoading(false);
      })
      .catch((e) => {
        setError(e.message);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    const q = filters.examination
      ? `?examination=${filters.examination}&page_size=100`
      : "?page_size=100";
    endpoints
      .subjects(q)
      .then((d) => setSubjects(d.results ?? d))
      .catch(() => setSubjects([]));
  }, [filters.examination]);

  useEffect(() => {
    if (filters.subject) {
      endpoints
        .topics(`?subject=${filters.subject}&page_size=100`)
        .then((d) => setTopics(d.results ?? d))
        .catch(() => setTopics([]));
    } else {
      setTopics([]);
    }
  }, [filters.subject]);

  const launch = () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v) params.set(k, v);
    });
    params.set("title", "Practice Session");
    navigate(`/practice?${params.toString()}`);
  };

  if (loading) return (
    <div className="max-w-3xl mx-auto py-10 flex items-center justify-center">
      <LoadingSpinner text="Loading filters..." />
    </div>
  );
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;

  const visibleExams = filters.category
    ? exams.filter((e) => e.category === filters.category)
    : exams;

  const set = (k) => (e) => {
    const val = e.target.value;
    if (k === "category") {
      setFilters({ ...filters, category: val, examination: "", subject: "", topic: "" });
    } else if (k === "examination") {
      setFilters({ ...filters, examination: val, subject: "", topic: "" });
    } else if (k === "subject") {
      setFilters({ ...filters, subject: val, topic: "" });
    } else {
      setFilters({ ...filters, [k]: val });
    }
  };

  const selectFilter = (label, value, onChange, children) => (
    <div>
      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">
        {label}
      </label>
      <select className="input mt-1" value={value} onChange={onChange}>
        {children}
      </select>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
          Practice Questions
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Build a custom practice session — single &amp; multiple correct MCQs with negative marking.
        </p>
      </div>
      <Card className="p-6 sm:p-8 grid sm:grid-cols-2 gap-6">
        {selectFilter(
          "Exam Category",
          filters.category,
          set("category"),
          <>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.exam_count})
              </option>
            ))}
          </>,
        )}
        {selectFilter(
          "Examination",
          filters.examination,
          set("examination"),
          <>
            <option value="">
              {visibleExams.length ? "All examinations" : "No examinations found in this category"}
            </option>
            {visibleExams.map((e) => (
              <option key={e.id} value={e.id}>{e.name}</option>
            ))}
          </>,
        )}
        {selectFilter(
          "Subject",
          filters.subject,
          set("subject"),
          <>
            <option value="">All subjects</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </>,
        )}
        {selectFilter(
          "Topic",
          filters.topic,
          set("topic"),
          <>
            <option value="">All topics</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </>,
        )}
        {selectFilter(
          "Difficulty",
          filters.difficulty,
          set("difficulty"),
          <>
            <option value="">All levels</option>
            {["Easy", "Medium", "Hard"].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </>,
        )}
        {selectFilter(
          "Question Type",
          filters.type,
          set("type"),
          <>
            <option value="">All types</option>
            {types.map((t) => (
              <option key={t.code} value={t.code}>{t.name}</option>
            ))}
          </>,
        )}
        {selectFilter(
          "Questions",
          filters.count,
          set("count"),
          <>
            {[10, 20, 30, 50].map((n) => (
              <option key={n} value={n}>{n} questions</option>
            ))}
          </>,
        )}
        <div className="sm:col-span-2 flex items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <p className="text-[11px] text-slate-400">
            Answers are graded instantly with per-type marking schemes. Explanations shown after submit.
          </p>
          <Button variant="primary" className="shrink-0 flex items-center gap-2" onClick={launch}>
            Start Session <Icon name="chevronRight" className="w-4 h-4" />
          </Button>
        </div>
      </Card>
      <div className="grid sm:grid-cols-3 gap-4">
        <QuickCard to="/current-affairs" title="Daily Current Affairs" desc="Today’s verified news MCQs" icon="affairs" />
        <QuickCard to="/pyq" title="Previous Year Questions" desc="Real exam questions with year filter" icon="pyq" />
        <QuickCard to="/revision" title="Smart Revision" desc="Spaced repetition of weak questions" icon="revision" />
      </div>
    </div>
  );
}

function QuickCard({ to, title, desc, icon }) {
  return (
    <Link to={to} className="card p-5 flex items-center gap-3 hover:border-primary-200 dark:hover:border-primary-900/50 hover:shadow-md transition-all group">
      <div className="w-11 h-11 rounded-xl bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-400 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
        <Icon name={icon} className="w-6 h-6" />
      </div>
      <div>
        <div className="text-sm font-bold text-slate-800 dark:text-slate-100">{title}</div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400">{desc}</div>
      </div>
    </Link>
  );
}

function PracticeSession({ searchParams, onExit }) {
  const [questions, setQuestions] = useState(null);
  const [error, setError] = useState("");
  const title = searchParams.get("title") || "Practice Session";
  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    params.delete("title");
    endpoints.practicePool(`?${params.toString()}`).then(setQuestions).catch((e) => setError(e.message));
  }, [searchParams]);
  const handleSubmit = async ({ answers }) => {
    return endpoints.submitPractice({ answers });
  };
  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />;
  if (!questions) return (
    <div className="max-w-5xl mx-auto py-10 flex items-center justify-center">
      <LoadingSpinner text="Loading questions..." />
    </div>
  );
  if (questions.length === 0) {
    return (
      <div className="card p-10 max-w-lg mx-auto text-center">
        <Icon name="practice" className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-700 mb-4" />
        <EmptyHint
          icon="practice"
          text="No published questions match these filters yet. Try broadening your selection."
          action={{ label: "Back to filters", to: "/practice" }}
        />
      </div>
    );
  }
  return (
    <div className="max-w-6xl mx-auto px-4">
      <QuestionRunner
        questions={questions}
        title={title}
        onSubmit={handleSubmit}
        onExit={onExit}
      />
    </div>
  );
}
