import { Link } from "react-router-dom";
import { Icon } from "../Icon";

export const StatCard = ({
  label,
  value,
  icon,
  tone = "text-primary-600 bg-primary-50 dark:bg-primary-900/20",
  trend,
  href,
}) => {
  const Wrapper = href ? Link : "div";
  return (
    <Wrapper
      to={href}
      className={`card p-5 flex items-center gap-4 hover:border-primary-200 dark:hover:border-primary-900/50 hover:shadow-md transition-all duration-300 group ${
        href ? "group" : ""
      }`}
    >
      <div
        className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105 ${tone}`}
      >
        <Icon name={icon} className="w-6 h-6" />
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-extrabold leading-tight text-slate-800 dark:text-slate-100 group-hover:text-primary-700 dark:group-hover:text-primary-300 transition-colors">
          {value}
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight mt-0.5 uppercase tracking-wide font-medium">
          {label}
        </div>
      </div>
      {trend && (
        <div className="ml-auto text-right shrink-0">
          <div
            className={`text-xs font-bold ${
              trend.up ? "text-success-600 dark:text-success-400" : "text-error-600 dark:text-error-400"
            }`}
          >
            {trend.up ? "+" : ""}
            {trend.value}{trend.unit !== undefined ? trend.unit : "%"}
          </div>
          {trend.label && (
            <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{trend.label}</div>
          )}
        </div>
      )}
    </Wrapper>
  );
};

StatCard.displayName = "StatCard";
