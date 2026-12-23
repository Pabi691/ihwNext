import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { useAdmin } from "./AdminContext";
import { useUi } from "./UiContext";
import { DASHBOARD, SECTIONS, TAB_PRIORITY, menuFor, canOpen } from "./permissions";
import CommandPalette from "./CommandPalette";
import { AmbientBackdrop, PingDot } from "./ui/fx";
import {
  LuMenu, LuX, LuChevronDown, LuChevronRight, LuPanelLeftClose, LuPanelLeftOpen, LuSearch, LuCommand,
  LuRefreshCw, LuSun, LuMoon, LuBell, LuLogOut, LuLock, LuEllipsis, LuBellOff, LuWifiOff,
} from "react-icons/lu";

const OPEN_KEY = "ihw:nav-open"; // sidebar sections the user expanded
const RAIL_KEY = "ihw:nav-rail"; // desktop sidebar folded to icons

const isItemActive = (pathname, item) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

/** The section and item the current page belongs to (for the header trail). */
function locate(pathname) {
  for (const s of SECTIONS) {
    const item = s.items.find((i) => isItemActive(pathname, i))
      || s.items.find((i) => pathname.startsWith(i.href.replace(/s$/, "")) && i.href !== "/");
    if (item) return { section: s, item };
  }
  return null;
}

const BADGE_TONES = {
  leads: "animate-pulse bg-brand text-white",
  enquiries: "bg-emerald-500 text-white",
  appointments: "bg-amber-400 text-slate-950",
  // Leads while a customer is waiting for a call ("Call me" in the app).
  calls: "animate-pulse bg-rose-600 text-white",
};

function Badge({ kind, value, className = "" }) {
  if (!value) return null;
  return (
    <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${BADGE_TONES[kind] || "bg-brand text-white"} ${className}`}>
      {value > 99 ? "99+" : value}
    </span>
  );
}

/** A divider that fades out at both ends (instead of a hard full-width line). */
function Hairline({ className = "" }) {
  return <div aria-hidden className={`h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent dark:via-white/[0.09] ${className}`} />;
}

const ICON_BTN =
  "inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-brand/50 dark:hover:bg-white/[0.08]";

function NoAccess({ roleLabel }) {
  return (
    <div className="mx-auto mt-16 max-w-md text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400">
        <LuLock className="h-5 w-5" />
      </div>
      <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">This page isn&apos;t part of your role</h2>
      <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
        You&apos;re signed in as <b>{roleLabel}</b>. If you need it for your work, ask a Super Admin to change your role in
        Users &amp; roles.
      </p>
      <Link href="/" className="mt-5 inline-block rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-white shadow-[0_0_20px_rgba(0,153,255,0.35)]">
        Back to dashboard
      </Link>
    </div>
  );
}

/**
 * The CRM shell: glass sidebar (folds to icons on desktop, a drawer on
 * phones), sticky header with search (⌘K), refresh, theme and alerts, and a
 * bottom tab bar on phones.
 *
 * Props: title (fallback heading), onRefresh (async; else Refresh reloads the
 * page), refreshing, modern (page is built for the new look: skip the dark
 * remap of the older light-class pages).
 */
export default function AdminLayout({ children, title = "Dashboard", onRefresh, refreshing = false, modern = false }) {
  const router = useRouter();
  // On a page that serves several addresses (e.g. /mobile-app/[[...part]], one
  // menu item per part) the menu needs the real address. Until the router
  // knows it, the pattern is used, as before.
  const pathname = router.pathname.includes("[") && router.isReady
    ? router.asPath.split(/[?#]/)[0]
    : router.pathname;
  const {
    adminUser, role, roleLabel, logout, can, branchLocked, staffBranch,
    newLeadsCount, callMeCount, newAppointmentsCount, newEnquiriesCount,
    refreshNewLeadsCount, refreshAppointmentsCount, refreshEnquiriesCount,
  } = useAdmin();
  // Front desk: which branch this login works at, next to the role.
  const roleText = branchLocked && staffBranch ? `${roleLabel} · ${staffBranch.name}` : roleLabel;
  const { isDark, toggleTheme, toast } = useUi();

  const [drawer, setDrawer] = useState(false);
  const [rail, setRail] = useState(false);
  const [openIds, setOpenIds] = useState(() => SECTIONS.filter((s) => s.open).map((s) => s.id));
  const [cmdOpen, setCmdOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [online, setOnline] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const bellRef = useRef(null);
  const mainRef = useRef(null);
  const spotRef = useRef(null);

  const menu = useMemo(() => menuFor(role), [role]);
  const here = useMemo(() => locate(pathname), [pathname]);
  const heading = here && here.item.href === pathname ? here.item.label : title;
  const allowed = !adminUser || canOpen(role, pathname);
  const avatar = adminUser?.name?.[0]?.toUpperCase() || "A";
  const counts = { leads: newLeadsCount + callMeCount, appointments: newAppointmentsCount, enquiries: newEnquiriesCount };
  const badgeKind = (kind) => (kind === "leads" && callMeCount > 0 ? "calls" : kind);

  // ---- saved sidebar state -------------------------------------------------
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(OPEN_KEY) || "null");
      if (Array.isArray(saved)) setOpenIds(saved);
      setRail(localStorage.getItem(RAIL_KEY) === "1");
    } catch {}
  }, []);

  const toggleSection = (id) => {
    setOpenIds((ids) => {
      const next = ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
      try { localStorage.setItem(OPEN_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };
  const toggleRail = () => {
    setRail((r) => {
      try { localStorage.setItem(RAIL_KEY, r ? "0" : "1"); } catch {}
      return !r;
    });
  };

  // ---- global keys, route changes, connectivity ----------------------------
  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      } else if (e.key === "Escape") {
        setDrawer(false);
        setBellOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const close = () => { setDrawer(false); setBellOpen(false); };
    router.events.on("routeChangeStart", close);
    return () => router.events.off("routeChangeStart", close);
  }, [router.events]);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine !== false);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);

  // The header turns to glass once the page scrolls under it.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lock the page behind the phone drawer.
  useEffect(() => {
    if (!drawer) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [drawer]);

  // Close the alerts popover on an outside tap.
  useEffect(() => {
    if (!bellOpen) return undefined;
    const onDown = (e) => { if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false); };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [bellOpen]);

  // ---- actions --------------------------------------------------------------
  const refreshCounts = useCallback(() => {
    if (can("sales")) { refreshNewLeadsCount?.(); refreshEnquiriesCount?.(); }
    if (can("queue")) refreshAppointmentsCount?.();
  }, [can, refreshNewLeadsCount, refreshEnquiriesCount, refreshAppointmentsCount]);

  const handleRefresh = async () => {
    if (!onRefresh) { router.reload(); return; }
    setSpinning(true);
    refreshCounts();
    try {
      await onRefresh();
      toast("Dashboard synced", "Leads, orders and stock figures are up to date.", "emerald");
    } catch {
      toast("Couldn't refresh", "Check the connection and try again.", "rose");
    } finally {
      setSpinning(false);
    }
  };

  const handleLogout = () => { logout(); router.replace("/login"); };

  // Mouse spotlight on the older pages' cards (the new ones carry their own).
  const onMainPointerMove = (e) => {
    if (modern || e.pointerType !== "mouse") return;
    const card = e.target.closest?.(".rounded-2xl.bg-white");
    if (spotRef.current && spotRef.current !== card) spotRef.current.classList.remove("ihw-spot");
    spotRef.current = card && mainRef.current?.contains(card) ? card : null;
    if (!spotRef.current) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${e.clientX - r.left}px`);
    card.style.setProperty("--my", `${e.clientY - r.top}px`);
    card.classList.add("ihw-spot");
  };
  const onMainPointerLeave = () => {
    spotRef.current?.classList.remove("ihw-spot");
    spotRef.current = null;
  };

  // ---- alerts (bell) ---------------------------------------------------------
  const alerts = [
    can("sales") && { key: "calls", n: callMeCount, title: "customer to call", plural: "customers to call", hint: "Tapped “Call me” in the app", href: "/customers?status=call_me", tone: "rose" },
    can("sales") && { key: "leads", n: newLeadsCount, title: "new lead", hint: "Not opened yet", href: "/customers", tone: "brand" },
    can("sales") && { key: "enq", n: newEnquiriesCount, title: "new enquiry", plural: "new enquiries", hint: "From the website", href: "/enquiries", tone: "emerald" },
    can("queue") && { key: "appts", n: newAppointmentsCount, title: "appointment to confirm", plural: "appointments to confirm", hint: "Booked in the mobile app", href: "/appointments", tone: "amber" },
  ].filter((a) => a && a.n > 0);
  const alertTotal = alerts.reduce((s, a) => s + a.n, 0);
  const ALERT_TONES = {
    brand: "border-brand/25 bg-brand/10 text-brand",
    emerald: "border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    amber: "border-amber-500/25 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    rose: "border-rose-500/25 bg-rose-500/10 text-rose-600 dark:text-rose-400",
  };

  // ---- phone tab bar -----------------------------------------------------------
  const tabs = useMemo(() => {
    const items = menu.flatMap((s) => s.items);
    const picks = TAB_PRIORITY.map((h) => items.find((i) => i.href === h)).filter(Boolean).slice(0, 3);
    return [DASHBOARD, ...picks];
  }, [menu]);

  // ---- sidebar ---------------------------------------------------------------------
  const renderSidebar = (mobile) => {
    const folded = rail && !mobile;
    const closeDrawer = () => setDrawer(false);
    const dashActive = pathname === "/";
    return (
      <div className="flex h-full flex-col">
        {/* Brand */}
        <div className={`flex shrink-0 items-center ${mobile ? "h-14 justify-between px-4" : `mt-3 h-10 ${folded ? "justify-center px-2" : "justify-between px-3"}`}`}>
          <Link href="/" onClick={closeDrawer} className="flex min-w-0 items-center gap-3">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-sky-700 text-xs font-black tracking-tight text-white shadow-[0_0_20px_rgba(0,153,255,0.45)]">
              IHW
            </span>
            {!folded && (
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">IndianHairWorld</span>
                <span className="inline-flex items-center rounded-md bg-brand/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-brand">
                  CRM
                </span>
              </span>
            )}
          </Link>
          {mobile ? (
            <button onClick={closeDrawer} aria-label="Close menu"
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10">
              <LuX className="h-5 w-5" />
            </button>
          ) : !folded && (
            <button onClick={toggleRail} title="Collapse sidebar" aria-label="Collapse sidebar"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white">
              <LuPanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <Hairline className={mobile ? "mx-4" : "mx-3 mt-3"} />

        {/* Navigation */}
        <nav aria-label="Main" className={`flex-1 space-y-1.5 overflow-y-auto overscroll-contain py-4 [scrollbar-width:none] ${folded ? "px-2.5" : "px-3"}`}>
          {folded && (
            <button onClick={toggleRail} title="Expand sidebar" aria-label="Expand sidebar"
              className="mb-1 flex w-full items-center justify-center rounded-xl py-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/[0.06]">
              <LuPanelLeftOpen className="h-4 w-4" />
            </button>
          )}

          <Link href="/" onClick={closeDrawer} aria-current={dashActive ? "page" : undefined} title={folded ? "Dashboard" : undefined}
            className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all duration-200 ${folded ? "justify-center" : ""} ${
              dashActive
                ? "bg-gradient-to-r from-brand to-sky-500 text-white shadow-[0_6px_24px_rgba(0,153,255,0.35)]"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white"
            }`}>
            <DASHBOARD.icon className="h-4 w-4 shrink-0" />
            {!folded && <span>Dashboard</span>}
          </Link>

          {menu.map((section) => {
            const SIcon = section.icon;
            const hasActive = section.items.some((i) => isItemActive(pathname, i));
            const isOpen = hasActive || openIds.includes(section.id);
            const attention = section.items.some((i) => i.badge && counts[i.badge]);
            return (
              <div key={section.id} className="pt-1">
                <button
                  type="button"
                  aria-expanded={folded ? undefined : isOpen}
                  title={folded ? section.label : undefined}
                  onClick={() => {
                    if (folded) {
                      toggleRail();
                      if (!openIds.includes(section.id)) toggleSection(section.id);
                    } else {
                      toggleSection(section.id);
                    }
                  }}
                  className={`relative flex w-full items-center rounded-xl px-3 py-2 text-xs font-semibold uppercase tracking-wider transition-colors ${folded ? "justify-center" : "justify-between"} ${
                    hasActive ? "text-slate-900 dark:text-white" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.04] dark:hover:text-slate-200"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <SIcon className="h-4 w-4 shrink-0 text-brand" />
                    {!folded && <span>{section.label}</span>}
                  </span>
                  {!folded && (
                    <span className="flex items-center gap-2">
                      {!isOpen && attention && <span className="h-1.5 w-1.5 rounded-full bg-amber-400" title="Needs attention" />}
                      {isOpen ? <LuChevronDown className="h-3.5 w-3.5 opacity-70" /> : <LuChevronRight className="h-3.5 w-3.5 opacity-70" />}
                    </span>
                  )}
                  {folded && attention && <span className="absolute right-3 top-1.5 h-1.5 w-1.5 rounded-full bg-amber-400" />}
                </button>

                {isOpen && !folded && (
                  <div className="ml-3.5 mt-1 space-y-0.5 border-l border-slate-200/80 pl-2.5 dark:border-white/[0.06]">
                    {section.items.map((item) => {
                      const ItemIcon = item.icon;
                      const active = isItemActive(pathname, item);
                      return (
                        <Link key={item.href} href={item.href} onClick={closeDrawer} aria-current={active ? "page" : undefined}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 text-xs font-medium transition-all ${mobile ? "py-2.5" : "py-2"} ${
                            active
                              ? "bg-sky-50 text-sky-600 dark:bg-brand/15 dark:text-brand"
                              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/[0.05] dark:hover:text-slate-100"
                          }`}>
                          <span className="flex min-w-0 items-center gap-2">
                            <ItemIcon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          <Badge kind={badgeKind(item.badge)} value={counts[item.badge]} className="ml-2" />
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Profile */}
        <Hairline className={mobile ? "mx-4" : "mx-3"} />
        <div className={`shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))] ${folded ? "p-2.5" : "p-3"}`}>
          <div className={`flex items-center gap-3 rounded-xl bg-slate-100/80 p-2 dark:bg-white/[0.04] ${folded ? "justify-center" : ""}`}>
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white" title={adminUser?.name}>
              {avatar}
              <span className={`absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white dark:border-ink-850 ${online ? "bg-emerald-400" : "bg-amber-400"}`} />
            </span>
            {!folded && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">{adminUser?.name || "Admin"}</span>
                <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400" title={roleText}>{roleText}</span>
              </span>
            )}
            {!folded && mobile && (
              <button onClick={toggleTheme} aria-label="Toggle dark or light mode"
                className="rounded-lg p-2 text-slate-500 hover:bg-white dark:text-amber-300 dark:hover:bg-white/10">
                {isDark ? <LuSun className="h-4 w-4" /> : <LuMoon className="h-4 w-4" />}
              </button>
            )}
          </div>
          <button onClick={handleLogout} title={folded ? "Sign out" : undefined}
            className={`mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-400 ${folded ? "justify-center" : ""}`}>
            <LuLogOut className="h-3.5 w-3.5" />
            {!folded && <span>Sign out</span>}
          </button>
        </div>
      </div>
    );
  };

  const isRefreshing = spinning || refreshing;

  return (
    <div className="ihw-shell relative min-h-screen w-full bg-slate-50 text-slate-900 transition-colors duration-300 dark:bg-ink-950 dark:text-slate-100"
      style={{ paddingLeft: "env(safe-area-inset-left)", paddingRight: "env(safe-area-inset-right)" }}>
      <AmbientBackdrop />

      {/* No z-index here on purpose: a stacking context would trap the drawer
          and the pages' modals (z-50) under the phone tab bar (z-40). */}
      <div className="relative flex min-h-screen w-full">
        {/* Desktop sidebar */}
        {/* Desktop sidebar: a floating glass panel, no edge lines */}
        <aside className={`sticky top-0 hidden h-screen shrink-0 py-3 pl-3 transition-[width] duration-300 lg:block ${rail ? "w-[5.75rem]" : "w-[16.75rem]"}`}>
          <div className="relative h-full overflow-hidden rounded-2xl bg-white/80 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-12px_rgba(15,23,42,0.12)] ring-1 ring-slate-900/[0.06] backdrop-blur-2xl dark:bg-ink-850/75 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_24px_60px_-24px_rgba(0,0,0,0.9)] dark:ring-white/[0.06]">
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-brand/[0.07] to-transparent" />
            <div className="relative h-full">{renderSidebar(false)}</div>
          </div>
        </aside>

        {/* Phone drawer */}
        {drawer && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
            <div className="absolute inset-0 animate-fade-in bg-black/70 backdrop-blur-sm" onClick={() => setDrawer(false)} />
            <aside className="relative z-10 h-[100dvh] w-[84vw] max-w-[300px] animate-slide-in-left overflow-hidden rounded-r-3xl bg-white pt-[env(safe-area-inset-top)] shadow-2xl ring-1 ring-slate-900/5 dark:bg-ink-850 dark:ring-white/[0.06]">
              {renderSidebar(true)}
            </aside>
          </div>
        )}

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className={`sticky top-0 z-30 pt-[env(safe-area-inset-top)] transition-[background-color,box-shadow] duration-300 ${
            scrolled
              ? "bg-white/75 shadow-[0_10px_30px_-18px_rgba(15,23,42,0.25)] backdrop-blur-xl dark:bg-ink-950/70 dark:shadow-[0_12px_32px_-16px_rgba(0,0,0,0.85)]"
              : "bg-transparent"
          }`}>
            <Hairline className={`absolute inset-x-4 bottom-0 transition-opacity duration-300 lg:inset-x-8 ${scrolled ? "opacity-100" : "opacity-0"}`} />
            <div className="flex h-14 items-center justify-between gap-2 px-3.5 sm:gap-3 sm:px-5 lg:h-16 lg:px-8">
              {/* Menu + where am I */}
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <button onClick={() => setDrawer(true)} aria-label="Open menu" className={`${ICON_BTN} h-9 w-9 shrink-0 lg:hidden`}>
                  <LuMenu className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <div className="truncate text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">
                    {here ? here.section.label : "Indian Hair World"}
                  </div>
                  <h1 className="truncate text-sm font-bold text-slate-900 dark:text-white sm:text-base">{heading}</h1>
                </div>
              </div>

              {/* Search (⌘K) */}
              <button onClick={() => setCmdOpen(true)}
                className="hidden max-w-md flex-1 items-center justify-between rounded-xl border border-slate-200 bg-slate-100/80 px-3.5 py-2 text-xs text-slate-500 transition-all hover:border-sky-400 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-brand/50 dark:hover:bg-white/[0.07] md:flex">
                <span className="flex items-center gap-2">
                  <LuSearch className="h-3.5 w-3.5 text-brand" />
                  <span>Search pages, orders…</span>
                </span>
                <kbd className="inline-flex items-center gap-0.5 rounded-md border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:border-white/15 dark:bg-white/5 dark:text-slate-300">
                  <LuCommand className="h-2.5 w-2.5" />K
                </kbd>
              </button>

              {/* Actions */}
              <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                <div className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold xl:flex ${
                  online
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400"
                    : "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-400"
                }`}>
                  {online ? <PingDot /> : <LuWifiOff className="h-3 w-3" />}
                  {online ? "Live sync" : "Offline"}
                </div>

                <button onClick={() => setCmdOpen(true)} aria-label="Search" className={`${ICON_BTN} h-9 w-9 md:hidden`}>
                  <LuSearch className="h-4 w-4" />
                </button>

                <button onClick={handleRefresh} disabled={isRefreshing}
                  className={`${ICON_BTN} hidden h-9 gap-1.5 px-3 text-xs font-semibold disabled:opacity-70 sm:inline-flex`}>
                  <LuRefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin text-brand" : ""}`} />
                  <span className="hidden lg:inline">Refresh</span>
                </button>

                <button onClick={toggleTheme} aria-label="Toggle dark or light mode" title={isDark ? "Light mode" : "Dark mode"}
                  className={`${ICON_BTN} hidden h-9 w-9 dark:text-amber-300 sm:inline-flex`}>
                  {isDark ? <LuSun className="h-4 w-4" /> : <LuMoon className="h-4 w-4" />}
                </button>

                {/* Alerts */}
                <div className="relative" ref={bellRef}>
                  <button onClick={() => setBellOpen((o) => !o)} aria-label={`Alerts${alertTotal ? `: ${alertTotal}` : ""}`} aria-expanded={bellOpen}
                    className={`${ICON_BTN} relative h-9 w-9`}>
                    <LuBell className="h-4 w-4" />
                    {alertTotal > 0 && (
                      <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-ink-950" />
                    )}
                  </button>

                  {bellOpen && (
                    <div className="fixed inset-x-3 top-[calc(3.75rem+env(safe-area-inset-top))] z-50 animate-pop-in rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-2xl dark:border-white/15 dark:bg-ink-800 dark:text-slate-100 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-brand">Action alerts ({alertTotal})</span>
                        <button onClick={() => setBellOpen(false)} className="text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">Close</button>
                      </div>
                      {alerts.length === 0 ? (
                        <div className="flex flex-col items-center py-5 text-center">
                          <LuBellOff className="h-5 w-5 text-slate-400" />
                          <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">You&apos;re all caught up.</p>
                        </div>
                      ) : (
                        <div className="space-y-2.5 text-xs">
                          {alerts.map((a) => (
                            <Link key={a.key} href={a.href} onClick={() => setBellOpen(false)}
                              className={`block rounded-xl border p-2.5 transition-transform hover:translate-x-0.5 ${ALERT_TONES[a.tone]}`}>
                              <div className="font-semibold">
                                {a.n} {a.n === 1 ? a.title : a.plural || `${a.title}s`}
                              </div>
                              <div className="mt-0.5 text-slate-500 dark:text-slate-400">{a.hint}</div>
                            </Link>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="hidden items-center gap-2 pl-1 sm:flex">
                  <span className="hidden rounded-lg bg-slate-200/70 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-white/[0.06] dark:text-slate-300 md:inline">
                    {roleText}
                  </span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-bold text-white shadow-[0_0_14px_rgba(0,153,255,0.4)]" title={adminUser?.name}>
                    {avatar}
                  </span>
                </div>
              </div>
            </div>
          </header>

          <main
            ref={mainRef}
            onPointerMove={onMainPointerMove}
            onPointerLeave={onMainPointerLeave}
            className={`${modern ? "" : "ihw-page"} relative mx-auto w-full max-w-[1600px] flex-1 px-3.5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] pt-4 sm:px-5 lg:px-8 lg:pb-10 lg:pt-7`}
          >
            {allowed ? children : <NoAccess roleLabel={roleLabel} />}
          </main>
        </div>
      </div>

      {/* Phone tab bar */}
      <nav aria-label="Quick" className="fixed inset-x-3 bottom-[max(0.6rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg overflow-hidden rounded-[1.4rem] bg-white/85 shadow-[0_12px_36px_-10px_rgba(15,23,42,0.3)] ring-1 ring-slate-900/[0.07] backdrop-blur-xl dark:bg-ink-850/85 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_16px_40px_-12px_rgba(0,0,0,0.9)] dark:ring-white/[0.08] lg:hidden">
        <div className="grid h-16 grid-cols-5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = t.href === "/" ? pathname === "/" : isItemActive(pathname, t);
            return (
              <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors ${
                  active ? "text-brand" : "text-slate-500 active:text-slate-900 dark:text-slate-400 dark:active:text-white"
                }`}>
                {active && <span className="absolute inset-x-1.5 inset-y-1.5 -z-10 rounded-2xl bg-brand/10 ring-1 ring-brand/20" />}
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {t.badge && counts[t.badge] > 0 && (
                    <Badge kind={badgeKind(t.badge)} value={counts[t.badge]} className="absolute -right-3 -top-2 !animate-none" />
                  )}
                </span>
                <span className="max-w-full truncate px-1">{t.short || t.label}</span>
              </Link>
            );
          })}
          {Array.from({ length: 4 - tabs.length }).map((_, i) => <span key={i} />)}
          <button onClick={() => setDrawer(true)}
            className="relative flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-slate-500 active:text-slate-900 dark:text-slate-400 dark:active:text-white">
            <span className="relative">
              <LuEllipsis className="h-5 w-5" />
              {alertTotal > 0 && <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-rose-500" />}
            </span>
            <span>Menu</span>
          </button>
        </div>
      </nav>

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        menu={menu}
        canOrders={can("orders") || can("finance")}
        isDark={isDark}
        toggleTheme={toggleTheme}
      />
    </div>
  );
}
