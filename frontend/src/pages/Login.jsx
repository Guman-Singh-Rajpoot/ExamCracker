import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button, Input, PasswordInput, Card, Badge, LoadingSpinner } from "../components/ui";
import { Icon } from "../components/Icon";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [remember, setRemember] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(form.username, form.password);
      navigate("/dashboard");
    } catch (err) {
      setError(err.message || "Invalid credentials. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex">
      <div className="hidden lg:flex lg:w-1/2 bg-primary-950 relative flex-col justify-between p-12 xl:p-16 text-white overflow-hidden">
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-primary-600/40" />
        <div className="absolute -bottom-32 -right-16 w-[28rem] h-[28rem] rounded-full bg-secondary-600/30" />

        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-10">
            <div className="w-12 h-12 rounded-2xl bg-primary-700 text-white flex items-center justify-center font-extrabold text-2xl shadow-lg">EC</div>
            <div>
              <div className="text-2xl font-extrabold tracking-tight">ExamCracker</div>
              <div className="text-xs text-primary-200 uppercase tracking-[0.2em] mt-0.5 font-semibold">Competitive Exam Preparation</div>
            </div>
          </div>
          <h1 className="text-4xl xl:text-5xl font-extrabold leading-[1.1] tracking-tight mb-6 max-w-xl">
            Your Journey to Government Exam Success Starts Here.
          </h1>
          <p className="text-primary-100/90 text-lg leading-relaxed mb-8 max-w-xl">
            Daily current affairs, exam-wise question banks, timed mock tests with detailed analytics, and spaced-repetition revision — all in one place.
          </p>
          <ul className="space-y-3 text-sm text-primary-100/90">
            {[
              "10, 20, 30 or 50-question daily current affairs sets",
              "Previous-year questions with detailed explanations",
              "Mock tests with negative marking and percentile ranking",
              "Smart revision of your weak topics",
              "Performance analytics and subject-wise insights",
            ].map((s, i) => (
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
          <p className="text-[10px] text-primary-300/70 mt-4 text-center max-w-xs mx-auto leading-relaxed">
            Sample content is clearly labelled. Verify all current affairs from official sources before relying on them.
          </p>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 md:p-12 bg-slate-50 dark:bg-slate-950">
        <Card className="w-full max-w-md shadow-2xl border-slate-200/70 dark:border-slate-800/70 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl">
          <div className="p-8 sm:p-10">
            <div className="lg:hidden mb-6">
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-primary-700 flex items-center justify-center text-white font-extrabold">EC</div>
                <span className="font-extrabold text-xl text-primary-900 dark:text-primary-100">ExamCracker</span>
              </div>
            </div>
            <h2 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 mb-1">Welcome back</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-8">Sign in to continue your exam preparation</p>

            {error && (
              <div className="mb-6 rounded-xl bg-error-50 dark:bg-error-950/20 border border-error-200 dark:border-error-900/30 p-4 text-sm text-error-700 dark:text-error-300 flex items-start gap-3">
                <Icon name="x" className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={2} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={submit} className="space-y-5">
              <Input label="Username" autoComplete="username" autoFocus required value={form.username} onChange={set("username")} />
              <PasswordInput label="Password" autoComplete="current-password" required value={form.password} onChange={set("password")} />
              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2">
                  <input
                    id="remember"
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-primary-600 focus:ring-primary-500 bg-white dark:bg-slate-800"
                  />
                  <label htmlFor="remember" className="text-sm text-slate-600 dark:text-slate-400 cursor-pointer select-none">Remember me</label>
                </div>

              </div>
              <Button type="submit" variant="primary" className="w-full py-3 text-base" disabled={busy}>
                {busy ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Signing in
                  </>
                ) : (
                  "Sign In"
                )}
              </Button>
            </form>
            <p className="text-sm text-center text-slate-500 dark:text-slate-400 mt-6">
              New here?{" "}
              <Link to="/register" className="text-primary-700 dark:text-primary-400 font-semibold hover:underline">
                Create an account
              </Link>
            </p>
            <div className="mt-6 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 p-4 text-xs text-slate-400 dark:text-slate-500">
              <div className="flex items-center gap-2 mb-2">
                <Badge variant="neutral">Dev only</Badge>
                <span className="font-semibold text-slate-600 dark:text-slate-300">Development credentials</span>
              </div>
              <div className="space-y-1 text-xs text-slate-500 dark:text-slate-400 font-mono">
                <div>Student: <span className="text-slate-700 dark:text-slate-300">demo_student</span> / <span className="text-primary-700 dark:text-primary-400">student123</span></div>
                <div>Admin: <span className="text-slate-700 dark:text-slate-300">admin</span> / <span className="text-primary-700 dark:text-primary-400">admin123</span></div>
              </div>
              <p className="text-[10px] text-slate-400 mt-3">These credentials are for development only and are not valid on production.</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}