import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button, Input, PasswordInput, Card, LoadingSpinner } from "../components/ui";
import { Icon } from "../components/Icon";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    first_name: "",
    last_name: "",
    language: "en",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState({});

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const validate = () => {
    const next = {};
    if (form.username.trim().length < 3) next.username = "Username must be at least 3 characters.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) next.email = "Enter a valid email address.";
    if (form.password.length < 8) next.password = "Password must be at least 8 characters.";
    if (confirm !== form.password) next.confirm = "Passwords do not match.";
    setTouched(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      setError("Please fix the highlighted fields before continuing.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await register({
        ...form,
        username: form.username.trim(),
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
      });
      navigate("/dashboard");
    } catch (err) {
      const detail =
        err.data && typeof err.data === "object"
          ? Object.entries(err.data)
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(" ") : v}`)
              .join(" ")
          : err.message;
      setError(detail || "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  const err = (key) => touched[key] || "";

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex">
      <div className="hidden lg:flex lg:w-1/2 bg-primary-950 relative flex-col justify-between p-12 xl:p-16 text-white overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-primary-600/40" />
        <div className="absolute -bottom-32 -left-16 w-[28rem] h-[28rem] rounded-full bg-secondary-600/30" />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-12 h-12 rounded-2xl bg-primary-700 text-white flex items-center justify-center font-extrabold text-2xl shadow-lg">EC</div>
            <div>
              <div className="text-2xl font-extrabold tracking-tight">ExamCracker</div>
              <div className="text-xs text-primary-200 uppercase tracking-[0.2em] mt-0.5 font-semibold">Competitive Exam Preparation</div>
            </div>
          </div>
          <h1 className="text-4xl xl:text-5xl font-extrabold leading-[1.1] tracking-tight mb-6 max-w-xl">
            Start your exam preparation journey today.
          </h1>
          <p className="text-primary-100/90 text-lg leading-relaxed mb-8 max-w-xl">
            Join thousands of aspirants preparing for SSC, UPSC, Banking, Railways, Defence and other competitive exams. Free to get started.
          </p>
          <ul className="space-y-3 text-sm text-primary-100/90">
            {[ "Daily current affairs with verified sources", "Previous-year questions with detailed explanations", "Timed mock tests with negative marking", "Smart revision and performance analytics" ].map((s, i) => (
              <li key={i} className="flex items-start gap-3">
                <div className="mt-0.5 flex shrink-0 items-center justify-center w-5 h-5 rounded-full bg-secondary-500 text-white text-xs font-bold">{i + 1}</div>
                {s}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 mt-auto">
          <div className="grid md:grid-cols-3 gap-4 pt-8 border-t border-primary-800/40">
            <div>
              <div className="text-[10px] text-primary-300/70 uppercase tracking-wider font-semibold mb-0.5">Exams Covered</div>
              <div className="text-xl font-bold text-white">20+</div>
            </div>
            <div>
              <div className="text-[10px] text-primary-300/70 uppercase tracking-wider font-semibold mb-0.5">Question Bank</div>
              <div className="text-xl font-bold text-white">50k+</div>
            </div>
            <div>
              <div className="text-[10px] text-primary-300/70 uppercase tracking-wider font-semibold mb-0.5">Mock Tests</div>
              <div className="text-xl font-bold text-white">100+</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 md:p-12 bg-slate-50 dark:bg-slate-950">
        <Card className="w-full max-w-md shadow-2xl border-slate-200/70 dark:border-slate-800/70 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl">
          <div className="p-8 sm:p-10">
            <div className="lg:hidden mb-6">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-primary-700 flex items-center justify-center text-white font-extrabold">EC</div>
                <div className="text-xl font-extrabold tracking-tight">ExamCracker</div>
              </div>
            </div>
            <h2 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">Create your account</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 mb-6">Start your preparation in minutes.</p>
            {error && (
              <div className="mb-5 rounded-xl bg-error-50 dark:bg-error-950/20 border border-error-200 dark:border-error-900/30 p-3.5 text-sm text-error-700 dark:text-error-300 flex items-start gap-2.5">
                <Icon name="x" className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} />
                <span>{error}</span>
              </div>
            )}
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Full name</label>
                <div className="grid grid-cols-2 gap-3">
                  <Input placeholder="First name" value={form.first_name} onChange={set("first_name")} />
                  <Input placeholder="Last name" value={form.last_name} onChange={set("last_name")} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Username *</label>
                <Input placeholder="e.g. aspirant_01" value={form.username} onChange={set("username")} error={err("username")} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Email *</label>
                <Input type="email" placeholder="you@example.com" value={form.email} onChange={set("email")} error={err("email")} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Password *</label>
                <PasswordInput value={form.password} onChange={set("password")} error={err("password")} />
                <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-success-500" /> 8+ characters</span>
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-success-500" /> Upper & lowercase</span>
                  <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-success-500" /> One number</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Confirm password *</label>
                <PasswordInput value={confirm} onChange={(e) => setConfirm(e.target.value)} error={err("confirm")} />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">Language</label>
                <select className="input" value={form.language} onChange={set("language")}>
                  <option value="en">English</option>
                  <option value="hi">हिन्दी</option>
                </select>
              </div>
              <Button type="submit" variant="primary" className="w-full py-3" disabled={busy}>
                {busy ? <span className="flex items-center justify-center gap-2"><LoadingSpinner className="w-4 h-4" /> Creating account…</span> : "Create account"}
              </Button>
            </form>
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center mt-6">
              Already have an account? <Link to="/login" className="font-semibold text-primary-700 dark:text-primary-400 hover:underline">Sign in</Link>
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}