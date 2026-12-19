// Who sees which part of the CRM, and how the menu is organised.
//
// Keep ROLES in step with backend/app/Support/StaffRoles.php. The backend is
// what really enforces access (every API route names its area); this file
// only decides what the menu shows and which pages show "no access".

import {
  LuLayoutDashboard, LuTrendingUp, LuUsers, LuMail, LuRadio, LuCalendar, LuMegaphone,
  LuShoppingBag, LuPackage, LuClock, LuTruck, LuSend, LuCircleCheck, LuRotateCcw, LuIndianRupee,
  LuCreditCard, LuBox, LuPlus, LuChartColumn, LuLayers, LuTag, LuPalette, LuRuler, LuSettings,
  LuGlobe, LuFileText, LuBookOpen, LuStar, LuMapPin, LuCodeXml, LuSparkles, LuImage, LuSmartphone,
  LuShield, LuActivity, LuBadgePercent, LuTicketPercent,
} from "react-icons/lu";

// Front desk also works at one branch only: the server sends that branch
// (/my_access, AdminContext `staffBranch`) and keeps them to it.
export const ROLES = {
  super_admin: { label: "Super Admin", areas: ["sales", "marketing", "queue", "orders", "finance", "products", "seo", "design", "users"] },
  manager:     { label: "Manager", areas: ["sales", "marketing", "queue", "orders", "finance", "products", "seo", "design"] },
  sales:       { label: "Sales & Leads team", areas: ["sales", "orders"] },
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

// `open`: expanded in the sidebar the first time (the user's choice is kept).
// `short`: the name in the phone tab bar, where there is little room.
export const SECTIONS = [
  {
    id: "sales", label: "Sales & Leads", icon: LuTrendingUp, area: "sales", open: true,
    items: [
      { href: "/customers", label: "Leads", icon: LuUsers, badge: "leads" },
      { href: "/enquiries", label: "Enquiries", icon: LuMail, badge: "enquiries" },
    ],
  },
  {
    // Branch work: the Front desk role (one branch), plus Super Admin and Manager.
    id: "frontdesk", label: "Front desk", icon: LuRadio, area: "queue", open: true,
    items: [
      { href: "/queue", label: "Live queue", icon: LuRadio, short: "Queue" },
      { href: "/appointments", label: "Appointments", icon: LuCalendar, badge: "appointments", short: "Visits" },
    ],
  },
  {
    id: "orders", label: "Orders", icon: LuShoppingBag, area: "orders", open: true,
    items: [
      { href: "/orders", label: "All orders", icon: LuPackage, short: "Orders" },
      { href: "/process-orders", label: "To process", icon: LuClock, short: "Dispatch" },
      { href: "/assigned-for-delivery", label: "Out for delivery", icon: LuTruck },
      { href: "/shipped-orders", label: "Shipped", icon: LuSend },
      { href: "/delivered-orders", label: "Delivered", icon: LuCircleCheck },
      { href: "/return-orders", label: "Returns", icon: LuRotateCcw },
    ],
  },
  {
    id: "finance", label: "Finance", icon: LuIndianRupee, area: "finance",
    items: [
      { href: "/online-transactions", label: "Payments", icon: LuCreditCard },
      { href: "/pending-refunds", label: "Refunds", icon: LuRotateCcw },
    ],
  },
  {
    id: "products", label: "Products", icon: LuBox, area: "products",
    items: [
      { href: "/products", label: "All products", icon: LuPackage, exact: true, short: "Products" },
      { href: "/products/create", label: "Add product", icon: LuPlus },
      { href: "/stock", label: "Stock", icon: LuChartColumn },
      { href: "/categories", label: "Categories", icon: LuLayers },
      { href: "/brands", label: "Brands", icon: LuTag },
      { href: "/colors", label: "Colours", icon: LuPalette },
      { href: "/sizes", label: "Sizes", icon: LuRuler },
      { href: "/shop-display", label: "Shop settings", icon: LuSettings },
    ],
  },
  {
    // Super Admin and Manager: the backend checks the "marketing" area for
    // coupons and the sale_* settings.
    id: "marketing", label: "Marketing", icon: LuBadgePercent, area: "marketing",
    items: [
      { href: "/coupons", label: "Coupons", icon: LuTicketPercent },
      { href: "/sale-banner", label: "Sale banner", icon: LuMegaphone },
    ],
  },
  {
    id: "seo", label: "SEO & Content", icon: LuGlobe, area: "seo",
    items: [
      { href: "/pages", label: "Pages & SEO", icon: LuFileText, short: "Pages" },
      { href: "/blogs", label: "Blog", icon: LuBookOpen },
      { href: "/reviews", label: "Product reviews", icon: LuStar, short: "Reviews" },
      { href: "/gmb-reviews", label: "Google reviews", icon: LuMapPin },
      { href: "/tracking-code", label: "Tracking code", icon: LuCodeXml },
    ],
  },
  {
    id: "design", label: "Design", icon: LuSparkles, area: "design",
    items: [
      { href: "/website-theme", label: "Website theme", icon: LuPalette, short: "Theme" },
      { href: "/transformations", label: "Transformations", icon: LuSparkles },
      { href: "/media", label: "Media library", icon: LuImage, areas: ["design", "seo", "products"], short: "Media" },
      { href: "/mobile-app", label: "Mobile app", icon: LuSmartphone, short: "App" },
    ],
  },
  {
    id: "admin", label: "Administration", icon: LuShield, area: "users",
    items: [
      { href: "/users", label: "Users & roles", icon: LuUsers, short: "Users" },
      { href: "/activity", label: "Activity log", icon: LuActivity, short: "Activity" },
    ],
  },
];

export const DASHBOARD = { href: "/", label: "Dashboard", icon: LuLayoutDashboard, short: "Home" };

// Phone tab bar: Home, the first three of these the role may open, then Menu.
export const TAB_PRIORITY = [
  "/customers", "/queue", "/orders", "/appointments", "/process-orders", "/online-transactions",
  "/products", "/stock", "/pages", "/reviews", "/website-theme", "/media", "/users",
];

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
