import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useLang } from "../../context/ThemeContext";
import { Icon } from "../Icon";

const NAV = [
  { to: "/dashboard", key: "dashboard", icon: "dashboard", end: true, label: "Dashboard" },
  { to: "/current-affairs", key: "currentAffairs", icon: "affairs", label: "Current Affairs" },
  { to: "/practice", key: "practice", icon: "practice", label: "Practice" },
  { to: "/exams", key: "exams", icon: "exams", label: "Exams" },
  { to: "/mock-tests", key: "mockTests", icon: "mock", label: "Mock Tests" },
  { to: "/pyq", key: "pyq", icon: "pyq", label: "PYQs" },
  { to: "/bookmarks", key: "bookmarks", icon: "bookmarks", label: "Bookmarks" },
  { to: "/revision", key: "revision", icon: "revision", label: "Revision" },
  { to: "/performance", key: "performance", icon: "performance", label: "Performance" },
  { to: "/profile", key: "profile", icon: "profile", label: "Profile" },
];

const GROUPS = [
  { group: "Prepare", items: NAV.filter((n) => ["/dashboard", "/current-affairs", "/practice", "/exams"].includes(n.to)) },
  { group: "Attempt", items: NAV.filter((n) => ["/mock-tests", "/pyq", "/bookmarks", "/revision"].includes(n.to)) },
  { group: "Analyze", items: NAV.filter((n) => ["/performance", "/profile"].includes(n.to)) },
];

export const Sidebar = ({ className, open, onClose }) => {
  const { user, isAdmin, logout } = useAuth();
  const { t } = useLang();
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = open !== undefined ? open : internalOpen;
  const setOpen = onClose ? () => onClose() : () => setInternalOpen((v) => !v);

  const navLinkClass = ({ isActive }) =>
    `nav-item group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
      isActive
        ? "bg-primary-700 text-white shadow-md shadow-primary-700/30"
        : "text-slate-600 dark:text-slate-400 hover:bg-primary-50 dark:hover:bg-slate-800 hover:text-primary-700 dark:hover:text-primary-300"
    }`;

  const sidebarContent = (
    <>
      <div className="flex items-center gap-3 px-2 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="w-10 h-10 rounded-2xl bg-primary-700 text-white flex items-center justify-center font-extrabold text-lg shadow-lg shadow-primary-700/30">
          EC
        </div>
        <div>
          <div className="font-extrabold text-lg leading-tight text-primary-900 dark:text-primary-100">
            ExamCracker
          </div>
          <div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-slate-400 leading-tight mt-0.5">
            {t("tagline")}
          </div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-4 space-y-4">
        {GROUPS.map((g) => (
          <div key={g.group}>
            <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {g.group}
            </div>
            <div className="space-y-1">
              {g.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
                  <Icon name={item.icon} className="w-5 h-5 shrink-0" />
                  <span>{t(item.key)}</span>
                </NavLink>
              ))}
            </div>
          </div>
        ))}
        {isAdmin && (
          <NavLink to="/admin" className={navLinkClass}>
            <Icon name="admin" className="w-5 h-5 shrink-0" />
            <span>{t("admin")}</span>
          </NavLink>
        )}
      </nav>
      <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2">
        <div className="flex items-center gap-3 px-2">
          <div className="w-9 h-9 rounded-full bg-primary-600 text-white flex items-center justify-center text-xs font-bold">
            {(user?.username || "?").slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold truncate">{user?.username}</div>
            <div className="text-[11px] text-slate-500">{isAdmin ? "Administrator" : "Student"}</div>
          </div>
        </div>
        <button
          onClick={logout}
          className="nav-item w-full text-error-600 dark:text-error-400 hover:!bg-error-50 dark:hover:!bg-error-950/40"
        >
          <Icon name="logout" className="w-5 h-5 shrink-0" />
          <span>{t("logout")}</span>
        </button>
      </div>
    </>
  );

  const asideClass =
    "hidden lg:flex w-64 xl:w-72 flex-col fixed inset-y-0 left-0 z-30 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-5";

  return (
    <>
      <aside className={`${asideClass} ${className ? className : ""}`}>
        {sidebarContent}
      </aside>
      {isOpen && (
        <div
          className="lg:hidden fixed top-14 inset-x-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shadow-xl max-h-[70vh] overflow-y-auto p-3"
          onClick={() => setOpen(false)}
        >
          {sidebarContent}
        </div>
      )}
    </>
  );
};

export default Sidebar;