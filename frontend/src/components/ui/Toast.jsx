import { createContext, useContext, useState, useCallback } from "react";
import { Icon } from "../Icon";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message, type = "success") => {
      const id = Date.now() + Math.random();
      setToasts((list) => [...list.slice(-3), { id, message, type }]);
      window.setTimeout(() => dismiss(id), 3600);
      return id;
    },
    [dismiss],
  );

  const value = { push };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-4 right-4 z-[70] flex flex-col gap-2 w-[calc(100%-2rem)] max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="card p-3 flex items-start gap-3 animate-slide-up"
            role="status"
          >
            <span
              className={`mt-0.5 w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                t.type === "error"
                  ? "bg-error-50 text-error-600 dark:bg-error-950/40 dark:text-error-400"
                  : t.type === "info"
                    ? "bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300"
                    : "bg-success-50 text-success-600 dark:bg-success-900/30 dark:text-success-400"
              }`}
            >
              <Icon
                name={t.type === "error" ? "x" : t.type === "info" ? "info" : "check"}
                className="w-4 h-4"
              />
            </span>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-snug flex-1">
              {t.message}
            </p>
            <button
              onClick={() => dismiss(t.id)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Dismiss notification"
            >
              <Icon name="x" className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

export default ToastProvider;