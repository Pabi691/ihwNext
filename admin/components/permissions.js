// Who sees which part of the CRM, and how the menu is organised.
//
// Keep ROLES in step with backend/app/Support/StaffRoles.php. The backend is
// what really enforces access (every API route names its area); this file
// only decides what the menu shows and which pages show "no access".

import {
  FiGrid, FiUsers, FiCalendar, FiGift, FiTag, FiShoppingBag, FiBox, FiNavigation, FiTruck,
  FiCheckCircle, FiRotateCcw, FiCreditCard, FiAlertCircle, FiPackage, FiPlus, FiBarChart2,
  FiAward, FiDroplet, FiMaximize2, FiFileText, FiBookOpen, FiStar, FiMapPin, FiCode,
  FiZap, FiImage, FiFolder, FiSmartphone, FiShield, FiTrendingUp, FiDollarSign, FiSearch, FiPenTool,
  FiInbox, FiSliders, FiList, FiActivity,
} from "react-icons/fi";

export const ROLES = {
  super_admin: { label: "Super Admin", areas: ["sales", "queue", "orders", "finance", "products", "seo", "design", "users"] },
  manager:     { label: "Manager", areas: ["sales", "queue", "orders", "finance", "products", "seo", "design"] },
  sales:       { label: "Sales & Leads team", areas: ["sales", "queue", "orders"] },
  frontdesk:   { label: "Front desk (branch)", areas: ["queue"] },
  seo:         { label: "SEO & Content team", areas: ["seo"] },
  design:      { label: "Design team", areas: ["design"] },
  finance:     { label: "Finance team", areas: ["finance", "orders"] },
  operations:  { label: "Orders & Stock team", areas: ["orders", "products"] },
};

// Older staff roles keep full access.
const LEGACY = { master: "super_admin", system: "super_admin", admin: "super_admin" };

export function effectiveRole(role) {
  const r = String(role || "").trim().toLowerCase();
  if (LEGACY[r]) return LEGACY[r];
  return ROLES[r] ? r : null;
}

export const isStaff = (role) => effectiveRole(role) !== null;
export const areasOf = (role) => ROLES[effectiveRole(role)]?.areas || [];
export const roleLabel = (role) => ROLES[effectiveRole(role)]?.label || role || "";

// ---- menu --------------------------------------------------------------------
// Each section has an area; an item may list `areas` when several teams use it.

export const SECTIONS = [
  {
    id: "sales", label: "Sales & Leads", icon: FiTrendingUp, area: "sales",
    items: [
      { href: "/customers", label: "Leads", icon: FiUsers, badge: "leads" },
      { href: "/enquiries", label: "Enquiries", icon: FiInbox, badge: "enquiries" },
      { href: "/queue", label: "Live queue", icon: FiList, areas: ["sales", "queue"] },
      { href: "/appointments", label: "Appointments", icon: FiCalendar, badge: "appointments", areas: ["sales", "queue"] },
      { href: "/coupons", label: "Coupons", icon: FiGift },
      { href: "/sale-banner", label: "Sale banner", icon: FiTag },
    ],
  },
  {
    id: "orders", label: "Orders", icon: FiShoppingBag, area: "orders",
    items: [
      { href: "/orders", label: "All orders", icon: FiShoppingBag },
      { href: "/process-orders", label: "To process", icon: FiBox },
      { href: "/assigned-for-delivery", label: "Out for delivery", icon: FiNavigation },
      { href: "/shipped-orders", label: "Shipped", icon: FiTruck },
      { href: "/delivered-orders", label: "Delivered", icon: FiCheckCircle },
      { href: "/return-orders", label: "Returns", icon: FiRotateCcw },
    ],
  },
  {
    id: "finance", label: "Finance", icon: FiDollarSign, area: "finance",
    items: [
      { href: "/online-transactions", label: "Payments", icon: FiCreditCard },
      { href: "/pending-refunds", label: "Refunds", icon: FiAlertCircle },
    ],
  },
  {
    id: "products", label: "Products", icon: FiPackage, area: "products",
    items: [
      { href: "/products", label: "All products", icon: FiPackage, exact: true },
      { href: "/products/create", label: "Add product", icon: FiPlus },
      { href: "/stock", label: "Stock", icon: FiBarChart2 },
      { href: "/categories", label: "Categories", icon: FiTag },
      { href: "/brands", label: "Brands", icon: FiAward },
      { href: "/colors", label: "Colours", icon: FiDroplet },
      { href: "/sizes", label: "Sizes", icon: FiMaximize2 },
      { href: "/shop-display", label: "Shop settings", icon: FiSliders },
    ],
  },
  {
    id: "seo", label: "SEO & Content", icon: FiSearch, area: "seo",
    items: [
      { href: "/pages", label: "Pages & SEO", icon: FiFileText },
      { href: "/blogs", label: "Blog", icon: FiBookOpen },
      { href: "/reviews", label: "Product reviews", icon: FiStar },
      { href: "/gmb-reviews", label: "Google reviews", icon: FiMapPin },
      { href: "/tracking-code", label: "Tracking code", icon: FiCode },
    ],
  },
  {
    id: "design", label: "Design", icon: FiPenTool, area: "design",
    items: [
      { href: "/website-theme", label: "Website theme", icon: FiZap },
      { href: "/transformations", label: "Transformations", icon: FiImage },
      { href: "/media", label: "Media library", icon: FiFolder, areas: ["design", "seo", "products"] },
      { href: "/mobile-app", label: "Mobile app", icon: FiSmartphone },
    ],
  },
  {
    id: "admin", label: "Administration", icon: FiShield, area: "users",
    items: [
      { href: "/users", label: "Users & roles", icon: FiShield },
      { href: "/activity", label: "Activity log", icon: FiActivity },
    ],
  },
];

export const DASHBOARD = { href: "/", label: "Dashboard", icon: FiGrid };

const itemAreas = (section, item) => item.areas || [section.area];

/** The menu for a role: sections with only the items it may open. */
export function menuFor(role) {
  const areas = areasOf(role);
  return SECTIONS
    .map((s) => ({ ...s, items: s.items.filter((i) => itemAreas(s, i).some((a) => areas.includes(a))) }))
    .filter((s) => s.items.length > 0);
}

// Pages that are not menu items but belong to an area.
const EXTRA_PAGES = [
  ["/customer-view", ["sales"]],
  ["/orders/", ["orders", "finance"]],
  ["/products/", ["products"]],
  ["/blog-editor", ["seo"]],
];

/**
 * The areas that may open a page, or null when every staff login may
 * (Dashboard, the Settings index, unknown pages).
 */
export function areasForPath(pathname) {
  for (const s of SECTIONS) {
    for (const i of s.items) {
      if (pathname === i.href) return itemAreas(s, i);
    }
  }
  for (const [prefix, areas] of EXTRA_PAGES) {
    if (pathname.startsWith(prefix)) return areas;
  }
  return null;
}

export function canOpen(role, pathname) {
  const needed = areasForPath(pathname);
  if (!needed) return true;
  const areas = areasOf(role);
  return needed.some((a) => areas.includes(a));
}
