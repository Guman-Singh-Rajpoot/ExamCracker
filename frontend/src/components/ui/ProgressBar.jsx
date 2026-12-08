export const ProgressBar = ({ value, max = 100, className, label, showLabel = true }) => {
  const pct = max ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div className={className}>
      {showLabel && label && (
        <div className="flex items-center justify-between text-xs mb-1.5">
          <span className="font-semibold text-slate-700 dark:text-slate-200">{label}</span>
          <span className="text-slate-500 dark:text-slate-400">{Math.round(pct)}%</span>
        </div>
      )}
      <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-primary-600 rounded-full transition-all duration-700 ease-out"
          style={{ width: `${pct}%` }}
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin="0"
          aria-valuemax="100"
        />
      </div>
    </div>
  );
};

ProgressBar.displayName = "ProgressBar";