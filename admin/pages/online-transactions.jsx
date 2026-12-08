import { useEffect, useState, useCallback, useRef } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import {
  FiSearch, FiChevronLeft, FiChevronRight, FiEye,
  FiCreditCard, FiCheckCircle, FiXCircle, FiClock, FiAlertTriangle,
} from "react-icons/fi";

const PER_PAGE = 15;
const TABS = [
  { key: "all", label: "All" },
  { key: "success", label: "Success" },
  { key: "failed", label: "Failed" },
  { key: "pending", label: "Pending" },
];

const rupees = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/* ── Older backend (no /online_transactions): read each order's payments ──
   Kept so this page still works if the CRM goes live before the backend file
   is uploaded. Orders are checked a few at a time, and any that can't be
   read are reported instead of silently left out. */

const payMethodOf = (p) => (p?.payment_method || "").toLowerCase();
const isCashMethod = (m) => m.includes("cod") || m.includes("cash");

function legacyRow(o) {
  const pays = (o.order_payments || o.orderPayments || []).filter((p) => !p.deleted_at);
  const online = pays.filter((p) => payMethodOf(p) && !isCashMethod(payMethodOf(p)));
  const method = (o.payment_method?.method_name || "").toLowerCase();
  const choseOnline = !!o.payment_method && !isCashMethod(method);
  const hasCash = pays.some((p) => isCashMethod(payMethodOf(p)));
  if (!online.length && !(choseOnline && !hasCash)) return null;

  const isPaid = (p) => ["completed", "success", "paid", "captured"].includes((p.payment_status || "").toLowerCase());
  const latest = [...online].sort((a, b) => b.id - a.id);
  const paid = latest.find(isPaid);
  const shown = paid || latest[0] || null;
  const cancelledOrder = /cancel/i.test(o.order_status?.status_description || "");
  const failed = !paid && (shown
    ? ["failed", "failure", "cancelled", "canceled"].includes((shown.payment_status || "").toLowerCase())
    : cancelledOrder); // cancelled with no payment recorded
  const ref = (shown?.payment_reference || "").trim();
  const name = `${o.customer?.first_name || ""} ${o.customer?.last_name || ""}`.trim();
  return {
    order_id: o.id,
    status: paid ? "success" : failed ? "failed" : "pending",
    method: shown?.payment_method || o.payment_method?.method_name || "Online",
    amount: Number(paid ? paid.payment_amount : o.pay_amt) || 0,
    reference: ref && ref !== "-" && ref !== "–" ? ref : null,
    recorded: !!shown,
    date: o.created_at,
    order_status: o.order_status?.status_description || null,
    customer: { name: name || null, email: o.customer?.email || null, phone: o.customer?.mobile_number || null },
  };
}

async function inBatches(items, size, fn) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  }
  return out;
}

/* ── bits ── */

function PayStatusBadge({ status }) {
  if (status === "success")
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-green-50 text-green-700">
        <FiCheckCircle size={11} /> Success
      </span>
    );
  if (status === "failed")
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-red-50 text-red-600">
        <FiXCircle size={11} /> Failed
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-yellow-50 text-yellow-700">
      <FiClock size={11} /> Pending
    </span>
  );
}

function MethodBadge({ method }) {
  const m = (method || "").toLowerCase();
  let label = method || "Online";
  let cls = "bg-blue-50 text-blue-700";
  if (m.includes("razor")) { label = "Razorpay"; cls = "bg-indigo-50 text-indigo-700"; }
  else if (m.includes("upi")) { label = "UPI"; cls = "bg-purple-50 text-purple-700"; }
  else if (m.includes("card")) { label = "Card"; cls = "bg-cyan-50 text-cyan-700"; }
  else if (m.includes("net")) { label = "Net Banking"; cls = "bg-teal-50 text-teal-700"; }
  else if (m.includes("wallet") || m.includes("paytm") || m.includes("phone")) { cls = "bg-orange-50 text-orange-700"; }
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold ${cls}`}>
      <FiCreditCard size={10} /> {label}
    </span>
  );
}

// Amount, with a note when the money was not received.
function Amount({ t, align = "right" }) {
  const paid = t.status === "success";
  const note = paid ? null
    : !t.recorded ? "no payment recorded"
    : t.status === "failed" ? "not paid" : "not confirmed";
  return (
    <div className={align === "right" ? "text-right" : ""}>
      <p className={paid ? "font-semibold text-gray-800" : "font-semibold text-gray-400"}>{rupees(t.amount)}</p>
      {note && <p className="text-[11px] text-gray-400">{note}</p>}
    </div>
  );
}

const fmtDate = (d, withYear = true) =>
  d ? new Date(d).toLocaleDateString("en-IN", withYear ? { day: "2-digit", month: "short", year: "numeric" } : { day: "2-digit", month: "short" }) : "—";

/* ── page ── */
export default function OnlineTransactions() {
  const { ready } = useAuthGuard();
  const { api } = useAdmin();
  const router = useRouter();
  const [rows, setRows] = useState([]); // only the page on screen
  const [counts, setCounts] = useState({ all: 0, success: 0, failed: 0, pending: 0 });
  const [received, setReceived] = useState(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [unchecked, setUnchecked] = useState(0); // older backend: orders that couldn't be read
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState(""); // the search, once typing pauses
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const requestRef = useRef(0);
  const legacyRef = useRef(null); // older backend: every online order, read once

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const loadPage = useCallback(async () => {
    const id = ++requestRef.current;
    const current = () => id === requestRef.current;
    setLoading(true);
    setLoadError("");
    try {
      if (!legacyRef.current) {
        try {
          const params = new URLSearchParams({ page: String(page), per_page: String(PER_PAGE), status: statusFilter });
          if (query) params.set("q", query);
          const res = await api("get", `/online_transactions?${params}`);
          if (!current()) return;
          const d = res.data || {};
          setRows(Array.isArray(d.transactions) ? d.transactions : []);
          setCounts({ all: 0, success: 0, failed: 0, pending: 0, ...(d.counts || {}) });
          setReceived(typeof d.received_amount === "number" ? d.received_amount : null);
          setTotal(Number(d.pagination?.total) || 0);
          const served = Number(d.pagination?.current_page);
          if (served && served !== page) setPage(served);
          setLoading(false);
          return;
        } catch (err) {
          const code = err?.response?.status;
          if (code !== 404 && code !== 405) throw err;
          // Older backend without /online_transactions: read the orders.
          const res = await api("get", "/get_orders");
          const list = Array.isArray(res.data?.orderList) ? res.data.orderList : [];
          let failedReads = 0;
          const detailed = await inBatches(list, 6, async (o) => {
            try {
              const r = await api("get", `/get_order_details/${o.id}`);
              // Keep the list's order_status (it carries the status name).
              return { ...o, ...(r.data?.order_data || {}), order_status: o.order_status };
            } catch {
              failedReads++;
              return null;
            }
          });
          legacyRef.current = detailed.filter(Boolean).map(legacyRow).filter(Boolean);
          if (!current()) return;
          setUnchecked(failedReads);
        }
      }

      const q = query.toLowerCase();
      const words = q.split(/\s+/).filter(Boolean);
      const matches = legacyRef.current.filter((t) =>
        words.every((w) => {
          const n = w.replace(/^#/, "");
          return String(t.order_id) === n ||
            (t.reference || "").toLowerCase().includes(w) ||
            (t.customer.name || "").toLowerCase().includes(w) ||
            (t.customer.email || "").toLowerCase().includes(w) ||
            (t.customer.phone || "").includes(w);
        })
      );
      const c = { all: matches.length, success: 0, failed: 0, pending: 0 };
      let rec = 0;
      matches.forEach((t) => { c[t.status]++; if (t.status === "success") rec += t.amount; });
      const inTab = statusFilter === "all" ? matches : matches.filter((t) => t.status === statusFilter);
      setCounts(c);
      setReceived(rec);
      setTotal(inTab.length);
      setRows(inTab.slice((page - 1) * PER_PAGE, page * PER_PAGE));
    } catch {
      if (!current()) return;
      setRows([]);
      setTotal(0);
      setLoadError("Couldn't load payments. Check your connection and try again.");
    }
    if (current()) setLoading(false);
  }, [api, page, query, statusFilter]);

  useEffect(() => {
    if (!ready) return;
    loadPage();
  }, [ready, loadPage]);

  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));

  if (!ready) return null;

  return (
    <AdminLayout title="Online Transactions">
      <Head><title>Online Transactions — IHW Admin</title></Head>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {[
          { label: "Total online", value: counts.all, color: "text-[#04A9FF]", bg: "bg-blue-50" },
          { label: "Successful", value: counts.success, sub: received !== null ? `${rupees(received)} received` : null, color: "text-green-600", bg: "bg-green-50" },
          { label: "Failed", value: counts.failed, color: "text-red-500", bg: "bg-red-50" },
          { label: "Pending", value: counts.pending, sub: counts.pending ? "check in Razorpay" : null, color: "text-yellow-600", bg: "bg-yellow-50" },
        ].map((s) => (
          <div key={s.label} className={`${s.bg} rounded-2xl p-4 flex items-center gap-3`}>
            <FiCreditCard size={18} className={s.color} />
            <div>
              <p className={`text-xl font-bold ${s.color}`}>{loading && !rows.length ? "…" : s.value.toLocaleString("en-IN")}</p>
              <p className="text-xs text-gray-500 font-medium">{s.label}</p>
              {s.sub && !loading && <p className="text-[11px] text-gray-500">{s.sub}</p>}
            </div>
          </div>
        ))}
      </div>

      {unchecked > 0 && (
        <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <FiAlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          <p>{unchecked} order{unchecked !== 1 ? "s" : ""} couldn&apos;t be checked, so this list may be missing some payments. Reload the page to try again.</p>
        </div>
      )}

      {/* Search */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
        <div className="relative flex-1">
          <FiSearch size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order ID, transaction ID or customer..."
            className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-gray-200 text-sm outline-none focus:border-[#04A9FF] bg-white shadow-sm"
          />
        </div>
        <div className="text-sm text-gray-400 font-medium whitespace-nowrap">
          {loading && !rows.length ? "Loading…" : loadError ? "" : `${total.toLocaleString("en-IN")} transaction${total !== 1 ? "s" : ""}`}
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 overflow-x-auto mb-5 bg-white rounded-xl border border-gray-100 shadow-sm p-1">
        {TABS.map((s) => (
          <button key={s.key} onClick={() => { setStatusFilter(s.key); setPage(1); }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              statusFilter === s.key ? "bg-[#04A9FF] text-white shadow-sm" : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
            }`}>
            {s.label}
            <span className={`text-xs rounded-full px-1.5 py-0.5 font-bold ${statusFilter === s.key ? "bg-white/20 text-white" : "bg-gray-100 text-gray-500"}`}>
              {(counts[s.key] || 0).toLocaleString("en-IN")}
            </span>
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading && !rows.length ? (
          <div className="p-5 space-y-3">
            {[...Array(8)].map((_, i) => <div key={i} className="h-12 bg-gray-50 rounded-xl animate-pulse" />)}
          </div>
        ) : loadError ? (
          <div className="py-20 text-center text-sm">
            <p className="text-red-600">{loadError}</p>
            <button onClick={loadPage} className="mt-3 text-xs font-semibold px-3 py-1.5 rounded-lg bg-[#04A9FF]/10 text-[#04A9FF] hover:bg-[#04A9FF]/20">
              Try again
            </button>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-20 text-center text-gray-400 text-sm">
            {query ? `No payments match "${query}"` : "No online payments found"}
          </div>
        ) : (
          <div className={`transition-opacity ${loading ? "opacity-50 pointer-events-none" : ""}`} aria-busy={loading}>
            {/* Desktop table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide font-semibold">
                    <th className="px-5 py-3.5 text-left">Order</th>
                    <th className="px-5 py-3.5 text-left">Transaction ID</th>
                    <th className="px-5 py-3.5 text-left">Customer</th>
                    <th className="px-5 py-3.5 text-left">Method</th>
                    <th className="px-5 py-3.5 text-right">Amount</th>
                    <th className="px-5 py-3.5 text-left">Status</th>
                    <th className="px-5 py-3.5 text-left">Date</th>
                    <th className="px-5 py-3.5 text-left">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {rows.map((t) => (
                    <tr key={t.order_id} className="hover:bg-gray-50/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <p className="font-mono font-bold text-gray-700">#{t.order_id}</p>
                        {t.order_status && <p className="text-[11px] text-gray-400">{t.order_status}</p>}
                      </td>
                      <td className="px-5 py-3.5">
                        {t.reference ? (
                          <span className="font-mono text-xs bg-gray-50 text-gray-700 px-2 py-1 rounded-lg border border-gray-100 select-all">
                            {t.reference}
                          </span>
                        ) : (
                          <span className="text-gray-300 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-gray-800">{t.customer?.name || "—"}</p>
                        <p className="text-xs text-gray-400">{t.customer?.email || t.customer?.phone || ""}</p>
                      </td>
                      <td className="px-5 py-3.5"><MethodBadge method={t.method} /></td>
                      <td className="px-5 py-3.5"><Amount t={t} /></td>
                      <td className="px-5 py-3.5"><PayStatusBadge status={t.status} /></td>
                      <td className="px-5 py-3.5 text-gray-400 text-xs">{fmtDate(t.date)}</td>
                      <td className="px-5 py-3.5">
                        <button onClick={() => router.push(`/orders/${t.order_id}`)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#04A9FF]/10 text-[#04A9FF] text-xs font-semibold hover:bg-[#04A9FF]/20 transition-colors">
                          <FiEye size={13} /> View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="lg:hidden divide-y divide-gray-50">
              {rows.map((t) => (
                <div key={t.order_id} className="px-4 py-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono font-bold text-gray-700 text-sm">
                      #{t.order_id}
                      {t.order_status && <span className="ml-2 font-sans font-normal text-[11px] text-gray-400">{t.order_status}</span>}
                    </span>
                    <PayStatusBadge status={t.status} />
                  </div>
                  <div className="flex items-center gap-2 mb-1.5">
                    <MethodBadge method={t.method} />
                  </div>
                  {t.reference && (
                    <div className="mb-2">
                      <p className="text-xs text-gray-400 mb-0.5 font-medium">Transaction ID</p>
                      <p className="font-mono text-xs bg-gray-50 text-gray-700 px-2 py-1.5 rounded-lg border border-gray-100 break-all select-all">
                        {t.reference}
                      </p>
                    </div>
                  )}
                  <p className="text-sm font-medium text-gray-800 truncate">{t.customer?.name || "—"}</p>
                  {(t.customer?.email || t.customer?.phone) && (
                    <p className="text-xs text-gray-400 truncate">{t.customer.email || t.customer.phone}</p>
                  )}
                  <div className="flex items-center justify-between mt-2.5">
                    <Amount t={t} align="left" />
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-400">{fmtDate(t.date, false)}</span>
                      <button onClick={() => router.push(`/orders/${t.order_id}`)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#04A9FF]/10 text-[#04A9FF] text-xs font-semibold">
                        <FiEye size={12} /> View
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <p className="text-xs text-gray-400">Page {page} of {totalPages} — {total.toLocaleString("en-IN")} transactions</p>
          <div className="flex items-center gap-2">
            <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
              className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 disabled:opacity-40 transition-colors">
              <FiChevronLeft size={15} />
            </button>
            <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="w-8 h-8 rounded-lg border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-gray-50 disabled:opacity-40 transition-colors">
              <FiChevronRight size={15} />
            </button>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
