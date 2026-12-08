export const Tabs = ({ tabs, activeTab, onChange, className }) => {
  return (
    <div className={`flex gap-1 p-1 rounded-2xl bg-slate-200/60 dark:bg-slate-800 w-fit ${className ? className : ""}`}>
      {tabs.map((tab) => (
        <button
          key={tab.key}
          onClick={() => onChange(tab.key)}
          className={`px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${
            activeTab === tab.key
              ? "bg-white dark:bg-slate-900 shadow text-primary-700 dark:text-primary-300"
              : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50"
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
};

Tabs.displayName = "Tabs";
