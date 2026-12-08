import { forwardRef } from "react";

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2";

const variants = {
  primary:
    "bg-primary-700 hover:bg-primary-800 text-white focus-visible:ring-primary-500",
  secondary:
    "bg-secondary-600 hover:bg-secondary-700 text-white focus-visible:ring-secondary-400",
  ghost:
    "bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 focus-visible:ring-slate-400",
  outline:
    "border border-slate-200 dark:border-slate-700 bg-transparent text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 focus-visible:ring-slate-400",
  danger:
    "bg-error-600 hover:bg-error-700 text-white focus-visible:ring-error-400",
};

const sizes = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2.5 text-sm",
  lg: "px-6 py-3 text-base",
};

export const Button = forwardRef(
  ({ className, variant = "primary", size = "md", disabled, ...props }, ref) => (
    <button
      ref={ref}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${
        className ? className : ""
      }`}
      disabled={disabled}
      {...props}
    />
  ),
);

Button.displayName = "Button";