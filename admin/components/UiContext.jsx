import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { LuCircleCheck, LuTriangleAlert, LuInfo, LuX } from "react-icons/lu";

// Look & feel shared by every CRM screen: the dark / light theme and the
// stacked toasts. The theme class is put on <html> before the first paint by
// the script in _document.jsx, so there is no flash of the wrong theme.

export const THEME_KEY = "ihw:theme";

const UiContext = createContext({ theme: "dark", isDark: true, toggleTheme() {}, toast() {} });
export const useUi = () => useContext(UiContext);

const TONE_ICON = {
  emerald: { Icon: LuCircleCheck, cls: "text-emerald-500 dark:text-emerald-400" },
  amber: { Icon: LuTriangleAlert, cls: "text-amber-500 dark:text-amber-400" },
  rose: { Icon: LuTriangleAlert, cls: "text-rose-500 dark:text-rose-400" },
  blue: { Icon: LuInfo, cls: "text-brand" },
};

function Toaster({ toasts, dismiss }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-3 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-[70] flex flex-col items-stretch gap-2 sm:inset-x-auto sm:right-4 sm:w-80 lg:bottom-4"
    >
      {toasts.map((t) => {
        const { Icon, cls } = TONE_ICON[t.tone] || TONE_ICON.blue;
        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex animate-pop-in items-start gap-2.5 rounded-2xl border border-slate-200 bg-white/95 p-3.5 text-slate-900 shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-ink-800/95 dark:text-white"
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cls}`} />
            <div className="min-w-0 flex-1 text-xs">
              <div className="font-bold">{t.title}</div>
              {t.description && <div className="mt-0.5 text-slate-500 dark:text-slate-400">{t.description}</div>}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss"
              className="-m-1 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <LuX className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function UiProvider({ children }) {
  const [theme, setTheme] = useState("dark");
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  // Browser chrome colour on phones follows the theme.
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#07090e" : "#f8fafc");
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try { localStorage.setItem(THEME_KEY, next); } catch {}
      return next;
    });
  }, []);

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current[id]);
    delete timers.current[id];
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /** toast("Saved", "Order #1134 marked delivered.", "emerald" | "amber" | "rose" | "blue") */
  const toast = useCallback((title, description = "", tone = "blue") => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
    timers.current[id] = setTimeout(() => dismiss(id), 3800);
  }, [dismiss]);

  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), []);

  return (
    <UiContext.Provider value={{ theme, isDark: theme === "dark", toggleTheme, toast }}>
      {children}
      <Toaster toasts={toasts} dismiss={dismiss} />
    </UiContext.Provider>
  );
}
