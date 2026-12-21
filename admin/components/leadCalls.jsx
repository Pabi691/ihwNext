// Calls to customers, on the Leads page.
//
// A customer who taps "Call me" in the app gets the lead status "Call me".
// Staff can't pick that status, and can't change it until they have called at
// least once and written a note: the call and the note are saved here, with
// the new status. The server enforces the same rule.
//
// Server side: backend app/Support/LeadCalls.php and
// app/Http/Controllers/Ecom/CallRequestController.php.
import { useCallback, useEffect, useRef, useState } from "react";
import { formatDay } from "./mobileApp";
import { FiAlertCircle, FiCheck, FiMessageCircle, FiPhone, FiPhoneCall, FiPhoneMissed, FiX } from "react-icons/fi";

export const CALL_ME = "call_me";

export const leadName = (c) => `${c?.first_name || c?.name || ""} ${c?.last_name || ""}`.trim() || "Customer";

/** "just now", "12 min ago", "3 h ago", "2 days ago". */
export function ago(iso) {
  const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

/** What the customer asked for: "Durgapur · Full colour (Women) · Thu, 24 Dec". */
export const askedFor = (r) =>
  [r?.branch_name, r?.service_name, r?.wanted_date && formatDay(r.wanted_date)].filter(Boolean).join(" · ");

/** Ten digits of an Indian mobile number, or "" when it isn't one. */
function tenDigits(phone) {
  const d = String(phone || "").replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return d.length === 10 ? d : "";
}

/** The "Call me" line under a lead: when they asked and the calls so far. */
export function CallMeLine({ request, className = "" }) {
  if (!request) return null;
  return (
    <p className={`text-xs text-rose-700 ${className}`}>
      <b>Asked {ago(request.requested_at)}</b>
      {request.calls > 0 ? ` · called ${request.calls === 1 ? "once" : `${request.calls} times`}` : ""}
      {askedFor(request) ? ` · ${askedFor(request)}` : ""}
    </p>
  );
}

/** The red button that opens the call dialog. */
export function CallMeButton({ request, onClick, className = "" }) {
  return (
    <button onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-rose-700 ${className}`}>
      <FiPhoneCall size={12} /> {request?.calls > 0 ? "Call again" : "Call"}
    </button>
  );
}

const RESULTS = [
  { id: "spoke", label: "Spoke to the customer", icon: FiCheck, on: "border-emerald-300 bg-emerald-50 text-emerald-800" },
  { id: "no_answer", label: "No answer", icon: FiPhoneMissed, on: "border-amber-300 bg-amber-50 text-amber-800" },
];

/**
 * Call a customer and write it down. `statuses`: the lead statuses staff can
 * pick ({ value, label }). `initialStatus`: the one they were trying to set.
 * `onSaved({ lead_status, call_me, note })` runs after saving.
 */
export function CallDialog({ api, customer, statuses, initialStatus, onClose, onSaved }) {
  const request = customer.call_request || null;
  const waiting = customer.lead_status === CALL_ME;
  const phone = tenDigits(request?.phone || customer.mobile_number || customer.phone);
  const current = customer.lead_status || "new";
  const [result, setResult] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState(initialStatus || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const noteRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const pick = (id) => {
    setResult(id);
    setError("");
    // A sensible next status, unless they already chose one.
    if (!initialStatus && waiting) {
      setStatus(id === "spoke" ? (request?.status_before && request.status_before !== "new" ? request.status_before : "contacted") : CALL_ME);
    }
    noteRef.current?.focus();
  };

  const save = async () => {
    if (!result) { setError("Choose whether you spoke to the customer."); return; }
    if (note.trim().length < 3) { setError("Add a note about the call."); noteRef.current?.focus(); return; }
    setSaving(true);
    setError("");
    try {
      const res = await api("post", `/customer_calls/${customer.id}`, {
        result, note: note.trim(), ...(status && status !== current ? { lead_status: status } : {}),
      });
      onSaved({ lead_status: res.data?.lead_status || current, call_me: res.data?.call_me });
    } catch (e) {
      setError(e?.response?.data?.message || "Couldn't save the call. Check your connection and try again.");
      setSaving(false);
    }
  };

  const text = `Hi ${customer.first_name || leadName(customer)}, this is Indian Hair World. You asked us to call you. When is a good time to talk?`;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={`Call ${leadName(customer)}`}>
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-xl sm:max-w-md sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 pb-3 pt-5">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold leading-tight text-gray-900">{leadName(customer)}</h2>
            {waiting && request ? <CallMeLine request={request} className="mt-0.5" /> : <p className="mt-0.5 text-xs text-gray-500">Write down a call</p>}
          </div>
          <button onClick={onClose} aria-label="Close" className="-mr-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-gray-400 hover:bg-gray-100">
            <FiX size={18} />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {phone ? (
            <div className="flex gap-2">
              <a href={`tel:+91${phone}`}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-base font-bold text-white hover:bg-emerald-600">
                <FiPhone size={17} /> {phone.slice(0, 5)} {phone.slice(5)}
              </a>
              <a href={`https://wa.me/91${phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" title="WhatsApp"
                className="inline-flex w-12 items-center justify-center rounded-xl border border-gray-200 text-gray-500 hover:border-emerald-400 hover:text-emerald-600">
                <FiMessageCircle size={18} />
              </a>
            </div>
          ) : (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">This customer has no phone number saved. Add one under View first.</p>
          )}

          <div>
            <p className="text-xs font-semibold text-gray-600">How did the call go?</p>
            <div className="mt-1.5 grid grid-cols-2 gap-2" role="radiogroup" aria-label="How did the call go?">
              {RESULTS.map((r) => (
                <button key={r.id} type="button" role="radio" aria-checked={result === r.id} onClick={() => pick(r.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2.5 text-xs font-semibold ${result === r.id ? r.on : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"}`}>
                  <r.icon size={14} className="shrink-0" /> {r.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Note about the customer <span className="text-rose-600">(required)</span></span>
            <textarea ref={noteRef} value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000}
              placeholder="e.g. Wants full colour on Friday evening, asked about the price."
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]" />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Lead status</span>
            <select value={status || current} onChange={(e) => setStatus(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
              {statuses.map((s) => <option key={s.value} value={s.value}>{s.value === CALL_ME ? "Call me (still to call back)" : s.label}</option>)}
            </select>
          </label>

          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-700">
              <FiAlertCircle size={15} className="mt-0.5 shrink-0" /> {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-5 py-4">
          <button onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
          <button onClick={save} disabled={saving}
            className="rounded-xl bg-[#04A9FF] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0396e3] disabled:opacity-60">
            {saving ? "Saving…" : "Save call"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Every call made to a customer, newest first, for the customer drawer. */
export function CallHistory({ api, customerId, refreshKey, onLog }) {
  const [data, setData] = useState(null);
  const load = useCallback(async () => {
    try {
      const res = await api("get", `/customer_calls/${customerId}`);
      setData(res.data?.ready ? res.data : null);
    } catch { setData(null); } // Older server: no call list yet.
  }, [api, customerId]);
  useEffect(() => { load(); }, [load, refreshKey]);

  if (!data) return null;
  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-wide text-gray-400">
          <FiPhoneCall size={12} className="mr-1 inline" /> Calls ({data.calls.length})
        </p>
        <button onClick={() => onLog(data.request)} className="text-xs font-semibold text-[#04A9FF] hover:underline">Add a call</button>
      </div>
      {data.request && (
        <div className="mb-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="text-sm font-bold text-rose-700">Waiting for a call on {data.request.phone}</p>
          <CallMeLine request={data.request} />
        </div>
      )}
      {data.calls.length === 0 ? (
        <p className="text-sm italic text-gray-400">No calls written down yet</p>
      ) : (
        <ul className="space-y-2">
          {data.calls.map((c) => (
            <li key={c.id} className="rounded-xl bg-gray-50 px-4 py-3">
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-gray-400">
                <span className={`font-semibold ${c.result === "spoke" ? "text-emerald-600" : "text-amber-600"}`}>{c.result === "spoke" ? "Spoke" : "No answer"}</span>
                <span>{new Date(c.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
                {c.staff_name && <span>{c.staff_name}</span>}
              </p>
              <p className="mt-1 whitespace-pre-line break-words text-sm text-gray-700">{c.note}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
