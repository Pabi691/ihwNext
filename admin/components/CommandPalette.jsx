import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import { LuSearch, LuX, LuShoppingBag, LuCornerDownLeft, LuArrowRight, LuSun, LuMoon } from "react-icons/lu";
import { DASHBOARD } from "./permissions";

/**
 * ⌘K / Ctrl+K: jump to any page the role can open, open an order by number,
 * or switch the theme. Arrow keys move, Enter opens, Esc closes.
 */
export default function CommandPalette({ open, onClose, menu, canOrders, isDark, toggleTheme }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef(null);

  useEffect(() => {
    if (open) { setQ(""); setActive(0); }
  }, [open]);

  const results = useMemo(() => {
    const query = q.trim().toLowerCase();
    const out = [];
    const orderNo = query.replace(/^#/, "");
    if (canOrders && /^\d{1,9}$/.test(orderNo)) {
      out.push({ key: `order-${orderNo}`, group: "Jump to", label: `Open order #${orderNo}`, hint: "Order details", icon: LuShoppingBag, href: `/orders/${orderNo}` });
    }
    const pages = [
      { ...DASHBOARD, section: "Home" },
      ...menu.flatMap((s) => s.items.map((i) => ({ ...i, section: s.label }))),
    ];
    for (const p of pages) {
      if (!query || p.label.toLowerCase().includes(query) || p.section.toLowerCase().includes(query)) {
        out.push({ key: p.href, group: "Pages", label: p.label, hint: p.section, icon: p.icon, href: p.href });
      }
    }
    if (!query || "theme dark light mode".includes(query)) {
      out.push({
        key: "theme", group: "Preferences", label: isDark ? "Switch to light mode" : "Switch to dark mode",
        hint: "Theme", icon: isDark ? LuSun : LuMoon, run: toggleTheme,
      });
    }
    return out;
  }, [q, menu, canOrders, isDark, toggleTheme]);

  useEffect(() => { setActive(0); }, [q]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const choose = (r) => {
    onClose();
    if (r.run) r.run();
    else if (r.href) router.push(r.href);
  };

  const onKeyDown = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(results.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
    else if (e.key === "Enter" && results[active]) { e.preventDefault(); choose(results[active]); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  };

  let lastGroup = null;

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/60 p-3 pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur-sm animate-fade-in sm:p-4 sm:pt-20"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Search the CRM"
        className="w-full max-w-xl animate-pop-in overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-white/15 dark:bg-ink-800">
        <div className="flex items-center border-b border-slate-200 px-4 py-3 dark:border-white/10">
          <LuSearch className="mr-3 h-4 w-4 shrink-0 text-brand" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Type a page, or an order number like 1134…"
            className="w-full bg-transparent text-base text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white dark:placeholder-slate-500 sm:text-sm"
            aria-controls="ihw-cmd-list"
          />
          <button onClick={onClose} aria-label="Close search"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white">
            <LuX className="h-4 w-4" />
          </button>
        </div>

        <div ref={listRef} id="ihw-cmd-list" role="listbox" className="max-h-[min(60vh,420px)] overflow-y-auto overscroll-contain p-2">
          {results.length === 0 && (
            <p className="px-3 py-8 text-center text-sm text-slate-500 dark:text-slate-400">Nothing matches “{q}”.</p>
          )}
          {results.map((r, i) => {
            const Icon = r.icon;
            const header = r.group !== lastGroup ? r.group : null;
            lastGroup = r.group;
            const on = i === active;
            return (
              <div key={r.key}>
                {header && (
                  <div className="px-2 pb-1 pt-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">{header}</div>
                )}
                <button
                  data-idx={i}
                  role="option"
                  aria-selected={on}
                  onMouseMove={() => setActive(i)}
                  onClick={() => choose(r)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                    on ? "bg-brand/10 text-slate-900 dark:bg-white/[0.07] dark:text-white" : "text-slate-700 dark:text-slate-300"
                  }`}
                >
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                    on ? "border-brand/40 bg-brand/15 text-brand" : "border-slate-200 bg-slate-50 text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400"
                  }`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.label}</span>
                    <span className="block truncate text-[11px] text-slate-400">{r.hint}</span>
                  </span>
                  {on ? <LuCornerDownLeft className="h-3.5 w-3.5 text-brand" /> : <LuArrowRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600" />}
                </button>
              </div>
            );
          })}
        </div>

        <div className="hidden items-center gap-4 border-t border-slate-200 px-4 py-2 text-[11px] text-slate-400 dark:border-white/10 sm:flex">
          <span><kbd className="font-mono">↑↓</kbd> move</span>
          <span><kbd className="font-mono">Enter</kbd> open</span>
          <span><kbd className="font-mono">Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
