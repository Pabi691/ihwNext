import { useCallback, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import { menuFor } from "@/components/permissions";
import { statusInfo } from "@/components/mobileApp";
import { SpotlightCard, NumberTicker, ShimmerButton, Snowfall, AreaChart, SURFACE } from "@/components/ui/fx";
import {
  LuUsers, LuMail, LuCalendar, LuShoppingBag, LuPackage, LuRotateCcw, LuStar, LuTriangleAlert, LuChartColumn,
  LuTrendingUp, LuSparkles, LuSnowflake, LuZap, LuPhone, LuChevronRight, LuArrowRight, LuPlus, LuSearch,
  LuCircleCheck, LuRefreshCw,
} from "react-icons/lu";

const TZ = "Asia/Kolkata";
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function greeting() {
  const h = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: TZ }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

// ---- tones --------------------------------------------------------------------
const TONES = {
  blue: { chip: "border-sky-200 bg-sky-50 text-sky-600 dark:border-brand/30 dark:bg-brand/15 dark:text-brand", spot: "rgba(0, 153, 255, 0.15)" },
  emerald: { chip: "border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400", spot: "rgba(16, 185, 129, 0.14)" },
  amber: { chip: "border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400", spot: "rgba(245, 158, 11, 0.15)" },
  orange: { chip: "border-orange-200 bg-orange-50 text-orange-600 dark:border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-400", spot: "rgba(249, 115, 22, 0.14)" },
  gold: { chip: "border-yellow-200 bg-yellow-50 text-yellow-600 dark:border-yellow-500/30 dark:bg-yellow-500/15 dark:text-yellow-400", spot: "rgba(245, 158, 11, 0.15)" },
  rose: { chip: "border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-400", spot: "rgba(244, 63, 94, 0.16)" },
  slate: { chip: "border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-500/20 dark:bg-slate-500/15 dark:text-slate-400", spot: "rgba(0, 153, 255, 0.10)" },
};

const BTN =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-100 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-brand/50 dark:hover:bg-white/[0.08]";
const LINK = "shrink-0 text-xs font-semibold text-brand hover:underline";
const SEG = "inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 dark:border-white/10 dark:bg-white/[0.03]";
const segBtn = (on) =>
  `whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
    on ? "bg-brand text-white shadow-sm" : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
  }`;

// ---- needs attention ----------------------------------------------------------
/**
 * App bookings block: `front_desk` from the current backend; an older backend
 * still sends these numbers inside `sales`.
 */
function frontDesk(d) {
  if (d?.front_desk) return d.front_desk;
  if (d?.sales && "appointments_to_confirm" in d.sales) {
    return { branch: null, appointments_to_confirm: d.sales.appointments_to_confirm, visits_today: d.sales.visits_today };
  }
  return null;
}

/** The tiles this role can see, built from the server's blocks. */
function attentionTiles(d) {
  const t = [];
  if (d.sales) {
    if (d.sales.call_me > 0) {
      t.push({ key: "calls", title: "Call me", hint: "waiting for your call", value: d.sales.call_me, href: "/customers?status=call_me", icon: LuPhone, tone: "rose", category: "Sales", urgent: true, action: "Call" });
    }
    t.push({ key: "leads", title: "New leads", hint: "not opened yet", value: d.sales.new_leads, href: "/customers", icon: LuUsers, tone: "blue", category: "Sales", urgent: true, action: "Assign" });
    t.push({ key: "enquiries", title: "Enquiries", hint: "new from the website", value: d.sales.new_enquiries, href: "/enquiries", icon: LuMail, tone: "emerald", category: "Sales", action: "Reply" });
  }
  // Front desk: a front desk login's own branch only (the server counts it).
  const desk = frontDesk(d);
  if (desk) {
    t.push({ key: "appts", title: "Appointments", hint: desk.branch ? `to confirm · ${desk.branch.name}` : "to confirm", value: desk.appointments_to_confirm, href: "/appointments", icon: LuCalendar, tone: "amber", category: "Front desk", urgent: true, action: "Confirm" });
  }
  if (d.orders) {
    t.push({ key: "new", title: "New orders", hint: "just placed", value: d.orders.new, href: "/orders", icon: LuShoppingBag, tone: "blue", category: "Operations", action: "View" });
    t.push({ key: "dispatch", title: "To dispatch", hint: "assign a courier", value: d.orders.to_dispatch, href: "/process-orders", icon: LuPackage, tone: "orange", category: "Operations", action: "Assign courier" });
    t.push({ key: "returns", title: "Returns", hint: "requested", value: d.orders.return_requests, href: "/return-orders", icon: LuRotateCcw, tone: "rose", category: "Operations", action: "Inspect" });
  }
  if (d.seo) {
    t.push({ key: "reviews", title: "Reviews", hint: "to approve", value: d.seo.reviews_to_approve, href: "/reviews", icon: LuStar, tone: "gold", category: "Sales", action: "Approve" });
  }
  if (d.products) {
    t.push({ key: "oos", title: "Out of stock", hint: "products", value: d.products.out_of_stock, href: "/stock", icon: LuTriangleAlert, tone: "rose", category: "Inventory", urgent: true, action: "Restock" });
    t.push({ key: "low", title: "Low stock", hint: "5 or fewer left", value: d.products.low_stock, href: "/stock", icon: LuChartColumn, tone: "amber", category: "Inventory", action: "Reorder" });
  }
  return t;
}

const isBusy = (tile) => typeof tile.value === "number" && tile.value > 0;

function AttentionTile({ tile, tick }) {
  const Icon = tile.icon;
  const busy = isBusy(tile);
  const T = TONES[busy ? tile.tone : "slate"];
  return (
    <SpotlightCard
      as={Link}
      href={tile.href}
      borderBeam={tile.urgent && busy}
      beamColor={tile.tone === "rose" ? "#F43F5E" : "#0099FF"}
      spotlightColor={T.spot}
      className="group"
      aria-label={`${tile.value ?? "No figure for"} ${tile.title}, ${tile.hint}`}
    >
      <div className="flex items-start justify-between gap-2 p-3.5 sm:p-4">
        <div className="flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-start sm:gap-3.5">
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border sm:h-11 sm:w-11 ${T.chip}`}>
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {typeof tile.value === "number" ? <NumberTicker value={tile.value} triggerKey={tick} /> : "–"}
            </div>
            <div className="mt-0.5 truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{tile.title}</div>
            <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{tile.hint}</div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-2">
          <LuChevronRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand dark:text-slate-500" />
          <span className={`hidden whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold opacity-0 transition-opacity group-hover:opacity-100 sm:inline [@media(hover:none)]:opacity-100 ${T.chip}`}>
            {tile.action}
          </span>
        </div>
      </div>
    </SpotlightCard>
  );
}

function NeedsAttention({ tiles, tick }) {
  const [filter, setFilter] = useState("All");
  const urgent = tiles.filter((t) => t.urgent && isBusy(t));
  const categories = [...new Set(tiles.map((t) => t.category))];
  const tabs = [
    { id: "All", label: `All (${tiles.length})` },
    { id: "Urgent", label: `Urgent (${urgent.length})` },
    ...(categories.length > 1 ? categories.map((c) => ({ id: c, label: c })) : []),
  ];
  const shown = filter === "All" ? tiles : filter === "Urgent" ? urgent : tiles.filter((t) => t.category === filter);
  const allClear = tiles.every((t) => !isBusy(t));

  return (
    <section aria-labelledby="attention">
      <div className="mb-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <h3 id="attention" className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
          Needs attention
          {allClear && (
            <span className="inline-flex items-center gap-1 font-semibold normal-case tracking-normal text-emerald-600 dark:text-emerald-400">
              <LuCircleCheck className="h-3.5 w-3.5" /> All clear
            </span>
          )}
        </h3>
        <div className="no-scrollbar -mx-3.5 overflow-x-auto px-3.5 sm:mx-0 sm:px-0">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 dark:border-white/10 dark:bg-ink-800/80" role="tablist">
            {tabs.map((t) => (
              <button key={t.id} role="tab" aria-selected={filter === t.id} onClick={() => setFilter(t.id)} className={segBtn(filter === t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {shown.length === 0 ? (
        <div className={`${SURFACE} flex items-center justify-center gap-2 px-4 py-8 text-sm text-slate-500 dark:text-slate-400`}>
          <LuCircleCheck className="h-4 w-4 text-emerald-500" /> Nothing urgent right now.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
          {shown.map((t) => <AttentionTile key={t.key} tile={t} tick={tick} />)}
        </div>
      )}
    </section>
  );
}

// ---- website sales ----------------------------------------------------------------
const RANGES = [
  { id: "7d", label: "7 days", days: 7, step: 1 },
  { id: "30d", label: "30 days", days: 30, step: 1 },
  { id: "90d", label: "90 days", days: 91, step: 7 },
];
const dayKey = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const dayLabel = (d) => d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: TZ });

/** Online payments bucketed per day (or per week for 90 days), oldest first. */
function buildSeries(payments, range) {
  const byDay = new Map();
  for (const p of payments) {
    if (!p.date) continue;
    const k = dayKey(new Date(p.date));
    const cur = byDay.get(k) || { value: 0, count: 0 };
    cur.value += Number(p.amount) || 0;
    cur.count += 1;
    byDay.set(k, cur);
  }
  const now = Date.now();
  const DAY = 86400000;
  const points = [];
  for (let end = 0; end < range.days; end += range.step) {
    let value = 0;
    let count = 0;
    for (let i = end; i < end + range.step; i++) {
      const v = byDay.get(dayKey(new Date(now - i * DAY)));
      if (v) { value += v.value; count += v.count; }
    }
    points.unshift({ label: dayLabel(new Date(now - end * DAY)), value, count });
  }
  const start = now - (range.days - 1) * DAY;
  const oldest = payments.length ? Math.min(...payments.map((p) => (p.date ? new Date(p.date).getTime() : now))) : now;
  // Only the latest 100 payments are read: an older range may be partial.
  const partial = payments.length >= 100 && oldest > start;
  return { points, partial };
}

function Kpi({ label, value, sub, tone = "", tick, divider }) {
  return (
    <div className={`min-w-0 ${divider ? "border-l border-slate-200 pl-3 dark:border-white/10 sm:pl-4" : ""}`}>
      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400 sm:text-xs">{label}</div>
      <div className={`mt-1 truncate font-mono text-lg font-bold sm:text-2xl ${tone || "text-slate-900 dark:text-white"}`}>
        {typeof value === "number" ? <NumberTicker value={Math.round(value)} prefix="₹" triggerKey={tick} /> : "–"}
      </div>
      <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">{sub}</div>
    </div>
  );
}

function SalesCard({ finance, payments, tick, className = "" }) {
  const [rangeId, setRangeId] = useState("30d");
  const range = RANGES.find((r) => r.id === rangeId);
  const series = useMemo(() => (Array.isArray(payments) ? buildSeries(payments, range) : null), [payments, range]);
  const total = series ? series.points.reduce((s, p) => s + p.value, 0) : null;
  const count = series ? series.points.reduce((s, p) => s + p.count, 0) : 0;
  const today = finance?.today;
  const month = finance?.this_month;

  return (
    <SpotlightCard className={className}>
      <div className="p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/15 text-brand">
              <LuTrendingUp className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Website sales</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Revenue velocity &amp; paid orders</p>
            </div>
          </div>
          <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
            {series && (
              <div className={SEG} role="tablist" aria-label="Chart range">
                {RANGES.map((r) => (
                  <button key={r.id} role="tab" aria-selected={rangeId === r.id} onClick={() => setRangeId(r.id)} className={segBtn(rangeId === r.id)}>
                    {r.label}
                  </button>
                ))}
              </div>
            )}
            <Link href="/online-transactions" className={LINK}>Payments →</Link>
          </div>
        </div>

        <div className={`mt-5 grid gap-3 border-b border-slate-200 pb-4 dark:border-white/10 sm:gap-4 ${series ? "grid-cols-3" : "grid-cols-2"}`}>
          <Kpi label="Today" value={today?.amount} sub={today ? plural(today.count, "order") : ""} tick={tick} />
          <Kpi label="This month" value={month?.amount} sub={month ? plural(month.count, "order") : ""} tone="text-brand" tick={tick} divider />
          {series && (
            <Kpi label={`Last ${range.label}`} value={total} sub={plural(count, "payment")} tone="text-emerald-600 dark:text-emerald-400" tick={tick} divider />
          )}
        </div>

        {payments === null && <div className="mt-4 h-44 animate-pulse rounded-xl bg-slate-100 dark:bg-white/[0.03]" />}
        {series && <AreaChart points={series.points} countLabel={["payment", "payments"]} />}

        <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
          Today and this month exclude cancelled, failed and refunded orders.
          {series && " The chart shows online payments received."}
          {series?.partial && " Only the latest 100 payments are charted, so the start of this range may be incomplete."}
        </p>
      </div>
    </SpotlightCard>
  );
}

// ---- website look -----------------------------------------------------------------
function WebsiteLookCard({ design }) {
  const fest = design?.festival_theme;
  const xmas = !!design?.christmas;
  return (
    <SpotlightCard borderBeam={xmas} beamColor="#8B5CF6" spotlightColor="rgba(139, 92, 246, 0.16)">
      <div className="relative overflow-hidden p-5">
        {xmas && <Snowfall />}
        <div className="relative z-10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <LuSparkles className="h-4 w-4 text-brand" />
              <span>Website look</span>
            </div>
            <Link href="/website-theme" className={LINK}>Website theme →</Link>
          </div>

          <div className="mt-3.5 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-200">
                <LuZap className={`h-3.5 w-3.5 shrink-0 ${fest ? "text-amber-500 dark:text-amber-400" : "text-slate-400"}`} />
                <span className="truncate">{fest ? <>Festival theme <strong>{fest}</strong> is live</> : "No festival theme is on"}</span>
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                fest ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" : "bg-slate-500/15 text-slate-500 dark:text-slate-400"
              }`}>
                {fest ? "LIVE" : "OFF"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                <LuSnowflake className={`h-3.5 w-3.5 ${xmas ? "text-sky-500 dark:text-sky-400" : "text-slate-400"}`} />
                <span>Christmas effects are {xmas ? "on" : "off"}</span>
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                xmas ? "bg-brand/15 text-brand" : "bg-slate-500/15 text-slate-500 dark:text-slate-400"
              }`}>
                {xmas ? "ON" : "OFF"}
              </span>
            </div>
          </div>

          <Link href="/website-theme"
            className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-sky-50 hover:text-sky-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-brand/50 dark:hover:text-brand">
            Change festival look &amp; effects
          </Link>
        </div>
      </div>
    </SpotlightCard>
  );
}

// ---- today's visits ---------------------------------------------------------------
function VisitsCard({ visits, branch = null, needsBranch = false, className = "" }) {
  const list = Array.isArray(visits) ? visits : [];
  return (
    <SpotlightCard className={className}>
      <div className="flex h-full flex-col justify-between p-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <LuCalendar className="h-4 w-4 shrink-0 text-brand" />
            <span className="truncate">Today&apos;s visits{branch ? ` · ${branch.name}` : ""}</span>
            {list.length > 0 && <span className="rounded-full bg-brand/15 px-1.5 py-0.5 text-[10px] font-bold text-brand">{list.length}</span>}
          </div>
          <Link href="/appointments" className={LINK}>All appointments →</Link>
        </div>

        {needsBranch ? (
          <div className="my-5 flex flex-col items-center justify-center text-center">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Your login isn&apos;t linked to a branch yet. Ask a Super Admin to choose your branch in Users &amp; roles.
            </p>
          </div>
        ) : list.length === 0 ? (
          <div className="my-5 flex flex-col items-center justify-center text-center">
            <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-slate-100 text-slate-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400">
              <LuCalendar className="h-5 w-5" />
            </div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">No app bookings for today.</p>
          </div>
        ) : (
          <ul className="my-3 space-y-2">
            {list.map((a) => {
              const s = statusInfo(a.status);
              return (
                <li key={a.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.03]">
                  <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} title={s.label} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-slate-800 dark:text-slate-100">{a.customer_name}</div>
                    <div className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {[a.service_name, a.branch_name].filter(Boolean).join(" · ")}
                    </div>
                  </div>
                  {a.phone && (
                    <a href={`tel:+91${a.phone}`} aria-label={`Call ${a.customer_name}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-emerald-400 hover:text-emerald-600 dark:border-white/10 dark:text-slate-400 dark:hover:text-emerald-400">
                      <LuPhone className="h-3.5 w-3.5" />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <Link href="/queue"
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-sky-50 hover:text-sky-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-brand/50 dark:hover:text-brand">
          <LuPlus className="h-3.5 w-3.5" /> Add walk-in to live queue
        </Link>
      </div>
    </SpotlightCard>
  );
}

// ---- recent orders ----------------------------------------------------------------
function orderTone(s = "") {
  if (/deliver|complete/i.test(s)) return { chip: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400", dot: "bg-emerald-500 dark:bg-emerald-400" };
  if (/cancel|fail/i.test(s)) return { chip: "bg-rose-500/15 text-rose-600 dark:text-rose-400", dot: "bg-rose-500" };
  if (/return|refund/i.test(s)) return { chip: "bg-orange-500/15 text-orange-600 dark:text-orange-400", dot: "bg-orange-500" };
  if (/ship|out for/i.test(s)) return { chip: "bg-violet-500/15 text-violet-600 dark:text-violet-400", dot: "bg-violet-500" };
  if (/process|ready/i.test(s)) return { chip: "bg-brand/15 text-brand", dot: "animate-pulse bg-brand" };
  if (/new/i.test(s)) return { chip: "bg-amber-500/15 text-amber-600 dark:text-amber-400", dot: "animate-pulse bg-amber-500" };
  return { chip: "bg-slate-500/15 text-slate-600 dark:text-slate-400", dot: "bg-slate-400" };
}
const initials = (name) => (name || "?").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
const shortDate = (iso) => (iso ? new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", timeZone: TZ }) : "–");

function StatusChip({ status }) {
  const t = orderTone(status);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${t.chip}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${t.dot}`} />
      {status}
    </span>
  );
}

function RecentOrdersCard({ orders }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("All");
  const list = Array.isArray(orders) ? orders : [];
  const statuses = useMemo(() => {
    const freq = {};
    list.forEach((o) => { freq[o.status] = (freq[o.status] || 0) + 1; });
    return ["All", ...Object.keys(freq).sort((a, b) => freq[b] - freq[a]).slice(0, 3)];
  }, [list]);
  const shown = list.filter((o) => {
    const query = q.trim().toLowerCase().replace(/^#/, "");
    const okQ = !query || String(o.id).includes(query) || (o.customer || "").toLowerCase().includes(query);
    return okQ && (status === "All" || o.status === status);
  });

  return (
    <SpotlightCard>
      <div className="p-4 sm:p-6">
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand/15 text-brand">
                <LuShoppingBag className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Recent orders</h2>
            </div>
            <Link href="/orders" className={`${LINK} lg:hidden`}>All orders →</Link>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative">
              <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search customer or #ID…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-base text-slate-900 placeholder-slate-400 focus:border-brand focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white dark:placeholder-slate-500 sm:w-56 sm:text-xs"
              />
            </div>
            {statuses.length > 2 && (
              <div className="no-scrollbar overflow-x-auto">
                <div className={SEG}>
                  {statuses.map((s) => (
                    <button key={s} onClick={() => setStatus(s)} className={segBtn(status === s)}>{s}</button>
                  ))}
                </div>
              </div>
            )}
            <Link href="/orders" className={`${LINK} hidden lg:inline`}>All orders →</Link>
          </div>
        </div>

        {shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">{list.length ? "No orders match." : "No orders yet."}</p>
        ) : (
          <>
            {/* Desktop table */}
            <div className="mt-5 hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:border-white/10 dark:text-slate-400">
                    <th className="pb-3 pl-2 font-semibold">Order ID</th>
                    <th className="pb-3 font-semibold">Customer</th>
                    <th className="pb-3 font-semibold">Status</th>
                    <th className="pb-3 text-right font-semibold">Amount</th>
                    <th className="pb-3 text-right font-semibold">Date</th>
                    <th className="pb-3 pr-2 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {shown.map((o) => (
                    <tr key={o.id} onClick={() => router.push(`/orders/${o.id}`)}
                      className="group cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.04]">
                      <td className="py-3.5 pl-2 font-mono text-xs font-bold text-brand">
                        <Link href={`/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="hover:underline">#{o.id}</Link>
                      </td>
                      <td className="py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                            {initials(o.customer)}
                          </div>
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">{o.customer}</span>
                        </div>
                      </td>
                      <td className="py-3.5"><StatusChip status={o.status} /></td>
                      <td className="py-3.5 text-right font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">{inr(o.amount)}</td>
                      <td className="py-3.5 text-right text-xs text-slate-500 dark:text-slate-400">{shortDate(o.created_at)}</td>
                      <td className="py-3.5 pr-2 text-right">
                        <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors group-hover:border-brand/40 group-hover:text-brand dark:border-white/10 dark:text-slate-400">
                          Inspect
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phone list */}
            <ul className="mt-4 space-y-2 md:hidden">
              {shown.map((o) => (
                <li key={o.id}>
                  <Link href={`/orders/${o.id}`}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 active:bg-slate-100 dark:border-white/10 dark:bg-white/[0.03] dark:active:bg-white/[0.06]">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[11px] font-bold text-slate-700 dark:bg-white/10 dark:text-slate-200">
                      {initials(o.customer)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">{o.customer}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono font-bold text-brand">#{o.id}</span> · {shortDate(o.created_at)}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">{inr(o.amount)}</span>
                      <StatusChip status={o.status} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </SpotlightCard>
  );
}

// ---- your sections -----------------------------------------------------------------
function Sections({ menu }) {
  return (
    <section aria-labelledby="sections">
      <h3 id="sections" className="mb-3.5 text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">Your sections</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {menu.map((s) => {
          const Icon = s.icon;
          return (
            <SpotlightCard key={s.id}>
              <div className="p-4">
                <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <Icon className="h-3.5 w-3.5 text-brand" />
                  <span>{s.label}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {s.items.map((i) => (
                    <Link key={i.href} href={i.href}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-all hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-300 dark:hover:border-brand/50 dark:hover:bg-brand/15 dark:hover:text-white">
                      {i.label}
                    </Link>
                  ))}
                </div>
              </div>
            </SpotlightCard>
          );
        })}
      </div>
    </section>
  );
}

// ---- page --------------------------------------------------------------------------
/** The one big button: the most useful next step for this role. */
function primaryAction(d, can) {
  if (d?.sales) {
    const n = d.sales.new_leads;
    return { href: "/customers", label: n ? `Open ${n.toLocaleString("en-IN")} unread lead${n === 1 ? "" : "s"}` : "Open leads" };
  }
  if (d?.orders) {
    const n = d.orders.to_dispatch;
    return { href: "/process-orders", label: n ? `Dispatch ${plural(n, "order")}` : "Open orders" };
  }
  if (can("queue")) return { href: "/queue", label: "Open live queue" };
  if (d?.seo) {
    const n = d.seo.reviews_to_approve;
    return { href: "/reviews", label: n ? `Approve ${plural(n, "review")}` : "Open reviews" };
  }
  if (d?.design) return { href: "/website-theme", label: "Open website theme" };
  if (d?.finance) return { href: "/online-transactions", label: "Open payments" };
  return null;
}

function Skeleton() {
  return (
    <div className="space-y-6" aria-hidden>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
        {[...Array(8)].map((_, i) => <div key={i} className={`${SURFACE} h-[116px] animate-pulse sm:h-[84px]`} />)}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className={`${SURFACE} h-80 animate-pulse lg:col-span-2`} />
        <div className={`${SURFACE} h-80 animate-pulse`} />
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { ready } = useAuthGuard();
  const { api, adminUser, role, roleLabel, can } = useAdmin();
  const [data, setData] = useState(null);
  const [payments, setPayments] = useState(null); // null loading · [] list · false unavailable
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const menu = useMemo(() => menuFor(role), [role]);
  const canFinance = can("finance");

  const loadPayments = useCallback(async () => {
    if (!canFinance) { setPayments(false); return; }
    try {
      const res = await api("get", "/online_transactions?status=success&per_page=100");
      setPayments(Array.isArray(res.data?.transactions) ? res.data.transactions : false);
    } catch {
      setPayments(false); // older backend or no access: KPIs only
    }
  }, [api, canFinance]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [res] = await Promise.all([api("get", "/crm_dashboard"), loadPayments()]);
      setData(res.data);
      setTick((t) => t + 1);
      return true;
    } catch {
      setError("Couldn't load today's figures.");
      return false;
    } finally {
      setLoading(false);
    }
  }, [api, loadPayments]);

  useEffect(() => { if (ready) load(); }, [ready, load]);

  const onRefresh = useCallback(async () => {
    if (!(await load())) throw new Error("refresh failed");
  }, [load]);

  if (!ready) return null;

  const tiles = data ? attentionTiles(data) : [];
  const firstName = (adminUser?.name || "").split(" ")[0];
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: TZ });
  const cta = primaryAction(data, can);
  const hasSales = !!data?.finance;
  const desk = frontDesk(data);
  const side = [
    data?.design && <WebsiteLookCard key="look" design={data.design} />,
    desk && <VisitsCard key="visits" visits={desk.visits_today} branch={desk.branch} needsBranch={desk.needs_branch} className="flex-1" />,
  ].filter(Boolean);

  return (
    <AdminLayout title="Dashboard" modern onRefresh={onRefresh} refreshing={loading && !!data}>
      <Head><title>Dashboard — IHW Admin</title></Head>

      <div className="space-y-6">
        {/* 1. Greeting + quick actions */}
        <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
              {greeting()}{firstName ? `, ${firstName}` : ""}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{today} · {roleLabel}</p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            {can("queue") && (
              <Link href="/queue" className={BTN}><LuPlus className="h-3.5 w-3.5 text-brand" /> Add walk-in</Link>
            )}
            {can("products") && (
              <Link href="/products/create" className={BTN}><LuPlus className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" /> Add product</Link>
            )}
            {cta && (
              <ShimmerButton as={Link} href={cta.href} className="col-span-2 py-3 sm:col-span-1 sm:py-2.5">
                {cta.label}
                <LuArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </ShimmerButton>
            )}
          </div>
        </section>

        {error && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
            <button onClick={load} className="inline-flex items-center gap-1.5 font-semibold underline-offset-2 hover:underline">
              <LuRefreshCw className="h-3.5 w-3.5" /> Try again
            </button>
          </div>
        )}

        {loading && !data ? (
          <Skeleton />
        ) : data && (
          <>
            {/* 2. Needs attention */}
            {tiles.length > 0 && <NeedsAttention tiles={tiles} tick={tick} />}

            {/* 3. Sales + website look + today's visits */}
            {(hasSales || side.length > 0) && (
              hasSales ? (
                <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                  <SalesCard finance={data.finance} payments={payments} tick={tick} className={side.length ? "lg:col-span-2" : "lg:col-span-3"} />
                  {side.length > 0 && <div className="flex flex-col gap-5">{side}</div>}
                </section>
              ) : (
                <section className={`grid grid-cols-1 gap-5 ${side.length > 1 ? "md:grid-cols-2" : ""}`}>{side}</section>
              )
            )}

            {/* 4. Recent orders */}
            {data.recent_orders && <RecentOrdersCard orders={data.recent_orders} />}
          </>
        )}

        {/* 5. Shortcuts */}
        <Sections menu={menu} />
      </div>
    </AdminLayout>
  );
}
