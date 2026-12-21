// Shared bits for the Live queue (CRM), the TV display and the customer's
// tracking page (/q/[code]).

// What customers come for. Keep the first eight in step with the app's
// lib/data/content/services.dart (same ids as app bookings).
export const SERVICES = [
  { id: "consultation", name: "Free consultation" },
  { id: "hair-patch", name: "Hair patch" },
  { id: "servicing", name: "Servicing & maintenance" },
  { id: "hair-wig", name: "Hair wigs" },
  { id: "extensions", name: "Extensions & toppers" },
  { id: "hair-bonding", name: "Hair bonding" },
  { id: "hair-weaving", name: "Hair weaving" },
  { id: "chemo-care", name: "Hair loss during chemotherapy" },
  { id: "other", name: "Other" },
];

export const TICKET_STATES = {
  waiting: { label: "Waiting", chip: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-400" },
  serving: { label: "Being served", chip: "bg-sky-50 text-sky-700 ring-sky-200", dot: "bg-sky-500" },
  done: { label: "Done", chip: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
  skipped: { label: "Not here", chip: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500" },
  cancelled: { label: "Left", chip: "bg-gray-100 text-gray-600 ring-gray-200", dot: "bg-gray-400" },
};

export const LANGUAGES = [
  { id: "en-IN", name: "English" },
  { id: "hi-IN", name: "Hindi (हिन्दी)" },
  { id: "bn-IN", name: "Bengali (বাংলা)" },
];

const TZ = "Asia/Kolkata";

// ---- time ---------------------------------------------------------------------

export function fmtTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit" });
}

/** Whole minutes from `iso` to `nowMs` (never negative). */
export function minutesSince(iso, nowMs) {
  if (!iso) return null;
  return Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 60000));
}

export function minutesBetween(fromIso, toIso) {
  if (!fromIso || !toIso) return null;
  return Math.max(0, Math.round((new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60000));
}

/** 0 → "<1 min", 45 → "45 min", 75 → "1 h 15 min". Reads right mid-sentence ("<1 min waiting"). */
export function fmtMinutes(m) {
  if (m == null) return "—";
  if (m < 1) return "<1 min";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

/** Customer-friendly estimate, rounded to 5 minutes. */
export function fmtEstimate(m) {
  if (m == null) return "";
  if (m <= 0) return "Next in line";
  if (m < 5) return "a few minutes";
  const rounded = Math.round(m / 5) * 5;
  return `about ${fmtMinutes(rounded)}`;
}

export function fmtLongDate(ymd) {
  if (!ymd) return "";
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", {
    timeZone: "UTC", weekday: "long", day: "numeric", month: "long",
  });
}

// ---- links and messages ---------------------------------------------------------

const origin = () => (typeof window === "undefined" ? "" : window.location.origin);

export const trackUrl = (code) => `${origin()}/q/${code}`;

export const displayUrl = (branch, key) =>
  `${origin()}/queue-display?branch=${encodeURIComponent(branch)}&key=${encodeURIComponent(key)}`;

export const firstName = (name) => String(name || "").trim().split(/\s+/)[0] || "";

export function waLink(phone, text) {
  return `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;
}

export const waMessages = {
  token(t, branchName) {
    const ahead = t.people_ahead == null ? ""
      : t.people_ahead === 0 ? "You're next in line. "
      : `There ${t.people_ahead === 1 ? "is 1 person" : `are ${t.people_ahead} people`} ahead of you (${fmtEstimate(t.est_wait_min)}). `;
    return `Hi ${firstName(t.customer_name)}, welcome to Indian Hair World ${branchName}. `
      + `Your token number is ${t.token}. ${ahead}`
      + `See your place in line live: ${trackUrl(t.code)}`;
  },
  soon(t, branchName) {
    return `Hi ${firstName(t.customer_name)}, your turn at Indian Hair World ${branchName} is coming up soon `
      + `(token ${t.token}). Please be in the waiting area. Live status: ${trackUrl(t.code)}`;
  },
  now(t, branchName) {
    return `Hi ${firstName(t.customer_name)}, it's your turn now (token ${t.token}). `
      + `Please come to ${t.counter || "the front desk"}. – Indian Hair World ${branchName}`;
  },
};

// ---- TV announcements -------------------------------------------------------------

/** "D-015" → "D 15", "007" → "7": how a token is read out. */
export function spokenToken(token) {
  return String(token).replace(/-/g, " ").replace(/(^|\s)0+(\d)/g, "$1$2");
}

const ANNOUNCE = {
  "en-IN": (token, room, name) => `Token number ${token}${name ? `, ${name}` : ""}, please go to ${room}.`,
  "hi-IN": (token, room, name) => `टोकन नंबर ${token}${name ? `, ${name}` : ""}, कृपया ${room} पर आइए।`,
  "bn-IN": (token, room, name) => `টোকেন নম্বর ${token}${name ? `, ${name}` : ""}, অনুগ্রহ করে ${room}-এ আসুন।`,
};

/** "Token number 4, Rahul, please go to Room 1." The name is optional ("Rahul S." is read as "Rahul S"). */
export function announcement(lang, token, room, name) {
  const who = String(name || "").replace(/\./g, "").trim();
  return (ANNOUNCE[lang] || ANNOUNCE["en-IN"])(spokenToken(token), room || "the front desk", who);
}

/** Two soft tones, like a bank or clinic queue. Needs an AudioContext started by a tap. */
export function chime(ctx) {
  if (!ctx) return Promise.resolve();
  const notes = [[880, 0], [660, 0.32]];
  notes.forEach(([freq, at]) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    const t0 = ctx.currentTime + at;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 1);
  });
  return new Promise((r) => setTimeout(r, 1300));
}

/** Reads text aloud; resolves when done (or after a timeout if the voice never ends). */
export function speak(text, lang) {
  return new Promise((resolve) => {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
    if (!synth || !window.SpeechSynthesisUtterance) return resolve();
    const u = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices();
    const base = lang.split("-")[0];
    u.voice = voices.find((v) => v.lang === lang) || voices.find((v) => v.lang?.startsWith(base)) || null;
    u.lang = lang;
    u.rate = 0.92;
    const timer = setTimeout(resolve, 9000);
    u.onend = u.onerror = () => { clearTimeout(timer); resolve(); };
    if (synth.paused) synth.resume(); // Chrome sometimes leaves the voice paused after the tab was hidden
    synth.speak(u);
  });
}

/**
 * Chime + voice on the staff computer when they call someone, one
 * announcement after another. `prime()` must run inside the click (browsers
 * only allow sound after one); `say()` can run once the server has answered.
 */
export function createAnnouncer() {
  let ctx = null;
  let chain = Promise.resolve();
  return {
    prime() {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!ctx && Ctx) ctx = new Ctx();
        if (ctx && ctx.state === "suspended") ctx.resume();
        window.speechSynthesis?.getVoices(); // starts loading the voices
      } catch {}
    },
    say(text, lang = "en-IN") {
      chain = chain.then(() => chime(ctx)).then(() => speak(text, lang)).catch(() => {});
      return chain;
    },
  };
}

// ---- printed token slip ---------------------------------------------------------------

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Opens a small slip (58–80 mm receipt printers or A4) and prints it. */
export function printToken(t, branchName) {
  const w = window.open("", "_blank", "width=380,height=620");
  if (!w) return false;
  const ahead = t.people_ahead == null ? ""
    : t.people_ahead === 0 ? "You're next in line"
    : `${t.people_ahead} ahead of you · ${fmtEstimate(t.est_wait_min)}`;
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Token ${esc(t.token)}</title>
<style>
  @page { margin: 4mm; }
  body { font-family: Arial, sans-serif; text-align: center; color: #000; margin: 0; padding: 8px; }
  .brand { font-weight: 700; font-size: 15px; letter-spacing: .02em; }
  .branch { font-size: 12px; margin-top: 2px; }
  .label { font-size: 11px; text-transform: uppercase; letter-spacing: .18em; margin-top: 14px; }
  .token { font-size: 64px; font-weight: 800; line-height: 1; margin: 4px 0 8px; }
  .row { font-size: 13px; margin: 3px 0; }
  .muted { font-size: 11px; color: #333; margin-top: 12px; line-height: 1.4; word-break: break-all; }
  hr { border: 0; border-top: 1px dashed #000; margin: 12px 0; }
</style></head><body>
  <div class="brand">INDIAN HAIR WORLD</div>
  <div class="branch">${esc(branchName)}</div>
  <div class="label">Your token</div>
  <div class="token">${esc(t.token)}</div>
  <div class="row"><b>${esc(t.customer_name)}</b></div>
  <div class="row">${esc(t.service_name || "")}</div>
  ${t.specialist ? `<div class="row">Asked for: ${esc(t.specialist)}</div>` : ""}
  ${ahead ? `<div class="row">${esc(ahead)}</div>` : ""}
  <hr>
  <div class="row">${esc(new Date().toLocaleString("en-IN", { timeZone: TZ, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }))}</div>
  <div class="muted">Please wait for your token to be called.<br>Live status: ${esc(trackUrl(t.code))}</div>
  <script>window.onafterprint = function () { window.close(); };</script>
</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => { w.print(); }, 250);
  return true;
}
