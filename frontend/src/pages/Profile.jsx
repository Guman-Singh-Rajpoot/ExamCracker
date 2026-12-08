import { useEffect, useState } from "react";
import { endpoints } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useTheme, useLang } from "../context/ThemeContext";
import Icon from "../components/Icon";
export default function Profile() {
  const { user, refreshUser } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLang } = useLang();
  const [form, setForm] = useState(null);
  const [studentForm, setStudentForm] = useState(null);
  const [exams, setExams] = useState([]);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    endpoints
      .examinations("?page_size=100")
      .then((d) => setExams(d.results ?? d))
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
      });
      setStudentForm({
        target_exam_id: user.profile?.target_exam_id ?? "",
        daily_practice_target: user.profile?.daily_practice_target ?? 10,
        state: user.profile?.state ?? "",
      });
    }
  }, [user]);
  if (!form) return <div className="skeleton h-96" />;
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    setError("");
    try {
      await endpoints.updateProfile(form);
      await endpoints.updateStudentProfile({
        ...studentForm,
        target_exam_id: studentForm.target_exam_id || null,
      });
      await refreshUser();
      setMsg("Profile saved.");
    } catch (err) {
      setError(err.message || "Could not save profile.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      {" "}
      <div className="card p-6 flex flex-col sm:flex-row items-center gap-5">
        {" "}
        <div className="w-20 h-20 rounded-2xl bg-primary-700 text-white flex items-center justify-center text-2xl font-extrabold">
          {user?.username?.slice(0, 2).toUpperCase()}
        </div>{" "}
        <div className="text-center sm:text-left">
          {" "}
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
            {user?.first_name || user?.last_name
              ? `${user.first_name} ${user.last_name}`.trim()
              : user?.username}
          </h1>{" "}
          <p className="text-sm text-slate-500">
            @{user?.username} · {user?.is_admin ? "Administrator" : "Student"}
          </p>{" "}
          <div className="flex flex-wrap gap-2 mt-2 justify-center sm:justify-start text-[11px]">
            {" "}
            <span className="px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 font-bold flex items-center gap-1">
              <Icon name="fire" className="w-3.5 h-3.5" />{" "}
              {user?.profile?.current_streak ?? 0}-day streak
            </span>{" "}
            <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
              Joined{" "}
              {new Date(user?.date_joined).toLocaleDateString("en-IN", {
                month: "short",
                year: "numeric",
              })}
            </span>{" "}
          </div>{" "}
        </div>{" "}
      </div>{" "}
      <form onSubmit={save} className="card p-5 sm:p-6 space-y-4">
        {" "}
        <h2 className="font-bold text-slate-700 dark:text-slate-200">
          Account Details
        </h2>{" "}
        {msg && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-700 dark:text-emerald-300 text-sm px-3 py-2">
            {msg}
          </div>
        )}{" "}
        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 text-red-700 dark:text-red-300 text-sm px-3 py-2">
            {error}
          </div>
        )}{" "}
        <div className="grid sm:grid-cols-2 gap-4">
          {" "}
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              First name
            </span>
            <input
              className="input mt-1"
              value={form.first_name}
              onChange={(e) => setForm({ ...form, first_name: e.target.value })}
            />
          </label>{" "}
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Last name
            </span>
            <input
              className="input mt-1"
              value={form.last_name}
              onChange={(e) => setForm({ ...form, last_name: e.target.value })}
            />
          </label>{" "}
          <label className="block sm:col-span-2">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Email
            </span>
            <input
              className="input mt-1"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </label>{" "}
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Target exam
            </span>{" "}
            <select
              className="input mt-1"
              value={studentForm.target_exam_id}
              onChange={(e) =>
                setStudentForm({
                  ...studentForm,
                  target_exam_id: e.target.value,
                })
              }
            >
              {" "}
              <option value="">— Select —</option>{" "}
              {exams.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}{" "}
            </select>{" "}
          </label>{" "}
          <label className="block">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              Daily practice target (questions)
            </span>
            <input
              className="input mt-1"
              type="number"
              min={1}
              max={500}
              value={studentForm.daily_practice_target}
              onChange={(e) =>
                setStudentForm({
                  ...studentForm,
                  daily_practice_target: Number(e.target.value),
                })
              }
            />
          </label>{" "}
          <label className="block sm:col-span-2">
            <span className="text-xs font-semibold text-slate-500 uppercase">
              State
            </span>
            <input
              className="input mt-1"
              value={studentForm.state}
              onChange={(e) =>
                setStudentForm({ ...studentForm, state: e.target.value })
              }
              placeholder="Uttar Pradesh"
            />
          </label>{" "}
        </div>{" "}
        <div className="border-t border-slate-100 dark:border-slate-800 pt-4 flex flex-wrap items-center gap-3">
          {" "}
          <button
            type="button"
            onClick={toggleLang}
            className="btn-ghost text-xs"
          >
            Language: <strong>{lang === "hi" ? "हिन्दी" : "English"}</strong> —
            switch
          </button>{" "}
          <button
            type="button"
            onClick={toggleTheme}
            className="btn-ghost text-xs"
          >
            Theme: <strong>{theme === "dark" ? "Dark" : "Light"}</strong> —
            switch
          </button>{" "}
          <button type="submit" className="btn-primary ml-auto" disabled={busy}>
            {busy ? "Saving…" : "Save Changes"}
          </button>{" "}
        </div>{" "}
      </form>{" "}
    </div>
  );
}
