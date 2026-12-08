import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { endpoints } from "../api/client";
import Icon from "../components/Icon";
export default function PYQ() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [exams, setExams] = useState([]);
  const [examination, setExamination] = useState(
    searchParams.get("examination") || "",
  );
  const [year, setYear] = useState("");
  const [count, setCount] = useState(10);
  const navigate = useNavigate();
  useEffect(() => {
    endpoints
      .examinations("?page_size=100")
      .then((d) => setExams(d.results ?? d))
      .catch(() => {});
  }, []);
  const years = Array.from(
    { length: 15 },
    (_, i) => new Date().getFullYear() - i,
  );
  const launch = () => {
    const params = new URLSearchParams();
    params.set("count", count);
    params.set("pyq", "true");
    if (examination) params.set("examination", examination);
    if (year) params.set("year", year);
    params.set("title", "Previous Year Questions");
    navigate(`/practice?${params.toString()}`);
  };
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {" "}
      <div>
        {" "}
        <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
          Previous Year Questions
        </h1>{" "}
        <p className="text-sm text-slate-500">
          Real questions asked in actual examinations, with year filter and
          detailed explanations.
        </p>{" "}
      </div>{" "}
      <div className="card p-5 sm:p-6 space-y-4">
        {" "}
        <label className="block">
          {" "}
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
            Examination
          </span>{" "}
          <select
            className="input mt-1"
            value={examination}
            onChange={(e) => {
              setExamination(e.target.value);
              setSearchParams(
                e.target.value ? { examination: e.target.value } : {},
              );
            }}
          >
            {" "}
            <option value="">All examinations</option>{" "}
            {exams.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}{" "}
          </select>{" "}
        </label>{" "}
        <label className="block">
          {" "}
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
            Year
          </span>{" "}
          <select
            className="input mt-1"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          >
            {" "}
            <option value="">All years</option>{" "}
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}{" "}
          </select>{" "}
        </label>{" "}
        <label className="block">
          {" "}
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
            Number of questions
          </span>{" "}
          <select
            className="input mt-1"
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
          >
            {" "}
            {[10, 20, 30, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}{" "}
          </select>{" "}
        </label>{" "}
        <button className="btn-primary w-full py-2.5" onClick={launch}>
          Start PYQ Practice <Icon name="chevronRight" className="w-4 h-4" />
        </button>{" "}
        <p className="text-[11px] text-slate-400">
          PYQs enter the bank through the admin content workflow with source
          attribution. Seed data includes sample questions only — no fabricated
          "real" PYQs.
        </p>{" "}
      </div>{" "}
    </div>
  );
}
