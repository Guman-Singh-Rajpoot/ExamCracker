export const Badge = ({ className, variant = "neutral", children }) => {
  const variants = {
    primary: "bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300",
    secondary: "bg-secondary-50 text-secondary-700 dark:bg-secondary-900/30 dark:text-secondary-300",
    success: "bg-success-50 text-success-700 dark:bg-success-900/30 dark:text-success-300",
    warning: "bg-warning-50 text-warning-700 dark:bg-warning-900/30 dark:text-warning-300",
    error: "bg-error-50 text-error-700 dark:bg-error-900/30 dark:text-error-300",
    neutral: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${variants[variant] || variants.neutral} ${className ? className : ""}`}
    >
      {children}
    </span>
  );
};

Badge.displayName = "Badge";
