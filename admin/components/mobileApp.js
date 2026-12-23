// Shared bits for the Mobile App and Appointments pages.
//
// The colour helpers mirror the Flutter app (lib/core/theme/brand_palette.dart)
// so the CRM preview shows the colours the app will really use: any colour the
// admin picks is darkened or lightened just enough to stay readable.

export const BRANCHES = [
  { id: "lake-gardens", name: "Lake Gardens, Kolkata" },
  { id: "salt-lake", name: "Salt Lake, Kolkata" },
  { id: "sodepur", name: "Sodepur, Kolkata" },
  { id: "durgapur", name: "Durgapur" },
  { id: "siliguri", name: "Siliguri" },
];

export const STATUSES = [
  { id: "new", label: "Requested", dot: "bg-amber-400", chip: "bg-amber-50 text-amber-700 ring-amber-200" },
  { id: "confirmed", label: "Confirmed", dot: "bg-sky-500", chip: "bg-sky-50 text-sky-700 ring-sky-200" },
  { id: "visited", label: "Visited", dot: "bg-emerald-500", chip: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  { id: "cancelled", label: "Cancelled", dot: "bg-gray-400", chip: "bg-gray-100 text-gray-600 ring-gray-200" },
  { id: "no_show", label: "Missed", dot: "bg-rose-500", chip: "bg-rose-50 text-rose-700 ring-rose-200" },
];

export const statusInfo = (id) => STATUSES.find((s) => s.id === id) || STATUSES[0];

export const DEFAULT_PRIMARY = "#0070CC";
export const DEFAULT_ACCENT = "#EF7F1A";

// ---- colour maths -----------------------------------------------------------

export const isHex = (v) => /^#[0-9a-fA-F]{6}$/.test(v || "");

function toRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]) {
  return "#" + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function luminance(hex) {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Mixes `a` into `b`: t = 0 → b, t = 1 → a. */
export function mix(a, b, t) {
  const ra = toRgb(a);
  const rb = toRgb(b);
  return toHex(ra.map((c, i) => c * t + rb[i] * (1 - t)));
}

/** Steps towards black (or white) until the colour reads on `bg`. */
export function ensureContrast(hex, bg, min = 4.5) {
  const towards = luminance(bg) > 0.5 ? "#000000" : "#FFFFFF";
  let c = hex;
  for (let i = 0; i < 40 && contrast(c, bg) < min; i++) c = mix(towards, c, 0.06);
  return c;
}

/**
 * The colours the app derives from the admin's choices (light mode), or from
 * the website's festival theme when it is on and followed.
 */
export function appColors(config, festival) {
  const followed = config?.theme?.follow_festival && festival?.colors?.primary;
  const pick = (v, d) => (isHex(v) ? v.toUpperCase() : d);
  const primaryIn = followed ? festival.colors.primary : pick(config?.theme?.primary, DEFAULT_PRIMARY);
  const accentIn = followed ? pick(festival.colors.accent, DEFAULT_ACCENT) : pick(config?.theme?.accent, DEFAULT_ACCENT);
  const primary = ensureContrast(primaryIn, "#FFFFFF");
  const heroTo = primary;
  const heroFrom = followed && isHex(festival.colors.primary_dark)
    ? festival.colors.primary_dark
    : mix("#000000", primary, 0.4);
  return {
    source: followed ? "festival" : "app",
    primary,
    adjusted: primary !== primaryIn,
    accent: accentIn,
    primarySoft: mix(primary, "#FFFFFF", 0.12),
    heroFrom,
    heroTo,
  };
}

// ---- dates ------------------------------------------------------------------

/** Today's date in India as YYYY-MM-DD. */
export function todayInIndia(offsetDays = 0) {
  const d = new Date(Date.now() + 5.5 * 3600e3 + offsetDays * 86400e3);
  return d.toISOString().slice(0, 10);
}

export function formatDay(ymd, { long = false } = {}) {
  if (!ymd) return "-";
  const [y, m, d] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: long ? "long" : "short",
    day: "numeric",
    month: "short",
    ...(long ? { year: "numeric" } : {}),
  });
}

export function relativeDay(ymd) {
  if (ymd === todayInIndia()) return "Today";
  if (ymd === todayInIndia(1)) return "Tomorrow";
  if (ymd === todayInIndia(-1)) return "Yesterday";
  return null;
}

// ---- Time slots --------------------------------------------------------------
// Keep in step with backend app/Support/MobileAppConfig.php (ARRIVAL_*, the
// slot defaults) and app/Support/AppointmentSlots.php.

/** Arrival texts the app shows: one for "any time on the day", one for slots. */
export const ARRIVAL_ANY_TIME = {
  title: "First come, first served",
  note: "No time slot needed. Visit any time during opening hours (11 AM – 7 PM) on your chosen day. Customers are served in order of arrival.",
};
export const ARRIVAL_TIME_SLOT = {
  title: "Please arrive on time",
  note: "We keep each hour for just a few customers, so please come 10 minutes before your time. Running late? Call or WhatsApp the branch.",
};

// ---- Paid services and refunds ---------------------------------------------------

/**
 * Who servicing and its add-ons are for (backend MobileAppConfig::SERVICE_GROUPS);
 * `booking.services` holds the servicing of each group, `booking.addons` its extras.
 */
export const SERVICE_GROUPS = [{ id: "men", label: "Men" }, { id: "women", label: "Women" }];

// The server works refunds out (backend app/Support/BookingRefund.php). Keep the
// wording in step with it and the app's lib/data/content/booking_info.dart.

export const REFUND_RULES = [
  "24 hours or more before the visit: full refund",
  "Less than 24 hours before: 50% refund",
  "On the day of the visit: no refund",
];

/**
 * What the customer pays for a CRM price with `percent` GST: whole rupees, half
 * a rupee rounds up. Same as backend MobileAppConfig::withGst and the app.
 */
export const withGst = (price, percent) => {
  const p = Math.trunc(Number(price) || 0);
  return p + Math.floor((p * (Math.trunc(Number(percent) || 0)) + 50) / 100);
};

/** 1500 → "₹1,500", 499.5 → "₹499.50". */
export const rupees = (n) => {
  const v = Number(n) || 0;
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
};

/** "9 AM", "12 PM", "7 PM" for an hour 0–23. */
export const hourLabel = (h) => (h === 0 ? "12 AM" : h === 12 ? "12 PM" : h > 12 ? `${h - 12} PM` : `${h} AM`);

/** "16:00" → "4:00 PM"; "" for anything else. */
export function timeLabel(time) {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time || "");
  if (!m) return "";
  const h = Number(m[1]);
  return `${h % 12 === 0 ? 12 : h % 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
}

/** Slot start times for the booking settings: ["11:00", … "18:00"]. */
export function slotTimes(booking) {
  const start = Number(booking?.slot_start_hour ?? 11);
  const end = Number(booking?.slot_end_hour ?? 19);
  const out = [];
  for (let h = start; h < end; h++) out.push(`${String(h).padStart(2, "0")}:00`);
  return out;
}

/**
 * The arrival texts after time slots are switched on or off: a text still
 * equal to either default follows the mode; one the team wrote stays.
 */
export function arrivalFor(booking, slotsOn) {
  const next = slotsOn ? ARRIVAL_TIME_SLOT : ARRIVAL_ANY_TIME;
  const isDefault = (value, key) => !value || value === ARRIVAL_ANY_TIME[key] || value === ARRIVAL_TIME_SLOT[key];
  return {
    arrival_title: isDefault(booking.arrival_title, "title") ? next.title : booking.arrival_title,
    arrival_note: isDefault(booking.arrival_note, "note") ? next.note : booking.arrival_note,
  };
}
