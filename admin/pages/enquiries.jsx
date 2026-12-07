import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import {
  FiAlertCircle, FiCheckCircle, FiChevronLeft, FiChevronRight, FiExternalLink, FiInbox, FiMail,
  FiMessageCircle, FiPhone, FiRefreshCw, FiSearch, FiShoppingCart, FiX,
} from "react-icons/fi";

// Website enquiries: the Contact us form, and carts below the minimum order
// value that the customer sent as an enquiry instead (backend EnquiryController).

const STATUSES = [
  { id: "new", label: "New", chip: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
  { id: "contacted", label: "Contacted", chip: "bg-sky-50 text-sky-700 ring-sky-200", dot: "bg-sky-500" },
  { id: "converted", label: "Converted", chip: "bg-violet-50 text-violet-700 ring-violet-200", dot: "bg-violet-500" },
  { id: "closed", label: "Closed", chip: "bg-gray-100 text-gray-600 ring-gray-200", dot: "bg-gray-400" },
];
const statusInfo = (id) => STATUSES.find((s) => s.id === id) || STATUSES[0];

const VIEWS = [
  { id: "open", label: "To handle" },
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "converted", label: "Converted" },
  { id: "closed", label: "Closed" },
  { id: "all", label: "All" },
];

const SOURCES = { contact_form: "Contact form", cart: "Cart enquiry" };

const inr = (n) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n) || 0);

function when(iso) {
  if (!iso) return { rel: "", abs: "" };
  const d = new Date(iso);
  const abs = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  }).format(d);
  const mins = Math.round((Date.now() - d.getTime()) / 60000);
  let rel = "";
  if (mins < 1) rel = "Just now";
  else if (mins < 60) rel = `${mins} min ago`;
  else if (mins < 24 * 60) rel = `${Math.round(mins / 60)} h ago`;
  else if (mins < 48 * 60) rel = "Yesterday";
  else rel = `${Math.round(mins / (24 * 60))} days ago`;
  return { rel, abs };
}

function whatsappText(e) {
  if (e.source === "cart") {
    return `Hi ${e.name}, this is Indian Hair World. Thank you for your enquiry about ${
      (e.cart_items || []).map((i) => i.name).slice(0, 2).join(", ") || "our products"}. How can we help you?`;
  }
  return `Hi ${e.name}, this is Indian Hair World. Thank you for contacting us. How can we help you?`;
}

function StatusSelect({ value, onChange, disabled }) {
  const s = statusInfo(value);
  return (
    <div className="relative inline-flex items-center">
      <span className={`absolute left-2.5 w-1.5 h-1.5 rounded-full pointer-events-none ${s.dot}`} />
      <select value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} aria-label="Enquiry status"
        className={`appearance-none pl-6 pr-7 py-1.5 rounded-lg text-xs font-semibold ring-1 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#04A9FF] disabled:opacity-60 ${s.chip}`}>
        {STATUSES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <FiChevronRight className="absolute right-2 rotate-90 pointer-events-none opacity-60" size={12} />
    </div>
  );
}

function SourceChip({ e }) {
  if (e.source === "cart") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 text-amber-800 ring-1 ring-amber-200 text-[11px] font-semibold">
        <FiShoppingCart size={11} /> Cart {e.cart_total != null ? inr(e.cart_total) : ""}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 ring-1 ring-slate-200 text-[11px] font-semibold">
      <FiMail size={11} /> Contact form
    </span>
  );
}

function ContactButtons({ e }) {
  const btn = "w-8 h-8 inline-flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:border-emerald-400 hover:text-emerald-600 transition-colors";
  return (
    <div className="flex items-center gap-1.5">
      <a href={`tel:+91${e.phone}`} title={`Call ${e.name}`} className={btn}><FiPhone size={14} /></a>
      <a href={`https://wa.me/91${e.phone}?text=${encodeURIComponent(whatsappText(e))}`} target="_blank" rel="noopener noreferrer"
        title="WhatsApp (message ready to send)" className={btn}><FiMessageCircle size={14} /></a>
      {e.email && <a href={`mailto:${e.email}`} title={`Email ${e.email}`} className={btn}><FiMail size={14} /></a>}
    </div>
  );
}

function CartItems({ items, canProducts }) {
  if (!items?.length) return null;
  return (
    <ul className="divide-y divide-gray-100 rounded-xl border border-gray-100">
      {items.map((i, idx) => (
        <li key={idx} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
          <span className="min-w-0 truncate text-gray-800">
            <b className="text-gray-500 font-semibold">{i.quantity} ×</b>{" "}
            {canProducts && i.product_id
              ? <Link href={`/products/${i.product_id}`} className="hover:text-[#04A9FF] hover:underline">{i.name}</Link>
              : i.name}
          </span>
          {i.price != null && <span className="text-gray-500 whitespace-nowrap">{inr(i.price * i.quantity)}</span>}
        </li>
      ))}
    </ul>
  );
}

function DetailDialog({ enquiry, onClose, onSave, saving, canProducts }) {
  const [status, setStatus] = useState(enquiry.status);
  const [note, setNote] = useState(enquiry.staff_note || "");
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (ev) => ev.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const t = when(enquiry.created_at);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between px-6 pt-5 pb-3 border-b border-gray-100">
          <div className="min-w-0">
            <div className="flex items-center gap-2"><SourceChip e={enquiry} /><span className="text-xs text-gray-400" title={t.abs}>{t.rel} · {t.abs}</span></div>
            <h2 className="text-gray-900 font-bold text-lg leading-tight mt-1.5">{enquiry.name}</h2>
            <p className="text-gray-500 text-sm">+91 {enquiry.phone}{enquiry.email ? ` · ${enquiry.email}` : ""}</p>
          </div>
          <button onClick={onClose} className="w-9 h-9 -mr-2 inline-flex items-center justify-center rounded-xl text-gray-400 hover:bg-gray-100" aria-label="Close">
            <FiX size={18} />
          </button>
        </div>
        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          <div className="flex flex-wrap items-center gap-2">
            <ContactButtons e={enquiry} />
            {enquiry.customer_id && (
              <Link href={`/customer-view/${enquiry.customer_id}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-600 hover:border-[#04A9FF] hover:text-[#04A9FF]">
                <FiExternalLink size={12} /> Open their lead
              </Link>
            )}
          </div>
          {enquiry.message && (
            <div className="rounded-xl bg-amber-50 text-amber-950 text-sm px-4 py-3 whitespace-pre-line break-words">
              <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700 mb-0.5">Message</p>
              {enquiry.message}
            </div>
          )}
          {enquiry.source === "cart" && (
            <div>
              <p className="text-xs font-semibold text-gray-600 mb-1.5">
                Their cart{enquiry.cart_total != null && <> · <b className="text-gray-900">{inr(enquiry.cart_total)}</b></>}
                <span className="font-normal text-gray-400"> (below the minimum order, so they sent an enquiry)</span>
              </p>
              <CartItems items={enquiry.cart_items} canProducts={canProducts} />
            </div>
          )}
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Status</span>
            <select ref={ref} value={status} onChange={(ev) => setStatus(ev.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-gray-600">Team note <span className="font-normal text-gray-400">(only staff see this)</span></span>
            <textarea value={note} onChange={(ev) => setNote(ev.target.value)} rows={3} maxLength={2000}
              placeholder="e.g. Called, will visit Salt Lake on Saturday"
              className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]" />
          </label>
          {enquiry.page_url && <p className="text-xs text-gray-400">Sent from {enquiry.page_url}</p>}
        </div>
        <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-100">
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-600 hover:bg-gray-100">Cancel</button>
          <button disabled={saving} onClick={() => onSave({ status, staff_note: note })}
            className="px-4 py-2 rounded-xl bg-[#04A9FF] text-white text-sm font-semibold disabled:opacity-60">
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Enquiries() {
  const { ready } = useAuthGuard();
  const { api, can, setNewEnquiriesCount } = useAdmin();
  const [view, setView] = useState("open");
  const [source, setSource] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ enquiries: [], pagination: null, counts: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [openId, setOpenId] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const params = useMemo(() => {
    const p = new URLSearchParams({ status: view, page: String(page), per_page: "25" });
    if (source) p.set("source", source);
    if (query) p.set("q", query);
    return p;
  }, [view, source, query, page]);

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setLoading(true);
    try {
      const res = await api("get", `/enquiries?${params.toString()}`);
      setData({
        enquiries: res.data?.enquiries || [],
        pagination: res.data?.pagination || null,
        counts: res.data?.counts || null,
      });
      if (typeof res.data?.counts?.new === "number") setNewEnquiriesCount?.(res.data.counts.new);
      setError("");
    } catch (e) {
      const s = e?.response?.status;
      setError(s === 403 ? "Your role can't see enquiries."
        : s === 404 || s === 500 ? "Enquiries aren't set up on the server yet. Upload the new backend files and run the enquiries SQL."
        : "Couldn't load enquiries. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [api, params, setNewEnquiriesCount]);

  useEffect(() => { if (ready) load(); }, [ready, load]);

  // New enquiries appear without reloading the page.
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

  const update = async (e, changes) => {
    setSavingId(e.id);
    try {
      const res = await api("post", `/enquiries/${e.id}`, changes);
      const saved = res.data?.enquiry;
      setData((d) => ({
        ...d,
        enquiries: d.enquiries.map((x) => (x.id === e.id ? { ...x, ...saved } : x)),
        counts: res.data?.counts || d.counts,
      }));
      if (typeof res.data?.counts?.new === "number") setNewEnquiriesCount?.(res.data.counts.new);
      setToast({ ok: true, text: `${e.name}: saved` });
      return true;
    } catch (err) {
      setToast({ ok: false, text: err?.response?.data?.message || "Couldn't save. Try again." });
      return false;
    } finally {
      setSavingId(null);
    }
  };

  if (!ready) return null;

  const counts = data.counts || {};
  const list = data.enquiries;
  const pg = data.pagination;
  const opened = list.find((x) => x.id === openId);
  const canProducts = can("products");

  return (
    <AdminLayout title="Enquiries">
      <Head><title>Enquiries - IHW Admin</title></Head>

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
        <div>
          <h2 className="text-gray-900 text-xl font-bold">Enquiries</h2>
          <p className="text-gray-500 text-sm mt-0.5">
            From the website&apos;s Contact us form, and from customers whose cart was below the minimum order.
          </p>
        </div>
        <button onClick={() => load()} title="Refresh"
          className="self-start sm:self-auto inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-600 hover:border-[#04A9FF] hover:text-[#04A9FF]">
          <FiRefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <div className="p-4 border-b border-gray-100 flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap p-1 bg-gray-100 rounded-xl">
            {VIEWS.map((v) => {
              const n = counts[v.id];
              return (
                <button key={v.id} onClick={() => { setView(v.id); setPage(1); }}
                  className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${view === v.id ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-800"}`}>
                  {v.label}
                  {typeof n === "number" && n > 0 && (
                    <span className={`ml-1.5 text-[11px] ${v.id === "new" ? "text-emerald-600" : "text-gray-400"}`}>{n}</span>
                  )}
                </button>
              );
            })}
          </div>
          <select value={source} onChange={(ev) => { setSource(ev.target.value); setPage(1); }}
            className="rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#04A9FF]">
            <option value="">Contact form + cart</option>
            <option value="contact_form">Contact form only</option>
            <option value="cart">Cart enquiries only</option>
          </select>
          <div className="relative flex-1 min-w-[200px]">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
            <input value={search} onChange={(ev) => setSearch(ev.target.value)} placeholder="Search name, phone, email or message"
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]" />
          </div>
        </div>

        {error ? (
          <div className="py-16 px-6 text-center">
            <FiAlertCircle className="mx-auto text-rose-400" size={28} />
            <p className="text-gray-700 font-semibold mt-3 max-w-md mx-auto">{error}</p>
            <button onClick={() => load()} className="mt-4 px-4 py-2 rounded-xl bg-[#04A9FF] text-white text-sm font-semibold">Try again</button>
          </div>
        ) : loading ? (
          <div className="p-4 space-y-2">
            {[...Array(5)].map((_, i) => <div key={i} className="h-16 bg-gray-50 rounded-xl animate-pulse" />)}
          </div>
        ) : list.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <FiInbox className="mx-auto text-gray-300" size={32} />
            <p className="text-gray-700 font-semibold mt-3">
              {query || source ? "No enquiries match these filters" : view === "open" ? "Nothing to handle right now" : "No enquiries here"}
            </p>
            <p className="text-gray-400 text-sm mt-1">New enquiries from the website appear here within a minute.</p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {list.map((e) => {
              const t = when(e.created_at);
              const items = e.cart_items || [];
              return (
                <li key={e.id} className={`px-4 py-3.5 flex flex-col lg:flex-row lg:items-center gap-3 ${e.status === "new" ? "bg-emerald-50/40" : ""}`}>
                  <button onClick={() => setOpenId(e.id)} className="flex-1 min-w-0 text-left group">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-gray-900 group-hover:text-[#04A9FF]">{e.name}</span>
                      <span className="text-gray-500 text-sm">+91 {e.phone}</span>
                      <SourceChip e={e} />
                      <span className="text-xs text-gray-400" title={t.abs}>{t.rel}</span>
                    </div>
                    {e.message && <p className="text-sm text-gray-600 mt-1 line-clamp-2 break-words">{e.message}</p>}
                    {items.length > 0 && (
                      <p className="text-xs text-gray-500 mt-1 truncate">
                        {items.map((i) => `${i.quantity} × ${i.name}`).join(" · ")}
                      </p>
                    )}
                    {e.staff_note && <p className="text-xs text-sky-700 mt-1 truncate">Note: {e.staff_note}</p>}
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <ContactButtons e={e} />
                    <StatusSelect value={e.status} disabled={savingId === e.id} onChange={(s) => update(e, { status: s })} />
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {pg && pg.last_page > 1 && !error && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-sm text-gray-500">
            <span>Page {pg.current_page} of {pg.last_page} · {pg.total} enquiries</span>
            <div className="flex gap-1.5">
              <button disabled={pg.current_page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Previous page"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-gray-200 disabled:opacity-40"><FiChevronLeft /></button>
              <button disabled={pg.current_page >= pg.last_page} onClick={() => setPage((p) => p + 1)} aria-label="Next page"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-gray-200 disabled:opacity-40"><FiChevronRight /></button>
            </div>
          </div>
        )}
      </div>

      {opened && (
        <DetailDialog enquiry={opened} canProducts={canProducts} saving={savingId === opened.id}
          onClose={() => setOpenId(null)}
          onSave={async (changes) => { if (await update(opened, changes)) setOpenId(null); }} />
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-[60] flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold text-white ${toast.ok ? "bg-emerald-600" : "bg-rose-600"}`}>
          {toast.ok ? <FiCheckCircle /> : <FiAlertCircle />} {toast.text}
        </div>
      )}
    </AdminLayout>
  );
}
