import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useState, useEffect, useRef } from "react";
import { useTheme, useLang } from "../context/ThemeContext";
import { useAuth } from "../context/AuthContext";
import { Sidebar } from "./ui/Sidebar";
import { Icon } from "./Icon";
import { useToast } from "./ui/Toast";

const MOBILE_NAV = [
  { to: "/dashboard", key: "dashboard", icon: "dashboard", end: true },
  { to: "/current-affairs", key: "currentAffairs", icon: "affairs" },
  { to: "/practice", key: "practice", icon: "practice" },
  { to: "/mock-tests", key: "mockTests", icon: "mock" },
  { to: "/profile", key: "profile", icon: "profile" },
];

export default function Layout() {
  const { theme, toggleTheme } = useTheme();
  const { lang, t, toggleLang } = useLang();
  const { user, logout } = useAuth();
  const { push } = useToast();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const profileRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const initials = (user?.username || "?").slice(0, 2).toUpperCase();

  const notifications = [
    { id: 1, title: "Daily goal reminder", body: "Complete today's practice target to keep your streak alive.", time: "10 min ago" },
    { id: 2, title: "New current affairs published", body: "A new verified story is available for today's revision.", time: "1 hr ago" },
  ];

  const go = (to) => {
    setProfileOpen(false);
    setMenuOpen(false);
    navigate(to);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    navigate(`/exams?search=${encodeURIComponent(q)}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 flex">
      <Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} />

      <div className="flex-1 lg:ml-64 xl:ml-72 min-h-screen flex flex-col">
        <header className="sticky top-0 inset-x-0 z-30 h-14 lg:h-16 flex items-center gap-2 px-3 sm:px-4 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800">
          <button
            onClick={() => setMenuOpen(true)}
            className="p-2 -ml-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Icon name="menu" className="w-6 h-6" />
          </button>
          <div className="flex-1 min-w-0">
            <div className="text-[15px] font-extrabold tracking-tight text-slate-800 dark:text-slate-100 truncate">
              ExamCracker
            </div>
          </div>
          <form onSubmit={handleSearch} className="hidden md:flex items-center gap-2 w-64 lg:w-80">
            <div className="relative w-full">
              <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 pl-9 pr-3 py-2 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500 transition-all"
                placeholder="Search exams…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search"
              />
            </div>
          </form>
          <div className="flex items-center gap-1">
            <button
              onClick={toggleLang}
              className="hidden sm:flex p-2 rounded-xl text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
              aria-label="Switch language"
            >
              {lang === "hi" ? "EN" : "हि"}
            </button>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
              aria-label="Toggle theme"
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} className="w-5 h-5" />
            </button>
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => {
                  setProfileOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl pl-1.5 pr-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Open profile menu"
              >
                <span className="w-7 h-7 rounded-full bg-primary-600 text-white flex items-center justify-center text-[10px] font-bold">
                  {initials}
                </span>
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-12 w-56 card p-2 z-50 animate-slide-up">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
                      {user?.first_name || user?.username}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      @{user?.username}
                    </div>
                  </div>
                  <button
                    onClick={() => go("/profile")}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left"
                  >
                    <Icon name="user" className="w-4 h-4" /> Profile
                  </button>
                  {user?.is_admin && (
                    <button
                      onClick={() => go("/admin")}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors text-left"
                    >
                      <Icon name="admin" className="w-4 h-4" /> Admin Panel
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setProfileOpen(false);
                      logout();
                      push("You have been signed out.", "info");
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-error-600 dark:text-error-400 hover:bg-error-50 dark:hover:bg-error-950/40 transition-colors text-left"
                  >
                    <Icon name="logout" className="w-4 h-4" /> Logout
                  </button>
                </div>
              )}
            </div>
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileOpen(false);
                }}
                className="relative p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
                aria-label="Open notifications"
              >
                <Icon name="bell" className="w-5 h-5" />
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-error-500" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-12 w-80 card p-2 z-50 animate-slide-up">
                  <div className="px-3 py-2 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Notifications
                  </div>
                  {notifications.map((n) => (
                    <div key={n.id} className="px-3 py-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800/60">
                      <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">{n.title}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">{n.body}</div>
                      <div className="text-[10px] text-slate-400 mt-1">{n.time}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 pb-24 lg:pb-0">
          <div className="p-4 sm:p-6 max-w-7xl mx-auto w-full">
            <Outlet />
          </div>
        </main>

        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-stretch justify-around">
          {MOBILE_NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 flex-1 text-[10px] font-medium ${isActive ? "text-primary-700 dark:text-primary-300" : "text-slate-500 dark:text-slate-400"}`
              }
            >
              <Icon name={item.icon} className="w-5 h-5" />
              <span>{t(item.key)}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}