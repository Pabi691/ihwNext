import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import {
  BRANCHES, STATUSES, statusInfo, formatDay, relativeDay, todayInIndia, timeLabel, rupees,
} from "@/components/mobileApp";
import { DayManager, MoneyChip, RefundFields, refundChanges, refundForm } from "@/components/bookingDesk";
import { TICKET_STATES } from "@/components/queue";
import {
  FiCalendar, FiClock, FiDownload, FiEdit3, FiMessageCircle, FiPhone, FiRefreshCw,
  FiSearch, FiX, FiCheckCircle, FiAlertCircle, FiInbox, FiChevronLeft, FiChevronRight, FiSmartphone,
  FiUserPlus, FiList, FiMapPin, FiSliders,
} from "react-icons/fi";

const VIEWS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "today", label: "Today" },
  { id: "all", label: "All" },
  { id: "refunds", label: "Refunds due" },
];

// What the team sends on WhatsApp when confirming a booking.
function confirmationText(a) {
  const day = formatDay(a.visit_date, { long: true });
  const when = a.visit_time
    ? `Your visit on ${day} at ${timeLabel(a.visit_time)} for ${a.service_name} is confirmed. ` +
      `Please come 10 minutes early. `
    : `Your visit on ${day} for ${a.service_name} is confirmed. ` +
      `We're open 11 AM – 7 PM and serve customers in order of arrival. `;
  return `Hi ${a.customer_name}, this is Indian Hair World ${a.branch_name}. ${when}Booking ref: ${a.reference}`;
}

/** "Any time" for bookings without an hour (older app versions, or slots off). */
const visitTime = (a) => (a.visit_time ? timeLabel(a.visit_time) : "Any time");

function StatusChip({ status }) {
  const s = statusInfo(status);
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg text-xs font-semibold ring-1 ${s.chip}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

function StatusSelect({ value, onChange, disabled }) {
  const s = statusInfo(value);
  return (
    <div className="relative inline-flex items-center">
      <span className={`absolute left-2.5 w-1.5 h-1.5 rounded-full pointer-events-none ${s.dot}`} />
      <select
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Appointment status"
        className={`appearance-none pl-6 pr-7 py-1.5 rounded-lg text-xs font-semibold ring-1 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#04A9FF] disabled:opacity-60 ${s.chip}`}
      >
        {STATUSES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <FiChevronRight className="absolute right-2 rotate-90 pointer-events-none opacity-60" size={12} />
    </div>
  );
}

function DayCell({ a }) {
  const rel = relativeDay(a.visit_date);
  return (
    <div>
      <p className="font-semibold text-gray-800 whitespace-nowrap">{formatDay(a.visit_date)}</p>
      <p className={`text-xs whitespace-nowrap ${a.visit_time ? "font-semibold text-gray-700" : "text-gray-400"}`}>
        {visitTime(a)}
        {rel && (
          <span className={`ml-1.5 text-[11px] font-bold ${rel === "Today" ? "text-[#04A9FF]" : rel === "Yesterday" ? "text-gray-400" : "text-gray-500"}`}>
            {rel}
          </span>
        )}
      </p>
      {a.rescheduled_at && <RescheduledNote at={a.rescheduled_at} />}
    </div>
  );
}

/** The customer moved this booking to a new day or time in the app. */
function RescheduledNote({ at }) {
  const when = new Date(at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return (
    <span className="inline-block mt-1 px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-700 text-[10px] font-semibold whitespace-nowrap"
      title={`Changed by the customer in the app on ${when}`}>
      Changed in the app
    </span>
  );
}

// The booking's token at the branch, once the customer has checked in.
function QueueChip({ q }) {
  if (!q) return null;
  const s = TICKET_STATES[q.status] || TICKET_STATES.waiting;
  const today = q.queue_date === todayInIndia();
  return (
    <Link href="/queue" title="Open the live queue"
      className={`inline-flex items-center gap-1.5 mt-1.5 px-2 py-0.5 rounded-lg text-[11px] font-semibold ring-1 hover:underline ${s.chip}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      Token {q.token} · {s.label}{q.status === "serving" && q.counter ? ` (${q.counter})` : ""}{today ? "" : ` · ${formatDay(q.queue_date)}`}
    </Link>
  );
}

/** Today's open booking with no token yet: the customer can be checked in. */
const canCheckIn = (a) => a.visit_date === todayInIndia() && ["new", "confirmed", "no_show"].includes(a.status)
  && !(a.queue && a.queue.queue_date === todayInIndia() && ["waiting", "serving", "done"].includes(a.queue.status));

function ContactButtons({ a }) {
  return (
    <div className="flex items-center gap-1.5">
      <a href={`tel:+91${a.phone}`} title={`Call ${a.customer_name}`}
        className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:border-emerald-400 hover:text-emerald-600 transition-colors">
        <FiPhone size={14} />
      </a>
      <a href={`https://wa.me/91${a.phone}?text=${encodeURIComponent(confirmationText(a))}`} target="_blank" rel="noopener noreferrer"
        title="WhatsApp the customer (confirmation message ready to send)"
        className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:border-emerald-400 hover:text-emerald-600 transition-colors">
        <FiMessageCircle size={14} />
      </a>
    </div>
  );
}

function Tile({ label, value, hint, tone, active, onClick, loading }) {
  return (
    <button onClick={onClick}
      className={`text-left bg-white rounded-2xl p-4 border shadow-sm transition-all hover:shadow-md ${active ? "border-[#04A9FF] ring-2 ring-[#04A9FF]/15" : "border-gray-100"}`}>
      <p className="text-gray-500 text-[11px] font-bold uppercase tracking-wide">{label}</p>
      {loading
        ? <div className="h-7 w-10 bg-gray-100 rounded animate-pulse mt-1.5" />
        : <p className={`text-2xl font-bold mt-1 ${tone}`}>{value ?? 0}</p>}
      <p className="text-gray-400 text-xs mt-0.5">{hint}</p>
    </button>
  );
}

/**
 * Hours at the booking's branch on a day, with who is already booked, from
 * GET /appointment_slots. null while loading; { error } when the server has
 * no time slots yet.
 */
function useDaySlots(api, branch, date) {
  const [slots, setSlots] = useState(null);
  useEffect(() => {
    if (!branch || !/^\d{4}-\d{2}-\d{2}$/.test(date || "")) { setSlots({ error: true }); return undefined; }
    let live = true;
    setSlots(null);
    api("get", `/appointment_slots?branch=${encodeURIComponent(branch)}&date=${date}`)
      .then((res) => { if (live) setSlots(res.data); })
      .catch(() => { if (live) setSlots({ error: true }); });
    return () => { live = false; };
  }, [api, branch, date]);
  return slots;
}

function TimeSelect({ appointment, day, value, onChange }) {
  const { api } = useAdmin();
  const data = useDaySlots(api, appointment.branch_id, day);
  if (data?.error) {
    return (
      <p className="mt-1 text-xs text-gray-400 py-2.5">
        {appointment.visit_time ? `${timeLabel(appointment.visit_time)}. ` : ""}Time slots aren't available on the server yet.
      </p>
    );
  }
  const slots = data?.slots || [];
  const capacity = data?.capacity || 0;
  const known = slots.some((s) => s.time === value);
  return (
    <>
      <select value={value} onChange={(e) => onChange(e.target.value)} disabled={!data}
        className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF] disabled:opacity-60">
        <option value="">Any time (first come, first served)</option>
        {!known && value && <option value={value}>{timeLabel(value)}</option>}
        {slots.map((s) => {
          const others = s.booked.filter((b) => b.id !== appointment.id);
          const kept = (s.reserved || []).reduce((n, r) => n + r.places, 0);
          const left = s.slot ? capacity - others.length - kept : null;
          const names = [...others.map((b) => b.customer_name.split(" ")[0]), ...(kept ? [`${kept} reserved`] : [])].join(", ");
          const info = !s.slot ? "outside the usual hours" : left <= 0 ? `full${names ? `: ${names}` : ""}` : `${left} of ${capacity} free`;
          return <option key={s.time} value={s.time}>{s.label} · {info}</option>;
        })}
      </select>
      {data?.all_booked?.length > 0 && <span className="block text-xs text-rose-700 mt-1">This day is marked all booked (Manage a day).</span>}
      {data && data.closed && <span className="block text-xs text-amber-700 mt-1">This day is marked closed in Mobile app → Closed days.</span>}
      {data && !data.enabled && <span className="block text-xs text-gray-400 mt-1">Time slots are off in the app right now.</span>}
    </>
  );
}

function EditDialog({ appointment, initialStatus, onClose, onSave, saving }) {
  const [status, setStatus] = useState(initialStatus || appointment.status);
  const [visitDate, setVisitDate] = useState(appointment.visit_date);
  const [visitTimeValue, setVisitTimeValue] = useState(appointment.visit_time || "");
  const [note, setNote] = useState(appointment.admin_note || "");
  const [refund, setRefund] = useState(() => refundForm(appointment));
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between px-6 pt-5 pb-3 border-b border-gray-100">
          <div>
            <p className="text-xs font-mono font-bold text-gray-400">{appointment.reference}</p>
            <h2 className="text-gray-900 font-bold text-lg leading-tight mt-0.5">{appointment.customer_name}</h2>
            <p className="text-gray-500 text-sm">{appointment.service_name} · {appointment.branch_name}</p>
          </div>
          <button onClick={onClose} className="w-9 h-9 -mr-2 inline-flex items-center justify-center rounded-xl text-gray-400 hover:bg-gray-100" aria-label="Close">
            <FiX size={18} />
          </button>
        </div>
        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          {appointment.note && (
            <div className="rounded-xl bg-amber-50 text-amber-900 text-sm px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 mb-0.5">Customer's note</p>
              {appointment.note}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs font-semibold text-gray-600">Status</span>
              <select value={status} onChange={(e) => setStatus(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
                {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-gray-600">Visit day</span>
              <input type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]" />
            </label>
          </div>
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Visit time</span>
            <TimeSelect appointment={appointment} day={visitDate} value={visitTimeValue} onChange={setVisitTimeValue} />
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Team note <span className="font-normal text-gray-400">(only staff see this)</span></span>
            <textarea ref={ref} value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000}
              placeholder="e.g. Called, coming around 4 PM. Wants to try Unique Gold."
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]" />
          </label>
          <RefundFields appointment={appointment} status={status} form={refund} onChange={setRefund} />
          {(visitDate !== appointment.visit_date || visitTimeValue !== (appointment.visit_time || "")) && (
            <p className="text-xs text-sky-700 bg-sky-50 rounded-lg px-3 py-2">
              The customer sees the new day and time in the app. Let them know on WhatsApp too.
            </p>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-gray-100">
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
          <button
            disabled={saving}
            onClick={() => onSave({
              status, visit_date: visitDate, admin_note: note,
              ...(visitTimeValue !== (appointment.visit_time || "") ? { visit_time: visitTimeValue || null } : {}),
              ...refundChanges(appointment, refund, status),
            })}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-[#04A9FF] text-white hover:bg-[#0396e3] disabled:opacity-60 shadow-sm">
            {saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

function toCsv(rows) {
  const head = ["Reference", "Visit day", "Visit time", "Status", "Customer", "Phone", "Service", "Branch", "Customer note", "Team note", "Booked at", "Paid online", "Payment id", "Refund", "Refund status"];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = rows.map((a) => [
    a.reference, a.visit_date, visitTime(a), statusInfo(a.status).label, a.customer_name, `+91 ${a.phone}`,
    a.service_name, a.branch_name, a.note, a.admin_note, a.created_at ? new Date(a.created_at).toLocaleString("en-IN") : "",
    a.advance_amount || "", a.advance_ref || "", a.refund_amount ?? "", { due: "To pay back", paid: "Paid back" }[a.refund_status] || "",
  ].map(esc).join(","));
  return [head.map(esc).join(","), ...lines].join("\r\n");
}

export default function Appointments() {
  const { ready } = useAuthGuard();
  const { api, refreshAppointmentsCount, branchLocked, staffBranch } = useAdmin();
  const [view, setView] = useState("upcoming");
  const [status, setStatus] = useState("");
  const [branch, setBranch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ appointments: [], pagination: null, counts: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [managing, setManaging] = useState(false);

  // Search waits until typing pauses.
  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const params = useMemo(() => {
    const p = new URLSearchParams({ view, page: String(page), per_page: "25" });
    if (status) p.set("status", status);
    if (branch) p.set("branch", branch);
    if (view === "all" && from) p.set("from", from);
    if (view === "all" && to) p.set("to", to);
    if (query) p.set("q", query);
    return p;
  }, [view, status, branch, from, to, query, page]);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const res = await api("get", `/appointments?${params.toString()}`);
      setData({
        appointments: res.data?.appointments || [],
        pagination: res.data?.pagination || null,
        counts: res.data?.counts || null,
        controlsReady: !!res.data?.controls_ready,
      });
      setError("");
    } catch (e) {
      setError(e?.response?.status === 403
        ? e?.response?.data?.message || "Your account can't see appointments. Ask a Super Admin for the Front desk role."
        : "Couldn't load appointments. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [api, params]);

  useEffect(() => { if (ready) load(); }, [ready, load]);

  // New bookings appear without reloading the page.
  useEffect(() => {
    if (!ready) return;
    const t = setInterval(() => load({ quiet: true }), 60000);
    return () => clearInterval(t);
  }, [ready, load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const update = async (a, changes) => {
    setSavingId(a.id);
    try {
      const res = await api("post", `/update_appointment/${a.id}`, changes);
      const saved = res.data?.appointment;
      setData((d) => ({
        ...d,
        appointments: d.appointments.map((x) => (x.id === a.id ? { ...x, ...saved } : x)),
        counts: res.data?.counts || d.counts,
      }));
      const newlyDue = saved?.refund_status === "due" && a.refund_status !== "due";
      setToast({ ok: true, text: newlyDue
        ? `${a.reference} cancelled. Refund due: ${rupees(saved.refund_amount)} (${saved.refund_percent}%)`
        : `${a.reference} updated` });
      refreshAppointmentsCount?.();
      return true;
    } catch (e) {
      const body = e?.response?.data;
      if (e?.response?.status === 409 && body?.code === "slot_full" && !changes.force) {
        setSavingId(null);
        if (window.confirm(`${body.message}\n\nBook ${a.customer_name} into this hour anyway?`)) {
          return await update(a, { ...changes, force: true });
        }
        return false;
      }
      setToast({ ok: false, text: body?.message || "Couldn't save. Try again." });
      return false;
    } finally {
      setSavingId(null);
    }
  };

  // Cancelling a booking that was paid online: first choose what goes back.
  const changeStatus = (a, status) => {
    if (status === "cancelled" && a.advance_amount > 0) setEditing({ ...a, nextStatus: status });
    else update(a, { status });
  };

  const checkIn = async (a) => {
    setSavingId(a.id);
    try {
      const res = await api("post", "/queue/checkin", { branch: a.branch_id, appointment_id: a.id });
      setToast({ ok: true, text: `${res.data?.message || "Token given."} See it in Live queue.` });
      refreshAppointmentsCount?.();
      load({ quiet: true });
    } catch (e) {
      setToast({ ok: false, text: e?.response?.data?.message || "Couldn't check in. Try again." });
    } finally {
      setSavingId(null);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const rows = [];
      const p = new URLSearchParams(params);
      p.set("per_page", "100");
      for (let i = 1; i <= 50; i++) {
        p.set("page", String(i));
        const res = await api("get", `/appointments?${p.toString()}`);
        rows.push(...(res.data?.appointments || []));
        if (i >= (res.data?.pagination?.last_page || 1)) break;
      }
      const blob = new Blob(["﻿" + toCsv(rows)], { type: "text/csv;charset=utf-8" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `appointments-${view}-${todayInIndia()}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
    } catch {
      setToast({ ok: false, text: "Export failed. Try again." });
    } finally {
      setExporting(false);
    }
  };

  if (!ready) return null;

  const counts = data.counts || {};
  const list = data.appointments;
  const pg = data.pagination;
  const hasFilters = status || branch || query || (view === "all" && (from || to));

  return (
    <AdminLayout title="Appointments">
      <Head><title>Appointments - IHW Admin</title></Head>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <h2 className="text-gray-900 text-xl font-bold">Appointments</h2>
          <p className="text-gray-500 text-sm mt-0.5 flex items-center gap-1.5">
            <FiSmartphone size={13} /> Booked in the mobile app for a day and an hour. Set the hours and places per hour in Mobile app → Booking.
          </p>
          {branchLocked && staffBranch && (
            <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
              <FiMapPin size={12} /> {staffBranch.name} only
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.controlsReady && (
            <button onClick={() => setManaging(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-violet-600 text-sm font-semibold text-white hover:bg-violet-700 shadow-sm">
              <FiSliders size={14} /> Manage a day
            </button>
          )}
          <Link href="/queue"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#04A9FF] text-sm font-semibold text-white hover:bg-[#0396e3] shadow-sm">
            <FiList size={14} /> Live queue
          </Link>
          <button onClick={() => load()} title="Refresh"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-600 hover:border-[#04A9FF] hover:text-[#04A9FF]">
            <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
          <button onClick={exportCsv} disabled={exporting || !list.length}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-600 hover:border-[#04A9FF] hover:text-[#04A9FF] disabled:opacity-50">
            <FiDownload size={14} /> {exporting ? "Exporting…" : "Export CSV"}
          </button>
        </div>
      </div>

      {counts.refund_due > 0 && view !== "refunds" && (
        <button onClick={() => { setView("refunds"); setStatus(""); setPage(1); }}
          className="mb-5 flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm text-amber-800">
          <span className="flex items-center gap-2">
            <FiAlertCircle size={16} className="shrink-0" />
            <span><b>{counts.refund_due} refund{counts.refund_due === 1 ? "" : "s"} to pay back</b>, {rupees(counts.refund_due_amount)} in total</span>
          </span>
          <span className="shrink-0 font-semibold underline">Show</span>
        </button>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Tile label="Need confirming" value={counts.new} hint="New requests" tone="text-amber-600" loading={!data.counts}
          active={status === "new"} onClick={() => { setStatus(status === "new" ? "" : "new"); setPage(1); }} />
        <Tile label="Today" value={counts.today} hint="Expected to visit" tone="text-[#04A9FF]" loading={!data.counts}
          active={view === "today" && !status} onClick={() => { setView("today"); setStatus(""); setPage(1); }} />
        <Tile label="Upcoming" value={counts.upcoming} hint="Today and later" tone="text-gray-900" loading={!data.counts}
          active={view === "upcoming" && !status} onClick={() => { setView("upcoming"); setStatus(""); setPage(1); }} />
        <Tile label="Visited" value={counts.visited} hint="All time" tone="text-emerald-600" loading={!data.counts}
          active={view === "all" && status === "visited"} onClick={() => { setView("all"); setStatus("visited"); setPage(1); }} />
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="p-4 border-b border-gray-100 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex max-w-full overflow-x-auto p-1 bg-gray-100 rounded-xl">
              {VIEWS.filter((v) => v.id !== "refunds" || counts.refund_due > 0 || view === "refunds").map((v) => (
                <button key={v.id} onClick={() => { setView(v.id); if (v.id === "refunds") setStatus(""); setPage(1); }}
                  className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-all ${view === v.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                  {v.label}{v.id === "refunds" && counts.refund_due > 0 ? ` (${counts.refund_due})` : ""}
                </button>
              ))}
            </div>
            <div className="relative flex-1 min-w-[200px]">
              <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone or IHW- reference"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            {/* Front desk: their own branch only, so no branch filter. */}
            {!branchLocked && (
              <select value={branch} onChange={(e) => { setBranch(e.target.value); setPage(1); }}
                className="rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
                <option value="">All branches</option>
                {BRANCHES.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            )}
            {view === "all" && (
              <>
                <label className="inline-flex items-center gap-1.5 text-xs text-gray-500">From
                  <input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }}
                    className="rounded-xl border border-gray-200 px-2.5 py-1.5 text-sm" />
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs text-gray-500">To
                  <input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }}
                    className="rounded-xl border border-gray-200 px-2.5 py-1.5 text-sm" />
                </label>
              </>
            )}
            {hasFilters && (
              <button onClick={() => { setStatus(""); setBranch(""); setFrom(""); setTo(""); setSearch(""); setPage(1); }}
                className="text-sm font-semibold text-[#04A9FF] hover:underline px-1">Clear filters</button>
            )}
          </div>
        </div>

        {error ? (
          <div className="py-16 px-6 text-center">
            <FiAlertCircle className="mx-auto text-rose-400" size={28} />
            <p className="text-gray-700 font-semibold mt-3">{error}</p>
            <button onClick={() => load()} className="mt-4 px-4 py-2 rounded-xl bg-[#04A9FF] text-white text-sm font-semibold">Try again</button>
          </div>
        ) : loading ? (
          <div className="p-4 space-y-2">
            {[...Array(5)].map((_, i) => <div key={i} className="h-14 bg-gray-50 rounded-xl animate-pulse" />)}
          </div>
        ) : list.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <FiInbox className="mx-auto text-gray-300" size={32} />
            <p className="text-gray-700 font-semibold mt-3">
              {view === "refunds" ? "No refunds to pay back" : hasFilters ? "No appointments match these filters" : view === "today" ? "No visits booked for today" : "No appointments yet"}
            </p>
            <p className="text-gray-400 text-sm mt-1">Bookings made in the mobile app appear here within a minute.</p>
          </div>
        ) : (
          <>
            {/* Desktop */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-[11px] uppercase tracking-wide font-bold">
                    <th className="px-4 py-3 text-left">Visit</th>
                    <th className="px-4 py-3 text-left">Customer</th>
                    <th className="px-4 py-3 text-left">Service · Branch</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Notes</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {list.map((a) => (
                    <tr key={a.id} className={`hover:bg-gray-50/60 ${a.status === "cancelled" && a.refund_status !== "due" ? "opacity-60" : ""}`}>
                      <td className="px-4 py-3 align-top"><DayCell a={a} /></td>
                      <td className="px-4 py-3 align-top">
                        <p className="font-semibold text-gray-800">{a.customer_name}</p>
                        <p className="text-gray-500 text-xs font-mono">+91 {a.phone}</p>
                        <p className="text-gray-400 text-[11px] font-mono mt-0.5">{a.reference}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <p className="text-gray-800 font-medium">{a.service_name}</p>
                        <p className="text-gray-500 text-xs">{a.branch_name}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <StatusSelect value={a.status} disabled={savingId === a.id} onChange={(s) => changeStatus(a, s)} />
                        {a.cancelled_by === "customer" && <p className="text-[11px] text-gray-400 mt-1">Cancelled in the app</p>}
                        <div><QueueChip q={a.queue} /></div>
                        <MoneyChip a={a} busy={savingId === a.id} onPaid={(x) => update(x, { refund_status: "paid" })} />
                      </td>
                      <td className="px-4 py-3 align-top max-w-[260px]">
                        {a.note && <p className="text-gray-700 text-xs line-clamp-2" title={a.note}>“{a.note}”</p>}
                        {a.admin_note && <p className="text-sky-700 text-xs mt-1 line-clamp-2" title={a.admin_note}><b>Team:</b> {a.admin_note}</p>}
                        {!a.note && !a.admin_note && <span className="text-gray-300">—</span>}
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex items-center justify-end gap-1.5">
                          {canCheckIn(a) && (
                            <button onClick={() => checkIn(a)} disabled={savingId === a.id} title="Customer is here: give a queue token"
                              className="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#04A9FF] text-white text-xs font-semibold hover:bg-[#0396e3] disabled:opacity-60">
                              <FiUserPlus size={13} /> Check in
                            </button>
                          )}
                          <ContactButtons a={a} />
                          <button onClick={() => setEditing(a)} title="Edit"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:border-[#04A9FF] hover:text-[#04A9FF]">
                            <FiEdit3 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phone / tablet */}
            <div className="lg:hidden divide-y divide-gray-100">
              {list.map((a) => (
                <div key={a.id} className={`p-4 ${a.status === "cancelled" && a.refund_status !== "due" ? "opacity-60" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900 truncate">{a.customer_name}</p>
                      <p className="text-gray-500 text-xs">{a.service_name} · {a.branch_name}</p>
                    </div>
                    <StatusChip status={a.status} />
                  </div>
                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                    <span className="inline-flex items-center gap-1"><FiCalendar size={12} /> {relativeDay(a.visit_date) || formatDay(a.visit_date)}</span>
                    <span className={`inline-flex items-center gap-1 ${a.visit_time ? "font-semibold text-gray-700" : ""}`}><FiClock size={12} /> {visitTime(a)}</span>
                    <span className="font-mono">+91 {a.phone}</span>
                  </div>
                  {a.rescheduled_at && <RescheduledNote at={a.rescheduled_at} />}
                  {a.note && <p className="text-gray-700 text-xs mt-2">“{a.note}”</p>}
                  <QueueChip q={a.queue} />
                  <MoneyChip a={a} busy={savingId === a.id} onPaid={(x) => update(x, { refund_status: "paid" })} />
                  {canCheckIn(a) && (
                    <button onClick={() => checkIn(a)} disabled={savingId === a.id}
                      className="mt-2 w-full h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#04A9FF] text-white text-sm font-semibold disabled:opacity-60">
                      <FiUserPlus size={14} /> Customer is here: check in
                    </button>
                  )}
                  <div className="flex items-center justify-between mt-3">
                    <StatusSelect value={a.status} disabled={savingId === a.id} onChange={(s) => changeStatus(a, s)} />
                    <div className="flex items-center gap-1.5">
                      <ContactButtons a={a} />
                      <button onClick={() => setEditing(a)} title="Edit"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-gray-200 text-gray-500">
                        <FiEdit3 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {pg && pg.last_page > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-sm">
                <p className="text-gray-500">Page {pg.current_page} of {pg.last_page} · {pg.total} appointments</p>
                <div className="flex gap-2">
                  <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 font-semibold text-gray-600 disabled:opacity-40">
                    <FiChevronLeft size={14} /> Previous
                  </button>
                  <button disabled={page >= pg.last_page} onClick={() => setPage((p) => p + 1)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 font-semibold text-gray-600 disabled:opacity-40">
                    Next <FiChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <p className="text-gray-400 text-xs mt-3 flex items-center gap-1.5">
        <FiClock size={12} /> Customers see Confirmed, Visited, Cancelled or Missed in their app. Team notes stay private.
      </p>

      {editing && (
        <EditDialog
          appointment={editing}
          initialStatus={editing.nextStatus}
          saving={savingId === editing.id}
          onClose={() => setEditing(null)}
          onSave={async (changes) => { if (await update(editing, changes)) setEditing(null); }}
        />
      )}

      {managing && (
        <DayManager api={api} initialBranch={staffBranch?.id || branch} branchLocked={branchLocked}
          onClose={() => setManaging(false)} onToast={setToast} onChanged={() => load({ quiet: true })} />
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold ${toast.ok ? "bg-slate-900 text-white" : "bg-rose-600 text-white"}`}>
          {toast.ok ? <FiCheckCircle size={16} className="text-emerald-400" /> : <FiAlertCircle size={16} />}
          {toast.text}
        </div>
      )}
    </AdminLayout>
  );
}
