import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Head from "next/head";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import { BRANCHES, todayInIndia, timeLabel } from "@/components/mobileApp";
import {
  SERVICES, LANGUAGES, fmtTime, minutesSince, minutesBetween, fmtMinutes, fmtEstimate, fmtLongDate,
  trackUrl, displayUrl, waLink, waMessages, printToken, firstName, announcement, createAnnouncer,
} from "@/components/queue";
import {
  FiAlertCircle, FiAlertTriangle, FiArrowDown, FiArrowUp, FiBell, FiCheck, FiCheckCircle, FiChevronRight,
  FiClock, FiCoffee, FiCopy, FiEdit3, FiExternalLink, FiLink, FiMapPin, FiMessageCircle,
  FiMoreHorizontal, FiPhone, FiPrinter, FiRefreshCw, FiRotateCcw, FiSearch, FiSettings, FiShare2,
  FiSmartphone, FiStar, FiTrash2, FiTv, FiUser, FiUserCheck, FiUserPlus, FiUserX, FiVolume2, FiVolumeX, FiWifiOff, FiX, FiBarChart2, FiList,
  FiMessageSquare, FiScissors, FiCalendar, FiTag, FiXCircle, FiArrowRight, FiMinus, FiPlus,
} from "react-icons/fi";

const BRANCH_KEY = "ihw_queue_branch";
const DESK_KEY = (b) => `ihw_queue_desk_${b}`;
const HELP_KEY = "ihw_queue_help_hidden";
const VOICE_KEY = "ihw_queue_voice_here"; // "0" = this computer stays quiet
const POLL_MS = 5000;

const btn = {
  primary: "inline-flex items-center justify-center gap-2 rounded-xl bg-[#04A9FF] text-white font-semibold hover:bg-[#0396e3] disabled:opacity-50 disabled:cursor-not-allowed shadow-sm",
  secondary: "inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white text-gray-700 font-semibold hover:border-[#04A9FF] hover:text-[#04A9FF] disabled:opacity-50 disabled:cursor-not-allowed",
  done: "inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-50",
  icon: "w-8 h-8 inline-flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:border-[#04A9FF] hover:text-[#04A9FF] disabled:opacity-40",
};
const input = "w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]";

const branchName = (id) => BRANCHES.find((b) => b.id === id)?.name || id;

// ---- consultation and service lines ----------------------------------------------
// A consultation room calls only the consultation line, a service room only the
// service line, a room for both whoever is first. With every room on "both" the
// branch keeps one shared line.

const LINES = {
  consult: { label: "Consultation", icon: FiMessageSquare, chip: "bg-indigo-50 text-indigo-700 ring-indigo-200", dot: "bg-indigo-500" },
  service: { label: "Service", icon: FiScissors, chip: "bg-teal-50 text-teal-700 ring-teal-200", dot: "bg-teal-500" },
};
const ROOM_KINDS = [
  ["both", "Any customer", "Calls whoever is first"],
  ["consult", "Consultation", "Calls the consultation line"],
  ["service", "Service", "Calls the service line"],
];
// How a consultation ended, apart from "wants a service now".
const OUTCOMES = [
  { id: "later", label: "Booked for later", hint: "Coming back another day", icon: FiCalendar },
  { id: "think", label: "Wants to think", hint: "Will decide and call", icon: FiClock },
  { id: "price", label: "Price", hint: "Cost was the concern", icon: FiTag },
  { id: "unsuitable", label: "Not suitable", hint: "Not the right fit", icon: FiXCircle },
];
const OUTCOME_LABEL = { service: "Took a service", ...Object.fromEntries(OUTCOMES.map((o) => [o.id, o.label])) };

// The service area's chairs. "I'm at: Service area" and the Call buttons send
// this, and the server picks the first free chair (QueueConfig::ANY_CHAIR).
const AREA = "@chairs";
const MAX_CHAIRS = 30;

const lineOf = (t) => t.line
  || (t.service_id === "consultation" || (!t.service_id && /consult/i.test(t.service_name || "")) ? "consult" : "service");
const SERVICE_ONLY = SERVICES.filter((s) => s.id !== "consultation");

// ---- where each customer is in their visit ------------------------------------------
// Shown on every card, also with one shared line: after a consultation the
// customer now waits for a service, not for another consultation.

const consultedOf = (t) => !!t.consulted_at || t.consult_outcome === "service";

function stageOf(t) {
  const consult = lineOf(t) === "consult";
  if (t.status === "serving") return { line: consult ? "consult" : "service", label: consult ? "In consultation" : "In service", live: true };
  if (t.status === "waiting") return { line: consult ? "consult" : "service", label: consult ? "Waiting for consultation" : "Waiting for service" };
  return null;
}

/** "✓ Consultation → ● Waiting for service": the steps done today, then where they are now. */
function Progress({ t }) {
  const stage = stageOf(t);
  if (!stage) return null;
  const L = LINES[stage.line];
  const consultDone = stage.line === "service" && consultedOf(t);
  return (
    <span className="inline-flex items-center gap-1 flex-wrap" aria-label={`${consultDone ? "Consultation done. " : ""}${stage.label}`}>
      {consultDone && (
        <>
          <span title={t.consulted_by ? `Consultation with ${t.consulted_by}` : "Consultation done"}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gray-50 text-gray-500 ring-1 ring-gray-200">
            <FiCheck size={10} /> Consultation
          </span>
          <FiChevronRight size={11} className="text-gray-400" aria-hidden="true" />
        </>
      )}
      <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold ring-1 ${L.chip}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${L.dot} ${stage.live ? "animate-pulse" : ""}`} aria-hidden="true" /> {stage.label}
      </span>
    </span>
  );
}

/** Service buttons; "Other" asks for the name, so a new service can be written in. */
function ServiceChoice({ value, onChange, other, onOther, options = SERVICE_ONLY }) {
  return (
    <>
      <ServicePicker options={options} value={value} onChange={onChange} />
      {value === "other" && (
        <input autoFocus value={other} maxLength={120} onChange={(e) => onOther(e.target.value)}
          placeholder="Name of the service, e.g. Scalp treatment" aria-label="Name of the service" className={`${input} mt-2`} />
      )}
    </>
  );
}

/** { service_id, service_name } for the choice, or null when "Other" has no name yet. */
function chosenService(id, other) {
  const s = SERVICES.find((x) => x.id === id);
  if (!s) return null;
  if (s.id !== "other") return { service_id: s.id, service_name: s.name };
  const name = other.trim();
  return name.length >= 2 ? { service_id: "other", service_name: name } : null;
}

function LineChip({ line, label }) {
  const L = LINES[line];
  if (!L) return null;
  return (
    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold ring-1 ${L.chip}`}>
      <L.icon size={10} /> {label || L.label}
    </span>
  );
}

// ---- small pieces ---------------------------------------------------------------

function Kbd({ children }) {
  return <kbd className="hidden xl:inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded border border-current text-[10px] font-bold opacity-60">{children}</kbd>;
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Where an open menu may go: inside the window, above the phone tab bar.
function menuBounds() {
  const gap = 8;
  const vw = document.documentElement.clientWidth, vh = window.innerHeight;
  const nav = document.querySelector('nav[aria-label="Quick"]')?.getBoundingClientRect();
  const bottom = nav && nav.height > 0 ? Math.min(vh, nav.top) : vh;
  return { gap, vw, bottom: bottom - gap };
}

// The menu opens in a portal with fixed coordinates, so a card at the screen edge
// (a chair in the left column on a phone) can't push it off screen: it lines up
// with the button's right edge, slides inwards when that runs out, and opens
// upwards when there isn't room below.
function Menu({ items, label = "More actions" }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const ref = useRef(null);
  const menuRef = useRef(null);

  const place = useCallback(() => {
    const b = ref.current, m = menuRef.current;
    if (!b || !m) return;
    const r = b.getBoundingClientRect();
    const { gap, vw, bottom } = menuBounds();
    const w = m.offsetWidth, h = m.scrollHeight;
    const left = Math.max(gap, Math.min(r.right - w, vw - w - gap));
    const below = bottom - (r.bottom + 4), above = r.top - 4 - gap;
    let top, maxH = null;
    if (h <= below) top = r.bottom + 4;
    else if (h <= above) top = r.top - 4 - h;
    else if (below >= above) { top = r.bottom + 4; maxH = below; }
    else { maxH = above; top = gap; }
    setPos({ top, left, maxH });
  }, []);

  useIsoLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    place();
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!ref.current?.contains(e.target) && !menuRef.current?.contains(e.target)) setOpen(false);
    };
    const key = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", key);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", key);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, place]);

  const list = items.filter(Boolean);
  const host = open && ref.current ? (ref.current.closest(".ihw-page") || document.body) : null;
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-label={label} title={label} aria-haspopup="menu" aria-expanded={open}
        onClick={() => setOpen((o) => !o)} className={btn.icon}>
        <FiMoreHorizontal size={15} />
      </button>
      {host && createPortal(
        <div ref={menuRef} role="menu"
          style={pos ? { top: pos.top, left: pos.left, maxHeight: pos.maxH ?? undefined } : { top: 0, left: 0, visibility: "hidden" }}
          className="fixed z-[60] w-60 max-w-[calc(100vw-1rem)] overflow-y-auto overscroll-contain bg-white rounded-xl shadow-xl ring-1 ring-black/5 py-1.5">
          {list.map((it, i) => {
            if (it.divider) return <div key={i} className="my-1 border-t border-gray-100" />;
            const cls = `w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-left hover:bg-gray-50 disabled:opacity-40 disabled:hover:bg-transparent ${it.danger ? "text-rose-600" : "text-gray-700"}`;
            const icon = <it.icon size={14} className={it.danger ? "text-rose-400" : "text-gray-400"} />;
            return it.href ? (
              <a key={i} role="menuitem" href={it.href} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className={cls}>
                {icon}{it.label}
              </a>
            ) : (
              <button key={i} role="menuitem" type="button" disabled={it.disabled} onClick={() => { setOpen(false); it.onClick(); }} className={cls}>
                {icon}{it.label}
              </button>
            );
          })}
        </div>,
        host
      )}
    </div>
  );
}

function Modal({ title, subtitle, onClose, children, footer, wide }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className={`relative w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"} bg-white rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col`}>
        <div className="flex items-start justify-between gap-3 px-6 pt-5 pb-3 border-b border-gray-100">
          <div className="min-w-0">
            <h2 className="text-gray-900 font-bold text-lg leading-tight">{title}</h2>
            {subtitle && <p className="text-gray-500 text-sm mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="w-9 h-9 -mr-2 shrink-0 inline-flex items-center justify-center rounded-xl text-gray-400 hover:bg-gray-100">
            <FiX size={18} />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 px-6 py-4 border-t border-gray-100">{footer}</div>}
      </div>
    </div>
  );
}

function TokenBox({ token, tone = "gray", sub }) {
  const tones = {
    gray: "bg-gray-50 text-gray-900 ring-gray-200",
    sky: "bg-sky-50 text-sky-900 ring-sky-200",
    violet: "bg-violet-50 text-violet-900 ring-violet-200",
  };
  return (
    <div className={`shrink-0 w-[68px] rounded-xl ring-1 text-center py-1.5 ${tones[tone]}`}>
      <p className="text-[9px] font-bold uppercase tracking-widest opacity-60">Token</p>
      <p className="text-xl font-extrabold leading-tight tracking-tight">{token}</p>
      {sub && <p className="text-[10px] font-semibold opacity-70">{sub}</p>}
    </div>
  );
}

function WaitTime({ minutes, warn, late }) {
  const level = minutes >= late ? "late" : minutes >= warn ? "warn" : "ok";
  const cls = level === "late" ? "bg-rose-50 text-rose-700 ring-rose-200"
    : level === "warn" ? "bg-amber-50 text-amber-800 ring-amber-200"
    : "bg-gray-50 text-gray-600 ring-gray-200";
  const Icon = level === "ok" ? FiClock : FiAlertTriangle;
  const title = level === "late" ? `Waiting more than ${late} min` : level === "warn" ? `Waiting more than ${warn} min` : "Time waiting";
  return (
    <span title={title} className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold ring-1 ${cls}`}>
      <Icon size={11} />{fmtMinutes(minutes)} waiting
      {level !== "ok" && <span className="sr-only">: {title}</span>}
    </span>
  );
}

function SourceChip({ t }) {
  return t.source === "booked" ? (
    <span title={t.appointment_reference ? `Booked in the app · ${t.appointment_reference}` : "Booked in the app"}
      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-sky-50 text-sky-700 ring-1 ring-sky-200">
      <FiSmartphone size={10} /> Booked
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gray-50 text-gray-600 ring-1 ring-gray-200">
      <FiUser size={10} /> Walk-in
    </span>
  );
}

/** Who a walk-in customer asked for. */
function SpecialistChip({ t }) {
  if (!t.specialist) return null;
  return (
    <span title="The customer asked for this specialist"
      className="inline-flex max-w-full items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 ring-1 ring-amber-200">
      <FiUserCheck size={11} className="shrink-0" /> <span className="truncate">Asked for {t.specialist}</span>
    </span>
  );
}

/** Preferred specialist: walk-in customers only, from the branch's list. */
function SpecialistSelect({ value, onChange, options }) {
  return (
    <label className="block">
      <span className="text-xs font-semibold text-gray-600">Preferred specialist <span className="font-normal text-gray-400">(optional)</span></span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${input} mt-1 bg-white`}>
        <option value="">Anyone</option>
        {[...new Set([...options, ...(value ? [value] : [])])].map((name) => <option key={name} value={name}>{name}</option>)}
      </select>
    </label>
  );
}

function PriorityChip() {
  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-violet-50 text-violet-700 ring-1 ring-violet-200">
      <FiStar size={10} /> Priority
    </span>
  );
}

function Panel({ title, count, hint, children, action }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
      <div className="flex items-start justify-between gap-2 px-4 pt-4 pb-3 border-b border-gray-100">
        <div>
          <h3 className="text-gray-900 font-bold flex items-center gap-2">
            {title}
            {count != null && <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 text-xs font-bold">{count}</span>}
          </h3>
          {hint && <p className="text-gray-400 text-xs mt-0.5">{hint}</p>}
        </div>
        {action}
      </div>
      <div className="p-3">{children}</div>
    </div>
  );
}

function Empty({ icon: Icon, title, text }) {
  return (
    <div className="py-10 px-4 text-center">
      <Icon className="mx-auto text-gray-300" size={28} />
      <p className="text-gray-700 font-semibold mt-2 text-sm">{title}</p>
      {text && <p className="text-gray-400 text-xs mt-1">{text}</p>}
    </div>
  );
}

function Stat({ label, value, hint, alert }) {
  return (
    <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
      <p className="text-gray-500 text-xs font-semibold">{label}</p>
      <p className="text-2xl font-semibold text-gray-900 mt-1 flex items-center gap-2">
        {value}
        {alert && (
          <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold ring-1 ${alert.tone}`}>
            <FiAlertTriangle size={11} /> {alert.label}
          </span>
        )}
      </p>
      {hint && <p className="text-gray-400 text-xs mt-0.5 truncate">{hint}</p>}
    </div>
  );
}

function ServicePicker({ value, onChange, options = SERVICES }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Service">
      {options.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={value === s.id} onClick={() => onChange(s.id)}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium ring-1 transition-colors ${value === s.id ? "bg-[#04A9FF] text-white ring-[#04A9FF]" : "bg-white text-gray-700 ring-gray-200 hover:ring-gray-300"}`}>
          {s.name}
        </button>
      ))}
    </div>
  );
}

function aheadText(t) {
  if (t.people_ahead == null) return "";
  if (t.people_ahead === 0) return "Next in line";
  return `${t.people_ahead} ahead · ${fmtEstimate(t.est_wait_min)}`;
}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

// ---- waiting list -----------------------------------------------------------------

function WaitingCard({ t, last, now, settings, call, readOnly, busy, flash, bName, onAct, onCall, onEdit, onToast }) {
  const waited = minutesSince(t.queued_at || t.checked_in_at, now);
  const isBusy = busy && busy.startsWith(`${t.id}:`);
  return (
    <li className={`flex gap-3 p-3 rounded-xl border transition-colors ${flash ? "border-[#04A9FF] bg-sky-50/60" : t.priority ? "border-violet-100 bg-violet-50/50" : "border-gray-100 hover:border-gray-200"}`}>
      <TokenBox token={t.token} tone={t.priority ? "violet" : "gray"} sub={`#${t.position}`} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className="font-semibold text-gray-900 truncate max-w-full">{t.customer_name}</p>
          {t.priority && <PriorityChip />}
          <SourceChip t={t} />
        </div>
        <div className="mt-1"><Progress t={t} /></div>
        {t.specialist && <div className="mt-1"><SpecialistChip t={t} /></div>}
        <p className="text-gray-500 text-xs truncate mt-1">
          {t.service_name}{t.phone && <> · <span className="font-mono">+91 {t.phone}</span></>}
        </p>
        <div className="flex items-center gap-2 flex-wrap mt-1.5">
          {!readOnly && <WaitTime minutes={waited} warn={settings.warn_minutes} late={settings.late_minutes} />}
          <span className="text-[11px] text-gray-500 font-medium">{t.position === 1 ? "Next in line" : t.est_wait_min > 0 ? `Called in ${fmtEstimate(t.est_wait_min)}` : "Very soon"}</span>
          <span className="text-[11px] text-gray-400">· In at {fmtTime(t.checked_in_at)}</span>
        </div>
        {t.note && <p className="text-sky-700 text-xs mt-1.5 line-clamp-2" title={t.note}><b>Note:</b> {t.note}</p>}
      </div>
      {!readOnly && (
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <button onClick={() => onCall(t)} disabled={!!call.block || !!busy} title={call.block || call.title}
            className={`${btn.primary} px-3 py-1.5 text-xs whitespace-nowrap`}>
            <FiBell size={13} /> {isBusy ? "…" : call.label}
          </button>
          <Menu items={[
            { icon: FiArrowUp, label: "Move up", disabled: t.position === 1, onClick: () => onAct(t, "move", { direction: "up" }) },
            { icon: FiArrowDown, label: "Move down", disabled: last, onClick: () => onAct(t, "move", { direction: "down" }) },
            { icon: FiStar, label: t.priority ? "Remove priority" : "Priority (senior, medical, urgent)", onClick: () => onAct(t, "priority", { value: !t.priority }) },
            { divider: true },
            t.phone && { icon: FiMessageCircle, label: "Send token on WhatsApp", href: waLink(t.phone, waMessages.token(t, bName)) },
            t.phone && { icon: FiMessageCircle, label: "WhatsApp: your turn is soon", href: waLink(t.phone, waMessages.soon(t, bName)) },
            { icon: FiPrinter, label: "Print token slip", onClick: () => printToken(t, bName) },
            { icon: FiLink, label: "Copy live status link", onClick: async () => onToast(await copyText(trackUrl(t.code)) ? "Link copied." : "Couldn't copy.") },
            { icon: FiEdit3, label: "Edit details or note", onClick: () => onEdit(t) },
            { divider: true },
            { icon: FiUserX, label: "Not here (called, didn't come)", onClick: () => onAct(t, "skip", {}, { undo: { to: "waiting" } }) },
            { icon: FiTrash2, label: "Remove from queue", danger: true, onClick: () => onAct(t, "cancel", {}, { undo: { to: "waiting" } }) },
          ]} />
        </div>
      )}
    </li>
  );
}

// ---- rooms -------------------------------------------------------------------------

function RoomCard({ counter, kind, split, tickets, mine, now, readOnly, busy, waitingCount, bName, canFinishConsult, onCallHere, onAct, onEdit, onNextStep, onFinishConsult }) {
  const isBusy = tickets.length > 0;
  const lineWord = kind === "consult" ? " for a consultation" : kind === "service" ? " for a service" : "";
  return (
    <div className={`rounded-2xl border p-4 ${isBusy ? "border-sky-200 bg-sky-50/50" : "border-dashed border-gray-200 bg-white"}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold text-gray-900 flex items-center gap-2 min-w-0">
          <span className="truncate">{counter}</span>
          {mine && <span className="px-1.5 py-0.5 rounded-md bg-[#04A9FF] text-white text-[10px] font-bold">You</span>}
          {split && (kind === "both"
            ? <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gray-50 text-gray-600 ring-1 ring-gray-200">Both lines</span>
            : <LineChip line={kind} />)}
        </p>
        <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${isBusy ? "text-sky-700" : "text-emerald-700"}`}>
          <span className={`w-2 h-2 rounded-full ${isBusy ? "bg-sky-500 animate-pulse" : "bg-emerald-500"}`} />
          {isBusy ? "Busy" : "Free"}
        </span>
      </div>

      {tickets.length > 1 && !readOnly && (
        <p className="mt-3 rounded-lg bg-amber-50 ring-1 ring-amber-200 text-amber-800 text-xs font-semibold px-2.5 py-1.5 flex items-start gap-1.5">
          <FiAlertTriangle size={13} className="shrink-0 mt-px" /> {tickets.length} customers in one room. Tap Done (or Back to the waiting line) for all but one.
        </p>
      )}
      {tickets.map((t) => (
        <div key={t.id} className="mt-3">
          <div className="flex items-start gap-3">
            <TokenBox token={t.token} tone="sky" />
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-gray-900 truncate">{t.customer_name}</p>
              <div className="mt-0.5"><Progress t={t} /></div>
              <p className="text-gray-500 text-xs truncate mt-1">{t.service_name}</p>
              {t.specialist && <div className="mt-1"><SpecialistChip t={t} /></div>}
              <p className="text-gray-500 text-xs mt-1 flex items-center gap-1">
                <FiClock size={11} /> {readOnly ? `Called at ${fmtTime(t.called_at)}` : `${fmtMinutes(minutesSince(t.called_at, now))} in room`}
                {t.call_count > 1 && <span className="text-gray-400"> · called {t.call_count}×</span>}
              </p>
            </div>
          </div>
          {!readOnly && (
            <div className="flex items-center gap-1.5 mt-3">
              {canFinishConsult(t) ? (
                <button onClick={() => onFinishConsult(t)} disabled={!!busy} title="Record how the consultation ended"
                  className={`${btn.done} flex-1 px-3 py-2 text-sm`}>
                  <FiCheck size={15} /> Finish consultation
                </button>
              ) : (
                <button onClick={() => onAct(t, "done", {}, { undo: { to: "serving" } })} disabled={!!busy} className={`${btn.done} flex-1 px-3 py-2 text-sm`}>
                  <FiCheck size={15} /> Done
                </button>
              )}
              <button onClick={() => onAct(t, "recall")} disabled={!!busy} title="Show and announce the token again on the TV"
                className={`${btn.secondary} px-3 py-2 text-sm`}>
                <FiVolume2 size={14} /> Again
              </button>
              <Menu items={servingMenu(t, { canFinish: canFinishConsult(t), bName, onAct, onEdit, onNextStep })} />
            </div>
          )}
        </div>
      ))}

      {!isBusy && !readOnly && (
        <button onClick={() => onCallHere(counter)} disabled={!waitingCount || !!busy}
          className={`${btn.secondary} w-full mt-3 px-3 py-2 text-sm`}>
          <FiBell size={14} /> {waitingCount ? "Call next here" : `No one waiting${lineWord}`}
        </button>
      )}
    </div>
  );
}

/** The ••• menu for someone in a room or chair. */
function servingMenu(t, { canFinish, bName, onAct, onEdit, onNextStep }) {
  return [
    { icon: FiUserX, label: "Not here (didn't come)", onClick: () => onAct(t, "skip", {}, { undo: { to: "serving" } }) },
    !canFinish && { icon: FiChevronRight, label: lineOf(t) === "consult" ? "Next step: wait for a service" : "Next step: another service", onClick: () => onNextStep(t) },
    { icon: FiRotateCcw, label: "Back to the waiting line", onClick: () => onAct(t, "requeue", { position: "front" }) },
    { divider: true },
    t.phone && { icon: FiMessageCircle, label: "WhatsApp: it's your turn", href: waLink(t.phone, waMessages.now(t, bName)) },
    t.phone && { icon: FiPhone, label: `Call +91 ${t.phone}`, href: `tel:+91${t.phone}` },
    { icon: FiEdit3, label: "Edit details or note", onClick: () => onEdit(t) },
    { divider: true },
    { icon: FiTrash2, label: "Remove (customer left)", danger: true, onClick: () => onAct(t, "cancel", {}, { undo: { to: "serving" } }) },
  ];
}

// ---- service area ------------------------------------------------------------------
// Chairs where services are done, outside the consultation rooms. One customer
// per chair; "Call to a chair" fills the first free one.

function ChairTile({ chair, tickets, now, readOnly, busy, bName, onAct, onEdit, onNextStep }) {
  const t = tickets[0];
  if (!t) {
    return (
      <div className="rounded-xl border border-dashed border-gray-200 bg-white p-3 min-w-0">
        <span className="block text-sm font-bold text-gray-700 truncate">{chair}</span>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 mt-1">
          <span className="w-2 h-2 rounded-full bg-emerald-500" /> Free
        </span>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold text-gray-900 truncate">{chair}</span>
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700">
          <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" /> Busy
        </span>
      </div>
      {tickets.length > 1 && !readOnly && (
        <p className="mt-2 rounded-lg bg-amber-50 ring-1 ring-amber-200 text-amber-800 text-[11px] font-semibold px-2 py-1">
          {tickets.length} customers in one chair. Tap Done for all but one.
        </p>
      )}
      <div className="flex items-baseline gap-2 mt-1.5 min-w-0">
        <span className="text-lg font-extrabold text-gray-900 tracking-tight">{t.token}</span>
        <span className="text-sm font-semibold text-gray-800 truncate">{t.customer_name}</span>
      </div>
      <p className="text-gray-500 text-xs truncate">{t.service_name}</p>
      {t.specialist && <div className="mt-1"><SpecialistChip t={t} /></div>}
      <p className="text-gray-500 text-xs mt-0.5 flex items-center gap-1">
        <FiClock size={11} /> {readOnly ? `Called at ${fmtTime(t.called_at)}` : `${fmtMinutes(minutesSince(t.called_at, now))} in chair`}
      </p>
      {!readOnly && (
        <div className="flex items-center gap-1.5 mt-2.5">
          <button onClick={() => onAct(t, "done", {}, { undo: { to: "serving" } })} disabled={!!busy} className={`${btn.done} flex-1 px-2.5 py-1.5 text-sm`}>
            <FiCheck size={14} /> Done
          </button>
          <button onClick={() => onAct(t, "recall")} disabled={!!busy} title="Show and announce the token again on the TV" aria-label={`Announce ${t.token} again`}
            className={btn.icon}>
            <FiVolume2 size={14} />
          </button>
          <Menu items={servingMenu(t, { canFinish: false, bName, onAct, onEdit, onNextStep })} />
        </div>
      )}
    </div>
  );
}

// ---- finished ----------------------------------------------------------------------

function FinishedList({ tickets, readOnly, busy, onAct, onNextStep }) {
  const [view, setView] = useState("done");
  const groups = {
    done: tickets.filter((t) => t.status === "done"),
    skipped: tickets.filter((t) => t.status === "skipped"),
    cancelled: tickets.filter((t) => t.status === "cancelled"),
  };
  const list = groups[view];
  const tabs = [["done", "Done"], ["skipped", "Not here"], ["cancelled", "Left"]];
  return (
    <>
      <div className="inline-flex p-1 bg-gray-100 rounded-xl mb-2 w-full">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setView(id)}
            className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-semibold ${view === id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}>
            {label} {groups[id].length > 0 && <span className="text-gray-400">{groups[id].length}</span>}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="text-gray-400 text-xs text-center py-6">
          {view === "done" ? "No one finished yet." : view === "skipped" ? "Customers called but not there show here." : "Customers who left show here."}
        </p>
      ) : (
        <ul className="divide-y divide-gray-50">
          {list.map((t) => (
            <li key={t.id} className="flex items-center gap-2.5 py-2">
              <span className="w-12 shrink-0 text-center text-sm font-bold text-gray-700 bg-gray-50 rounded-lg py-1">{t.token}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">{t.customer_name}</p>
                <p className="text-[11px] text-gray-400 truncate">
                  {t.status === "done" && OUTCOME_LABEL[t.consult_outcome] && (
                    <span className="font-semibold text-indigo-600">Consultation: {OUTCOME_LABEL[t.consult_outcome]} · </span>
                  )}
                  {t.status === "done"
                    ? `Waited ${fmtMinutes(minutesBetween(t.checked_in_at, t.first_called_at))} · ${fmtMinutes(minutesBetween(t.called_at, t.completed_at))} in ${t.counter || "room"}`
                    : t.status === "skipped" ? `Called ${t.call_count}× · last at ${fmtTime(t.last_called_at)}`
                    : `Removed at ${fmtTime(t.updated_at)}`}
                </p>
              </div>
              {!readOnly && (
                t.status === "skipped" ? (
                  <button onClick={() => onAct(t, "requeue", { position: "front" })} disabled={!!busy}
                    title="They're back: put them first in line" className={`${btn.secondary} px-2.5 py-1.5 text-xs`}>
                    <FiRotateCcw size={12} /> Back
                  </button>
                ) : t.status === "cancelled" ? (
                  <button onClick={() => onAct(t, "restore", { to: "waiting" })} disabled={!!busy} className={`${btn.secondary} px-2.5 py-1.5 text-xs`}>
                    <FiRotateCcw size={12} /> Restore
                  </button>
                ) : (
                  <Menu label="More" items={[
                    { icon: FiChevronRight, label: "Wants a service now…", onClick: () => onNextStep(t) },
                    { icon: FiRotateCcw, label: "Back to the waiting line", onClick: () => onAct(t, "requeue", { position: "front" }) },
                  ]} />
                )
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

// ---- dialogs ---------------------------------------------------------------------------

function TicketDone({ ticket, bName, onAnother, onClose, onToast }) {
  return (
    <div className="text-center">
      <FiCheckCircle className="mx-auto text-emerald-500" size={28} />
      <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gray-400 mt-3">Token</p>
      <p className="text-6xl font-extrabold text-gray-900 tracking-tight leading-none mt-1">{ticket.token}</p>
      <p className="font-semibold text-gray-900 mt-3">{ticket.customer_name}</p>
      <p className="text-sm text-gray-500">{ticket.service_name}</p>
      {ticket.specialist && <div className="mt-1.5"><SpecialistChip t={ticket} /></div>}
      {aheadText(ticket) && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-sky-50 text-sky-700 px-3 py-1 text-sm font-semibold">
          <FiClock size={13} /> {aheadText(ticket)}
        </p>
      )}
      <p className="text-xs text-gray-400 mt-3">Give the customer this number. The TV shows and reads it out when it&apos;s their turn.</p>
      <div className="grid grid-cols-2 gap-2 mt-5">
        <button onClick={() => printToken(ticket, bName)} className={`${btn.secondary} px-3 py-2.5 text-sm`}><FiPrinter size={14} /> Print slip</button>
        {ticket.phone ? (
          <a href={waLink(ticket.phone, waMessages.token(ticket, bName))} target="_blank" rel="noopener noreferrer"
            className={`${btn.secondary} px-3 py-2.5 text-sm`}><FiMessageCircle size={14} /> WhatsApp it</a>
        ) : (
          <button disabled title="No mobile number" className={`${btn.secondary} px-3 py-2.5 text-sm`}><FiMessageCircle size={14} /> WhatsApp it</button>
        )}
        <button onClick={async () => onToast(await copyText(trackUrl(ticket.code)) ? "Live status link copied." : "Couldn't copy.")}
          className={`${btn.secondary} px-3 py-2.5 text-sm`}><FiShare2 size={14} /> Copy live link</button>
        <button onClick={onAnother} className={`${btn.secondary} px-3 py-2.5 text-sm`}><FiUserPlus size={14} /> Check in another</button>
      </div>
      <button onClick={onClose} className={`${btn.primary} w-full mt-3 px-4 py-2.5 text-sm`}>Done</button>
    </div>
  );
}

function CheckinDialog({ api, branch, expected, specialists = [], initialTicket, onClose, onChanged, onToast, onShowTicket }) {
  const bName = branchName(branch);
  const [mode, setMode] = useState(initialTicket ? "done" : expected.length ? "booked" : "walkin");
  const [ticket, setTicket] = useState(initialTicket || null);
  const [q, setQ] = useState("");
  const [remote, setRemote] = useState(null);
  const [priority, setPriority] = useState(false);
  const blank = { customer_name: "", phone: "", here: "consult", service_id: "servicing", note: "", specialist: "" };
  const [form, setForm] = useState(blank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [dupe, setDupe] = useState(null);
  const nameRef = useRef(null);

  useEffect(() => { if (mode === "walkin") nameRef.current?.focus(); }, [mode]);

  const term = q.trim().toLowerCase();
  const local = expected.filter((a) => !term
    || [a.customer_name, a.phone, a.reference].some((v) => String(v || "").toLowerCase().includes(term)));

  // Not on today's list here: look through every booking (another day or branch).
  const expectedIds = expected.map((a) => a.id).join(",");
  useEffect(() => {
    if (mode !== "booked" || term.length < 3) { setRemote(null); return; }
    let alive = true;
    const t = setTimeout(async () => {
      try {
        const res = await api("get", `/appointments?view=all&per_page=10&q=${encodeURIComponent(q.trim())}`);
        const ids = new Set(expectedIds.split(",").filter(Boolean).map(Number));
        if (alive) setRemote((res.data?.appointments || []).filter((a) => !ids.has(a.id)));
      } catch { if (alive) setRemote([]); }
    }, 350);
    return () => { alive = false; clearTimeout(t); };
  }, [api, mode, term, q, expectedIds]);

  const submit = async (body, force = false) => {
    setSaving(true); setError(""); setDupe(null);
    try {
      const res = await api("post", "/queue/checkin", { branch, priority, ...body, ...(force ? { force: true } : {}) });
      setTicket(res.data.ticket);
      setMode("done");
      onChanged();
    } catch (e) {
      const d = e?.response?.data;
      if (d?.code === "already_in_queue") setDupe({ ticket: d.ticket, body });
      else setError(d?.message || "Couldn't give a token. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const walkin = (e) => {
    e.preventDefault();
    const service = form.here === "consult"
      ? SERVICES.find((s) => s.id === "consultation")
      : SERVICE_ONLY.find((s) => s.id === form.service_id) || SERVICE_ONLY[0];
    submit({ customer_name: form.customer_name, phone: form.phone, service_id: service.id, service_name: service.name, note: form.note,
      ...(form.specialist ? { specialist: form.specialist } : {}) });
  };

  const another = () => { setTicket(null); setForm(blank); setPriority(false); setQ(""); setMode(expected.length ? "booked" : "walkin"); };

  const bookingRow = (a, other) => {
    const active = a.queue && a.queue.queue_date === todayInIndia() && ["waiting", "serving"].includes(a.queue.status);
    const closed = ["cancelled", "visited"].includes(a.status);
    return (
      <li key={a.id} className="flex items-center gap-3 p-3 rounded-xl border border-gray-100">
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-gray-900 truncate">{a.customer_name}</p>
          <p className="text-xs text-gray-500 truncate">
            {a.visit_time && <span className="font-semibold text-gray-700">{timeLabel(a.visit_time)} · </span>}
            {a.service_name} · <span className="font-mono">+91 {a.phone}</span>
          </p>
          <p className="text-[11px] text-gray-400 font-mono mt-0.5">
            {a.reference}
            {other && <span className="font-sans"> · {a.visit_date === todayInIndia() ? "today" : a.visit_date} · {branchName(a.branch_id)}</span>}
          </p>
        </div>
        {active ? (
          <span className="text-xs font-semibold text-sky-700">Token {a.queue.token}</span>
        ) : closed ? (
          <span className="text-xs text-gray-400 capitalize">{a.status}</span>
        ) : (
          <button disabled={saving} onClick={() => submit({ appointment_id: a.id })} className={`${btn.primary} px-3 py-2 text-sm`}>
            Give token
          </button>
        )}
      </li>
    );
  };

  if (mode === "done" && ticket) {
    return (
      <Modal title="Token given" subtitle={bName} onClose={onClose}>
        <TicketDone ticket={ticket} bName={bName} onAnother={another} onClose={onClose} onToast={onToast} />
      </Modal>
    );
  }

  return (
    <Modal title="Check in a customer" subtitle={`${bName} · they get the next token number`} onClose={onClose} wide>
      <div className="inline-flex p-1 bg-gray-100 rounded-xl mb-4">
        {[["booked", `Booked in app (${expected.length})`], ["walkin", "Walk-in"]].map(([id, label]) => (
          <button key={id} onClick={() => { setMode(id); setError(""); setDupe(null); }}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold ${mode === id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
            {label}
          </button>
        ))}
      </div>

      {dupe && (
        <div className="rounded-xl bg-amber-50 border border-amber-100 text-amber-900 text-sm px-4 py-3 mb-4">
          <p className="font-semibold">{dupe.ticket.customer_name} is already in the queue with token {dupe.ticket.token}.</p>
          <div className="flex flex-wrap gap-2 mt-2">
            <button onClick={() => { onShowTicket(dupe.ticket); onClose(); }} className="px-3 py-1.5 rounded-lg bg-white ring-1 ring-amber-200 text-xs font-semibold">Show token {dupe.ticket.token}</button>
            {!dupe.body.appointment_id && (
              <button onClick={() => submit(dupe.body, true)} className="px-3 py-1.5 rounded-lg bg-white ring-1 ring-amber-200 text-xs font-semibold">Give a new token anyway</button>
            )}
          </div>
        </div>
      )}
      {error && <p className="rounded-xl bg-rose-50 text-rose-700 text-sm px-4 py-3 mb-4 flex items-center gap-2"><FiAlertCircle size={15} /> {error}</p>}

      <label className="flex items-start gap-3 rounded-xl border border-gray-100 p-3 mb-4 cursor-pointer hover:bg-gray-50">
        <input type="checkbox" checked={priority} onChange={(e) => setPriority(e.target.checked)} className="mt-0.5 w-4 h-4 accent-violet-600" />
        <span>
          <span className="text-sm font-semibold text-gray-800 flex items-center gap-1.5"><FiStar size={13} className="text-violet-500" /> Priority</span>
          <span className="block text-xs text-gray-500">Senior citizen, medical need or a quick fix. Goes ahead of the line.</span>
        </span>
      </label>

      {mode === "booked" ? (
        <>
          <div className="relative mb-3">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
            <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus placeholder="Name, phone or IHW- reference"
              className={`${input} pl-9`} />
          </div>
          {local.length > 0 && (
            <>
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400 mb-2">Booked for today at {bName}</p>
              <ul className="space-y-2 mb-4">{local.map((a) => bookingRow(a, false))}</ul>
            </>
          )}
          {remote && remote.length > 0 && (
            <>
              <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400 mb-2">Other bookings</p>
              <ul className="space-y-2">{remote.map((a) => bookingRow(a, true))}</ul>
            </>
          )}
          {local.length === 0 && (!remote || remote.length === 0) && (
            <div className="text-center py-6">
              <p className="text-sm text-gray-600 font-medium">
                {term ? (term.length < 3 ? "Type at least 3 letters to search all bookings." : "No booking found.") : "No app bookings left for today."}
              </p>
              <button onClick={() => { setMode("walkin"); setForm((f) => ({ ...f, customer_name: /\d/.test(q) ? "" : q, phone: /\d/.test(q) ? q.replace(/\D/g, "").slice(-10) : "" })); }}
                className="mt-2 text-sm font-semibold text-[#04A9FF] hover:underline">Add as a walk-in instead</button>
            </div>
          )}
        </>
      ) : (
        <form onSubmit={walkin} className="space-y-4" id="walkin-form">
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-gray-600">Name</span>
              <input ref={nameRef} required minLength={2} maxLength={120} value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })} placeholder="Customer's name" className={`${input} mt-1`} />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-gray-600">Mobile <span className="font-normal text-gray-400">(for WhatsApp updates)</span></span>
              <div className="relative mt-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">+91</span>
                <input inputMode="numeric" value={form.phone} maxLength={14} onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="98300 12345" className={`${input} pl-11`} />
              </div>
            </label>
          </div>
          <div>
            <span className="text-xs font-semibold text-gray-600">Here for</span>
            <div className="grid grid-cols-2 gap-2 mt-1.5" role="radiogroup" aria-label="Here for">
              {[
                ["consult", "Consultation", "Talk to a consultant first", LINES.consult],
                ["service", "A service", "Knows what they want", LINES.service],
              ].map(([id, label, hint, L]) => (
                <button key={id} type="button" role="radio" aria-checked={form.here === id} onClick={() => setForm({ ...form, here: id })}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-colors ${form.here === id ? "border-[#04A9FF] bg-sky-50/60 ring-1 ring-[#04A9FF]" : "border-gray-200 hover:border-gray-300"}`}>
                  <span className={`w-9 h-9 shrink-0 rounded-xl inline-flex items-center justify-center ring-1 ${L.chip}`}><L.icon size={16} /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-gray-900">{label}</span>
                    <span className="block text-xs text-gray-500 truncate">{hint}</span>
                  </span>
                </button>
              ))}
            </div>
            {form.here === "service" && (
              <div className="mt-3">
                <span className="text-xs font-semibold text-gray-600">Which service</span>
                <div className="mt-1.5"><ServicePicker options={SERVICE_ONLY} value={form.service_id} onChange={(id) => setForm({ ...form, service_id: id })} /></div>
              </div>
            )}
          </div>
          {specialists.length > 0 && (
            <SpecialistSelect value={form.specialist} options={specialists} onChange={(v) => setForm({ ...form, specialist: v })} />
          )}
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Note <span className="font-normal text-gray-400">(only staff see it)</span></span>
            <input value={form.note} maxLength={500} onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="e.g. Wants to try Unique Gold" className={`${input} mt-1`} />
          </label>
          <button type="submit" disabled={saving} className={`${btn.primary} w-full px-4 py-3 text-sm`}>
            <FiUserPlus size={15} /> {saving ? "Giving token…" : "Give token"}
          </button>
        </form>
      )}
    </Modal>
  );
}

function EditDialog({ ticket, specialists = [], onClose, onSave, saving }) {
  const [form, setForm] = useState({
    customer_name: ticket.customer_name || "",
    phone: ticket.phone || "",
    service_id: SERVICES.find((s) => s.id === ticket.service_id || s.name === ticket.service_name)?.id || "other",
    note: ticket.note || "",
    specialist: ticket.specialist || "",
  });
  // Online bookings don't choose a specialist.
  const canChoose = ticket.source === "walk_in" && (specialists.length > 0 || !!ticket.specialist);
  const save = (e) => {
    e.preventDefault();
    const s = SERVICES.find((x) => x.id === form.service_id);
    const keepName = form.service_id === "other" && ticket.service_name && !SERVICES.some((x) => x.name === ticket.service_name);
    onSave({ customer_name: form.customer_name, phone: form.phone, note: form.note, service_id: s.id, service_name: keepName ? ticket.service_name : s.name,
      ...(canChoose && form.specialist !== (ticket.specialist || "") ? { specialist: form.specialist } : {}) });
  };
  return (
    <Modal title={`Edit token ${ticket.token}`} subtitle={ticket.customer_name} onClose={onClose}
      footer={<>
        <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
        <button form="edit-ticket" type="submit" disabled={saving} className={`${btn.primary} px-5 py-2.5 text-sm`}>{saving ? "Saving…" : "Save"}</button>
      </>}>
      <form id="edit-ticket" onSubmit={save} className="space-y-4">
        <label className="block">
          <span className="text-xs font-semibold text-gray-600">Name</span>
          <input required minLength={2} value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} className={`${input} mt-1`} />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-gray-600">Mobile</span>
          <input inputMode="numeric" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="10-digit mobile" className={`${input} mt-1`} />
        </label>
        <div>
          <span className="text-xs font-semibold text-gray-600">Service</span>
          <div className="mt-1.5"><ServicePicker value={form.service_id} onChange={(id) => setForm({ ...form, service_id: id })} /></div>
        </div>
        {canChoose && <SpecialistSelect value={form.specialist} options={specialists} onChange={(v) => setForm({ ...form, specialist: v })} />}
        <label className="block">
          <span className="text-xs font-semibold text-gray-600">Note <span className="font-normal text-gray-400">(only staff see it)</span></span>
          <textarea rows={2} maxLength={500} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={`${input} mt-1`} />
        </label>
      </form>
    </Modal>
  );
}

function NextStepDialog({ ticket, onClose, onSave, saving }) {
  const [service, setService] = useState(ticket.service_id === "consultation" || ticket.service_id === "servicing" ? "hair-patch" : "servicing");
  const [other, setOther] = useState("");
  const [position, setPosition] = useState("front");
  const chosen = chosenService(service, other);
  const finishedWhat = ticket.status === "done" ? `finished ${ticket.service_name || "earlier"}` : `now ${ticket.service_name || "with you"}`;
  return (
    <Modal title={`Next step for ${ticket.token}`} subtitle={`${ticket.customer_name} · ${finishedWhat}`} onClose={onClose}
      footer={<>
        <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
        <button disabled={saving || !chosen} onClick={() => onSave({ ...chosen, position })}
          className={`${btn.primary} px-5 py-2.5 text-sm`}>{saving ? "Saving…" : "Wait for this service"}</button>
      </>}>
      <p className="text-sm text-gray-600 mb-3">
        The customer keeps token <b>{ticket.token}</b>. Their status becomes <b>Waiting for service</b> and the next free room calls them.
      </p>
      <span className="text-xs font-semibold text-gray-600">Next service</span>
      <div className="mt-1.5 mb-4"><ServiceChoice value={service} onChange={setService} other={other} onOther={setOther} /></div>
      <span className="text-xs font-semibold text-gray-600">Place in line</span>
      <div className="grid sm:grid-cols-2 gap-2 mt-1.5">
        {[["front", "First in line", "They've already waited today."], ["back", "End of the line", "Behind everyone waiting now."]].map(([id, label, hint]) => (
          <label key={id} className={`rounded-xl border p-3 cursor-pointer ${position === id ? "border-[#04A9FF] bg-sky-50/60" : "border-gray-200"}`}>
            <input type="radio" name="pos" className="sr-only" checked={position === id} onChange={() => setPosition(id)} />
            <span className="text-sm font-semibold text-gray-800">{label}</span>
            <span className="block text-xs text-gray-500">{hint}</span>
          </label>
        ))}
      </div>
    </Modal>
  );
}

// The consultant records how a consultation ended: a service now (same token,
// first in the service line) or one tap for why they are leaving.
function FinishConsultDialog({ ticket, thenNext, onClose, onSave, saving }) {
  const [service, setService] = useState("hair-patch");
  const [other, setOther] = useState("");
  const chosen = chosenService(service, other);
  const pick = (outcome) => {
    if (saving) return;
    if (outcome !== "service") { onSave({ outcome }); return; }
    if (chosen) onSave({ outcome, ...chosen });
  };
  return (
    <Modal title={`Finish consultation · ${ticket.token}`}
      subtitle={`${ticket.customer_name}${thenNext ? " · then the next customer is called" : ""}`} onClose={onClose}>
      <div className="rounded-2xl border border-teal-200 bg-teal-50/60 p-4">
        <div className="flex items-center gap-3">
          <span className={`w-10 h-10 shrink-0 rounded-xl inline-flex items-center justify-center ring-1 ${LINES.service.chip}`}><FiScissors size={17} /></span>
          <span className="min-w-0">
            <span className="block font-semibold text-gray-900">Wants a service now</span>
            <span className="block text-xs text-gray-500">Keeps token {ticket.token}, becomes <b>Waiting for service</b> and goes first in line.</span>
          </span>
        </div>
        <div className="mt-3"><ServiceChoice value={service} onChange={setService} other={other} onOther={setOther} /></div>
        <button onClick={() => pick("service")} disabled={saving || !chosen} className={`${btn.primary} w-full mt-3 px-4 py-2.5 text-sm`}>
          <FiArrowRight size={15} /> {saving ? "Saving…" : `Wait for ${chosen?.service_name || "the service"}`}
        </button>
      </div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-gray-400 mt-5 mb-2">Or they&apos;re leaving · one tap</p>
      <div className="grid grid-cols-2 gap-2">
        {OUTCOMES.map((o) => (
          <button key={o.id} onClick={() => pick(o.id)} disabled={saving}
            className="flex items-center gap-2.5 rounded-xl border border-gray-200 p-3 text-left hover:border-[#04A9FF] hover:bg-sky-50/50 disabled:opacity-50">
            <o.icon size={16} className="text-gray-400 shrink-0" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-gray-800">{o.label}</span>
              <span className="block text-[11px] text-gray-500 truncate">{o.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

function SettingsDialog({ api, branch, onClose, onSaved }) {
  const bName = branchName(branch);
  const [s, setS] = useState(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [resetKey, setResetKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [switched, setSwitched] = useState([]); // rooms turned into consultation rooms when chairs were added

  useEffect(() => {
    api("get", "/queue_settings")
      .then((r) => setS(r.data.settings))
      .catch(() => setError("Couldn't load the queue settings."));
  }, [api]);

  const b = s?.branches?.[branch] || { counters: [], prefix: "" };
  const setB = (patch) => setS((x) => ({ ...x, branches: { ...x.branches, [branch]: { ...x.branches[branch], ...patch } } }));
  const setD = (patch) => setS((x) => ({ ...x, display: { ...x.display, ...patch } }));
  // Room types are kept by room name ("both" is the default and isn't stored).
  // An older server doesn't send room_kinds: then the type picker stays hidden.
  const hasKinds = s ? b.room_kinds !== undefined : false;
  const kinds = b.room_kinds && !Array.isArray(b.room_kinds) ? b.room_kinds : {};
  const kindOf = (name) => kinds[name] || "both";
  const withKinds = (patch, next) => setB(hasKinds ? { ...patch, room_kinds: next } : patch);
  const setRoom = (i, v) => {
    const next = { ...kinds };
    const old = b.counters[i];
    if (next[old]) { next[v] = next[old]; delete next[old]; }
    withKinds({ counters: b.counters.map((c, k) => (k === i ? v : c)) }, next);
  };
  const removeRoom = (i) => {
    const next = { ...kinds };
    delete next[b.counters[i]];
    withKinds({ counters: b.counters.filter((_, k) => k !== i) }, next);
  };
  const setKind = (name, kind) => {
    const next = { ...kinds };
    if (kind === "both") delete next[name]; else next[name] = kind;
    setB({ room_kinds: next });
  };
  // Service area: a number of chairs, named Chair 1, Chair 2… (an older server sends none).
  const hasChairSetting = s ? b.chairs !== undefined : false;
  const chairCount = Number(b.chairs) || 0;
  const setChairs = (n) => {
    const v = Math.max(0, Math.min(MAX_CHAIRS, Math.round(Number(n)) || 0));
    // Turning the service area on: rooms that took anyone become consultation
    // rooms, so service customers go to the chairs. Shown below; can be changed back.
    if (chairCount === 0 && v > 0 && hasKinds) {
      const both = b.counters.filter((c) => c.trim() && kindOf(c) === "both");
      if (both.length) {
        const next = { ...kinds };
        both.forEach((c) => { next[c] = "consult"; });
        setB({ chairs: v, room_kinds: next });
        setSwitched(both);
        return;
      }
    }
    if (v === 0) setSwitched([]);
    setB({ chairs: v });
  };
  const twoLines = b.counters.some((c) => kindOf(c) !== "both") || chairCount > 0;
  const missing = twoLines && ["consult", "service"].filter((k) => !(k === "service" && chairCount > 0) && !b.counters.some((c) => [k, "both"].includes(kindOf(c))));

  const save = async () => {
    setSaving(true); setError("");
    try {
      const res = await api("post", "/queue_settings", { settings: s, reset_display_key: resetKey });
      onSaved(res.data.message);
    } catch (e) {
      setError(e?.response?.data?.message || "Couldn't save. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const num = (key, label, hint) => (
    <label className="block">
      <span className="text-xs font-semibold text-gray-600">{label}</span>
      <div className="relative mt-1">
        <input type="number" min={5} max={300} value={s[key]} onChange={(e) => setS({ ...s, [key]: Number(e.target.value) })} className={`${input} pr-12`} />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-400">min</span>
      </div>
      {hint && <span className="block text-[11px] text-gray-400 mt-1">{hint}</span>}
    </label>
  );

  return (
    <Modal title="Queue settings" subtitle="Rooms, waiting-time warnings and the TV" onClose={onClose} wide
      footer={s && <>
        <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
        <button onClick={save} disabled={saving} className={`${btn.primary} px-5 py-2.5 text-sm`}>{saving ? "Saving…" : "Save settings"}</button>
      </>}>
      {error && <p className="rounded-xl bg-rose-50 text-rose-700 text-sm px-4 py-3 mb-4">{error}</p>}
      {!s ? (
        !error && <div className="space-y-3">{[...Array(4)].map((_, i) => <div key={i} className="h-12 bg-gray-50 rounded-xl animate-pulse" />)}</div>
      ) : (
        <div className="space-y-6">
          <section>
            <h3 className="font-bold text-gray-900">Rooms and desks at {bName}</h3>
            <p className="text-xs text-gray-500 mb-3">Where customers are called to. The TV says “please go to …” with this name. Switch branch at the top of the page to edit another branch.</p>
            {hasKinds && (
              <div className="rounded-xl bg-gray-50 p-3 mb-3 text-xs text-gray-600 space-y-1">
                <p><b className="text-gray-800">Room type</b> decides who each room calls.</p>
                <p><LineChip line="consult" /> rooms call the consultation line, <LineChip line="service" /> rooms the service line (customers who came for a service, or chose one after their consultation).</p>
                <p>Leave every room on <b>Any customer</b> to keep one shared line.</p>
              </div>
            )}
            <div className="space-y-2">
              {b.counters.map((c, i) => (
                <div key={i} className="flex gap-2">
                  <input value={c} maxLength={40} onChange={(e) => setRoom(i, e.target.value)} placeholder="e.g. Consultation room" className={`${input} min-w-0`} />
                  {hasKinds && (
                    <select value={kindOf(c)} onChange={(e) => setKind(c, e.target.value)} aria-label={`Type of ${c || "this room"}`}
                      className="w-[8.5rem] sm:w-44 shrink-0 rounded-xl border border-gray-200 px-2.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
                      {ROOM_KINDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                    </select>
                  )}
                  <button type="button" disabled={b.counters.length <= 1} onClick={() => removeRoom(i)}
                    aria-label={`Remove ${c}`} className="w-11 shrink-0 inline-flex items-center justify-center rounded-xl border border-gray-200 text-gray-400 hover:text-rose-600 disabled:opacity-30">
                    <FiTrash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
            {b.counters.length < 12 && (
              <button type="button" onClick={() => setB({ counters: [...b.counters, `Room ${b.counters.length + 1}`] })}
                className="mt-2 text-sm font-semibold text-[#04A9FF] hover:underline">+ Add a room or desk</button>
            )}
            {hasKinds && (
              <p className={`text-xs mt-2 ${missing?.length ? "text-amber-700" : "text-gray-500"}`}>
                {missing?.length
                  ? `No room calls the ${missing.map((k) => LINES[k].label.toLowerCase()).join(" or ")} line. Set a room to ${missing.map((k) => LINES[k].label).join(" or ")} or Any customer.`
                  : chairCount > 0 ? "Two lines: consultation customers wait for a room, service customers for a chair."
                  : twoLines ? "Two lines: consultation and service customers wait separately." : "One shared line: every room calls whoever is first."}
              </p>
            )}
            {hasChairSetting && (
              <div className="mt-5 rounded-2xl border border-gray-100 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 max-w-sm">
                    <h4 className="font-bold text-gray-900 text-sm flex items-center gap-2">Service area <LineChip line="service" label="Chairs" /></h4>
                    <p className="text-xs text-gray-500 mt-0.5">Chairs where services are done, outside the consultation rooms. Customers waiting for a service are called to the first free chair (“please go to Chair 2”). 0 = no service area.</p>
                  </div>
                  <div className="inline-flex items-stretch rounded-xl border border-gray-200 overflow-hidden shrink-0" role="group" aria-label="Number of chairs">
                    <button type="button" onClick={() => setChairs(chairCount - 1)} disabled={chairCount <= 0} aria-label="One chair less"
                      className="w-10 inline-flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-30"><FiMinus size={15} /></button>
                    <input type="number" min={0} max={MAX_CHAIRS} value={chairCount} onChange={(e) => setChairs(e.target.value)} aria-label="Chairs"
                      className="w-14 text-center text-base font-bold py-2 border-x border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#04A9FF] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" />
                    <button type="button" onClick={() => setChairs(chairCount + 1)} disabled={chairCount >= MAX_CHAIRS} aria-label="One chair more"
                      className="w-10 inline-flex items-center justify-center text-gray-600 hover:bg-gray-50 disabled:opacity-30"><FiPlus size={15} /></button>
                  </div>
                </div>
                {chairCount > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3" aria-hidden="true">
                    {[...Array(chairCount)].map((_, i) => (
                      <span key={i} className="px-2 py-1 rounded-lg border border-dashed border-teal-300 text-[11px] font-semibold text-teal-700">Chair {i + 1}</span>
                    ))}
                  </div>
                )}
                {switched.length > 0 && chairCount > 0 && (
                  <p className="mt-3 text-xs text-sky-800 bg-sky-50 ring-1 ring-sky-200 rounded-lg px-2.5 py-1.5">
                    {switched.join(", ")} {switched.length === 1 ? "is" : "are"} now set to Consultation, so service customers go to the chairs. Change it back above if a room also does services.
                  </p>
                )}
              </div>
            )}
            {Array.isArray(b.specialists) && (
              <div className="mt-5 rounded-2xl border border-gray-100 p-4">
                <h4 className="font-bold text-gray-900 text-sm">Specialists at {bName}</h4>
                <p className="text-xs text-gray-500 mt-0.5 mb-3">Walk-in customers can ask for one of them when you give a token. Online bookings can&apos;t choose; the app tells customers they can when they walk in.</p>
                <div className="space-y-2">
                  {b.specialists.map((name, i) => (
                    <div key={i} className="flex gap-2">
                      <input value={name} maxLength={60} placeholder="Name" aria-label={`Specialist ${i + 1}`}
                        onChange={(e) => setB({ specialists: b.specialists.map((x, k) => (k === i ? e.target.value : x)) })} className={`${input} min-w-0`} />
                      <button type="button" onClick={() => setB({ specialists: b.specialists.filter((_, k) => k !== i) })} aria-label={`Remove ${name || "this specialist"}`}
                        className="w-11 shrink-0 inline-flex items-center justify-center rounded-xl border border-gray-200 text-gray-400 hover:text-rose-600"><FiTrash2 size={15} /></button>
                    </div>
                  ))}
                </div>
                {b.specialists.length < 30 && (
                  <button type="button" onClick={() => setB({ specialists: [...b.specialists, ""] })}
                    className="mt-2 text-sm font-semibold text-[#04A9FF] hover:underline">+ Add a specialist</button>
                )}
              </div>
            )}
            <label className="block mt-4 max-w-xs">
              <span className="text-xs font-semibold text-gray-600">Token letter <span className="font-normal text-gray-400">(optional)</span></span>
              <input value={b.prefix} maxLength={2} onChange={(e) => setB({ prefix: e.target.value.replace(/[^a-z]/gi, "").toUpperCase() })}
                placeholder="None" className={`${input} mt-1`} />
              <span className="block text-[11px] text-gray-400 mt-1">“D” makes tokens D-001, D-002… Leave empty for 001, 002…</span>
            </label>
          </section>

          <section>
            <h3 className="font-bold text-gray-900">Waiting times</h3>
            <p className="text-xs text-gray-500 mb-3">For every branch.</p>
            <div className="grid sm:grid-cols-3 gap-3">
              {num("service_minutes", "Time per customer", "Used for estimates until there are enough finished visits.")}
              {num("warn_minutes", "Amber after")}
              {num("late_minutes", "Red after")}
            </div>
          </section>

          <section>
            <h3 className="font-bold text-gray-900">TV display</h3>
            <p className="text-xs text-gray-500 mb-3">For every branch.</p>
            <div className="space-y-3">
              {[["voice", "Read tokens aloud", "A chime, then “Token number 15, Rahul, please go to Room 1” (the name only when first names are shown)."], ["show_names", "Show first names", "Like “Rahul S.”. Turn off to show token numbers only."]].map(([key, label, hint]) => (
                <label key={key} className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={!!s.display[key]} onChange={(e) => setD({ [key]: e.target.checked })} className="mt-0.5 w-4 h-4 accent-[#04A9FF]" />
                  <span><span className="text-sm font-semibold text-gray-800">{label}</span><span className="block text-xs text-gray-500">{hint}</span></span>
                </label>
              ))}
              <label className="block max-w-xs">
                <span className="text-xs font-semibold text-gray-600">Announcement language</span>
                <select value={s.display.language} onChange={(e) => setD({ language: e.target.value })} className={`${input} mt-1 bg-white`}>
                  {LANGUAGES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-gray-600">Message along the bottom</span>
                <input value={s.display.message} maxLength={160} onChange={(e) => setD({ message: e.target.value })} className={`${input} mt-1`} />
              </label>
              <div className="rounded-xl bg-gray-50 p-3">
                <p className="text-xs font-semibold text-gray-600">TV link for {bName}</p>
                <p className="text-xs font-mono text-gray-500 break-all mt-1">{displayUrl(branch, s.display_key)}</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  <button type="button" onClick={async () => setCopied(await copyText(displayUrl(branch, s.display_key)))} className={`${btn.secondary} px-3 py-1.5 text-xs`}>
                    <FiCopy size={12} /> {copied ? "Copied" : "Copy link"}
                  </button>
                  <a href={displayUrl(branch, s.display_key)} target="_blank" rel="noopener noreferrer" className={`${btn.secondary} px-3 py-1.5 text-xs`}>
                    <FiExternalLink size={12} /> Open
                  </a>
                </div>
                <label className="flex items-start gap-2 mt-3 cursor-pointer">
                  <input type="checkbox" checked={resetKey} onChange={(e) => setResetKey(e.target.checked)} className="mt-0.5 accent-rose-600" />
                  <span className="text-xs text-gray-600">Make a new link when I save. The old link stops working on every TV (use this if the link was shared by mistake).</span>
                </label>
              </div>
            </div>
          </section>
        </div>
      )}
    </Modal>
  );
}

// ---- reports -----------------------------------------------------------------------------

const CHART_BLUE = "#257de0";
const CHART_BLUE_HOVER = "#1b64be";

function niceTicks(max) {
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000];
  const step = steps.find((s) => Math.ceil(max / s) <= 4) || Math.ceil(max / 4);
  const top = Math.max(step, Math.ceil(max / step) * step);
  const out = [];
  for (let v = 0; v <= top; v += step) out.push(v);
  return out;
}

/** Single-series column chart: thin columns, hairline grid, hover/focus tooltip, table view. */
function ColumnChart({ title, subtitle, data, unit }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const ticks = niceTicks(Math.max(1, max));
  const top = ticks[ticks.length - 1];
  const every = Math.ceil(data.length / 12);
  return (
    <figure className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
      <figcaption>
        <p className="font-bold text-gray-900">{title}</p>
        {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
      </figcaption>
      <div className="relative mt-4 h-44" role="img" aria-label={`${title}. ${data.map((d) => `${d.title}: ${d.value}`).join(", ")}`}>
        {ticks.map((t) => (
          <div key={t} className="absolute left-8 right-0 border-t border-gray-100" style={{ bottom: `${(t / top) * 100}%` }}>
            <span className="absolute -left-8 w-6 -translate-y-1/2 text-right text-[10px] text-gray-500 tabular-nums">{t}</span>
          </div>
        ))}
        <div className="absolute left-8 right-0 inset-y-0 flex items-end gap-[2px]">
          {data.map((d, i) => (
            <div key={d.key} tabIndex={0} aria-label={`${d.title}: ${d.value} ${unit}`}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
              className="relative flex-1 h-full flex items-end justify-center outline-none focus-visible:bg-sky-50 rounded">
              <div className="w-full max-w-[24px] rounded-t-[4px] transition-colors"
                style={{ height: `${(d.value / top) * 100}%`, background: hover === i ? CHART_BLUE_HOVER : CHART_BLUE }} />
              {hover === i && (
                <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 z-10 bg-gray-900 text-white rounded-lg px-2.5 py-1.5 whitespace-nowrap shadow-lg pointer-events-none">
                  <p className="text-sm font-bold">{d.value} <span className="font-normal text-gray-300 text-xs">{unit}</span></p>
                  <p className="text-[11px] text-gray-300">{d.title}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="flex ml-8 gap-[2px] mt-1.5">
        {data.map((d, i) => (
          <span key={d.key} className="flex-1 text-center text-[10px] text-gray-500 whitespace-nowrap overflow-visible">{i % every === 0 ? d.label : ""}</span>
        ))}
      </div>
      <details className="mt-3">
        <summary className="text-xs font-semibold text-gray-500 cursor-pointer hover:text-gray-800">Show as table</summary>
        <table className="w-full text-xs mt-2">
          <tbody className="divide-y divide-gray-50">
            {data.map((d) => (
              <tr key={d.key}><td className="py-1 text-gray-600">{d.title}</td><td className="py-1 text-right font-semibold tabular-nums">{d.value}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function hourLabel(h) {
  const suffix = h < 12 ? "AM" : "PM";
  const n = h % 12 === 0 ? 12 : h % 12;
  return `${n} ${suffix}`;
}

const REPORT_COLUMNS = {
  total: ["Customers", (r) => r.total],
  served: ["Served", (r) => r.served],
  avg_wait_min: ["Avg wait", (r) => (r.avg_wait_min == null ? "—" : fmtMinutes(r.avg_wait_min))],
  avg_service_min: ["Avg in room", (r) => (r.avg_service_min == null ? "—" : fmtMinutes(r.avg_service_min))],
  consultations: ["Consultations", (r) => r.consultations],
  took_service: ["Took a service", (r) => r.took_service],
  took_service_pct: ["Took a service %", (r) => (r.took_service_pct == null ? "—" : `${r.took_service_pct}%`)],
};

/** How consultations ended over the period, and how many came straight for a service. */
function ConsultationReport({ c }) {
  const pct = (n) => (c.finished ? `${Math.round((n / c.finished) * 100)}%` : "—");
  const rows = [{ id: "service", label: "Took a service", icon: FiScissors }, ...OUTCOMES];
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
      <p className="font-bold text-gray-900">Consultations</p>
      <p className="text-xs text-gray-500">How each consultation ended, as the consultant recorded it.</p>
      <div className="grid grid-cols-3 gap-3 mt-4">
        {[
          ["Consultations", c.finished, "finished"],
          ["Took a service", c.took_service_pct == null ? "—" : `${c.took_service_pct}%`, `${c.service} of ${c.finished}`],
          ["Straight to service", c.direct_service, "no consultation"],
        ].map(([label, value, hint]) => (
          <div key={label} className="rounded-xl bg-gray-50 p-3">
            <p className="text-[11px] font-semibold text-gray-500">{label}</p>
            <p className="text-xl font-semibold text-gray-900 tabular-nums">{value}</p>
            <p className="text-[11px] text-gray-400">{hint}</p>
          </div>
        ))}
      </div>
      <table className="w-full text-sm mt-4">
        <thead>
          <tr className="text-gray-500 text-[11px] uppercase tracking-wide font-bold">
            <th className="py-1.5 text-left">How it ended</th><th className="py-1.5 text-right">Customers</th><th className="py-1.5 text-right">Share</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50 tabular-nums">
          {rows.map((o) => (
            <tr key={o.id}>
              <td className="py-1.5 text-gray-800 font-medium"><span className="inline-flex items-center gap-2"><o.icon size={13} className="text-gray-400" />{o.label}</span></td>
              <td className="py-1.5 text-right">{c[o.id]}</td>
              <td className="py-1.5 text-right text-gray-500">{pct(c[o.id])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReportTable({ title, rows, nameLabel, columns = ["total", "served", "avg_wait_min", "avg_service_min"] }) {
  if (!rows?.length) return null;
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
      <p className="font-bold text-gray-900 px-4 pt-4 pb-2">{title}</p>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-gray-500 text-[11px] uppercase tracking-wide font-bold bg-gray-50">
            <th className="px-4 py-2 text-left">{nameLabel}</th>
            {columns.map((c) => <th key={c} className="px-4 py-2 text-right whitespace-nowrap">{REPORT_COLUMNS[c][0]}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50 tabular-nums">
          {rows.map((r) => (
            <tr key={r.id || r.name}>
              <td className="px-4 py-2 text-gray-800 font-medium">{r.name}</td>
              {columns.map((c) => <td key={c} className="px-4 py-2 text-right whitespace-nowrap">{REPORT_COLUMNS[c][1](r)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const RANGES = [
  { id: "today", label: "Today", days: 1 },
  { id: "7", label: "Last 7 days", days: 7 },
  { id: "30", label: "Last 30 days", days: 30 },
  { id: "90", label: "Last 90 days", days: 90 },
];

// locked: a front desk login, which only ever sees its own branch.
function Reports({ api, branch, locked = false }) {
  const [range, setRange] = useState("7");
  const [scope, setScope] = useState(branch);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => setScope(branch), [branch]);

  useEffect(() => {
    let alive = true;
    const days = RANGES.find((r) => r.id === range).days;
    const p = new URLSearchParams({ from: todayInIndia(-(days - 1)), to: todayInIndia() });
    if (scope) p.set("branch", scope);
    setLoading(true);
    api("get", `/queue_report?${p}`)
      .then((r) => { if (alive) { setData(r.data); setError(""); } })
      .catch(() => { if (alive) setError("Couldn't load the report."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [api, range, scope]);

  const t = data?.totals;
  const hours = useMemo(() => {
    if (!data) return [];
    const used = data.hours.map((n, h) => (n ? h : null)).filter((h) => h != null);
    const from = Math.min(10, ...used);
    const to = Math.max(19, ...used);
    const out = [];
    for (let h = from; h <= to; h++) out.push({ key: h, label: hourLabel(h), title: `${hourLabel(h)} – ${hourLabel((h + 1) % 24)}`, value: data.hours[h] });
    return out;
  }, [data]);
  const days = useMemo(() => (data?.days || []).map((d) => {
    const [y, m, dd] = d.date.split("-").map(Number);
    const date = new Date(Date.UTC(y, m - 1, dd));
    return {
      key: d.date,
      label: date.toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short" }),
      title: date.toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }),
      value: d.total,
    };
  }), [data]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="inline-flex p-1 bg-gray-100 rounded-xl">
          {RANGES.map((r) => (
            <button key={r.id} onClick={() => setRange(r.id)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold ${range === r.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
              {r.label}
            </button>
          ))}
        </div>
        {!locked && (
          <select value={scope || ""} onChange={(e) => setScope(e.target.value || null)}
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
            <option value="">All branches</option>
            {BRANCHES.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
      </div>

      {error ? (
        <p className="rounded-xl bg-rose-50 text-rose-700 text-sm px-4 py-3">{error}</p>
      ) : !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">{[...Array(6)].map((_, i) => <div key={i} className="h-24 bg-white rounded-2xl border border-gray-100 animate-pulse" />)}</div>
      ) : (
        <div className={`space-y-4 transition-opacity ${loading ? "opacity-60" : ""}`}>
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
            <Stat label="Customers" value={t.total.toLocaleString("en-IN")} hint={`${t.booked} booked · ${t.walk_in} walk-in`} />
            <Stat label="Served" value={t.served.toLocaleString("en-IN")} hint={t.total ? `${Math.round((t.served / t.total) * 100)}% of customers` : "—"} />
            <Stat label="Average wait" value={fmtMinutes(t.avg_wait_min)} hint="Arrival to being called" />
            <Stat label="Average time in room" value={fmtMinutes(t.avg_service_min)} hint="Called to done" />
            <Stat label="Not here or left" value={(t.not_here + t.left).toLocaleString("en-IN")} hint={`${t.not_here} not here · ${t.left} left`} />
            <Stat label="Booked, didn't come" value={t.booked_not_arrived.toLocaleString("en-IN")} hint="App bookings never checked in" />
          </div>
          <div className={`grid gap-4 ${days.length > 1 ? "lg:grid-cols-2" : ""}`}>
            {days.length > 1 && <ColumnChart title="Customers per day" subtitle="Tokens given each day" data={days} unit="customers" />}
            <ColumnChart title="Busy hours" subtitle={days.length > 1 ? "Customers arriving in each hour, all days together" : "Customers arriving in each hour"} data={hours} unit="arrivals" />
          </div>
          {data.consultations && (data.consultations.finished > 0 || data.consultations.direct_service > 0) && (
            <div className="grid lg:grid-cols-2 gap-4 items-start">
              <ConsultationReport c={data.consultations} />
              <ReportTable title="By consultant" nameLabel="Consultant" rows={data.consultants}
                columns={["consultations", "took_service", "took_service_pct"]} />
            </div>
          )}
          <div className="grid lg:grid-cols-2 gap-4">
            {!scope && <ReportTable title="By branch" nameLabel="Branch" rows={data.branches} />}
            <ReportTable title="By service" nameLabel="Service" rows={data.services} />
            <ReportTable title="By staff" nameLabel="Called by" rows={data.staff} columns={["served", "avg_service_min"]} />
          </div>
          {t.total === 0 && <p className="text-center text-sm text-gray-400">No tokens in this period yet.</p>}
        </div>
      )}
    </div>
  );
}

// ---- page ----------------------------------------------------------------------------------

export default function QueuePage() {
  const { ready } = useAuthGuard();
  const { api, roleKey, accessReady, branchLocked, staffBranch } = useAdmin();
  const canSettings = roleKey === "super_admin" || roleKey === "manager";
  // Front desk works at one branch: no picker, no switcher (the server keeps
  // them to it whatever this page sends).
  const lockedBranch = branchLocked ? staffBranch?.id || null : null;

  const [tab, setTab] = useState("live");
  const [branch, setBranch] = useState(null);
  const [branchLoaded, setBranchLoaded] = useState(false);
  const [date, setDate] = useState("");
  const [desk, setDesk] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [stale, setStale] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(null);
  const [toast, setToast] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [flashId, setFlashId] = useState(null);
  const [mobileTab, setMobileTab] = useState("waiting");
  const [showHelp, setShowHelp] = useState(false);
  const [offset, setOffset] = useState(0);
  const [tickNow, setTickNow] = useState(() => Date.now());
  const [voiceHere, setVoiceHere] = useState(true);
  const [lineView, setLineView] = useState("all");
  const reqId = useRef(0);
  const announcer = useRef(null);

  useEffect(() => {
    if (!accessReady) return;
    const saved = localStorage.getItem(BRANCH_KEY);
    if (branchLocked) setBranch(lockedBranch);
    else if (saved && BRANCHES.some((b) => b.id === saved)) setBranch(saved);
    setShowHelp(localStorage.getItem(HELP_KEY) !== "1");
    setVoiceHere(localStorage.getItem(VOICE_KEY) !== "0");
    setBranchLoaded(true);
  }, [accessReady, branchLocked, lockedBranch]);

  useEffect(() => {
    const t = setInterval(() => setTickNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);
  const now = tickNow + offset;

  const chooseBranch = (id) => {
    if (branchLocked) return;
    setBranch(id);
    setData(null);
    setDate("");
    localStorage.setItem(BRANCH_KEY, id);
  };
  const chooseDesk = (d) => {
    setDesk(d);
    if (branch) localStorage.setItem(DESK_KEY(branch), d);
  };

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!branch) return;
    const id = ++reqId.current;
    if (!quiet) setLoading(true);
    try {
      const p = new URLSearchParams({ branch });
      if (date) p.set("date", date);
      const res = await api("get", `/queue?${p}`);
      if (id !== reqId.current) return;
      // The server answered for a front desk login's own branch: follow it.
      const served = res.data?.branch?.id;
      if (res.data?.branch_locked && served && served !== branch) { setBranch(served); return; }
      setData(res.data);
      setError("");
      setStale(false);
      setTickNow(Date.now());
      if (res.data?.server_time) setOffset(new Date(res.data.server_time).getTime() - Date.now());
    } catch (e) {
      if (id !== reqId.current) return;
      const status = e?.response?.status;
      if (quiet && status !== 403) { setStale(true); return; }
      setError(status === 403
        ? e?.response?.data?.message || "Your role can't use the queue. Ask a Super Admin for the Front desk role."
        : status === 404 || status === 405
          ? "The queue isn't on the server yet. Upload the new backend files and run the queue SQL."
          : "Couldn't load the queue. Check your connection and try again.");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [api, branch, date]);

  useEffect(() => {
    if (!ready || !branch) return;
    load();
    if (date) return;
    const t = setInterval(() => { if (document.visibilityState === "visible") load({ quiet: true }); }, POLL_MS);
    const onVis = () => { if (document.visibilityState === "visible") load({ quiet: true }); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [ready, branch, date, load]);

  // My room (or the service area): remembered per branch; falls back to the first room.
  const counters = useMemo(() => data?.counters || [], [data?.counters]);
  const chairs = useMemo(() => data?.chairs || [], [data?.chairs]);
  const desks = useMemo(() => (chairs.length ? [...counters, AREA] : counters), [counters, chairs]);
  useEffect(() => {
    if (!branch || !desks.length || desks.includes(desk)) return;
    const saved = localStorage.getItem(DESK_KEY(branch));
    setDesk(desks.includes(saved) ? saved : desks[0]);
  }, [branch, desks, desk]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 7000 : 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const flash = (id) => {
    if (!id) return;
    setFlashId(id);
    setTimeout(() => setFlashId((x) => (x === id ? null : x)), 2500);
  };

  // Voice on this computer: "Token number 4, Shankar, please go to Room 1."
  // Uses the TV's language and name settings. Sound must be unlocked inside
  // the click, so primeVoice() runs before the server call.
  const primeVoice = () => {
    if (!voiceHere) return;
    if (!announcer.current) announcer.current = createAnnouncer();
    announcer.current.prime();
  };
  const announceHere = (ticket, room) => {
    if (!voiceHere || !ticket?.token || !announcer.current) return;
    const d = data?.settings?.display || {};
    const lang = d.language || "en-IN";
    announcer.current.say(announcement(lang, ticket.token, ticket.counter || room, d.show_names ? firstName(ticket.customer_name) : ""), lang);
  };
  const toggleVoice = () => {
    const on = !voiceHere;
    setVoiceHere(on);
    localStorage.setItem(VOICE_KEY, on ? "1" : "0");
    if (on) {
      if (!announcer.current) announcer.current = createAnnouncer();
      announcer.current.prime();
      announcer.current.say("Voice announcements are on.", "en-IN");
    } else {
      try { window.speechSynthesis?.cancel(); } catch {}
    }
  };

  const act = async (t, action, body = {}, { undo } = {}) => {
    setBusy(`${t.id}:${action}`);
    const calling = action === "call" || action === "recall";
    if (calling) primeVoice();
    try {
      const res = await api("post", `/queue_ticket/${t.id}`, { action, ...body });
      if (calling) announceHere(res.data?.ticket || t, body.counter || t.counter);
      setToast({
        ok: true,
        text: res.data?.message || "Saved.",
        undo: undo ? () => act(t, "restore", undo) : null,
      });
      flash(res.data?.ticket?.id);
      return res.data;
    } catch (e) {
      setToast({ ok: false, text: e?.response?.data?.message || "Couldn't save. Check your connection and try again." });
      return null;
    } finally {
      setBusy(null);
      load({ quiet: true });
    }
  };

  const callNext = async (counter, finishCurrent = false) => {
    if (!counter) { setToast({ ok: false, text: "Choose your room first." }); return; }
    setBusy(`next:${counter}`);
    primeVoice();
    try {
      const res = await api("post", "/queue/call_next", { branch, counter, finish_current: finishCurrent });
      setToast({ ok: true, text: res.data.message });
      announceHere(res.data.ticket, counter);
      flash(res.data.ticket?.id);
    } catch (e) {
      const d = e?.response?.data;
      setToast({ ok: d?.code === "empty", text: d?.message || "Couldn't call the next customer." });
    } finally {
      setBusy(null);
      load({ quiet: true });
    }
  };

  const checkinBooked = async (a) => {
    setBusy(`appt:${a.id}`);
    try {
      const res = await api("post", "/queue/checkin", { branch, appointment_id: a.id });
      setDialog({ type: "checkin", ticket: res.data.ticket });
    } catch (e) {
      const d = e?.response?.data;
      setToast({ ok: false, text: d?.message || "Couldn't give a token." });
      if (d?.ticket) flash(d.ticket.id);
    } finally {
      setBusy(null);
      load({ quiet: true });
    }
  };

  const stats = data?.stats || {};
  const tickets = data?.tickets || [];
  const waiting = tickets.filter((t) => t.status === "waiting");
  const serving = tickets.filter((t) => t.status === "serving");
  const finished = tickets.filter((t) => ["done", "skipped", "cancelled"].includes(t.status));
  const expected = data?.expected || [];
  const readOnly = !!data && !data.is_today;
  const isChair = (name) => chairs.includes(name);
  const hasChairs = chairs.length > 0;
  const atArea = desk === AREA;
  // Rooms, plus any room still serving someone after it was renamed or removed.
  const rooms = [...counters, ...[...new Set(serving.map((t) => t.counter).filter((c) => c && !counters.includes(c) && !isChair(c)))]];
  const mine = serving.filter((t) => t.counter === desk);
  // Two lines when any room is set to consultation or service, or there are
  // chairs (server decides). linesReady: the server knows about lines.
  const linesReady = Array.isArray(data?.rooms);
  const split = !!data?.split;
  const roomKind = (name) => data?.rooms?.find((r) => r.name === name)?.kind || "both";
  const byLine = { consult: waiting.filter((t) => lineOf(t) === "consult"), service: waiting.filter((t) => lineOf(t) === "service") };
  const lineFor = (room) => (roomKind(room) === "both" ? waiting : byLine[roomKind(room)]);
  const myKind = atArea ? "service" : roomKind(desk);
  const myLine = atArea ? byLine.service : lineFor(desk);
  const nextUp = myLine[0];
  const canFinishConsult = (t) => linesReady && t.status === "serving" && lineOf(t) === "consult" && !t.consult_outcome;
  const pendingConsult = mine.find(canFinishConsult);
  // One customer per room and per chair: a busy one can't call anyone until they're done.
  const busyRooms = new Set(serving.filter((t) => !isChair(t.counter)).map((t) => t.counter));
  const busyChairs = new Set(serving.filter((t) => isChair(t.counter)).map((t) => t.counter));
  const freeRooms = counters.filter((c) => !busyRooms.has(c));
  const freeChairs = chairs.filter((c) => !busyChairs.has(c));
  const allBusy = counters.length > 0 && freeRooms.length === 0;
  const allChairsBusy = hasChairs && freeChairs.length === 0;
  const roomBlock = !desk ? "Choose your room first."
    : atArea ? "Chairs are for services. To call a consultation, choose your room in “I'm at”."
    : allBusy ? "All rooms are busy. A customer can be called when a room is free."
    : busyRooms.has(desk) ? `${desk} is busy with ${mine[0]?.token || "a customer"}. Tap Done first: one customer per room.`
    : null;
  const chairBlock = allChairsBusy ? `All ${chairs.length} chairs are busy. Tap Done on a chair first: one customer per chair.` : null;
  // With a service area, service customers are called to the first free chair
  // (unless I'm in a room set up for services); everyone else to my room.
  const toChair = (t) => hasChairs && lineOf(t) === "service" && (atArea || roomKind(desk) !== "service");
  const callFor = (t) => (toChair(t)
    ? { counter: AREA, block: chairBlock, label: "Call to chair", title: `Call ${t.token} to the first free chair` }
    : { counter: desk, block: roomBlock, label: "Call", title: `Call ${t.token} to ${desk}` });
  const roomWaiting = waiting.filter((t) => !toChair(t)).length;
  const banners = readOnly || !desk ? [] : [
    atArea && byLine.consult.length > 0 && { tone: "sky", text: "You're at the service area. Consultation customers are called from a consultation room: choose it in “I'm at”." },
    !atArea && roomWaiting > 0 && roomBlock && (allBusy
      ? { tone: "amber", text: `All ${counters.length} rooms are busy. No one can be called to a room until one is free: tap Done when a customer finishes.` }
      : { tone: "sky", text: `${desk} is busy with ${mine[0]?.token || "a customer"}. One customer per room: tap Done (or Done & call next) first.` }),
    chairBlock && waiting.some(toChair) && { tone: "amber", text: `All ${chairs.length} service chairs are busy. Service customers can be called when a chair is free: tap Done on a chair.` },
  ].filter(Boolean);
  // Filter the waiting list by what they wait for (also with one shared line).
  const showLineTabs = split || (byLine.consult.length > 0 && byLine.service.length > 0);
  const view = showLineTabs ? lineView : "all";
  const cons = stats.consultations;
  const settings = data?.settings || { warn_minutes: 20, late_minutes: 40 };
  const bName = branchName(branch);
  const longest = stats.longest_wait_min;

  // "Call next" from my desk. A consultation still open in my room is finished
  // first (one tap for how it ended), then the next customer is called.
  const doNext = () => {
    if (busy) return;
    if (pendingConsult) { setDialog({ type: "consult", ticket: pendingConsult, thenNext: myLine.length > 0 }); return; }
    if (myLine.length) callNext(desk, mine.length > 0);
  };

  // Keyboard: N = call next, C = check in (not while typing or in a dialog).
  useEffect(() => {
    const onKey = (e) => {
      if (dialog || readOnly || tab !== "live" || !data || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target?.tagName || "").toLowerCase();
      if (["input", "textarea", "select"].includes(tag) || e.target?.isContentEditable) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        doNext();
      } else if (e.key === "c" || e.key === "C") {
        e.preventDefault();
        setDialog({ type: "checkin" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!ready || !branchLoaded) return null;

  const openTv = () => {
    if (data?.settings?.display_key) window.open(displayUrl(branch, data.settings.display_key), "_blank", "noopener");
  };

  return (
    <AdminLayout title="Live queue">
      <Head><title>Live queue - IHW Admin</title></Head>

      {!branch && branchLocked ? (
        <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center mt-4">
          <span className="w-12 h-12 mx-auto rounded-2xl bg-amber-50 text-amber-600 inline-flex items-center justify-center"><FiMapPin size={22} /></span>
          <h2 className="text-gray-900 text-xl font-bold mt-4">Your login has no branch yet</h2>
          <p className="text-gray-500 text-sm mt-1">Front desk logins work at one branch. Ask a Super Admin to choose your branch in Users &amp; roles, then reload this page.</p>
        </div>
      ) : !branch ? (
        <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-gray-100 shadow-sm p-8 text-center mt-4">
          <span className="w-12 h-12 mx-auto rounded-2xl bg-sky-50 text-[#04A9FF] inline-flex items-center justify-center"><FiMapPin size={22} /></span>
          <h2 className="text-gray-900 text-xl font-bold mt-4">Which branch are you at?</h2>
          <p className="text-gray-500 text-sm mt-1">Each branch has its own queue. This screen remembers your choice; you can change it any time.</p>
          <div className="grid sm:grid-cols-2 gap-3 mt-6">
            {BRANCHES.map((b) => (
              <button key={b.id} onClick={() => chooseBranch(b.id)}
                className="px-4 py-3.5 rounded-xl border border-gray-200 text-gray-800 font-semibold hover:border-[#04A9FF] hover:text-[#04A9FF] hover:bg-sky-50/50">
                {b.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3 mb-4">
            <div>
              <h2 className="text-gray-900 text-xl font-bold flex items-center gap-2">
                Live queue
                {stale && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold ring-1 ring-amber-200"><FiWifiOff size={11} /> Reconnecting…</span>}
              </h2>
              <p className="text-gray-500 text-sm mt-0.5">Give tokens, call customers to a room and see who is waiting. Updates by itself every few seconds.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {branchLocked ? (
                <span className="inline-flex items-center gap-2 pl-3 pr-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-800"
                  title="Your login works at this branch only">
                  <FiMapPin className="text-gray-400" size={14} /> {staffBranch?.name || bName}
                </span>
              ) : (
                <label className="relative inline-flex items-center">
                  <FiMapPin className="absolute left-3 text-gray-400 pointer-events-none" size={14} />
                  <select value={branch} onChange={(e) => chooseBranch(e.target.value)} aria-label="Branch"
                    className="appearance-none pl-8 pr-8 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-800 focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
                    {(data?.branches || BRANCHES).map((b) => (
                      <option key={b.id} value={b.id}>{b.name}{b.waiting ? ` · ${b.waiting} waiting` : ""}</option>
                    ))}
                  </select>
                  <FiChevronRight className="absolute right-2.5 rotate-90 text-gray-400 pointer-events-none" size={13} />
                </label>
              )}
              <div className="flex">
                <button onClick={openTv} disabled={!data?.settings?.display_key} title="Open the waiting-room TV screen"
                  className={`${btn.secondary} px-3.5 py-2 text-sm rounded-r-none`}>
                  <FiTv size={14} /> TV display
                </button>
                <button title="Copy the TV link" aria-label="Copy the TV link" disabled={!data?.settings?.display_key}
                  onClick={async () => setToast({ ok: true, text: await copyText(displayUrl(branch, data.settings.display_key)) ? "TV link copied. Open it in the TV's browser." : "Couldn't copy." })}
                  className={`${btn.secondary} px-2.5 py-2 text-sm rounded-l-none border-l-0`}>
                  <FiCopy size={13} />
                </button>
              </div>
              {canSettings && (
                <button onClick={() => setDialog({ type: "settings" })} className={`${btn.secondary} px-3.5 py-2 text-sm`}>
                  <FiSettings size={14} /> Settings
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="inline-flex p-1 bg-gray-100 rounded-xl">
              {[["live", "Live queue", FiList], ["reports", "Reports", FiBarChart2]].map(([id, label, Icon]) => (
                <button key={id} onClick={() => setTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold ${tab === id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                  <Icon size={14} /> {label}
                </button>
              ))}
            </div>
            {tab === "live" && (
              <div className="flex items-center gap-2 text-sm">
                <span className="text-gray-500">Day</span>
                <input type="date" value={date || todayInIndia()} max={todayInIndia()}
                  onChange={(e) => setDate(e.target.value === todayInIndia() ? "" : e.target.value)}
                  className="rounded-xl border border-gray-200 px-2.5 py-1.5 text-sm bg-white" />
                <button onClick={() => load()} title="Refresh" className={`${btn.secondary} px-2.5 py-1.5`}>
                  <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} />
                </button>
              </div>
            )}
          </div>

          {tab === "reports" ? (
            <Reports api={api} branch={branch} locked={branchLocked} />
          ) : error ? (
            <div className="bg-white rounded-2xl border border-gray-100 py-16 px-6 text-center">
              <FiAlertCircle className="mx-auto text-rose-400" size={28} />
              <p className="text-gray-700 font-semibold mt-3">{error}</p>
              <button onClick={() => load()} className={`${btn.primary} mt-4 px-4 py-2 text-sm`}>Try again</button>
            </div>
          ) : !data ? (
            <div className="space-y-3">
              <div className="h-24 bg-white rounded-2xl border border-gray-100 animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">{[...Array(6)].map((_, i) => <div key={i} className="h-24 bg-white rounded-2xl border border-gray-100 animate-pulse" />)}</div>
              <div className="h-64 bg-white rounded-2xl border border-gray-100 animate-pulse" />
            </div>
          ) : (
            <>
              {readOnly && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-amber-50 border border-amber-100 text-amber-900 text-sm px-4 py-3 mb-4">
                  <span>You&apos;re looking at <b>{fmtLongDate(data.date)}</b>. Only today&apos;s queue can be changed.</span>
                  <button onClick={() => setDate("")} className="font-semibold underline">Back to today</button>
                </div>
              )}

              {/* The page is newer than the server: no service area until the backend is updated. */}
              {canSettings && !Array.isArray(data.chairs) && (
                <div className="flex items-start gap-2 rounded-2xl bg-amber-50 border border-amber-100 text-amber-900 text-sm px-4 py-3 mb-4">
                  <FiAlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>
                    <b>The server needs the new queue files.</b> Until then there is no service area and rooms may call service customers.
                    Upload backend/app/Support/QueueConfig.php and backend/app/Http/Controllers/Ecom/QueueController.php, then open /api/clear-cache.
                  </span>
                </div>
              )}

              {showHelp && !readOnly && (
                <div className="relative rounded-2xl bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-100 p-4 mb-4">
                  <button onClick={() => { setShowHelp(false); localStorage.setItem(HELP_KEY, "1"); }} aria-label="Hide these tips"
                    className="absolute top-2 right-2 w-8 h-8 inline-flex items-center justify-center rounded-lg text-gray-400 hover:bg-white/70"><FiX size={15} /></button>
                  <p className="text-sm font-bold text-gray-900 mb-3">How the queue works</p>
                  <ol className="grid md:grid-cols-3 gap-3">
                    {[
                      ["Check in", "When a customer arrives, tap Check in. They get a token number: print it or send it on WhatsApp."],
                      ["Call next", "When your room is free, tap Call next. The TV shows the token and it's read out (also on this computer while Voice is on)."],
                      ["Done", "When you finish, tap Done. After a consultation, tap Finish and choose: a service now, or why they're leaving."],
                    ].map(([title, text], i) => (
                      <li key={title} className="flex gap-3">
                        <span className="w-7 h-7 shrink-0 rounded-full bg-[#04A9FF] text-white text-sm font-bold inline-flex items-center justify-center">{i + 1}</span>
                        <span><b className="text-sm text-gray-900">{title}</b><span className="block text-xs text-gray-600 mt-0.5">{text}</span></span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {/* My desk */}
              {!readOnly && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-4 flex flex-col lg:flex-row lg:items-center gap-4">
                  <label className="flex items-center gap-2 text-sm shrink-0">
                    <span className="text-gray-500 font-medium">I&apos;m at</span>
                    <select value={desk} onChange={(e) => chooseDesk(e.target.value)} aria-label="Your room or desk"
                      className="rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
                      {counters.map((c) => {
                        const L = split ? LINES[roomKind(c)] : null; // "Room 2 · Service", unless the name already says it
                        return <option key={c} value={c}>{c}{L && !c.toLowerCase().includes(L.label.toLowerCase()) ? ` · ${L.label}` : ""}</option>;
                      })}
                      {hasChairs && <option value={AREA}>Service area ({chairs.length} chair{chairs.length === 1 ? "" : "s"})</option>}
                    </select>
                  </label>
                  <div className="flex-1 min-w-0 lg:border-l lg:border-gray-100 lg:pl-4">
                    {atArea ? (
                      <p className="text-sm text-gray-500">
                        <span className={`inline-block w-2 h-2 rounded-full mr-2 ${allChairsBusy ? "bg-amber-500" : "bg-emerald-500"}`} />
                        {allChairsBusy ? `All ${chairs.length} chairs are busy.` : `${freeChairs.length} of ${chairs.length} chairs free.`}
                        {" "}<LineChip line="service" label="Service area" />
                        {nextUp ? ` Next for a service: ${nextUp.token} ${firstName(nextUp.customer_name)}.` : " No one is waiting for a service."}
                      </p>
                    ) : mine.length ? mine.map((t) => (
                      <div key={t.id} className="flex items-center gap-3 flex-wrap">
                        <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-900 ring-1 ring-sky-200 font-extrabold">{t.token}</span>
                        <div className="min-w-0">
                          <p className="font-semibold text-gray-900 truncate flex items-center gap-2 flex-wrap">{t.customer_name} <Progress t={t} /></p>
                          <p className="text-xs text-gray-500">{t.service_name} · with you {fmtMinutes(minutesSince(t.called_at, now))}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {canFinishConsult(t) ? (
                            <button onClick={() => setDialog({ type: "consult", ticket: t })} disabled={!!busy} title="Record how the consultation ended"
                              className={`${btn.done} px-3 py-1.5 text-sm`}><FiCheck size={14} /> Finish</button>
                          ) : (
                            <button onClick={() => act(t, "done", {}, { undo: { to: "serving" } })} disabled={!!busy} className={`${btn.done} px-3 py-1.5 text-sm`}><FiCheck size={14} /> Done</button>
                          )}
                          <button onClick={() => act(t, "recall")} disabled={!!busy} title="Announce again" className={`${btn.secondary} px-3 py-1.5 text-sm`}><FiVolume2 size={14} /> Again</button>
                          <button onClick={() => act(t, "skip", {}, { undo: { to: "serving" } })} disabled={!!busy} title="Called but not here" className={`${btn.secondary} px-3 py-1.5 text-sm`}><FiUserX size={14} /> Not here</button>
                        </div>
                      </div>
                    )) : (
                      <p className="text-sm text-gray-500">
                        <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-2" />{desk} is free.
                        {split && myKind !== "both" && <> <LineChip line={myKind} label={`${LINES[myKind].label} room`} /></>}
                        {nextUp
                          ? ` Next${split && myKind !== "both" ? ` in the ${LINES[myKind].label.toLowerCase()} line` : " in line"}: ${nextUp.token} ${firstName(nextUp.customer_name)}.`
                          : ` No one is waiting${split && myKind === "consult" ? " for a consultation" : split && myKind === "service" ? " for a service" : ""}.`}
                      </p>
                    )}
                  </div>
                  <div className="flex items-stretch gap-2 lg:shrink-0">
                    <button onClick={toggleVoice} aria-pressed={voiceHere}
                      title={voiceHere ? "Calls are read aloud on this computer. Turn off if the TV in this room already reads them." : "Read calls aloud on this computer"}
                      className={`${btn.secondary} px-3 py-2.5 text-sm ${voiceHere ? "!border-sky-200 !text-[#04A9FF] bg-sky-50" : ""}`}>
                      {voiceHere ? <FiVolume2 size={15} /> : <FiVolumeX size={15} />}
                      <span className="hidden sm:inline">{voiceHere ? "Voice on" : "Voice off"}</span>
                    </button>
                    <button onClick={() => setDialog({ type: "checkin" })} className={`${btn.secondary} whitespace-nowrap px-3 sm:px-4 py-2.5 text-sm`}>
                      <FiUserPlus size={15} /> Check in <Kbd>C</Kbd>
                    </button>
                    <button onClick={doNext} disabled={(!myLine.length && !pendingConsult) || (atArea && allChairsBusy) || !!busy}
                      title={atArea && allChairsBusy ? chairBlock : undefined}
                      className={`${btn.primary} px-4 sm:px-5 py-2.5 text-sm flex-col !gap-0 min-w-0 flex-1 sm:flex-none sm:min-w-[170px]`}>
                      <span className="inline-flex items-center gap-2 whitespace-nowrap"><FiBell size={15} />
                        {atArea ? "Call to a chair" : pendingConsult ? (myLine.length ? "Finish & call next" : "Finish consultation") : mine.length ? "Done & call next" : "Call next"} <Kbd>N</Kbd>
                      </span>
                      <span className="text-[11px] font-medium opacity-90">{nextUp ? `${nextUp.token} · ${firstName(nextUp.customer_name)}` : "No one waiting"}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Numbers */}
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-4">
                <Stat label="Waiting now" value={stats.waiting ?? 0}
                  hint={waiting.length ? `${byLine.consult.length} consultation · ${byLine.service.length} service` : "No one in line"} />
                <Stat label="Longest wait" value={longest == null ? "—" : fmtMinutes(longest)}
                  alert={longest != null && longest >= settings.late_minutes ? { tone: "bg-rose-50 text-rose-700 ring-rose-200", label: "Long" }
                    : longest != null && longest >= settings.warn_minutes ? { tone: "bg-amber-50 text-amber-800 ring-amber-200", label: "Check" } : null}
                  hint={`Amber ${settings.warn_minutes} min · red ${settings.late_minutes} min`} />
                <Stat label="Being served" value={stats.serving ?? 0}
                  hint={hasChairs ? `Rooms ${busyRooms.size}/${counters.length} · chairs ${busyChairs.size}/${chairs.length}` : `${busyRooms.size} of ${counters.length} rooms busy`} />
                <Stat label="Done" value={stats.done ?? 0} hint={`${stats.skipped || 0} not here · ${stats.cancelled || 0} left`} />
                <Stat label="Average wait" value={fmtMinutes(stats.avg_wait_min)} hint={`Estimate: ${stats.minutes_per_customer} min each`} />
                {cons && (split || cons.finished > 0) ? (
                  <Stat label="Consultations" value={cons.finished}
                    hint={cons.finished ? `${cons.service} took a service · ${cons.took_service_pct}%` : `${byLine.consult.length} waiting for one`} />
                ) : (
                  <Stat label="Booked, not here yet" value={stats.expected ?? 0} hint="App bookings for this day" />
                )}
              </div>

              {/* Phone / tablet tabs */}
              <div className="lg:hidden grid grid-cols-4 gap-1 p-1 bg-gray-100 rounded-xl mb-3">
                {[["waiting", "Waiting", waiting.length], ["rooms", hasChairs ? "Serving" : "Rooms", serving.length], ["booked", "Booked", expected.length], ["finished", "Finished", finished.length]].map(([id, label, n]) => (
                  <button key={id} onClick={() => setMobileTab(id)}
                    className={`px-2 py-1.5 rounded-lg text-xs font-semibold ${mobileTab === id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500"}`}>
                    {label} <span className="text-gray-400">{n}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <section className={`lg:col-span-5 ${mobileTab === "waiting" ? "" : "hidden lg:block"}`}>
                  <Panel title="Waiting" count={waiting.length}
                    hint={hasChairs ? "Two lines: consultation customers wait for a room, service customers for a chair in the service area."
                      : split ? "Two lines: consultation rooms call the consultation line, service rooms the service line." : "In the order they'll be called. Priority customers go first."}>
                    {banners.map((b) => (
                      <p key={b.text} className={`rounded-xl text-xs font-semibold px-3 py-2 mb-3 flex items-start gap-2 ring-1 ${b.tone === "amber" ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-sky-50 text-sky-800 ring-sky-200"}`}>
                        <FiAlertCircle size={14} className="shrink-0 mt-px" />
                        <span>{b.text}</span>
                      </p>
                    ))}
                    {showLineTabs && waiting.length > 0 && (
                      <div className="grid grid-cols-3 gap-1 p-1 bg-gray-100 rounded-xl mb-3" role="tablist" aria-label="Waiting for">
                        {[["all", split ? "Both" : "All", waiting.length], ["consult", "Consultation", byLine.consult.length], ["service", "Service", byLine.service.length]].map(([id, label, n]) => (
                          <button key={id} role="tab" aria-selected={view === id} onClick={() => setLineView(id)}
                            className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-semibold min-w-0 ${view === id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                            {LINES[id] && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${LINES[id].dot}`} />}
                            <span className="truncate">{id === "consult" ? <><span className="sm:hidden">Consult</span><span className="hidden sm:inline">{label}</span></> : label}</span>
                            <span className="text-gray-400">{n}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {waiting.length === 0 ? (
                      <Empty icon={FiCoffee} title="No one is waiting" text={readOnly ? "" : "Tap Check in when a customer arrives."} />
                    ) : (
                      <div className="space-y-4">
                        {(split ? ["consult", "service"].filter((l) => view === "all" || view === l) : [null]).map((line) => {
                          // One shared line: one list in call order, or only those waiting for the chosen step.
                          const list = line ? byLine[line] : view === "all" ? waiting : byLine[view];
                          const L = LINES[line];
                          return (
                            <div key={line || "one"}>
                              {line && view === "all" && (
                                <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-gray-500 mb-2 px-1">
                                  <span className={`w-2 h-2 rounded-full ${L.dot}`} /> {L.label} line <span className="text-gray-400">{list.length}</span>
                                </p>
                              )}
                              {list.length === 0 ? (
                                <p className="text-gray-400 text-xs text-center py-4 rounded-xl border border-dashed border-gray-200">No one waiting for {(line || view) === "consult" ? "a consultation" : "a service"}.</p>
                              ) : (
                                <ol className="space-y-2">
                                  {list.map((t, i) => (
                                    <WaitingCard key={t.id} t={t} last={i === list.length - 1} now={now} settings={settings} call={callFor(t)}
                                      readOnly={readOnly} busy={busy} flash={flashId === t.id} bName={bName}
                                      onAct={act} onCall={(x) => act(x, "call", { counter: callFor(x).counter })} onEdit={(x) => setDialog({ type: "edit", ticket: x })}
                                      onToast={(text) => setToast({ ok: true, text })} />
                                  ))}
                                </ol>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Panel>
                </section>

                <section className={`lg:col-span-4 space-y-4 ${mobileTab === "rooms" ? "" : "hidden lg:block"}`}>
                  <Panel title="Rooms" count={`${busyRooms.size} of ${rooms.length} busy`} hint="Who is being served where. One customer per room.">
                    <div className="space-y-3">
                      {rooms.map((c) => (
                        <RoomCard key={c} counter={c} kind={roomKind(c)} split={split} tickets={serving.filter((t) => t.counter === c)} mine={c === desk} now={now}
                          readOnly={readOnly} busy={busy} waitingCount={lineFor(c).length} bName={bName} canFinishConsult={canFinishConsult}
                          onCallHere={(room) => callNext(room)} onAct={act}
                          onEdit={(x) => setDialog({ type: "edit", ticket: x })} onNextStep={(x) => setDialog({ type: "next", ticket: x })}
                          onFinishConsult={(x) => setDialog({ type: "consult", ticket: x })} />
                      ))}
                    </div>
                  </Panel>
                  {hasChairs && (
                    <Panel title="Service area" count={`${busyChairs.size} of ${chairs.length} busy`}
                      hint="Service customers are called to the first free chair. One customer per chair."
                      action={!readOnly && (
                        <button onClick={() => callNext(AREA)} disabled={!byLine.service.length || allChairsBusy || !!busy}
                          title={chairBlock || (byLine.service.length ? `Call ${byLine.service[0].token} to the first free chair` : "No one is waiting for a service")}
                          className={`${btn.secondary} shrink-0 px-3 py-1.5 text-xs whitespace-nowrap`}>
                          <FiBell size={13} /> Call to a chair
                        </button>
                      )}>
                      <div className={`mb-3 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold flex items-center gap-1.5 ${allChairsBusy ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200" : "bg-gray-50 text-gray-600"}`}>
                        <LineChip line="service" label={`${byLine.service.length} waiting`} />
                        {allChairsBusy ? "All chairs busy" : `${freeChairs.length} chair${freeChairs.length === 1 ? "" : "s"} free`}
                        {byLine.service[0] && <span className="text-gray-500 font-medium truncate">· next {byLine.service[0].token} {firstName(byLine.service[0].customer_name)}</span>}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                        {chairs.map((c) => (
                          <ChairTile key={c} chair={c} tickets={serving.filter((t) => t.counter === c)} now={now} readOnly={readOnly} busy={busy} bName={bName}
                            onAct={act} onEdit={(x) => setDialog({ type: "edit", ticket: x })} onNextStep={(x) => setDialog({ type: "next", ticket: x })} />
                        ))}
                      </div>
                    </Panel>
                  )}
                </section>

                <section className="lg:col-span-3 space-y-4">
                  <div className={mobileTab === "booked" ? "" : "hidden lg:block"}>
                    <Panel title={readOnly ? "Booked, didn't come" : "Booked, not here yet"} count={expected.length} hint="From the mobile app.">
                      {expected.length === 0 ? (
                        <p className="text-gray-400 text-xs text-center py-6">{readOnly ? "Everyone who booked came." : "No more app bookings for today."}</p>
                      ) : (
                        <ul className="space-y-2">
                          {expected.map((a) => (
                            <li key={a.id} className="p-3 rounded-xl border border-gray-100">
                              <div className="flex items-start justify-between gap-2">
                                <p className="font-semibold text-gray-900 text-sm truncate">{a.customer_name}</p>
                                {a.visit_time && (
                                  <span className="flex-shrink-0 px-1.5 py-0.5 rounded-md bg-sky-50 text-sky-700 text-[11px] font-bold">{timeLabel(a.visit_time)}</span>
                                )}
                              </div>
                              <p className="text-xs text-gray-500 truncate">{a.service_name}</p>
                              <div className="flex items-center justify-between gap-2 mt-2">
                                <a href={`tel:+91${a.phone}`} className="text-xs font-mono text-gray-500 hover:text-emerald-600 inline-flex items-center gap-1"><FiPhone size={11} /> {a.phone}</a>
                                {!readOnly && (
                                  <button onClick={() => checkinBooked(a)} disabled={!!busy} className={`${btn.primary} px-3 py-1.5 text-xs`}>
                                    {busy === `appt:${a.id}` ? "…" : "Check in"}
                                  </button>
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </Panel>
                  </div>
                  <div className={mobileTab === "finished" ? "" : "hidden lg:block"}>
                    <Panel title="Finished" count={finished.length}>
                      <FinishedList tickets={finished} readOnly={readOnly} busy={busy} onAct={act}
                        onNextStep={(x) => setDialog({ type: "next", ticket: x })} />
                    </Panel>
                  </div>
                </section>
              </div>
            </>
          )}
        </>
      )}

      {dialog?.type === "checkin" && (
        <CheckinDialog api={api} branch={branch} expected={expected} specialists={data?.specialists} initialTicket={dialog.ticket}
          onClose={() => setDialog(null)} onChanged={() => load({ quiet: true })}
          onToast={(text) => setToast({ ok: true, text })} onShowTicket={(t) => flash(t.id)} />
      )}
      {dialog?.type === "edit" && (
        <EditDialog ticket={dialog.ticket} specialists={data?.specialists} saving={busy === `${dialog.ticket.id}:update`} onClose={() => setDialog(null)}
          onSave={async (changes) => { if (await act(dialog.ticket, "update", changes)) setDialog(null); }} />
      )}
      {dialog?.type === "next" && (
        <NextStepDialog ticket={dialog.ticket} saving={busy === `${dialog.ticket.id}:requeue`} onClose={() => setDialog(null)}
          onSave={async (body) => { if (await act(dialog.ticket, "requeue", body)) setDialog(null); }} />
      )}
      {dialog?.type === "consult" && (
        <FinishConsultDialog ticket={dialog.ticket} thenNext={dialog.thenNext} saving={busy === `${dialog.ticket.id}:consulted`}
          onClose={() => setDialog(null)}
          onSave={async (body) => {
            const { ticket, thenNext } = dialog;
            if (!(await act(ticket, "consulted", body))) return;
            setDialog(null);
            if (thenNext) callNext(desk);
          }} />
      )}
      {dialog?.type === "settings" && (
        <SettingsDialog api={api} branch={branch} onClose={() => setDialog(null)}
          onSaved={(message) => { setDialog(null); setToast({ ok: true, text: message }); load({ quiet: true }); }} />
      )}

      {toast && (
        <div role="status" className={`fixed bottom-5 right-5 left-5 sm:left-auto z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold ${toast.ok ? "bg-slate-900 text-white" : "bg-rose-600 text-white"}`}>
          {toast.ok ? <FiCheckCircle size={16} className="text-emerald-400 shrink-0" /> : <FiAlertCircle size={16} className="shrink-0" />}
          <span className="flex-1">{toast.text}</span>
          {toast.undo && (
            <button onClick={() => { const u = toast.undo; setToast(null); u(); }} className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold">
              Undo
            </button>
          )}
        </div>
      )}
    </AdminLayout>
  );
}
