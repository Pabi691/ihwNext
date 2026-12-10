import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useAdmin } from "@/components/AdminContext";
import {
  dayHeading, dayKey, deviceLabel, fmtDateTime, fmtTime, initials, isFailedSignIn, subjectHref,
} from "@/components/activity";
import { FiAlertTriangle, FiClock, FiLogIn, FiLogOut, FiMonitor, FiChevronDown, FiChevronUp } from "react-icons/fi";

// Pieces of the activity log shared by the Activity log page and the History
// panels on an order and a lead.

const SHOWN_CHANGES = 3;

/** "Lead status: New lead → Contacted", one per line. */
export function ChangeList({ changes, limit = SHOWN_CHANGES }) {
  const [all, setAll] = useState(false);
  if (!changes?.length) return null;
  const shown = all ? changes : changes.slice(0, limit);
  return (
    <div className="mt-2">
      <ul className="rounded-xl bg-gray-50 ring-1 ring-gray-100 px-3 py-2 space-y-1 text-[13px] leading-snug">
        {shown.map((c, i) => (
          <li key={i} className="flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-gray-500">{c.f}:</span>
            {c.n ? (
              <span className="text-gray-800">{c.n}</span>
            ) : (
              <>
                {c.a != null && (
                  <>
                    <span className="text-gray-500 break-all">{c.a}</span>
                    <span className="text-gray-400" aria-label="changed to">→</span>
                  </>
                )}
                <span className={`font-semibold break-all ${c.b == null ? "text-gray-400 italic font-normal" : "text-gray-900"}`}>{c.b ?? "empty"}</span>
              </>
            )}
          </li>
        ))}
      </ul>
      {changes.length > limit && (
        <button onClick={() => setAll((v) => !v)}
          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#0070CC] hover:underline">
          {all ? <><FiChevronUp size={12} /> Show fewer</> : <><FiChevronDown size={12} /> Show all {changes.length} changes</>}
        </button>
      )}
    </div>
  );
}

function Avatar({ e }) {
  if (isFailedSignIn(e)) {
    return <span className="w-9 h-9 rounded-full bg-rose-50 text-rose-600 ring-1 ring-rose-200 flex items-center justify-center shrink-0"><FiAlertTriangle size={16} /></span>;
  }
  if (e.action === "auth.signin" || e.action === "auth.signout") {
    const Icon = e.action === "auth.signin" ? FiLogIn : FiLogOut;
    return <span className="w-9 h-9 rounded-full bg-sky-50 text-sky-700 ring-1 ring-sky-100 flex items-center justify-center shrink-0"><Icon size={15} /></span>;
  }
  return (
    <span className="w-9 h-9 rounded-full bg-slate-800 text-white text-xs font-bold flex items-center justify-center shrink-0" aria-hidden="true">
      {initials(e.user_name)}
    </span>
  );
}

/** One entry: who, what, which record, what changed, from which device. */
export function EntryRow({ e, showSubject = true, showPerson = true, onPerson, showDate = false }) {
  const href = showSubject ? subjectHref(e) : null;
  const failed = isFailedSignIn(e);
  const device = deviceLabel(e.user_agent);
  return (
    <li className={`flex gap-3 px-4 py-3.5 ${failed ? "bg-rose-50/50" : ""}`}>
      <Avatar e={e} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-gray-900 min-w-0">
            {showPerson && (
              <>
                {onPerson && e.user_id ? (
                  <button onClick={() => onPerson(e.user_id)} className="font-bold hover:text-[#0070CC] hover:underline" title={`Show only ${e.user_name}`}>
                    {e.user_name || "Unknown"}
                  </button>
                ) : (
                  <b>{e.user_name || "Unknown"}</b>
                )}
                {e.role_label && <span className="text-gray-400 text-xs font-medium"> · {e.role_label}</span>}
                <br />
              </>
            )}
            <span className={failed ? "text-rose-700 font-semibold" : "text-gray-700"}>{e.summary}</span>
            {showSubject && e.subject_label && (
              <>
                <span className="text-gray-400"> · </span>
                {href ? (
                  <Link href={href} className="font-semibold text-gray-900 hover:text-[#0070CC] hover:underline">{e.subject_label}</Link>
                ) : (
                  <span className="font-semibold text-gray-900">{e.subject_label}</span>
                )}
              </>
            )}
          </p>
          <time dateTime={e.at} title={fmtDateTime(e.at)} className="text-xs text-gray-500 whitespace-nowrap tabular-nums pt-0.5">
            {showDate ? fmtDateTime(e.at) : fmtTime(e.at)}
          </time>
        </div>
        <ChangeList changes={e.changes} />
        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-gray-400">
          <span className="rounded-md bg-gray-100 text-gray-600 font-semibold px-1.5 py-0.5">{e.section_label}</span>
          {device && <span className="inline-flex items-center gap-1"><FiMonitor size={10} /> {device}</span>}
          {e.ip && <span className="font-mono">{e.ip}</span>}
        </p>
      </div>
    </li>
  );
}

/** Entries grouped under "Today", "Yesterday", "Mon, 7 Dec 2026". */
export function DayGroups({ entries, ...rowProps }) {
  const groups = [];
  for (const e of entries) {
    const k = dayKey(e.at);
    if (!groups.length || groups[groups.length - 1].key !== k) groups.push({ key: k, items: [] });
    groups[groups.length - 1].items.push(e);
  }
  return (
    <div>
      {groups.map((g) => (
        <section key={g.key}>
          <h3 className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] lg:top-16 z-[1] bg-gray-50/95 backdrop-blur px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-500 border-y border-gray-100">
            {dayHeading(g.key)} <span className="text-gray-400 font-semibold normal-case tracking-normal">· {g.items.length} {g.items.length === 1 ? "entry" : "entries"}</span>
          </h3>
          <ul className="divide-y divide-gray-100">
            {g.items.map((e) => <EntryRow key={e.id} e={e} {...rowProps} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * "History" card for one record (an order, a lead): every change, newest
 * first. Shown to Super Admins only (the log is theirs).
 */
export function ActivityHistory({ type, id, title = "History", className = "" }) {
  const { api, can } = useAdmin();
  const allowed = can("users");
  const [entries, setEntries] = useState([]);
  const [next, setNext] = useState(null);
  const [state, setState] = useState("loading");

  const load = useCallback(async (before = null) => {
    try {
      const p = new URLSearchParams({ subject_type: type, subject_id: String(id), limit: "20" });
      if (before) p.set("before_id", String(before));
      const res = await api("get", `/activity?${p.toString()}`);
      const list = res.data?.entries || [];
      setEntries((old) => (before ? [...old, ...list] : list));
      setNext(res.data?.next_before_id || null);
      setState("ok");
    } catch (e) {
      setState(e?.response?.status === 404 ? "missing" : "error");
    }
  }, [api, type, id]);

  useEffect(() => { if (allowed && id) load(); }, [allowed, id, load]);

  if (!allowed || !id) return null;

  return (
    <div className={`bg-white rounded-2xl border border-gray-100 shadow-sm ${className}`}>
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-gray-900 flex items-center gap-2"><FiClock size={15} className="text-gray-400" /> {title}</h3>
          <p className="text-xs text-gray-500 mt-0.5">Who changed this {type === "lead" ? "lead" : type} in the CRM, and what changed. Only Super Admins see this.</p>
        </div>
        <Link href={`/activity?subject_type=${encodeURIComponent(type)}&subject_id=${encodeURIComponent(id)}`}
          className="text-xs font-semibold text-[#0070CC] hover:underline whitespace-nowrap">
          Open in Activity log
        </Link>
      </div>
      {state === "loading" ? (
        <div className="p-5 space-y-3">
          {[0, 1].map((i) => <div key={i} className="h-12 rounded-xl bg-gray-100 animate-pulse" />)}
        </div>
      ) : state !== "ok" ? (
        <p className="p-5 text-sm text-gray-500">
          {state === "missing" ? "The activity log isn't set up on the server yet." : "Couldn't load the history. Try again later."}
        </p>
      ) : entries.length === 0 ? (
        <p className="p-5 text-sm text-gray-500">No changes recorded yet. Changes are recorded from the day the activity log was switched on.</p>
      ) : (
        <>
          <ul className="divide-y divide-gray-100">
            {entries.map((e) => <EntryRow key={e.id} e={e} showSubject={false} showDate />)}
          </ul>
          {next && (
            <div className="p-3 border-t border-gray-100 text-center">
              <button onClick={() => load(next)} className="text-sm font-semibold text-[#0070CC] hover:underline">Show older changes</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
