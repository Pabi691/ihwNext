import { useCallback, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import { menuFor } from "@/components/permissions";
import { statusInfo } from "@/components/mobileApp";
import {
  FiUsers, FiCalendar, FiShoppingBag, FiBox, FiRotateCcw, FiStar, FiAlertTriangle, FiBarChart2,
  FiPhone, FiTrendingUp, FiZap, FiCloudSnow, FiCheckCircle, FiRefreshCw, FiChevronRight, FiInbox,
} from "react-icons/fi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const ORDER_TONES = {
  "New Order": "bg-amber-50 text-amber-700",
  Processing: "bg-blue-50 text-blue-700",
  "Ready For Ship": "bg-indigo-50 text-indigo-700",
  Shipped: "bg-purple-50 text-purple-700",
  "Out for Delivery": "bg-purple-50 text-purple-700",
  Delivered: "bg-green-50 text-green-700",
  Completed: "bg-green-50 text-green-700",
};
const orderTone = (s) => ORDER_TONES[s]
  || (/cancel|fail/i.test(s) ? "bg-red-50 text-red-700" : /return|refund/i.test(s) ? "bg-orange-50 text-orange-700" : "bg-gray-100 text-gray-600");

function greeting() {
  const h = Number(new Date().toLocaleString("en-US", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** The "needs attention" tiles this role can see, built from the server's blocks. */
function attentionTiles(d) {
  const t = [];
  if (d.sales) {
    t.push({ key: "leads", label: "New leads", hint: "not opened yet", value: d.sales.new_leads, href: "/customers", icon: FiUsers });
    t.push({ key: "enquiries", label: "Enquiries", hint: "new from the website", value: d.sales.new_enquiries, href: "/enquiries", icon: FiInbox });
    t.push({ key: "appts", label: "Appointments", hint: "to confirm", value: d.sales.appointments_to_confirm, href: "/appointments", icon: FiCalendar });
  }
  if (d.orders) {
    t.push({ key: "new", label: "New orders", hint: "just placed", value: d.orders.new, href: "/orders", icon: FiShoppingBag });
    t.push({ key: "dispatch", label: "To dispatch", hint: "assign a courier", value: d.orders.to_dispatch, href: "/process-orders", icon: FiBox });
    t.push({ key: "returns", label: "Returns", hint: "requested", value: d.orders.return_requests, href: "/return-orders", icon: FiRotateCcw });
  }
  if (d.seo) {
    t.push({ key: "reviews", label: "Reviews", hint: "to approve", value: d.seo.reviews_to_approve, href: "/reviews", icon: FiStar });
  }
  if (d.products) {
    t.push({ key: "oos", label: "Out of stock", hint: "products", value: d.products.out_of_stock, href: "/stock", icon: FiAlertTriangle, tone: "rose" });
    t.push({ key: "low", label: "Low stock", hint: "5 or fewer left", value: d.products.low_stock, href: "/stock", icon: FiBarChart2 });
  }
  return t;
}

function Tile({ tile }) {
  const Icon = tile.icon;
  const busy = typeof tile.value === "number" && tile.value > 0;
  const tone = tile.tone === "rose" ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-600";
  return (
    <Link href={tile.href}
      className="group bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3.5 hover:shadow-md hover:border-[#04A9FF]/30 transition">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${busy ? tone : "bg-gray-50 text-gray-400"}`}>
        <Icon size={18} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-2xl font-bold text-gray-900 leading-none">{tile.value ?? "–"}</p>
        <p className="text-xs text-gray-500 mt-1 truncate"><b className="font-semibold text-gray-700">{tile.label}</b> {tile.hint}</p>
      </div>
      <FiChevronRight className="text-gray-300 group-hover:text-[#04A9FF] flex-shrink-0" />
    </Link>
  );
}

function Card({ title, icon: Icon, action, children, className = "" }) {
  return (
    <section className={`bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden ${className}`}>
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100">
        <h2 className="flex items-center gap-2 text-gray-800 font-bold text-sm"><Icon size={16} className="text-[#04A9FF]" />{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function TodayVisits({ visits }) {
  return (
    <Card title="Today's visits" icon={FiCalendar}
      action={<Link href="/appointments" className="text-[#04A9FF] text-xs font-semibold hover:underline">All appointments →</Link>}>
      {!visits || visits.length === 0 ? (
        <p className="px-5 py-6 text-gray-400 text-sm">No app bookings for today.</p>
      ) : (
        <ul className="divide-y divide-gray-50">
          {visits.map((a) => {
            const s = statusInfo(a.status);
            return (
              <li key={a.id} className="px-5 py-3 flex items-center gap-3">
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${s.dot}`} title={s.label} />
                <div className="min-w-0 flex-1">
                  <p className="text-gray-800 text-sm font-semibold truncate">{a.customer_name}</p>
                  <p className="text-gray-500 text-xs truncate">{a.service_name} · {a.branch_name}</p>
                </div>
                <a href={`tel:+91${a.phone}`} title={`Call ${a.customer_name}`}
                  className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:text-emerald-600 hover:border-emerald-400">
                  <FiPhone size={14} />
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

function SalesSummary({ finance }) {
  const rows = [["Today", finance?.today], ["This month", finance?.this_month]];
  return (
    <Card title="Website sales" icon={FiTrendingUp}
      action={<Link href="/online-transactions" className="text-[#04A9FF] text-xs font-semibold hover:underline">Payments →</Link>}>
      <div className="grid grid-cols-2 divide-x divide-gray-100">
        {rows.map(([label, v]) => (
          <div key={label} className="px-5 py-4">
            <p className="text-xs font-semibold text-gray-500">{label}</p>
            <p className="text-xl font-bold text-gray-900 mt-1">{v ? inr(v.amount) : "–"}</p>
            <p className="text-xs text-gray-400">{v ? `${v.count} order${v.count === 1 ? "" : "s"}` : ""}</p>
          </div>
        ))}
      </div>
      <p className="px-5 pb-3 text-[11px] text-gray-400">Excludes cancelled, failed and refunded orders.</p>
    </Card>
  );
}

function ThemeStatus({ design }) {
  return (
    <Card title="Website look" icon={FiZap}
      action={<Link href="/website-theme" className="text-[#04A9FF] text-xs font-semibold hover:underline">Website theme →</Link>}>
      <div className="px-5 py-4 space-y-3 text-sm">
        <p className="flex items-center gap-2">
          <FiZap className={design?.festival_theme ? "text-amber-500" : "text-gray-300"} />
          {design?.festival_theme ? <>Festival theme <b>{design.festival_theme}</b> is live</> : <span className="text-gray-500">No festival theme is on</span>}
        </p>
        <p className="flex items-center gap-2">
          <FiCloudSnow className={design?.christmas ? "text-sky-500" : "text-gray-300"} />
          {design?.christmas ? "Christmas effects are on" : <span className="text-gray-500">Christmas effects are off</span>}
        </p>
      </div>
    </Card>
  );
}

function RecentOrders({ orders }) {
  return (
    <Card title="Recent orders" icon={FiShoppingBag}
      action={<Link href="/orders" className="text-[#04A9FF] text-xs font-semibold hover:underline">All orders →</Link>}>
      {!orders || orders.length === 0 ? (
        <p className="px-5 py-6 text-gray-400 text-sm">No orders yet.</p>
      ) : (
        <ul className="divide-y divide-gray-50">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="px-5 py-3 flex items-center gap-3 hover:bg-gray-50/70">
                <span className="font-mono font-bold text-gray-700 text-sm w-16 flex-shrink-0">#{o.id}</span>
                <span className="flex-1 min-w-0 text-sm text-gray-700 truncate">{o.customer}</span>
                <span className={`hidden sm:inline-flex px-2 py-0.5 rounded-md text-[11px] font-semibold ${orderTone(o.status)}`}>{o.status}</span>
                <span className="text-sm font-semibold text-gray-800 w-20 text-right">{inr(o.amount)}</span>
                <span className="hidden md:block text-xs text-gray-400 w-24 text-right">
                  {o.created_at ? new Date(o.created_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "-"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Shortcuts({ menu }) {
  return (
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
      {menu.map((s) => {
        const SIcon = s.icon;
        return (
          <div key={s.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-gray-400 mb-2"><SIcon size={12} />{s.label}</p>
            <div className="flex flex-wrap gap-1.5">
              {s.items.map((i) => (
                <Link key={i.href} href={i.href}
                  className="px-2.5 py-1.5 rounded-lg bg-gray-50 text-xs font-medium text-gray-700 hover:bg-sky-50 hover:text-[#0070CC]">
                  {i.label}
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Dashboard() {
  const { ready } = useAuthGuard();
  const { api, adminUser, role, roleLabel } = useAdmin();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const menu = useMemo(() => menuFor(role), [role]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await api("get", "/crm_dashboard");
      setData(res.data);
    } catch {
      setError("Couldn't load today's figures.");
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => { if (ready) load(); }, [ready, load]);

  if (!ready) return null;

  const tiles = data ? attentionTiles(data) : [];
  const allClear = tiles.length > 0 && tiles.every((t) => !t.value);
  const firstName = (adminUser?.name || "").split(" ")[0];
  const today = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

  return (
    <AdminLayout title="Dashboard">
      <Head><title>Dashboard — IHW Admin</title></Head>

      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h2 className="text-gray-900 text-xl font-bold">{greeting()}{firstName ? `, ${firstName}` : ""}</h2>
          <p className="text-gray-500 text-sm">{today} · {roleLabel}</p>
        </div>
        <button onClick={load} disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-white border border-gray-200 hover:border-gray-300 disabled:opacity-50">
          <FiRefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 bg-rose-50 border border-rose-100 text-rose-700 text-sm rounded-xl px-4 py-3 mb-5">
          {error}
          <button onClick={load} className="font-semibold underline">Try again</button>
        </div>
      )}

      {/* Needs attention */}
      {(loading && !data) ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
          {[...Array(4)].map((_, i) => <div key={i} className="h-[76px] bg-white rounded-2xl border border-gray-100 animate-pulse" />)}
        </div>
      ) : tiles.length > 0 && (
        <section className="mb-6" aria-labelledby="attention">
          <h3 id="attention" className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gray-400 mb-2.5">
            Needs attention
            {allClear && <span className="inline-flex items-center gap-1 normal-case tracking-normal font-semibold text-emerald-600"><FiCheckCircle size={12} /> All clear</span>}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            {tiles.map((t) => <Tile key={t.key} tile={t} />)}
          </div>
        </section>
      )}

      {/* Today */}
      {data && (data.sales || data.finance || data.design) && (
        <div className="grid lg:grid-cols-2 gap-4 mb-6">
          {data.sales && <TodayVisits visits={data.sales.visits_today} />}
          {data.finance && <SalesSummary finance={data.finance} />}
          {data.design && <ThemeStatus design={data.design} />}
        </div>
      )}

      {data?.recent_orders && <div className="mb-6"><RecentOrders orders={data.recent_orders} /></div>}

      {/* Shortcuts */}
      <section aria-labelledby="shortcuts">
        <h3 id="shortcuts" className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2.5">Your sections</h3>
        <Shortcuts menu={menu} />
      </section>
    </AdminLayout>
  );
}
