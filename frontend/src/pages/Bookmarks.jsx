import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { endpoints } from "../api/client";
import { ErrorState, EmptyHint } from "./Dashboard";
import Icon from "../components/Icon";
import { useLang } from "../context/ThemeContext";

export default function Bookmarks() {
  const { pick } = useLang();
  const [bookmarks, setBookmarks] = useState(null);
  const [error, setError] = useState("");

  const load = () =>
    endpoints
      .bookmarks()
      .then(setBookmarks)
      .catch((e) => setError(e.message));
  useEffect(() => {
    load();
  }, []);

  const remove = async (questionId) => {
    await endpoints.toggleBookmark(questionId);
    setBookmarks((prev) => prev.filter((b) => b.question.id !== questionId));
  };

  if (error) return <ErrorState message={error} />;
  if (!bookmarks) return <div className="skeleton h-96" />;

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100">
            Bookmarked Questions
          </h1>
          <p className="text-sm text-slate-500">
            {bookmarks.length} saved question{bookmarks.length === 1 ? "" : "s"}
          </p>
        </div>
        {bookmarks.length > 0 && (
          <Link to="/revision" className="btn-primary text-xs">
            Revise Now
          </Link>
        )}
      </div>
      {bookmarks.length === 0 && (
        <div className="card p-8">
          <EmptyHint
            icon="bookmarks"
            text="No bookmarks yet. Tap the bookmark icon during practice to save questions here."
            action={{ label: "Start practicing", to: "/practice" }}
          />
        </div>
      )}
      {bookmarks.map((b) => {
        const q = b.question;
        return (
          <div key={b.id} className="card p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wide text-slate-400">
                  {q.question_type?.name} · {q.difficulty?.name}
                  {q.is_pyq ? ` · PYQ ${q.year || ""}` : ""}
                </div>
                <p className="font-semibold mt-1 leading-snug whitespace-pre-line">
                  {pick(q.question_text, q.question_text_hi)}
                </p>
              </div>
              <button
                onClick={() => remove(q.id)}
                className="p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0"
                aria-label="Remove bookmark"
              >
                <Icon name="x" className="w-5 h-5" />
              </button>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              {q.options.map((o, i) => (
                <div
                  key={o.id}
                  className={
                    o.is_correct
                      ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                      : ""
                  }
                >
                  ({String.fromCharCode(65 + i)}){" "}
                  {pick(o.option_text, o.option_text_hi)}
                  {o.is_correct && " — correct"}
                </div>
              ))}
            </div>
            {q.explanation && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 border-t border-slate-100 dark:border-slate-800 pt-2 whitespace-pre-line">
                <span className="font-bold">Explanation: </span>
                {pick(q.explanation.content, q.explanation.content_hi)}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
