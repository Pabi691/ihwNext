// Helpers for the activity log (CRM → Administration → Activity log, and the
// History panels on an order and a lead). The backend decides what is logged:
// backend/app/Support/ActivityMap.php.

const TZ = "Asia/Kolkata";

/** "Chrome · Windows", "Safari · iPhone" from a browser's user agent. */
export function deviceLabel(ua) {
  const s = String(ua || "");
  if (!s) return "";
  const browser =
    /Edg\//.test(s) ? "Edge"
    : /OPR\/|Opera/.test(s) ? "Opera"
    : /SamsungBrowser/.test(s) ? "Samsung Internet"
    : /Firefox\//.test(s) ? "Firefox"
    : /CriOS|Chrome\//.test(s) ? "Chrome"
    : /Safari\//.test(s) ? "Safari"
    : /okhttp|Dart|axios|node|curl/i.test(s) ? "App or script"
    : "Browser";
  const os =
    /iPhone/.test(s) ? "iPhone"
    : /iPad/.test(s) ? "iPad"
    : /Android/.test(s) ? "Android"
    : /Windows/.test(s) ? "Windows"
    : /Mac OS X|Macintosh/.test(s) ? "Mac"
    : /CrOS/.test(s) ? "Chromebook"
    : /Linux/.test(s) ? "Linux"
    : "";
  return os ? `${browser} · ${os}` : browser;
}

/** India date (Y-m-d) of an ISO time, for grouping by day. */
export function dayKey(iso) {
  return new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ });
}

export function todayKey(offsetDays = 0) {
  return new Date(Date.now() + offsetDays * 86400000).toLocaleDateString("en-CA", { timeZone: TZ });
}

/** "Today", "Yesterday" or "Mon, 7 Dec 2026". */
export function dayHeading(key) {
  if (key === todayKey()) return "Today";
  if (key === todayKey(-1)) return "Yesterday";
  const d = new Date(`${key}T12:00:00+05:30`);
  return d.toLocaleDateString("en-IN", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function fmtTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
}

export function fmtDateTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", { timeZone: TZ, day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

/** "5 min ago", "3 h ago", "2 days ago". */
export function timeAgo(iso) {
  if (!iso) return "";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

export function initials(name) {
  const parts = String(name || "?").trim().split(/\s+/);
  return ((parts[0]?.[0] || "?") + (parts[1]?.[0] || "")).toUpperCase();
}

/** Where the changed record can be opened in the CRM, if anywhere. */
export function subjectHref(e) {
  const id = e.subject_id;
  switch (e.subject_type) {
    case "lead": return id ? `/customer-view/${id}` : "/customers";
    case "order": return id ? `/orders/${id}` : "/orders";
    case "product": return id ? `/products/${id}` : "/products";
    case "variation": case "key_highlight": case "howto_step": return "/products";
    case "coupon": return "/coupons";
    case "enquiry": return "/enquiries";
    case "appointment": return "/appointments";
    case "queue_ticket": return "/queue";
    case "staff_user": return "/users";
    case "page": case "seo": return "/pages";
    case "blog": return "/blogs";
    case "review": return "/reviews";
    case "gmb_review": return "/gmb-reviews";
    case "image": return "/media";
    case "category": return "/categories";
    case "brand": return "/brands";
    case "color": return "/colors";
    case "size": case "size_chart": return "/sizes";
    case "global_content": return "/tracking-code";
    default: return null;
  }
}

/** One change as plain text: "Lead status: New lead → Contacted". */
export function changeText(c) {
  if (c.n) return `${c.f}: ${c.n}`;
  if (c.a == null) return `${c.f}: ${c.b ?? "empty"}`;
  return `${c.f}: ${c.a} → ${c.b ?? "empty"}`;
}

export const isFailedSignIn = (e) => e.action === "auth.failed";

/** CSV text for a list of entries (opens in Excel / Google Sheets). */
export function toCsv(entries) {
  const cell = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [["Date", "Time", "Person", "Role", "Section", "What", "Record", "Changes", "Device", "IP address"]];
  for (const e of entries) {
    rows.push([
      new Date(e.at).toLocaleDateString("en-IN", { timeZone: TZ, day: "2-digit", month: "short", year: "numeric" }),
      fmtTime(e.at),
      e.user_name || "",
      e.role_label || "",
      e.section_label || "",
      e.summary || "",
      e.subject_label || "",
      (e.changes || []).map(changeText).join("; "),
      deviceLabel(e.user_agent),
      e.ip || "",
    ]);
  }
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n");
}
