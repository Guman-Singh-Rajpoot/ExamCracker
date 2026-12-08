import { useEffect, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { endpoints } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/ThemeContext";
import { Icon } from "../components/Icon";
import { Card, Badge } from "../components/ui";

const NAV_LINKS = [
  { to: "/exams", key: "exams", icon: "exams", label: "Exams" },
  { to: "/current-affairs", key: "currentAffairs", icon: "affairs", label: "Current Affairs" },
  { to: "/practice", key: "practice", icon: "practice", label: "Practice" },
  { to: "/mock-tests", key: "mockTests", icon: "mock", label: "Mock Tests" },
];

const FLAGSHIP_EXAMS = [
  { name: "UPSC Civil Services", code: "UPSC", category: "Government & Civil Services", questions: 12400 },
  { name: "SSC CGL / CHSL", code: "SSC", category: "SSC Examinations", questions: 15800 },
  { name: "Banking (IBPS / SBI)", code: "BANK", category: "Banking Examinations", questions: 9200 },
  { name: "Railways (RRB)", code: "RRB", category: "Railway Examinations", questions: 7600 },
  { name: "Defence (NDA / CDS)", code: "DEF", category: "Defence Examinations", questions: 4300 },
  { name: "State PSC", code: "STATE", category: "State PSC", questions: 6100 },
];

const FAQS = [
  { q: "How does ExamCracker adapt to my preparation?", a: "The platform analyses your mock-test and practice accuracy to surface weak topics, then schedules smart spaced-repetition reviews for them." },
  { q: "Are the questions based on real exam papers?", a: "We maintain a bank of previous-year questions sourced from official notifications, plus newly authored questions routed through editorial review before publishing." },
  { q: "How are mock tests timed and graded?", a: "Mock tests mirror real CBT conditions with a countdown timer, question palette, mark-for-review and automatic submission when time expires." },
  { q: "Is current affairs content verified?", a: "Stories are linked to sources and flagged as sample content where verification is pending. Always cross-check with official publications before an exam." },
];

export default function Landing() {
  const { user } = useAuth();
  const [exams, setExams] = useState(null);
  const [, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    endpoints
      .examinations("?page_size=100")
      .then((d) => setExams(d.results ?? d))
      .catch(() => setError(""));
  }, [user]);

  const examList = exams && exams.length > 0 ? exams : FLAGSHIP_EXAMS;

  const primaryCta = user ? { to: "/dashboard", label: "Start Preparing" } : { to: "/register", label: "Start Preparing" };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200">
      <PublicNav />
      <Hero primaryCta={primaryCta} />
      <SupportedExams examList={examList} loading={!exams && !!user} />
      <CurrentAffairsTeaser />
      <PracticeTeaser />
      <MockTeaser />
      <PyqTeaser />
      <RevisionTeaser />
      <PerformanceTeaser />
      <HowItWorks />
      <Faq />
      <CtaBanner />
      <PublicFooter />
    </div>
  );
}

function PublicNav() {
  const { user } = useAuth();
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 dark:border-slate-800/70 bg-white/85 dark:bg-slate-900/85 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="w-10 h-10 rounded-2xl bg-primary-700 text-white flex items-center justify-center font-extrabold text-lg shadow-lg shadow-primary-700/30">EC</span>
          <span className="font-extrabold text-xl tracking-tight text-primary-900 dark:text-primary-100">ExamCracker</span>
        </Link>
        <nav className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === "/"} className={({ isActive }) => `px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${isActive ? "text-primary-700 dark:text-primary-300 bg-primary-50 dark:bg-primary-900/30" : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"}`}>
              {t(l.key)}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {user ? (
            <Link to="/dashboard" className="btn-primary text-sm px-4 py-2">Open Dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="px-4 py-2 text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-primary-700 dark:hover:text-primary-300">Login</Link>
              <Link to="/register" className="btn-primary text-sm px-5 py-2.5">Get Started</Link>
            </>
          )}
          <button onClick={() => setOpen((v) => !v)} className="lg:hidden p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Menu">
            <Icon name="menu" className="w-6 h-6" />
          </button>
        </div>
      </div>
      {open && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-1">
          {NAV_LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === "/"} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${isActive ? "bg-primary-700 text-white" : "text-slate-600 dark:text-slate-300"}`}>
              <Icon name={l.icon} className="w-5 h-5" /> {t(l.key)}
            </NavLink>
          ))}
          <div className="flex items-center gap-2 pt-2">
            {user ? (
              <Link to="/dashboard" onClick={() => setOpen(false)} className="btn-primary text-sm text-center">Open Dashboard</Link>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)} className="btn-outline text-sm text-center">Login</Link>
                <Link to="/register" onClick={() => setOpen(false)} className="btn-primary text-sm text-center">Get Started</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

function Hero({ primaryCta }) {
  const { user } = useAuth();
  const goCta = user ? "/dashboard" : "/register";
  const goExplore = "/exams";
  return (
    <section className="relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-2 gap-12 items-center">
        <div className="animate-fade-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary-200 dark:border-primary-900/50 bg-primary-50 dark:bg-primary-900/20 px-3 py-1.5 mb-6">
            <span className="w-2 h-2 rounded-full bg-success-500" />
            <span className="text-xs font-bold text-primary-700 dark:text-primary-300 uppercase tracking-wide">Trusted by exam aspirants</span>
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.05]">
            Crack Your Dream Exam.
            <br />
            <span className="text-primary-700 dark:text-primary-300">One Day at a Time.</span>
          </h1>
          <p className="mt-6 text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
            Prepare smarter with daily current affairs, exam-wise question banks, realistic mock tests, and personalized performance analytics.
          </p>
          <div className="mt-9 flex flex-col sm:flex-row gap-3">
            <Link to={goCta} className="btn-primary lg:px-7 py-3 text-base flex items-center justify-center gap-2">
              {primaryCta.label} <Icon name="arrowRight" className="w-4 h-4" />
            </Link>
            <Link to={goExplore} className="btn-outline lg:px-7 py-3 text-base flex items-center justify-center gap-2">
              Explore Exams
            </Link>
          </div>
          <div className="mt-10 flex flex-wrap gap-x-8 gap-y-4">
            {[
              { icon: "check", label: "Daily current affairs" },
              { icon: "check", label: "Real exam questions" },
              { icon: "check", label: "Timed mock tests" },
            ].map((s, i) => (
              <div key={i} className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <span className="w-5 h-5 rounded-full bg-success-50 text-success-600 flex items-center justify-center">
                  <Icon name="check" className="w-3 h-3" strokeWidth={3} />
                </span>
                {s.label}
              </div>
            ))}
          </div>
        </div>
        <div className="relative hidden lg:block">
          <HeroVisual />
        </div>
      </div>
    </section>
  );
}

function HeroVisual() {
  return (
    <div className="relative">
      <Card className="p-6 rounded-3xl border-slate-200/80 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900">
        <div className="flex items-center justify-between mb-5">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Daily Challenge</div>
            <div className="text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">Day {23 + (new Date().getDate() % 7)} of your streak</div>
          </div>
          <Badge variant="success">On track</Badge>
        </div>
        <div className="space-y-3">
          {[
            { label: "Polity & governance", pct: 80, tone: "bg-success-500" },
            { label: "Economy & banking", pct: 62, tone: "bg-primary-600" },
            { label: "Science & tech", pct: 45, tone: "bg-warning-500" },
          ].map((r) => (
            <div key={r.label}>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-semibold text-slate-700 dark:text-slate-200">{r.label}</span>
                <span className="font-bold text-slate-500">{r.pct}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div className={`h-full ${r.tone} rounded-full`} style={{ width: `${r.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 flex items-center justify-center">
              <Icon name="target" className="w-5 h-5" />
            </span>
            <div>
              <div className="text-sm font-bold text-slate-800 dark:text-slate-100">1,240 XP earned</div>
              <div className="text-[11px] text-slate-500">Keep the momentum going</div>
            </div>
          </div>
          <Icon name="fire" className="w-6 h-6 text-warning-500" />
        </div>
      </Card>
      <div className="absolute -top-6 -right-4 w-28 h-28 rounded-3xl bg-primary-100 dark:bg-primary-900/40 -z-10" />
      <div className="absolute -bottom-8 -left-6 w-20 h-20 rounded-2xl bg-success-100 dark:bg-success-900/30 -z-10" />
    </div>
  );
}

function SupportedExams({ examList, loading }) {
  return (
    <section className="py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="section-title">Supported examinations</div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">Every major competitive exam, one platform</h2>
          <p className="mt-3 text-slate-600 dark:text-slate-300">UPSC, SSC, Banking, Railways, Defence, State PSC and more — with exam-specific question banks and mock tests.</p>
        </div>
        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="card p-6 animate-pulse h-44" />
            ))}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {examList.slice(0, 6).map((e, i) => (
              <Link key={`${e.code}-${i}`} to={e.id ? `/exams/${e.id}` : "/exams"} className="card p-6 card-hover group">
                <div className="flex items-start justify-between mb-4">
                  <span className="w-12 h-12 rounded-2xl bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 flex items-center justify-center font-extrabold">{String(e.code || "").slice(0, 2)}</span>
                  <Icon name="chevronRight" className="w-5 h-5 text-slate-300 group-hover:text-primary-600 transition-colors" />
                </div>
                <div className="font-bold text-lg text-slate-800 dark:text-slate-100 leading-snug">{e.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{e.category}</div>
                <div className="text-[11px] text-slate-400 mt-3">{e.question_count ? `${e.question_count.toLocaleString()} MCQs available` : "Question bank"}</div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function CurrentAffairsTeaser() {
  return (
    <section className="bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800 py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <div className="section-title">Daily current affairs</div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">News that matters for your exam, daily</h2>
          <p className="mt-3 text-slate-600 dark:text-slate-300">Exam-relevant stories with source attribution, daily quizzes and practice sets built from the same content.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/current-affairs" className="btn-primary">Browse today's affairs</Link>
            <Link to="/current-affairs" className="btn-outline">View archive</Link>
          </div>
        </div>
        <div className="space-y-4">
          {[
            { tag: "Polity", text: "Parliament passes landmark accountability bill" },
            { tag: "Economy", text: "RBI announces new monetary policy framework" },
            { tag: "Science", text: "ISRO successfully tests reusable launch vehicle" },
          ].map((n, i) => (
            <div key={i} className="card p-5 flex items-start gap-4">
              <span className="badge badge-secondary shrink-0">{n.tag}</span>
              <div>
                <div className="font-semibold text-slate-800 dark:text-slate-100 leading-snug">{n.text}</div>
                <div className="text-[11px] text-slate-400 mt-1.5 flex items-center gap-1.5">
                  <Icon name="shield" className="w-3.5 h-3.5" /> Source attribution · Exam relevance mapped
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function PracticeTeaser() {
  return (
    <section className="py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <div className="section-title">Practice questions</div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">Single and multiple correct MCQs with explanations</h2>
          <p className="mt-3 text-slate-600 dark:text-slate-300">Build custom sessions by exam, subject, topic, difficulty and question type. Instant grading with per-type marking schemes.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/practice" className="btn-primary">Start practicing</Link>
            <Link to="/pyq" className="btn-outline">Previous year questions</Link>
          </div>
        </div>
        <div className="card p-6">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-3">Sample question card</div>
          <div className="text-sm font-semibold text-slate-800 dark:text-slate-100 leading-snug mb-4">Which of the following is the correct parliamentary procedure to pass urgent legislation?</div>
          <div className="space-y-2">
            {["Motion moved by the opposition", "Ordinance promulgated by the President", "Special majority in both houses", "None of the above"].map((o, i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm text-slate-600 dark:text-slate-300">
                <span className="w-6 h-6 rounded-full border border-slate-300 dark:border-slate-600 flex items-center justify-center text-xs font-bold text-slate-400">{String.fromCharCode(65 + i)}</span>
                {o}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function MockTeaser() {
  return (
    <section className="bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800 py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <div className="section-title">Mock test experience</div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">Realistic CBT, minus the anxiety</h2>
          <p className="mt-3 text-slate-600 dark:text-slate-300">Full-length timed simulations with countdown, question palette, mark-for-review and automatic submission when time expires.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/mock-tests" className="btn-primary">Take a mock test</Link>
            <Link to="/performance" className="btn-outline">View analytics</Link>
          </div>
        </div>
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-5">
            <span className="w-10 h-10 rounded-xl bg-error-50 text-error-600 flex items-center justify-center">
              <Icon name="clock" className="w-5 h-5" />
            </span>
            <div>
              <div className="font-bold text-slate-800 dark:text-slate-100">Timer running · 24:32 remaining</div>
              <div className="text-xs text-slate-500">Full-length · 180 minutes · Negative marking</div>
            </div>
          </div>
          <div className="grid grid-cols-10 gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <div key={n} className={`aspect-square rounded-lg text-xs font-bold flex items-center justify-center ${n <= 4 ? "bg-success-500 text-white" : n === 5 ? "bg-warning-400 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-400"}`}>{n}</div>
            ))}
          </div>
          <div className="mt-5 text-xs text-slate-500 dark:text-slate-400">Question palette with answered / marked-for-review states.</div>
        </div>
      </div>
    </section>
  );
}

function PyqTeaser() {
  return (
    <section className="py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <div className="section-title">Previous year questions</div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">Real questions, real exam patterns</h2>
          <p className="mt-3 text-slate-600 dark:text-slate-300">Filter by examination and year. Explanations included for every question.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/pyq" className="btn-primary">Practice PYQs</Link>
          </div>
        </div>
        <div className="card p-6">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-3">Year filter · 2024</div>
          {["GS Paper: Constitution & polity", "GS Paper: Economy & current affairs", "CSAT: Logical reasoning"].map((t, i) => (
            <div key={i} className="flex items-center justify-between py-3 border-b border-slate-100 dark:border-slate-800 last:border-0">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-200">{t}</span>
              <span className="badge badge-neutral">PYQ</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function RevisionTeaser() {
  return (
    <section className="bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800 py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <div className="section-title">Smart revision</div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">Spaced repetition for long-term retention</h2>
          <p className="mt-3 text-slate-600 dark:text-slate-300">The revision queue schedules questions by interval, ease factor and past performance.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/revision" className="btn-primary">Open revision queue</Link>
          </div>
        </div>
        <div className="card p-6">
          <div className="flex items-center gap-3 mb-4">
            <span className="w-10 h-10 rounded-xl bg-warning-50 text-warning-600 flex items-center justify-center">
              <Icon name="clock" className="w-5 h-5" />
            </span>
            <div>
              <div className="font-bold text-slate-800 dark:text-slate-100">Due for revision</div>
              <div className="text-xs text-slate-500">Next interval in 2 days · Ease 2.4</div>
            </div>
          </div>
          <div className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">Review your incorrect-answer notebook and due queue together to close gaps faster.</div>
        </div>
      </div>
    </section>
  );
}

function PerformanceTeaser() {
  return (
    <section className="py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="card p-8 lg:p-12 flex flex-col lg:flex-row items-center gap-8">
          <div className="flex-1 text-center lg:text-left">
            <div className="section-title">Performance analytics</div>
            <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">Know your numbers, fix your weaknesses</h2>
            <p className="mt-3 text-slate-600 dark:text-slate-300">Accuracy trends, subject-wise and difficulty-wise breakdowns, ranks and percentiles.</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 w-full lg:w-1/2">
            {[
              { icon: "check", value: "92%", label: "Average accuracy" },
              { icon: "award", value: "#4", label: "Mock rank" },
              { icon: "fire", value: "12", label: "Day streak" },
            ].map((s) => (
              <div key={s.label} className="card p-5 text-center">
                <Icon name={s.icon} className="w-6 h-6 text-primary-600 mx-auto mb-2" />
                <div className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">{s.value}</div>
                <div className="text-[10px] uppercase tracking-wide text-slate-500 mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    { icon: "target", title: "Diagnose", text: "Take a diagnostic mock test to map strengths and weak areas." },
    { icon: "news", title: "Learn", text: "Daily current affairs and exam-wise content built around your syllabus." },
    { icon: "listChecks", title: "Practice", text: "Custom single & multiple correct question sessions with explanations." },
    { icon: "award", title: "Compete", text: "Timed mock tests with negative marking, ranks and percentiles." },
  ];
  return (
    <section className="py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="section-title">How it works</div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">From syllabus to success in four steps</h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {steps.map((s, i) => (
            <div key={s.title} className="card p-6 text-center">
              <span className="w-14 h-14 mx-auto rounded-2xl bg-primary-50 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 flex items-center justify-center mb-4">
                <Icon name={s.icon} className="w-7 h-7" />
              </span>
              <div className="font-bold text-slate-800 dark:text-slate-100">{i + 1}. {s.title}</div>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">{s.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section className="bg-white dark:bg-slate-900 border-y border-slate-200 dark:border-slate-800 py-16 lg:py-24">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <div className="section-title">FAQ</div>
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-2">Frequently asked questions</h2>
        </div>
        <div className="space-y-3">
          {FAQS.map((f, i) => (
            <div key={i} className="card overflow-hidden">
              <button onClick={() => setOpen((v) => v === i ? -1 : i)} className="w-full flex items-center justify-between gap-4 px-6 py-4 text-left">
                <span className="font-semibold text-slate-800 dark:text-slate-100">{f.q}</span>
                <Icon name="chevronRight" className={`w-5 h-5 text-slate-400 transition-transform ${open === i ? "rotate-90" : ""}`} />
              </button>
              {open === i && <div className="px-6 pb-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{f.a}</div>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CtaBanner() {
  const { user } = useAuth();
  const goCta = user ? "/dashboard" : "/register";
  return (
    <section className="py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <Card className="p-10 lg:p-14 text-center bg-primary-700 dark:bg-primary-900 border-0">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-white/10 flex items-center justify-center mb-6">
            <Icon name="sparkles" className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-3xl font-extrabold text-white tracking-tight">Ready to crack your dream exam?</h2>
          <p className="mt-3 text-primary-100 max-w-xl mx-auto">Join thousands of aspirants preparing smarter every day. Free to start.</p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <Link to={goCta} className="btn-secondary lg:px-8 py-3 text-base">Start Preparing</Link>
            <Link to="/login" className="btn-outline border-white/40 text-white hover:bg-white/10 lg:px-8 py-3 text-base">I already have an account</Link>
          </div>
        </Card>
      </div>
    </section>
  );
}

function PublicFooter() {
  const { t } = useLang();
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="w-9 h-9 rounded-xl bg-primary-700 text-white flex items-center justify-center font-extrabold">EC</span>
            <span className="font-extrabold text-lg text-primary-900 dark:text-primary-100">ExamCracker</span>
          </div>
          <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">Daily current affairs and competitive exam preparation for UPSC, SSC, Banking, Railways, Defence and more.</p>
        </div>
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Product</div>
          <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <Link to="/exams" className="block hover:text-primary-700 dark:hover:text-primary-300">Exams</Link>
            <Link to="/current-affairs" className="block hover:text-primary-700 dark:hover:text-primary-300">Current Affairs</Link>
            <Link to="/practice" className="block hover:text-primary-700 dark:hover:text-primary-300">Practice</Link>
            <Link to="/mock-tests" className="block hover:text-primary-700 dark:hover:text-primary-300">Mock Tests</Link>
          </div>
        </div>
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Company</div>
          <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <span className="block">About</span>
            <span className="block">Contact</span>
            <span className="block">Privacy</span>
            <span className="block">Terms</span>
          </div>
        </div>
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">Support</div>
          <div className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <Link to="/login" className="block hover:text-primary-700 dark:hover:text-primary-300">Login</Link>
            <Link to="/register" className="block hover:text-primary-700 dark:hover:text-primary-300">Register</Link>
            <span className="block">Help center</span>
          </div>
        </div>
      </div>
      <div className="border-t border-slate-100 dark:border-slate-800 py-5 text-center text-xs text-slate-400">
        &copy; {new Date().getFullYear()} ExamCracker. All rights reserved. · {t("tagline")}
      </div>
    </footer>
  );
}