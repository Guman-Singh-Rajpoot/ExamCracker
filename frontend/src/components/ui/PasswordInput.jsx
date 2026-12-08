import { useState } from "react";
import { Icon } from "../Icon";

export const PasswordInput = ({
  className,
  label,
  error,
  helper,
  ...props
}) => {
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-1.5">
      {label && (
        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">
          {label}
        </label>
      )}
      <div className="relative">
        <input
          type={show ? "text" : "password"}
          className={`w-full rounded-xl border px-3.5 py-2.5 pr-11 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
            error
              ? "border-error-500 dark:border-error-600 bg-error-50 dark:bg-error-950/20 focus:ring-error-500/50 focus:border-error-500"
              : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-primary-500/50 focus:border-primary-500"
          } ${className ? className : ""}`}
          {...props}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-primary-600 dark:hover:text-primary-300 focus:outline-none rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label={show ? "Hide password" : "Show password"}
        >
          <Icon name={show ? "eyeOff" : "eye"} className="w-4 h-4" />
        </button>
      </div>
      {error && <p className="text-xs text-error-600 dark:text-error-400">{error}</p>}
      {helper && !error && <p className="text-xs text-slate-500 dark:text-slate-400">{helper}</p>}
    </div>
  );
};

PasswordInput.displayName = "PasswordInput";