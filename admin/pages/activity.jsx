import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import { DayGroups } from "@/components/ActivityFeed";
import { timeAgo, todayKey, toCsv } from "@/components/activity";
import {
  FiRefreshCw, FiSearch, FiDownload, FiX, FiAlertTriangle, FiActivity, FiUsers, FiLogIn, FiEdit3,
} from "react-icons/fi";

// CRM → Administration → Activity log: every change made in the CRM, who made
// it, and when. Super Admin only. What gets logged: backend/app/Support/ActivityMap.php.

const RANGES = [
  { id: "today", label: "Today", days: [0, 0] },
  { id: "yesterday", label: "Yesterday", days: [-1, -1] },
  { id: "7", label: "Last 7 days", days: [-6, 0] },
  { id: "30", label: "Last 30 days", days: [-29, 0] },
  { id: "custom", label: "Pick dates" },
];
const BAR = "#257de0";

function Tile({ icon: Icon, label, value, hint, tone = "" }) {
  return (
    <div className={`bg-white rounded-2xl border shadow-sm p-4 ${tone || "border-gray-100"}`}>
      <p className="text-xs font-semibold text-gray-500 flex items-center gap-1.5"><Icon size={13} /> {label}</p>
      <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{value}</p>
      {hint && <p className="text-xs text-gray-500 mt-0.5 truncate" title={hint}>{hint}</p>}
    </div>
  );
}

export default function ActivityLog() {
  const { ready } = useAuthGuard();
  const { api } = useAdmin();
  const router = useRouter();

  const [range, setRange] = useState("7");
  const [from, setFrom] = useState(todayKey(-6));
  const [to, setTo] = useState(todayKey());
  const [userId, setUserId] = useState("");
  const [section, setSection] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [record, setRecord] = useState(null); // { type, id }
  const [inited, setInited] = useState(false);

  const [entries, setEntries] = useState([]);
  const [next, setNext] = useState(null);
  const [meta, setMeta] = useState({ summary: null, staff: [], sections: [] });
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const reqId = useRef(0);

  // Filters from the link (e.g. Users & roles → "Activity" opens ?user=12).
  useEffect(() => {
    if (!router.isReady || inited) return;
    const qy = router.query;
    if (qy.user) setUserId(String(qy.user));
    if (qy.section) setSection(String(qy.section));
    if (qy.q) { setSearch(String(qy.q)); setQ(String(qy.q)); }
    if (qy.subject_type && qy.subject_id) setRecord({ type: String(qy.subject_type), id: String(qy.subject_id) });
    if (qy.from && qy.to) { setRange("custom"); setFrom(String(qy.from)); setTo(String(qy.to)); }
    setInited(true);
  }, [router.isReady, router.query, inited]);

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const pickRange = (id) => {
    setRange(id);
    const r = RANGES.find((x) => x.id === id);
    if (r?.days) { setFrom(todayKey(r.days[0])); setTo(todayKey(r.days[1])); }
  };

  const params = useMemo(() => {
    const p = new URLSearchParams({ from, to });
    if (userId) p.set("user_id", userId);
    if (section) p.set("section", section);
    if (q) p.set("q", q);
    if (record) { p.set("subject_type", record.type); p.set("subject_id", record.id); }
    return p;
  }, [from, to, userId, section, q, record]);

  // Keep the address bar in step, so a filtered view can be shared or bookmarked.
  useEffect(() => {
    if (!inited) return;
    const query = {};
    if (userId) query.user = userId;
    if (section) query.section = section;
    if (q) query.q = q;
    if (record) { query.subject_type = record.type; query.subject_id = record.id; }
    if (range !== "7") { query.from = from; query.to = to; }
    router.replace({ pathname: "/activity", query }, undefined, { shallow: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inited, userId, section, q, record, range, from, to]);

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    try {
      const res = await api("get", `/activity?${params.toString()}&limit=50`);
      if (id !== reqId.current) return;
      setEntries(res.data?.entries || []);
      setNext(res.data?.next_before_id || null);
      if (res.data?.summary || res.data?.staff) {
        setMeta((m) => ({
          summary: res.data.summary ?? m.summary,
          staff: res.data.staff ?? m.staff,
          sections: res.data.sections ?? m.sections,
        }));
      }
      setError("");
    } catch (e) {
      if (id !== reqId.current) return;
      const s = e?.response?.status;
      setError(s === 403 ? "Only Super Admins can see the activity log."
        : s === 404 || s === 500 ? "The activity log isn't set up on the server yet. Run the activity log SQL and upload the new backend files."
        : "Couldn't load the activity log. Check your connection and try again.");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [api, params]);

  useEffect(() => { if (ready && inited) load(); }, [ready, inited, load]);

  const loadMore = async () => {
    if (!next) return;
    setMore(true);
    try {
      const res = await api("get", `/activity?${params.toString()}&limit=50&before_id=${next}`);
      setEntries((old) => [...old, ...(res.data?.entries || [])]);
      setNext(res.data?.next_before_id || null);
    } catch {
      setError("Couldn't load older entries. Try again.");
    } finally {
      setMore(false);
    }
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      let all = [];
      let before = null;
      for (let page = 0; page < 10; page++) {
        const res = await api("get", `/activity?${params.toString()}&limit=500${before ? `&before_id=${before}` : ""}`);
        all = all.concat(res.data?.entries || []);
        before = res.data?.next_before_id;
        if (!before) break;
      }
      const blob = new Blob([toCsv(all)], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `ihw-crm-activity-${from}-to-${to}.csv`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch {
      setError("Couldn't download the CSV. Try again.");
    } finally {
      setExporting(false);
    }
  };

  if (!ready) return null;

  const s = meta.summary;
  const staffById = Object.fromEntries((meta.staff || []).map((u) => [String(u.id), u]));
  const chosen = userId ? staffById[userId] : null;
  const activeStaff = (meta.staff || []).filter((u) => u.active).length;
  const sectionRows = (meta.sections || [])
    .map((x) => ({ ...x, n: s?.by_section?.[x.key] || 0 }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n);
  const maxSection = Math.max(1, ...sectionRows.map((x) => x.n));
  const filtered = !!(userId || section || q || record);
  const clearAll = () => { setUserId(""); setSection(""); setSearch(""); setQ(""); setRecord(null); };
  const recordLabel = record ? (entries[0]?.subject_label || `${record.type} #${record.id}`) : "";

  return (
    <AdminLayout title="Activity log">
      <Head><title>Activity log - IHW Admin</title></Head>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <h2 className="text-gray-900 text-xl font-bold">Activity log</h2>
          <p className="text-gray-500 text-sm mt-0.5">
            Every change made in the CRM: who did it, what changed, and when. Only Super Admins can see this page.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button onClick={exportCsv} disabled={exporting || loading || entries.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-600 hover:border-[#04A9FF] hover:text-[#04A9FF] disabled:opacity-50">
            <FiDownload size={14} /> {exporting ? "Preparing…" : "Download CSV"}
          </button>
          <button onClick={load} title="Refresh"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-600 hover:border-[#04A9FF] hover:text-[#04A9FF]">
            <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 mb-4 space-y-3">
        {!record && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap p-1 bg-gray-100 rounded-xl" role="group" aria-label="Days">
              {RANGES.map((r) => (
                <button key={r.id} onClick={() => pickRange(r.id)} aria-pressed={range === r.id}
                  className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${range === r.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                  {r.label}
                </button>
              ))}
            </div>
            {range === "custom" && (
              <div className="flex items-center gap-2 text-sm">
                <input type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} aria-label="From"
                  className="rounded-xl border border-gray-200 px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-[#04A9FF]" />
                <span className="text-gray-400">to</span>
                <input type="date" value={to} min={from} max={todayKey()} onChange={(e) => e.target.value && setTo(e.target.value)} aria-label="To"
                  className="rounded-xl border border-gray-200 px-3 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-[#04A9FF]" />
              </div>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <select value={userId} onChange={(e) => setUserId(e.target.value)} aria-label="Person"
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#04A9FF] max-w-[16rem]">
            <option value="">Everyone</option>
            {(meta.staff || []).map((u) => (
              <option key={u.id} value={String(u.id)}>{u.name} · {u.role_label}{u.active ? "" : " (switched off)"}</option>
            ))}
          </select>
          <select value={section} onChange={(e) => setSection(e.target.value)} aria-label="Section"
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
            <option value="">All sections</option>
            {(meta.sections || []).map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
          </select>
          <div className="relative flex-1 min-w-[220px]">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Search: order #1234, a name, a phone number, a coupon…"
              className="w-full rounded-xl border border-gray-200 pl-9 pr-9 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]" />
            {search && (
              <button onClick={() => { setSearch(""); setQ(""); }} aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"><FiX size={15} /></button>
            )}
          </div>
          {filtered && (
            <button onClick={clearAll} className="text-sm font-semibold text-[#0070CC] hover:underline px-1">Clear filters</button>
          )}
        </div>
        {record && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-sky-50 ring-1 ring-sky-100 px-3 py-2 text-sm text-sky-900">
            <span>Showing the full history of <b>{recordLabel}</b> (all dates).</span>
            <button onClick={() => setRecord(null)} className="inline-flex items-center gap-1 font-semibold hover:underline"><FiX size={13} /> Show everything</button>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-2xl bg-rose-50 ring-1 ring-rose-200 text-rose-800 text-sm px-4 py-3 flex items-start gap-2">
          <FiAlertTriangle className="shrink-0 mt-0.5" /> {error}
        </div>
      )}

      {!record && s && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <Tile icon={FiEdit3} label="Changes" value={s.changes.toLocaleString("en-IN")} hint={chosen ? `By ${chosen.name}` : "In the chosen days"} />
          <Tile icon={FiUsers} label="People who made changes" value={s.people} hint={`Of ${activeStaff} active CRM user${activeStaff === 1 ? "" : "s"}`} />
          <Tile icon={FiLogIn} label="Sign-ins" value={s.signins} hint="Successful CRM sign-ins" />
          <Tile icon={FiAlertTriangle} label="Failed sign-ins" value={s.failed}
            hint={s.failed ? "Wrong password or a switched-off account" : "None"}
            tone={s.failed ? "border-rose-200 bg-rose-50/40" : ""} />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* The feed */}
        <div className={`bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden ${record ? "lg:col-span-3" : "lg:col-span-2"}`}>
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-bold text-gray-900 flex items-center gap-2"><FiActivity size={15} className="text-gray-400" /> What happened</h3>
            <span className="text-xs text-gray-500">Newest first</span>
          </div>
          {loading && entries.length === 0 ? (
            <div className="p-4 space-y-3">
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl bg-gray-100 animate-pulse" />)}
            </div>
          ) : entries.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <FiActivity className="mx-auto text-gray-300" size={32} />
              <p className="font-semibold text-gray-800 mt-3">{filtered ? "Nothing matches these filters" : "Nothing recorded in these days"}</p>
              <p className="text-sm text-gray-500 mt-1">
                {filtered ? "Try other days or clear the filters." : "Changes are recorded from the day the activity log was switched on."}
              </p>
            </div>
          ) : (
            <>
              <div className={loading ? "opacity-60 transition-opacity" : ""}>
                <DayGroups entries={entries} onPerson={(id) => setUserId(String(id))} showDate={!!record} />
              </div>
              {next && (
                <div className="p-3 border-t border-gray-100 text-center">
                  <button onClick={loadMore} disabled={more}
                    className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:border-[#04A9FF] hover:text-[#04A9FF] disabled:opacity-50">
                    {more ? "Loading…" : "Show older entries"}
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Who did what + sections */}
        {!record && s && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-100">
                <h3 className="font-bold text-gray-900">Who did what</h3>
                <p className="text-xs text-gray-500 mt-0.5">Tap a person to see only their changes.</p>
              </div>
              {s.by_person.length === 0 ? (
                <p className="px-4 py-6 text-sm text-gray-500 text-center">No one yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wide text-gray-500 bg-gray-50">
                      <th className="text-left font-semibold px-4 py-2">Person</th>
                      <th className="text-right font-semibold px-2 py-2">Changes</th>
                      <th className="text-right font-semibold px-4 py-2">Last seen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {s.by_person.map((p) => {
                      const on = String(p.user_id) === userId;
                      return (
                        <tr key={p.user_id} onClick={() => setUserId(on ? "" : String(p.user_id))}
                          className={`cursor-pointer ${on ? "bg-sky-50" : "hover:bg-gray-50"}`}>
                          <td className="px-4 py-2.5">
                            <button className="text-left font-semibold text-gray-900 hover:text-[#0070CC]" aria-pressed={on}>{p.name}</button>
                            <p className="text-[11px] text-gray-500">
                              {p.role_label}
                              {p.failed > 0 && <span className="ml-1.5 text-rose-600 font-semibold whitespace-nowrap">· {p.failed} failed sign-in{p.failed === 1 ? "" : "s"}</span>}
                            </p>
                          </td>
                          <td className="px-2 py-2.5 text-right tabular-nums font-semibold text-gray-800">{p.changes}</td>
                          <td className="px-4 py-2.5 text-right text-xs text-gray-500 whitespace-nowrap">{timeAgo(p.last_at)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {sectionRows.length > 0 && (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
                <div className="px-4 py-3 border-b border-gray-100">
                  <h3 className="font-bold text-gray-900">By section</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Entries in each part of the CRM. Tap one to filter.</p>
                </div>
                <ul className="p-3 space-y-1">
                  {sectionRows.map((x) => {
                    const on = section === x.key;
                    return (
                      <li key={x.key}>
                        <button onClick={() => setSection(on ? "" : x.key)} aria-pressed={on}
                          aria-label={`${x.label}: ${x.n} ${x.n === 1 ? "entry" : "entries"}`}
                          className={`w-full text-left rounded-lg px-2 py-1.5 ${on ? "bg-sky-50 ring-1 ring-sky-100" : "hover:bg-gray-50"}`}>
                          <span className="flex items-center justify-between text-sm">
                            <span className="text-gray-700">{x.label}</span>
                            <span className="tabular-nums font-semibold text-gray-900">{x.n}</span>
                          </span>
                          <span className="block h-1.5 mt-1 rounded-full bg-gray-100" aria-hidden="true">
                            <span className="block h-full rounded-full" style={{ width: `${Math.max(3, (x.n / maxSection) * 100)}%`, background: BAR }} />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
