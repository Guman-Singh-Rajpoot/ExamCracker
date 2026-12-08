export const Card = ({ className, children, ...props }) => (
  <div
    className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm ${className ? className : ""}`}
    {...props}
  >
    {children}
  </div>
);

Card.displayName = "Card";

export const CardHeader = ({ className, children }) => (
  <div className={`px-6 py-4 border-b border-slate-200/60 dark:border-slate-800/60 ${className ? className : ""}`}>
    {children}
  </div>
);

CardHeader.displayName = "CardHeader";

export const CardBody = ({ className, children }) => (
  <div className={`px-6 py-4 ${className ? className : ""}`}>{children}</div>
);

CardBody.displayName = "CardBody";

export const CardFooter = ({ className, children }) => (
  <div className={`px-6 py-4 border-t border-slate-200/60 dark:border-slate-800/60 bg-slate-50/60 dark:bg-slate-800/30 rounded-b-2xl ${className ? className : ""}`}>
    {children}
  </div>
);

CardFooter.displayName = "CardFooter";
