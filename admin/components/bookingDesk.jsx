// Front desk tools on the Appointments page: "Manage a day" (reserve places,
// all booked, running late), and the payment and refund of a booking.
//
// Server side: backend app/Http/Controllers/Ecom/{BookingDay,Appointment}
// Controller.php and app/Support/{BookingControls,BookingPayments,BookingRefund}.php.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BRANCHES, REFUND_RULES, formatDay, relativeDay, rupees, timeLabel, todayInIndia,
} from "./mobileApp";
import {
  FiAlertCircle, FiChevronLeft, FiChevronRight, FiClock, FiLock, FiMessageCircle, FiPlus,
  FiRotateCcw, FiX,
} from "react-icons/fi";

const inputCls = "w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]";
const ghostBtn = "inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-600 hover:border-[#04A9FF] hover:text-[#04A9FF] disabled:opacity-50 disabled:pointer-events-none";

const messageOf = (e, fallback) => e?.response?.data?.message || fallback;
const waTo = (phone, text) => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;

// ---- manage a day -------------------------------------------------------------

function lateText(b, branchName, time, minutes) {
  return `Hi ${b.customer_name}, this is Indian Hair World ${branchName}. We're running about ${minutes} minutes late, `
    + `so your ${timeLabel(time)} visit may start a little after your booked time. Sorry for the wait. Booking ref: ${b.reference}`;
}

function shiftDay(ymd, n) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** One hour of the day: who is booked, places kept back, free places, running late. */
function HourRow({ s, capacity, allBooked, branchName, busy, onReserve, onRemove, onLate }) {
  const [open, setOpen] = useState(false);
  const [places, setPlaces] = useState(1);
  const [note, setNote] = useState("");
  const free = s.free ?? 0;
  const submit = async (e) => {
    e.preventDefault();
    if (await onReserve(s.time, Math.min(places, free), note)) { setOpen(false); setNote(""); setPlaces(1); }
  };
  return (
    <li className={`rounded-xl border p-3 ${s.late ? "border-amber-200 bg-amber-50" : "border-gray-100"} ${s.started ? "opacity-70" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="w-20 shrink-0 text-sm font-bold text-gray-900">{s.label}</p>
        <div className="flex min-w-0 flex-1 basis-52 flex-wrap items-center gap-1.5">
          {s.booked.map((b) => (
            <span key={b.id} title={`${b.reference} · ${b.service_name || ""}`}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-sky-50 px-2 py-1 text-xs font-semibold text-sky-700 ring-1 ring-sky-200">
              <span className="truncate">{b.customer_name}{b.status === "awaiting_payment" ? " (paying now)" : ""}</span>
              {s.late && b.phone && (
                <a href={waTo(b.phone, lateText(b, branchName, s.time, s.late.minutes))} target="_blank" rel="noopener noreferrer"
                  title="Tell them on WhatsApp" className="shrink-0 text-emerald-600 hover:text-emerald-700"><FiMessageCircle size={13} /></a>
              )}
            </span>
          ))}
          {s.reserved.map((r) => (
            <span key={r.id} title={r.by ? `Reserved by ${r.by}` : "Reserved"}
              className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-violet-50 px-2 py-1 text-xs font-semibold text-violet-700 ring-1 ring-violet-200">
              <FiLock size={11} className="shrink-0" />
              <span className="truncate">{r.places > 1 ? `${r.places} reserved` : "Reserved"}{r.note ? `: ${r.note}` : ""}</span>
              <button onClick={() => onRemove(r.id)} disabled={busy} aria-label={`Release the place at ${s.label}`} title="Release this place"
                className="shrink-0 rounded hover:bg-violet-100"><FiX size={13} /></button>
            </span>
          ))}
          {free > 0
            ? allBooked
              ? <span className="rounded-lg px-2 py-1 text-xs font-semibold text-gray-500 ring-1 ring-gray-200">{free} free, not online</span>
              : <span className="rounded-lg px-2 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">{free} of {capacity} free</span>
            : s.slot && <span className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-semibold text-gray-600">Full</span>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {s.slot && !s.started && (
            <button onClick={() => setOpen(!open)} disabled={busy || free <= 0} aria-expanded={open} className={ghostBtn}>
              <FiPlus size={13} /> Reserve
            </button>
          )}
          <label className="inline-flex items-center gap-1 text-xs text-gray-500">
            <FiClock size={12} />
            <select value={s.late ? String(s.late.minutes) : ""} disabled={busy} aria-label={`Running late at ${s.label}`}
              onChange={(e) => onLate(s, Number(e.target.value))}
              className={`rounded-lg border px-1.5 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#04A9FF] ${s.late ? "border-amber-200 text-amber-800" : "border-gray-200 text-gray-600"}`}>
              <option value="">On time</option>
              <option value="15">15 min late</option>
              <option value="30">30 min late</option>
            </select>
          </label>
        </div>
      </div>
      {open && free > 0 && (
        <form onSubmit={submit} className="mt-3 flex flex-wrap items-center gap-2">
          {free > 1 && (
            <select value={places} onChange={(e) => setPlaces(Number(e.target.value))} aria-label="Places to reserve"
              className="rounded-xl border border-gray-200 px-3 py-2 text-sm">
              {[...Array(free)].map((_, i) => <option key={i} value={i + 1}>{i + 1} place{i ? "s" : ""}</option>)}
            </select>
          )}
          <input autoFocus value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="For whom? e.g. Mrs Sen, phone (optional)"
            className={`${inputCls} min-w-[12rem] flex-1 py-2`} />
          <button type="submit" disabled={busy} className="rounded-xl bg-[#04A9FF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0396e3] disabled:opacity-60">Reserve</button>
        </form>
      )}
    </li>
  );
}

/** "Manage a day": reserve places, mark the day all booked, mark hours late. */
export function DayManager({ api, initialBranch, branchLocked, onClose, onToast, onChanged }) {
  const [branch, setBranch] = useState(initialBranch || BRANCHES[0].id);
  const [date, setDate] = useState(todayInIndia());
  const [day, setDay] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [everywhere, setEverywhere] = useState(false);
  const branchName = BRANCHES.find((b) => b.id === branch)?.name || branch;
  const today = todayInIndia();

  // Only the newest answer counts: switching days quickly must not show one
  // day's bookings under another date.
  const latest = useRef(0);
  const load = useCallback(async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    const request = ++latest.current;
    try {
      const res = await api("get", `/appointment_slots?branch=${encodeURIComponent(branch)}&date=${date}`);
      if (request !== latest.current) return;
      setDay(res.data);
      setError(res.data?.ready ? "" : "The server needs the latest update before places can be reserved here.");
    } catch (e) {
      if (request !== latest.current) return;
      setError(messageOf(e, "Couldn't load this day. Check your connection and try again."));
    }
  }, [api, branch, date]);

  useEffect(() => { setDay(null); load(); }, [load]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const send = async (path, body = {}) => {
    setBusy(true);
    try {
      const res = await api("post", `/booking_day/${path}`, body);
      onToast({ ok: true, text: res.data?.message || "Saved" });
      await load();
      onChanged?.();
      return true;
    } catch (e) {
      onToast({ ok: false, text: messageOf(e, "Couldn't save. Try again.") });
      await load();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const late = (s, minutes) => (minutes
    ? send("late", { branch, date, time: s.time, minutes })
    : s.late && send(`remove/${s.late.id}`));
  const open = (mark) => {
    if (mark.all_branches && !window.confirm(`${formatDay(mark.date)} is marked all booked at every branch. Open it again at every branch?`)) return;
    send(`remove/${mark.id}`);
  };

  const full = day?.all_booked || [];
  const others = (day?.all_booked_days || []).filter((m) => m.date !== date);
  const ready = !!day?.ready;
  const past = date < today;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Manage a day">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-xl sm:max-w-3xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 pb-3 pt-5">
          <div>
            <h2 className="text-lg font-bold leading-tight text-gray-900">Manage a day</h2>
            <p className="mt-0.5 text-sm text-gray-500">Reserve places, mark the day all booked, or tell customers an hour is running late.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="-mr-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-400 hover:bg-gray-100"><FiX size={18} /></button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            {branchLocked
              ? <span className="rounded-xl bg-gray-50 px-3 py-2 text-sm font-semibold text-gray-700">{branchName}</span>
              : (
                <select value={branch} onChange={(e) => setBranch(e.target.value)} aria-label="Branch"
                  className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
                  {BRANCHES.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              )}
            <div className="inline-flex items-center gap-1">
              <button onClick={() => setDate(shiftDay(date, -1))} disabled={date <= today} aria-label="Previous day" className={`${ghostBtn} h-9`}><FiChevronLeft size={15} /></button>
              <input type="date" value={date} min={today} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Day"
                className="rounded-xl border border-gray-200 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]" />
              <button onClick={() => setDate(shiftDay(date, 1))} aria-label="Next day" className={`${ghostBtn} h-9`}><FiChevronRight size={15} /></button>
            </div>
            <span className="text-sm font-semibold text-gray-700">{relativeDay(date) || formatDay(date, { long: true })}</span>
          </div>

          {error && <p className="flex items-center gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800"><FiAlertCircle size={15} className="shrink-0" /> {error}</p>}
          {!day && !error && <div className="space-y-2">{[...Array(6)].map((_, i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-gray-50" />)}</div>}

          {day && (
            <>
              {day.closed && <p className="rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-600">This day is closed in Mobile app → Closed days, so customers can't pick it at all.</p>}

              {full.length > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-bold text-rose-700">All booked{full.some((m) => m.all_branches) ? " at every branch" : ""}</p>
                    <p className="text-xs text-gray-600">The app shows “Walk-in may still be available”, the branch number and a “Call me” button. Bookings already made stay.</p>
                  </div>
                  <button onClick={() => open(full[0])} disabled={busy} className={`${ghostBtn} px-4 py-2`}><FiRotateCcw size={13} /> Open again</button>
                </div>
              ) : ready && !past && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-100 p-4">
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-bold text-gray-900">Is this day all booked?</p>
                    <p className="text-xs text-gray-500">Stops new online bookings for the day. The app tells customers a walk-in may still be available and shows your number.</p>
                    {!branchLocked && (
                      <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-gray-600">
                        <input type="checkbox" checked={everywhere} onChange={(e) => setEverywhere(e.target.checked)} className="h-4 w-4 accent-rose-600" /> At every branch
                      </label>
                    )}
                  </div>
                  <button disabled={busy} onClick={() => send("all_booked", { branch: everywhere ? "all" : branch, date })}
                    className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60">
                    Mark all booked
                  </button>
                </div>
              )}

              {day.enabled ? (
                <ul className="space-y-2">
                  {day.slots.map((s) => (
                    <HourRow key={`${date}${s.time}`} s={{ reserved: [], ...s }} capacity={day.capacity} allBooked={full.length > 0} branchName={branchName} busy={busy || !ready || past}
                      onReserve={(time, places, note) => send("reserve", { branch, date, time, places, note })}
                      onRemove={(id) => send(`remove/${id}`)} onLate={late} />
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-600">Time slots are off in Mobile app → Booking, so there are no hours to manage. You can still mark the day all booked.</p>
              )}

              {others.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-gray-600">Other days marked all booked</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {others.map((m) => (
                      <button key={m.id} onClick={() => setDate(m.date)}
                        className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 hover:underline">
                        {formatDay(m.date)}{m.all_branches ? " · every branch" : ""}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---- paid online, and refunds ----------------------------------------------------
// Customers pay some services when they book (prices: CRM → Mobile app → Services & prices). Staff
// never type amounts: a cancelled booking gives back what the refund rules say,
// or everything when the branch can't take the customer.

/** The payment or refund of a booking, for the list. `onPaid`: mark the refund paid back. */
export function MoneyChip({ a, onPaid, busy }) {
  if (!(a.advance_amount > 0)) return null;
  const problem = { unchecked: "not checked yet", rejected: "not found at Razorpay" }[a.pay_state];
  const chips = [];
  if (a.status !== "cancelled") {
    chips.push(
      <span key="paid" title={a.advance_ref || undefined}
        className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ring-1 ${problem ? "bg-amber-50 text-amber-800 ring-amber-200" : "bg-emerald-50 text-emerald-700 ring-emerald-200"}`}>
        Paid online {rupees(a.advance_amount)}
      </span>
    );
  } else if (a.refund_status === "due") {
    chips.push(
      <span key="due" className="rounded-lg bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">Refund due {rupees(a.refund_amount)}</span>,
      <button key="mark" onClick={() => window.confirm(`Have you paid ${rupees(a.refund_amount)} back to ${a.customer_name}?`) && onPaid(a)} disabled={busy}
        className="text-[11px] font-semibold text-[#04A9FF] hover:underline disabled:opacity-60">Mark paid back</button>
    );
  } else {
    chips.push(
      <span key="none" className="rounded-lg bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-600">
        {a.refund_status === "paid" ? `Refunded ${rupees(a.refund_amount)}` : `No refund (paid ${rupees(a.advance_amount)})`}
      </span>
    );
  }
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
      {chips}
      {problem && (
        <span title={`Look for ${a.advance_ref || "this payment"} in your Razorpay dashboard`}
          className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
          <FiAlertCircle size={11} /> Payment {problem}
        </span>
      )}
    </span>
  );
}

/** What the form starts with: "rule" or "full", and due/paid. */
export const refundForm = (a) => ({
  refund: a.status === "cancelled" && a.refund_quote && a.refund_percent === 100 && a.refund_quote.percent !== 100 ? "full" : "rule",
  refund_status: a.refund_status || "due",
});

/** Only what changed, for /update_appointment. `status`: the one being saved. */
export function refundChanges(a, form, status) {
  if (!(a.advance_amount > 0) || status !== "cancelled") return {};
  if (a.status !== "cancelled") return { refund: form.refund };
  const was = refundForm(a);
  return {
    ...(form.refund !== was.refund ? { refund: form.refund } : {}),
    ...(a.refund_status && form.refund_status !== was.refund_status ? { refund_status: form.refund_status } : {}),
  };
}

/** The payment of a booking and, when it is (being) cancelled, who cancelled and what goes back. */
export function RefundFields({ appointment: a, status, form, onChange }) {
  if (!(a.advance_amount > 0)) return null;
  const rule = a.refund_quote || { percent: 0, amount: 0 };
  const paidBack = a.status === "cancelled" && a.refund_status === "paid";
  const options = [
    { id: "rule", label: "The customer cancelled", text: rule.percent ? `${rupees(rule.amount)} back (${rule.percent}%)` : "No refund: cancelled on the day of the visit" },
    { id: "full", label: "We can't take the customer", text: `${rupees(a.advance_amount)} back (full refund)` },
  ];
  return (
    <fieldset className="rounded-xl border border-gray-100 p-4">
      <legend className="px-1 text-xs font-semibold text-gray-600">Paid online</legend>
      <p className="text-sm text-gray-700">
        <b>{rupees(a.advance_amount)}</b>
        {a.advance_ref && <span className="ml-2 break-all font-mono text-xs text-gray-400">{a.advance_ref}</span>}
      </p>
      {a.pay_state === "unchecked" && <p className="mt-1 text-xs text-amber-800">This payment isn't checked yet. Look for it in your Razorpay dashboard.</p>}
      {a.pay_state === "rejected" && <p className="mt-1 text-xs font-semibold text-rose-700">Razorpay doesn't know this payment. Check with the customer before the visit.</p>}

      {status === "cancelled" ? (
        <div className="mt-3 space-y-2" role="radiogroup" aria-label="Refund">
          {options.map((o) => (
            <label key={o.id} className={`flex items-start gap-2.5 rounded-xl border px-3 py-2.5 ${paidBack ? "opacity-60" : "cursor-pointer"} ${form.refund === o.id ? "border-[#04A9FF] bg-sky-50" : "border-gray-200"}`}>
              <input type="radio" name="refund" checked={form.refund === o.id} disabled={paidBack} onChange={() => onChange({ ...form, refund: o.id })} className="mt-0.5" />
              <span className="text-sm">
                <span className="block font-semibold text-gray-800">{o.label}</span>
                <span className="block text-xs text-gray-500">{o.text}</span>
              </span>
            </label>
          ))}
          {a.status === "cancelled" && a.refund_status && (
            <label className="block pt-1">
              <span className="text-xs text-gray-500">Refund of {rupees(a.refund_amount)}</span>
              <select value={form.refund_status} onChange={(e) => onChange({ ...form, refund_status: e.target.value })} className={`${inputCls} mt-1`}>
                <option value="due">To pay back</option>
                <option value="paid">Paid back</option>
              </select>
            </label>
          )}
          <p className="text-xs text-gray-400">Pay the money back from your Razorpay dashboard, then mark it paid back.</p>
        </div>
      ) : a.refund_quote && (
        <div className="mt-2 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
          If the customer cancels now: <b>{rule.percent ? `${rupees(rule.amount)} back (${rule.percent}%)` : "no refund"}</b>.
          <ul className="mt-1 list-inside list-disc">{REFUND_RULES.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      )}
    </fieldset>
  );
}
