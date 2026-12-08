import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams, Link } from "react-router-dom";
import { endpoints } from "../api/client";
import { ErrorState } from "./Dashboard";
import Icon from "../components/Icon";

const CATEGORY_NAMES = {
  civil_services: "Government & Civil Services",
  ssc: "SSC Examinations",
  banking: "Banking Examinations",
  railways: "Railway Examinations",
  defence: "Defence Examinations",
  teaching: "Teaching Examinations",
  police: "State Police Examinations",
  other: "Other Government Recruitment",
};

export default function Exams() {
  const { id } = useParams();
  if (id) return <ExamDetail id={id} />;
  return <ExamList />;
}

function ExamList() {
  const [searchParams] = useSearchParams();
  const [exams, setExams] = useState(null);
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [error, setError] = useState("");

  useEffect(() => {
    setSearch(searchParams.get("search") || "");
  }, [searchParams]);

  useEffect(() => {
    endpoints
      .examinations("?page_size=100")
      .then((d) => setExams(d.results ?? d))
      .catch((e) => setError(e.message));
  }, []);

  const filtered = useMemo(() => {
    if (!exams) return [];
    const q = search.trim().toLowerCase();
    return exams.filter(
      (e) =>
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.code.toLowerCase().includes(q),
    );
  }, [exams, search]);

  const grouped = filtered.reduce((acc, e) => {
    (acc[e.category] = acc[e.category] || []).push(e);
    return acc;
  }, {});

  if (error) return <ErrorState message={error} />;
  if (!exams) return <div className="skeleton h-96" />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
            Examinations
          </h1>
          <p className="text-sm text-slate-500">
            {exams.length} exams. Pick yours for a tailored practice plan.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Icon
            name="search"
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
          />
          <input
            className="input !pl-9"
            placeholder="Search exams…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search examinations"
          />
        </div>
      </div>
      {Object.keys(CATEGORY_NAMES).map((cat) =>
        grouped[cat]?.length ? (
          <section key={cat}>
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
              {CATEGORY_NAMES[cat]}
            </h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {grouped[cat].map((e) => (
                <Link
                  key={e.id}
                  to={`/exams/${e.id}`}
                  className="card p-4 hover:border-primary-400 hover:shadow-md transition-all group"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-11 h-11 rounded-xl bg-primary-700 text-white flex items-center justify-center text-xs font-extrabold shrink-0">
                      {e.code.slice(0, 6)}
                    </div>
                    <Icon
                      name="chevronRight"
                      className="w-5 h-5 text-slate-300 group-hover:text-primary-600 transition-colors"
                    />
                  </div>
                  <div className="font-bold mt-2 leading-snug">{e.name}</div>
                  <div className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                    {e.conducting_body}
                  </div>
                  <div className="text-[10px] mt-2 inline-block px-2 py-0.5 rounded-full bg-primary-50 dark:bg-primary-950 text-primary-800 dark:text-primary-300 font-semibold">
                    {e.question_count} questions
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null,
      )}
      {Object.keys(grouped).length === 0 && (
        <div className="card p-8 text-center text-sm text-slate-500">
          No exams match “{search}”.
        </div>
      )}
    </div>
  );
}

function ExamDetail({ id }) {
  const [exam, setExam] = useState(null);
  const [mockTests, setMockTests] = useState([]);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    endpoints
      .examinations(`?page_size=100`)
      .then((d) => {
        const found = (d.results ?? d).find((e) => String(e.id) === String(id));
        if (found) setExam(found);
        else setError("Examination not found.");
      })
      .catch((e) => setError(e.message));
    endpoints
      .mockTests(`?examination=${id}`)
      .then((d) => setMockTests(d.results ?? d))
      .catch(() => {});
  }, [id]);

  if (error) return <ErrorState message={error} />;
  if (!exam) return <div className="skeleton h-96" />;

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="card p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-primary-700 dark:text-primary-400 font-bold">
              {CATEGORY_NAMES[exam.category]}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-1 text-slate-800 dark:text-slate-100">
              {exam.name}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Conducted by {exam.conducting_body}
              {exam.official_url && (
                <>
                  {" "}
                  ·{" "}
                  <a
                    className="text-primary-700 dark:text-primary-400 hover:underline"
                    href={exam.official_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Official website ↗
                  </a>
                </>
              )}
            </p>
          </div>
          <div className="text-center rounded-2xl bg-primary-50 dark:bg-primary-950/40 px-5 py-3">
            <div className="text-2xl font-extrabold text-primary-800 dark:text-primary-200">
              {exam.question_count}
            </div>
            <div className="text-[10px] uppercase tracking-wide text-slate-500">
              MCQs available
            </div>
          </div>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 mt-4">
          {exam.description}
        </p>
        <div className="grid md:grid-cols-3 gap-3 mt-4 text-sm">
          <InfoBlock
            title="Eligibility"
            text={
              exam.eligibility ||
              "Refer to the official notification for eligibility details."
            }
          />
          <InfoBlock
            title="Exam Pattern"
            text={
              exam.exam_pattern ||
              "Pattern varies by stage; check official notification."
            }
          />
          <InfoBlock
            title="Syllabus"
            text={
              exam.syllabus ||
              "General studies, quantitative aptitude, reasoning, English and current affairs."
            }
          />
        </div>
        <div className="flex flex-wrap gap-2 mt-5">
          <button
            className="btn-primary"
            onClick={() =>
              navigate(
                `/practice?count=20&examination=${exam.id}&title=${encodeURIComponent(exam.name + " Practice")}`,
              )
            }
          >
            Practice 20 Questions
          </button>
          <button
            className="btn-ghost"
            onClick={() => navigate(`/pyq?examination=${exam.id}`)}
          >
            PYQs of {exam.name}
          </button>
        </div>
      </div>

      <div className="card p-5">
        <h2 className="font-bold text-slate-700 dark:text-slate-200 mb-3">
          Mock Tests for {exam.name}
        </h2>
        {mockTests.length === 0 ? (
          <p className="text-sm text-slate-500">
            No mock tests published for this exam yet.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {mockTests.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col"
              >
                <div className="text-sm font-bold leading-snug">{t.title}</div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {t.total_questions} questions · {t.time_limit_minutes} min ·
                  Passing {t.passing_marks} marks
                </div>
                <button
                  className="btn-primary mt-3 self-start !py-1.5 text-xs"
                  onClick={() => navigate(`/mock-tests/${t.id}`)}
                >
                  Attempt Mock Test →
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function InfoBlock({ title, text }) {
  return (
    <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3">
      <div className="text-[10px] uppercase font-bold tracking-wide text-slate-500">
        {title}
      </div>
      <p className="text-xs mt-1 leading-snug text-slate-600 dark:text-slate-300 whitespace-pre-line">
        {text}
      </p>
    </div>
  );
}
