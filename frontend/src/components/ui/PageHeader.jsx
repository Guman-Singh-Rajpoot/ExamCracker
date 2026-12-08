import { Link } from "react-router-dom";

export const PageHeader = ({ title, description, actions, breadcrumbs }) => (
  <div className="mb-6">
    {breadcrumbs && breadcrumbs.length > 0 && (
      <div className="flex items-center gap-2 text-[10px] text-slate-400 mb-2">
        {breadcrumbs.map((b, i) => (
          <span key={i} className="flex items-center gap-2">
            {i > 0 && <span>/</span>}
            {b.href ? (
              <Link to={b.href} className="hover:text-primary-700 dark:hover:text-primary-400 transition-colors">
                {b.label}
              </Link>
            ) : (
              <span className="text-slate-600 dark:text-slate-400">{b.label}</span>
            )}
          </span>
        ))}
      </div>
    )}
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">
          {title}
        </h1>
        {description && <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  </div>
);

PageHeader.displayName = "PageHeader";
