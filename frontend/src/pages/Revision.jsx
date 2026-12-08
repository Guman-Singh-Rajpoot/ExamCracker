import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { endpoints } from '../api/client';
import { ErrorState, EmptyHint } from './Dashboard';
import { useLang } from '../context/ThemeContext';

export default function Revision() {
  const { pick } = useLang();
  const navigate = useNavigate();
  const [tab, setTab] = useState('queue');
  const [queue, setQueue] = useState(null);
  const [incorrect, setIncorrect] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    endpoints.revisionQueue().then(setQueue).catch((e) => setError(e.message));
    endpoints.incorrectNotebook().then(setIncorrect).catch((e) => setError(e.message));
  }, []);

  if (error) return <ErrorState message={error} />;

  const dueIds = (queue || []).slice(0, 20).map((q) => q.question.id);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">Smart Revision</h1>
        <p className="text-sm text-slate-500">Spaced repetition schedule + your incorrect-answer notebook.</p>
      </div>

      <div className="flex gap-1 p-1 rounded-2xl bg-slate-200/60 dark:bg-slate-800 w-fit">
        {[['queue', `Due for Revision${queue ? ` (${queue.length})` : ''}`], ['incorrect', `Incorrect Notebook${incorrect ? ` (${incorrect.length})` : ''}`]].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)} className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${tab === key ? 'bg-white dark:bg-slate-900 shadow text-primary-800 dark:text-primary-300' : 'text-slate-500'}`}>{label}</button>
        ))}
      </div>

      {tab === 'queue' && (
        <>
          {dueIds.length > 0 && (
            <button className="btn-primary" onClick={() => navigate(`/practice?ids=${dueIds.join(',')}&title=${encodeURIComponent('Revision Queue')}`)}>Practice due questions now</button>
          )}
          {!queue ? <div className="skeleton h-40" />
            : queue.length === 0 ? <div className="card p-8"><EmptyHint icon="revision" text="No questions due right now. Answer more questions and the spaced-repetition engine will schedule revisions automatically." action={{ label: 'Practice now', to: '/practice' }} /></div>
            : <div className="space-y-3">{queue.slice(0, 30).map((s) => (
              <div key={s.id} className="card p-4">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  <span className="text-orange-600 dark:text-orange-400">Due {new Date(s.next_revision).toLocaleDateString('en-IN')}</span>
                  <span>· Revised {s.times_revised}x</span>
                  <span>· Interval {s.interval_days}d</span>
                  <span>· Ease {s.ease_factor.toFixed(1)}</span>
                </div>
                <p className="font-semibold mt-1.5 leading-snug whitespace-pre-line text-sm">{pick(s.question.question_text, s.question.question_text_hi)}</p>
              </div>
            ))}</div>}
        </>
      )}

      {tab === 'incorrect' && (
        <>
          {incorrect && incorrect.length > 0 && (
            <button className="btn-primary" onClick={() => navigate(`/practice?ids=${incorrect.slice(0, 20).map((i) => i.question.id).join(',')}&title=${encodeURIComponent('Incorrect Questions')}`)}>Re-attempt {Math.min(20, incorrect.length)} incorrect questions</button>
          )}
          {!incorrect ? <div className="skeleton h-40" />
            : incorrect.length === 0 ? <div className="card p-8"><EmptyHint icon="check" text="Your incorrect notebook is empty. Well done!" /></div>
            : <div className="space-y-3">{incorrect.slice(0, 30).map((item) => {
              const q = item.question;
              return (
                <div key={item.id} className="card p-4">
                  <div className="text-[10px] font-bold uppercase tracking-wide text-red-500">Last answered wrong · {new Date(item.answered_at).toLocaleDateString('en-IN')}</div>
                  <p className="font-semibold mt-1 leading-snug text-sm whitespace-pre-line">{pick(q.question_text, q.question_text_hi)}</p>
                  <div className="mt-2 text-xs">
                    {q.options.map((o, i) => <div key={o.id} className={o.is_correct ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-500'}>({String.fromCharCode(65 + i)}) {pick(o.option_text, o.option_text_hi)}{o.is_correct && ' — correct'}</div>)}
                  </div>
                  {q.explanation && <p className="text-xs text-slate-500 mt-2 border-t border-slate-100 dark:border-slate-800 pt-2 whitespace-pre-line"><span className="font-bold">Explanation: </span>{pick(q.explanation.content, q.explanation.content_hi)}</p>}
                </div>
              );
            })}</div>}
        </>
      )}
    </div>
  );
}
