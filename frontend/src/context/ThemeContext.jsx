import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";

const ThemeContext = createContext(null);
const LangContext = createContext(null);

const TRANSLATIONS = {
  en: {
    dashboard: "Dashboard",
    currentAffairs: "Daily Current Affairs",
    practice: "Practice",
    exams: "Exams",
    mockTests: "Mock Tests",
    pyq: "Previous Year Papers",
    bookmarks: "Bookmarks",
    revision: "Revision",
    performance: "Performance",
    profile: "Profile",
    admin: "Admin Panel",
    logout: "Logout",
    tagline: "Current Affairs & Competitive Exam Preparation",
  },
  hi: {
    dashboard: "डैशबोर्ड",
    currentAffairs: "दैनिक करंट अफेयर्स",
    practice: "अभ्यास",
    exams: "परीक्षाएं",
    mockTests: "मॉक टेस्ट",
    pyq: "पिछले वर्ष के प्रश्न",
    bookmarks: "बुकमार्क",
    revision: "पुनरावृत्ति",
    performance: "प्रदर्शन",
    profile: "प्रोफ़ाइल",
    admin: "प्रशासन पैनल",
    logout: "लॉगआउट",
    tagline: "करंट अफेयर्स और प्रतियोगी परीक्षा तैयारी",
  },
};

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(
    () => localStorage.getItem("examcracker.theme") || "light",
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.body.classList.toggle("dark", theme === "dark");
    localStorage.setItem("examcracker.theme", theme);
  }, [theme]);

  const toggleTheme = useCallback(
    () => setTheme((t) => (t === "dark" ? "light" : "dark")),
    [],
  );
  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function LangProvider({ children }) {
  const [lang, setLang] = useState(
    () => localStorage.getItem("examcracker.lang") || "en",
  );

  useEffect(() => {
    localStorage.setItem("examcracker.lang", lang);
    document.documentElement.lang = lang === "hi" ? "hi" : "en";
  }, [lang]);

  const t = useCallback(
    (key) => TRANSLATIONS[lang][key] || TRANSLATIONS.en[key] || key,
    [lang],
  );
  const pick = useCallback(
    (en, hi) => (lang === "hi" && hi ? hi : en),
    [lang],
  );
  const toggleLang = useCallback(
    () => setLang((l) => (l === "hi" ? "en" : "hi")),
    [],
  );

  return (
    <LangContext.Provider value={{ lang, t, pick, toggleLang }}>
      {children}
    </LangContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
export const useLang = () => useContext(LangContext);
