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
