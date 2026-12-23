import Head from "next/head";
import Link from "next/link";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import { FiTag, FiSliders, FiZap, FiCode, FiImage, FiSmartphone, FiChevronRight, FiKey } from "react-icons/fi";

// Settings used to be one long page. Each part now lives with the team that
// owns it; this index keeps old bookmarks working.
const PARTS = [
  { href: "/sale-banner", area: "marketing", section: "Marketing", label: "Sale banner", icon: FiTag, text: "Sale badge text and colour." },
  { href: "/shop-display", area: "products", section: "Products", label: "Shop settings", icon: FiSliders, text: "Minimum order value, and hiding out-of-stock products." },
  { href: "/website-theme", area: "design", section: "Design", label: "Website theme", icon: FiZap, text: "Festival theme, theme library and Christmas effects." },
  { href: "/transformations", area: "design", section: "Design", label: "Transformations", icon: FiImage, text: "Before-and-after photos on the website." },
  { href: "/mobile-app/colours", area: "design", section: "Mobile app", label: "Mobile app", icon: FiSmartphone, text: "Colours, announcement, home screen, booking, closed days, prices, and call and WhatsApp numbers." },
  { href: "/tracking-code", area: "seo", section: "SEO & Content", label: "Tracking code", icon: FiCode, text: "Tag Manager, Analytics, Ads and Pixel on every page." },
  { href: "/payment-keys", area: "users", section: "Administration", label: "Payment keys", icon: FiKey, text: "Razorpay Key Id and Key Secret for the website, the app and payment checks." },
];

export default function Settings() {
  const { ready } = useAuthGuard();
  const { can } = useAdmin();
  if (!ready) return null;
  const mine = PARTS.filter((p) => can(p.area));

  return (
    <AdminLayout title="Settings">
      <Head><title>Settings — IHW Admin</title></Head>
      <div className="mb-6">
        <h2 className="font-bold text-gray-900 text-xl">Website settings</h2>
        <p className="text-sm text-gray-500 mt-0.5">Each setting now sits in the menu section of the team that looks after it.</p>
      </div>
      {mine.length === 0 ? (
        <p className="text-sm text-gray-500">None of the website settings are part of your role.</p>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 max-w-5xl">
          {mine.map((p) => {
            const Icon = p.icon;
            return (
              <Link key={p.href} href={p.href}
                className="group flex items-start gap-3 bg-white rounded-2xl border border-gray-100 shadow-sm p-4 hover:border-[#04A9FF]/40 hover:shadow-md transition">
                <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#0070CC] flex items-center justify-center flex-shrink-0"><Icon size={16} /></div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{p.section}</p>
                  <p className="font-semibold text-gray-900 text-sm">{p.label}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{p.text}</p>
                </div>
                <FiChevronRight className="text-gray-300 group-hover:text-[#04A9FF] mt-1" />
              </Link>
            );
          })}
        </div>
      )}
    </AdminLayout>
  );
}
