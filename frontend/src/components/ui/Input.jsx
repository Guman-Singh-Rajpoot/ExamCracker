import { forwardRef } from "react";

export const Input = forwardRef(
  (
    { className, label, error, helper, ...props },
    ref,
  ) => {
    const stateClasses = error
      ? "border-error-500 dark:border-error-600 bg-error-50 dark:bg-error-950/20 focus:ring-error-500/50 focus:border-error-500"
      : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-primary-500/50 focus:border-primary-500";
    return (
      <div className="space-y-1.5">
        {label && (
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide mb-1.5">
            {label}
          </label>
        )}
        <input
          ref={ref}
          className={`w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${stateClasses} ${
            className ? className : ""
          }`}
          {...props}
        />
        {error && <p className="text-xs text-error-600 dark:text-error-400">{error}</p>}
        {helper && !error && <p className="text-xs text-slate-500 dark:text-slate-400">{helper}</p>}
      </div>
    );
  },
);

Input.displayName = "Input";
