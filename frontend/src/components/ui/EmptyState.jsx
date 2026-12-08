import { Link } from "react-router-dom";
import { Icon } from "../Icon";

export const EmptyState = ({ icon, title, description, action, className }) => (
  <div className={`text-center py-12 px-4 ${className ? className : ""}`}>
    <div className="w-16 h-16 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
      <Icon name={icon} className="w-8 h-8 text-slate-400 dark:text-slate-600" />
    </div>
    <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 mb-1">
      {title}
    </h3>
    {description && (
      <p className="text-sm text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
        {description}
      </p>
    )}
    {action && (
      <Link
        to={action.to}
        className="mt-4 inline-flex items-center gap-2 btn-primary text-xs py-1.5 px-4"
      >
        {action.label} <Icon name="chevronRight" className="w-4 h-4" />
      </Link>
    )}
  </div>
);

EmptyState.displayName = "EmptyState";

export const EmptyHint = ({ icon, text, action }) => (
  <div className="card p-8 text-center">
    <div className="w-14 h-14 mx-auto rounded-2xl bg-primary-50 dark:bg-primary-900/20 flex items-center justify-center mb-4">
      <Icon name={icon} className="w-7 h-7 text-primary-600 dark:text-primary-300" />
    </div>
    <p className="text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto leading-relaxed">
      {text}
    </p>
    {action && (
      <Link
        to={action.to}
        className="mt-5 inline-flex items-center gap-2 btn-primary text-xs py-1.5 px-4"
      >
        {action.label} <Icon name="chevronRight" className="w-4 h-4" />
      </Link>
    )}
  </div>
);

EmptyHint.displayName = "EmptyHint";

export const ErrorState = ({ message, onRetry, className }) => (
  <div className={`card p-6 text-center ${className ? className : ""}`}>
    <div className="w-10 h-10 mx-auto rounded-full bg-error-50 flex items-center justify-center mb-4">
      <Icon name="x" className="w-5 h-5 text-error-600 dark:text-error-400" strokeWidth={2} />
    </div>
    <p className="font-semibold text-slate-800 dark:text-slate-100 mb-1">
      Something went wrong
    </p>
    <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">{message}</p>
    {onRetry && (
      <button onClick={onRetry} className="btn-ghost">
        Try again
      </button>
    )}
  </div>
);

ErrorState.displayName = "ErrorState";
