import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { useAdmin } from "./AdminContext";
import { DASHBOARD, SECTIONS, menuFor, canOpen } from "./permissions";
import { FiMenu, FiLogOut, FiX, FiChevronDown, FiLock } from "react-icons/fi";

const COLLAPSED_KEY = "ihw:nav-collapsed";

const isItemActive = (pathname, item) =>
  item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");

/** The section and item the current page belongs to (for the header trail). */
function locate(pathname) {
  for (const s of SECTIONS) {
    const item = s.items.find((i) => isItemActive(pathname, i))
      || s.items.find((i) => pathname.startsWith(i.href.replace(/s$/, "")) && i.href !== "/");
    if (item) return { section: s, item };
  }
  return null;
}

function Badge({ value, tone, active, title }) {
  if (!value) return null;
  return (
    <span title={title}
      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${active ? "bg-white text-[#0070cc]" : tone}`}>
      {value > 99 ? "99+" : value}
    </span>
  );
}

// Top-level row (Dashboard). Section headings use the same look, so the two
// levels read as "menu" and "pages inside it".
const TOP_ROW = "group w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13.5px] font-semibold transition-colors";

function TopLink({ item, active, onNavigate }) {
  const Icon = item.icon;
  return (
    <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
      className={`${TOP_ROW} ${active ? "bg-[#04A9FF] text-white shadow-sm shadow-[#04A9FF]/20" : "text-slate-200 hover:bg-slate-800/70 hover:text-white"}`}>
      <Icon size={16} className={active ? "text-white" : "text-slate-400 group-hover:text-white"} />
      <span className="flex-1 truncate">{item.label}</span>
    </Link>
  );
}

// A page inside a section: indented on the section's guide line, no icon.
function SubLink({ item, active, onNavigate, badge }) {
  return (
    <Link href={item.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
      className={`relative ml-2 flex items-center gap-2 pl-3 pr-2.5 py-[7px] rounded-md text-[13px] transition-colors
        ${active ? "bg-[#04A9FF]/15 text-white font-semibold" : "text-slate-400 hover:bg-slate-800/60 hover:text-white"}`}>
      {/* covers the guide line next to the current page */}
      <span aria-hidden className={`absolute -left-[9px] top-1 bottom-1 w-[2px] rounded-full ${active ? "bg-[#04A9FF]" : "bg-transparent"}`} />
      <span className="flex-1 truncate">{item.label}</span>
      {badge}
    </Link>
  );
}

function NoAccess({ roleLabel }) {
  return (
    <div className="max-w-md mx-auto mt-20 text-center">
      <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
        <FiLock size={20} />
      </div>
      <h2 className="mt-4 text-gray-900 font-bold text-lg">This page isn&apos;t part of your role</h2>
      <p className="mt-1.5 text-sm text-gray-500">
        You&apos;re signed in as <b>{roleLabel}</b>. If you need it for your work, ask a Super Admin to change your role in
        Users &amp; roles.
      </p>
      <Link href="/" className="inline-block mt-5 px-4 py-2 rounded-xl bg-[#04A9FF] text-white text-sm font-semibold">
        Back to dashboard
      </Link>
    </div>
  );
}

export default function AdminLayout({ children, title = "Dashboard" }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState([]);
  const router = useRouter();
  const { adminUser, role, roleLabel, logout, newLeadsCount, newAppointmentsCount, newEnquiriesCount } = useAdmin();
  const pathname = router.pathname;

  const menu = useMemo(() => menuFor(role), [role]);
  const here = useMemo(() => locate(pathname), [pathname]);
  // Menu pages use their menu name in the header (some pages still call
  // themselves by older names); other pages (order details...) keep theirs.
  const heading = here && here.item.href === pathname ? here.item.label : title;
  const allowed = !adminUser || canOpen(role, pathname);

  useEffect(() => {
    try { setCollapsed(JSON.parse(localStorage.getItem(COLLAPSED_KEY) || "[]")); } catch {}
  }, []);

  const toggleSection = (id) => {
    setCollapsed((c) => {
      const next = c.includes(id) ? c.filter((x) => x !== id) : [...c, id];
      try { localStorage.setItem(COLLAPSED_KEY, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const avatar = adminUser?.name?.[0]?.toUpperCase() || "A";
  const handleLogout = () => { logout(); router.replace("/login"); };
  const close = () => setOpen(false);

  const badgeFor = (item, active) => {
    if (item.badge === "leads") {
      return <Badge value={newLeadsCount} tone="bg-blue-500 text-white" active={active} title="New leads not opened yet" />;
    }
    if (item.badge === "appointments") {
      return <Badge value={newAppointmentsCount} tone="bg-amber-400 text-slate-900" active={active} title="New requests to confirm" />;
    }
    if (item.badge === "enquiries") {
      return <Badge value={newEnquiriesCount} tone="bg-emerald-500 text-white" active={active} title="New enquiries from the website" />;
    }
    return null;
  };
  const needsAttention = (section) => section.items.some((i) =>
    (i.badge === "leads" && newLeadsCount) || (i.badge === "appointments" && newAppointmentsCount)
    || (i.badge === "enquiries" && newEnquiriesCount));

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {open && <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={close} />}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 flex flex-col bg-slate-950 border-r border-slate-800
        transition-transform duration-300 lg:static lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <Link href="/" onClick={close} className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#04A9FF] to-[#0070cc] flex items-center justify-center shadow-lg shadow-[#04A9FF]/30">
              <span className="text-white text-xs font-black tracking-tight">IHW</span>
            </div>
            <div>
              <p className="text-white text-sm font-bold leading-none">IndianHairWorld</p>
              <p className="text-slate-500 text-[11px] mt-0.5">CRM</p>
            </div>
          </Link>
          <button onClick={close} className="lg:hidden text-slate-500 hover:text-white" aria-label="Close menu">
            <FiX size={18} />
          </button>
        </div>

        <nav className="flex-1 px-3 py-3 overflow-y-auto [scrollbar-width:thin]" aria-label="Main">
          <TopLink item={DASHBOARD} active={pathname === "/"} onNavigate={close} />

          {menu.map((section) => {
            const hasActive = section.items.some((i) => isItemActive(pathname, i));
            const isOpen = hasActive || !collapsed.includes(section.id);
            const SIcon = section.icon;
            return (
              <div key={section.id} className="mt-1">
                <button type="button" onClick={() => toggleSection(section.id)} aria-expanded={isOpen}
                  className={`${TOP_ROW} ${hasActive ? "text-white" : "text-slate-200 hover:bg-slate-800/70 hover:text-white"}`}>
                  <SIcon size={16} className={hasActive ? "text-[#04A9FF]" : "text-slate-400 group-hover:text-white"} />
                  <span className="flex-1 text-left truncate">{section.label}</span>
                  {!isOpen && needsAttention(section) && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400" title="Needs attention" />
                  )}
                  <FiChevronDown size={14} className={`text-slate-500 transition-transform ${isOpen ? "" : "-rotate-90"}`} />
                </button>
                {isOpen && (
                  // ml-5 puts the guide line under the centre of the section icon.
                  <div className="ml-5 mt-0.5 mb-2 border-l border-slate-700/70 space-y-0.5">
                    {section.items.map((item) => {
                      const active = isItemActive(pathname, item);
                      return <SubLink key={item.href} item={item} active={active} onNavigate={close} badge={badgeFor(item, active)} />;
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="px-3 py-3 border-t border-slate-800">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#04A9FF] to-[#0070cc] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {avatar}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white text-xs font-semibold truncate">{adminUser?.name || "Admin"}</p>
              <p className="text-slate-500 text-[10px] mt-0.5 truncate">{roleLabel}</p>
            </div>
          </div>
          <button onClick={handleLogout}
            className="flex items-center gap-2.5 w-full px-3 py-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg text-sm font-medium transition-colors">
            <FiLogOut size={15} /> Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="flex-shrink-0 bg-white border-b border-gray-100 px-5 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => setOpen(true)} aria-label="Open menu"
              className="lg:hidden w-9 h-9 flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-xl">
              <FiMenu size={20} />
            </button>
            <div className="min-w-0">
              <p className="text-gray-400 text-[11px] font-semibold uppercase tracking-wide truncate">
                {here ? here.section.label : "Indian Hair World"}
              </p>
              <h1 className="text-gray-900 font-bold text-base leading-tight truncate">{heading}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2 pl-3">
            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-semibold">
              {roleLabel}
            </span>
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#04A9FF] to-[#0070cc] flex items-center justify-center text-white text-xs font-bold"
              title={adminUser?.name}>
              {avatar}
            </div>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 lg:p-6">
          {allowed ? children : <NoAccess roleLabel={roleLabel} />}
        </main>
      </div>
    </div>
  );
}
