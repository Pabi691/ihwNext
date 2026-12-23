import { useCallback, useEffect, useMemo, useState } from "react";
import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { useAdmin } from "@/components/AdminContext";
import { useAuthGuard } from "@/components/useAuthGuard";
import AdminLayout from "@/components/AdminLayout";
import { SECTIONS } from "@/components/permissions";
import { LuCalendarX } from "react-icons/lu";
import {
  appColors, contrast, isHex, todayInIndia, formatDay, hourLabel, slotTimes, timeLabel, arrivalFor,
  DEFAULT_ACCENT, DEFAULT_PRIMARY, SERVICE_GROUPS, withGst, rupees,
} from "@/components/mobileApp";
import {
  FiSmartphone, FiDroplet, FiBell, FiHome, FiCalendar, FiPhone, FiArrowUp, FiArrowDown,
  FiCheckCircle, FiAlertCircle, FiRotateCcw, FiX, FiPlus, FiSun, FiMoon, FiStar, FiInfo, FiCreditCard, FiTrash2,
} from "react-icons/fi";

const PRESETS = [
  { name: "IHW blue", hex: "#0070CC" },
  { name: "Ocean", hex: "#0E7490" },
  { name: "Emerald", hex: "#047857" },
  { name: "Royal", hex: "#4338CA" },
  { name: "Maroon", hex: "#9F1239" },
  { name: "Charcoal", hex: "#1F2937" },
];
const ACCENTS = [
  { name: "IHW orange", hex: "#EF7F1A" },
  { name: "Gold", hex: "#D4A017" },
  { name: "Rose", hex: "#E11D48" },
  { name: "Teal", hex: "#14B8A6" },
  { name: "Violet", hex: "#8B5CF6" },
];
const TONES = [
  { id: "brand", label: "Brand", cls: "bg-sky-100 text-sky-900" },
  { id: "accent", label: "Accent", cls: "bg-orange-100 text-orange-900" },
  { id: "success", label: "Green", cls: "bg-emerald-100 text-emerald-900" },
  { id: "warning", label: "Amber", cls: "bg-amber-100 text-amber-900" },
  { id: "danger", label: "Red", cls: "bg-rose-100 text-rose-900" },
];
const LINKS = [
  { value: "", label: "No link" },
  { value: "/book", label: "Booking form" },
  { value: "/shop", label: "Shop" },
  { value: "/services", label: "Services" },
  { value: "/branches", label: "Branches" },
  { value: "/gallery", label: "Transformations" },
  { value: "/blog", label: "Hair care tips" },
  { value: "/about", label: "About us" },
];

// ---- the parts --------------------------------------------------------------
// Each part is its own item in the "Mobile app" menu section (labels and order
// come from components/permissions.js). All parts are this one page, so moving
// between them keeps unsaved changes, and "Save changes" saves every part.
// `slice`: the settings the part edits, to tell which parts have changes.
// `errors`: the server's error keys that belong to the part.

const bookingRules = ({ closed_dates, services, addons, gst_percent, ...rest }) => rest;
const PARTS = [
  { id: "colours", preview: true, slice: (c) => c.theme, errors: ["theme."] },
  { id: "announcement", preview: true, slice: (c) => c.announcement, errors: ["announcement."] },
  { id: "home", preview: true, slice: (c) => [c.hero, c.home_sections], errors: ["hero.", "home_sections"] },
  { id: "booking", slice: (c) => bookingRules(c.booking), errors: ["booking."] },
  { id: "closed-days", slice: (c) => c.booking.closed_dates, errors: ["booking.closed_dates"] },
  { id: "services", slice: (c) => [c.booking.services, c.booking.addons, c.booking.gst_percent], errors: ["booking.services", "booking.addons", "booking.gst_percent"] },
  { id: "contact", slice: (c) => c.contact, errors: ["contact."] },
];
const MENU = SECTIONS.find((s) => s.id === "mobile-app").items;
const hrefOf = (part) => `/mobile-app/${part.id}`;
const titleOf = (part) => MENU.find((i) => i.href === hrefOf(part))?.label || part.id;

/** The part a server error key belongs to: the longest matching prefix wins. */
function partOfError(key) {
  let best = null, length = -1;
  for (const p of PARTS) {
    for (const prefix of p.errors) {
      if (key.startsWith(prefix) && prefix.length > length) { best = p; length = prefix.length; }
    }
  }
  return best;
}

/** "Booking", "Booking and Colours", "Booking, Colours and Contact", as links. */
function PartLinks({ parts }) {
  return parts.map((p, i) => (
    <span key={p.id}>
      {i > 0 && (i === parts.length - 1 ? " and " : ", ")}
      <Link href={hrefOf(p)} className="underline underline-offset-2 hover:no-underline">{titleOf(p)}</Link>
    </span>
  ));
}

// ---- small UI pieces --------------------------------------------------------

function Card({ icon: Icon, title, description, children, right }) {
  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
      <header className="flex items-start justify-between gap-3 px-5 pt-5 pb-4 border-b border-gray-100">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-sky-50 text-[#0070CC] flex items-center justify-center flex-shrink-0">
            <Icon size={17} />
          </div>
          <div>
            <h2 className="text-gray-900 font-bold text-[15px]">{title}</h2>
            {description && <p className="text-gray-500 text-xs mt-0.5">{description}</p>}
          </div>
        </div>
        {right}
      </header>
      <div className="p-5 space-y-5">{children}</div>
    </section>
  );
}

function Toggle({ checked, onChange, label, hint }) {
  return (
    <label className="flex items-start justify-between gap-4 cursor-pointer">
      <span>
        <span className="block text-sm font-semibold text-gray-800">{label}</span>
        {hint && <span className="block text-xs text-gray-500 mt-0.5">{hint}</span>}
      </span>
      <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}
        className={`relative w-11 h-6 rounded-full flex-shrink-0 transition-colors ${checked ? "bg-[#04A9FF]" : "bg-gray-300"}`}>
        <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`} />
      </button>
    </label>
  );
}

function Field({ label, hint, error, count, max, children }) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs font-semibold text-gray-600">
        {label}
        {max ? <span className={`font-normal ${count > max ? "text-rose-600" : "text-gray-400"}`}>{count}/{max}</span> : null}
      </span>
      <div className="mt-1">{children}</div>
      {error ? <span className="block text-xs text-rose-600 mt-1">{error}</span>
        : hint ? <span className="block text-xs text-gray-400 mt-1">{hint}</span> : null}
    </label>
  );
}

const inputCls = (error) =>
  `w-full rounded-xl border px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF] ${error ? "border-rose-300 bg-rose-50/40" : "border-gray-200"}`;

/** Hourly time slots: on/off, opening hours and customers per hour. */
function SlotSettings({ booking, errors, set, setSlots }) {
  const on = !!booking.slots_enabled;
  const times = slotTimes(booking);
  const perDay = times.length * booking.slot_capacity;
  const setStart = (h) => {
    set("booking.slot_start_hour", h);
    if (booking.slot_end_hour <= h) set("booking.slot_end_hour", Math.min(23, h + 1));
  };
  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50/70 p-4 space-y-4">
      <Toggle checked={on} onChange={setSlots}
        label="Customers pick a time"
        hint={on
          ? "Each branch takes a set number of customers in each hour. Customers can change their time in the app while a place is free."
          : "Customers pick only a day and are served in order of arrival."} />
      {on && (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Field label="First slot" error={errors["booking.slot_start_hour"]}>
              <select value={booking.slot_start_hour} onChange={(e) => setStart(Number(e.target.value))}
                className={inputCls(errors["booking.slot_start_hour"])}>
                {Array.from({ length: 17 }, (_, i) => i + 6).map((h) => <option key={h} value={h}>{hourLabel(h)}</option>)}
              </select>
            </Field>
            <Field label="Last slot ends" error={errors["booking.slot_end_hour"]}>
              <select value={booking.slot_end_hour} onChange={(e) => set("booking.slot_end_hour", Number(e.target.value))}
                className={inputCls(errors["booking.slot_end_hour"])}>
                {Array.from({ length: 23 - booking.slot_start_hour }, (_, i) => booking.slot_start_hour + 1 + i).map((h) => (
                  <option key={h} value={h}>{hourLabel(h)}</option>
                ))}
              </select>
            </Field>
            <Field label="Customers per hour" error={errors["booking.slot_capacity"]}>
              <select value={booking.slot_capacity} onChange={(e) => set("booking.slot_capacity", Number(e.target.value))}
                className={inputCls(errors["booking.slot_capacity"])}>
                {Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </Field>
          </div>
          <div>
            <div className="flex flex-wrap gap-1.5">
              {times.map((t) => (
                <span key={t} className="px-2 py-1 rounded-lg bg-white border border-gray-200 text-[11px] font-semibold text-gray-600">{timeLabel(t)}</span>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {times.length} {times.length === 1 ? "slot" : "slots"} a day at each branch, up to {perDay} app {perDay === 1 ? "booking" : "bookings"} per branch
              per day. Cancelled and missed bookings free their place. Staff can still add someone to a full hour in Appointments.
            </p>
          </div>
        </>
      )}
    </div>
  );
}

/** One row of the price list: name, price, on/off and (for add-ons) remove. */
function PriceRow({ item, path, errors, what, onChange, onRemove }) {
  const nameError = errors[`${path}.name`];
  const priceError = errors[`${path}.price`];
  return (
    <li className="rounded-xl border border-gray-100 p-2.5">
      <div className="flex items-center gap-2">
        <input value={item.name} maxLength={60} onChange={(e) => onChange({ name: e.target.value })} placeholder={what === "add-on" ? "Add-on name" : "Service name"} aria-label={`${what} name`}
          className={`min-w-0 flex-1 ${inputCls(nameError)}`} />
        <div className="relative w-28 flex-shrink-0">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">₹</span>
          <input type="number" min={1} step={1} inputMode="numeric" value={item.price ?? ""} placeholder="Price" aria-label={`Price of ${item.name || `this ${what}`}`}
            onChange={(e) => onChange({ price: e.target.value === "" ? null : Number(e.target.value) })}
            className={`pl-7 ${inputCls(priceError)}`} />
        </div>
        <button type="button" role="switch" aria-checked={item.enabled} aria-label={`Show ${item.name || `this ${what}`} in the app`} onClick={() => onChange({ enabled: !item.enabled })}
          className={`relative h-5 w-9 flex-shrink-0 rounded-full transition-colors ${item.enabled ? "bg-[#04A9FF]" : "bg-gray-300"}`}>
          <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform ${item.enabled ? "translate-x-4" : ""}`} />
        </button>
        {onRemove ? (
          <button type="button" aria-label={`Remove ${item.name || `this ${what}`}`} title="Remove" onClick={onRemove}
            className="inline-flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-rose-50 hover:text-rose-600"><FiTrash2 size={14} /></button>
        ) : <span className="w-7 flex-shrink-0" />}
      </div>
      {nameError || priceError ? (
        <p className="mt-1 text-xs text-rose-600">{nameError || priceError}</p>
      ) : !item.enabled ? (
        <p className="mt-1 text-xs text-gray-400">Off: not shown in the app.</p>
      ) : !(item.price > 0) ? (
        <p className="mt-1 text-xs text-amber-700">Set a price to show it in the app.</p>
      ) : null}
    </li>
  );
}

/**
 * What customers pay for when they book: servicing for men and for women
 * (always included), and the add-ons they can choose with it.
 */
function PaidServices({ services, addons, gst, errors, payments, onServices, onAddons, onGst }) {
  const live = (s) => s.enabled && s.price > 0;
  const percent = Number(gst) || 0;
  const example = (services.find(live) || { price: 1000 }).price;
  const groupsLive = SERVICE_GROUPS.filter((g) => services.some((s) => s.group === g.id && live(s))).length;
  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-100 bg-gray-50/70 px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-gray-800">Free consultation</p>
          <p className="text-xs text-gray-500">Always first in the app, with no payment.</p>
        </div>
        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Free</span>
      </div>

      {SERVICE_GROUPS.map((group) => (
        <div key={group.id}>
          <p className="text-xs font-semibold text-gray-600">{group.label}</p>
          <p className="mt-0.5 text-[11px] text-gray-400">Always included</p>
          <ul className="mt-1.5 space-y-2">
            {services.map((s, i) => s.group === group.id && (
              <PriceRow key={i} item={s} path={`booking.services.${i}`} errors={errors} what="service"
                onChange={(values) => onServices(services.map((x, j) => (j === i ? { ...x, ...values } : x)))} />
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-gray-400">Add-ons the customer can choose with it</p>
          <ul className="mt-1.5 space-y-2">
            {addons.map((a, i) => a.group === group.id && (
              <PriceRow key={i} item={a} path={`booking.addons.${i}`} errors={errors} what="add-on"
                onChange={(values) => onAddons(addons.map((x, j) => (j === i ? { ...x, ...values } : x)))}
                onRemove={() => onAddons(addons.filter((_, j) => j !== i))} />
            ))}
          </ul>
          <button type="button" onClick={() => onAddons([...addons, { id: "", group: group.id, name: "", price: null, enabled: true }])}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#04A9FF] hover:underline">
            <FiPlus size={13} /> Add an add-on for {group.label.toLowerCase()}
          </button>
        </div>
      ))}
      {(errors["booking.services"] || errors["booking.addons"]) && <p className="text-xs text-rose-600">{errors["booking.services"] || errors["booking.addons"]}</p>}

      <Field label="GST added on top of these prices" error={errors["booking.gst_percent"]}
        hint={percent > 0
          ? `Customers see “${rupees(example)} + GST” and pay ${rupees(withGst(example, percent))} online. The prices above stay without GST.`
          : `0 means no GST. With 18, a ${rupees(example)} price shows as “${rupees(example)} + GST” and customers pay ${rupees(withGst(example, 18))}.`}>
        <div className="relative w-28">
          <input type="number" min={0} max={40} step={1} inputMode="numeric" value={gst ?? ""} placeholder="0" aria-label="GST percent"
            onChange={(e) => onGst(e.target.value === "" ? "" : Number(e.target.value))}
            className={`pr-8 ${inputCls(errors["booking.gst_percent"])}`} />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">%</span>
        </div>
      </Field>

      <p className="text-xs text-gray-500">
        {groupsLive
          ? `Servicing is in the app for ${groupsLive === 2 ? "men and women" : SERVICE_GROUPS.find((g) => services.some((s) => s.group === g.id && live(s))).label.toLowerCase()}. Add-ons show with it once they have a price.`
          : "The app shows only the free consultation until servicing has a price."} A new price counts for bookings made after you save.
      </p>
      {payments && !payments.checked && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
          <FiAlertCircle size={14} className="mt-0.5 flex-shrink-0" />
          <span>The server can't check payments yet: the Razorpay secret key is missing (RAZORPAY_KEY_SECRET in the backend's .env file). Until then,
            paid bookings come in marked “Payment not checked yet” and you check them in Razorpay yourself.</span>
        </p>
      )}
    </>
  );
}

function ColorField({ label, value, presets, onChange, error, note }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div>
      <p className="text-xs font-semibold text-gray-600">{label}</p>
      <div className="flex flex-wrap items-center gap-2 mt-1.5">
        <input type="color" value={isHex(value) ? value : "#000000"} onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="w-10 h-10 rounded-xl border border-gray-200 cursor-pointer p-0.5 bg-white" aria-label={`${label} colour picker`} />
        <input value={text} maxLength={7}
          onChange={(e) => { setText(e.target.value); if (isHex(e.target.value)) onChange(e.target.value.toUpperCase()); }}
          className={`w-28 font-mono uppercase ${inputCls(error)}`} aria-label={`${label} hex code`} />
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button key={p.hex} type="button" title={p.name} onClick={() => onChange(p.hex)}
              className={`w-7 h-7 rounded-full ring-2 ring-offset-2 transition ${value === p.hex ? "ring-gray-900" : "ring-transparent hover:ring-gray-300"}`}
              style={{ background: p.hex }} />
          ))}
        </div>
      </div>
      {error && <p className="text-xs text-rose-600 mt-1">{error}</p>}
      {note && !error && <p className="text-xs text-amber-700 mt-1.5 flex items-start gap-1"><FiInfo size={12} className="mt-0.5 flex-shrink-0" />{note}</p>}
    </div>
  );
}

// ---- phone preview ----------------------------------------------------------

function PhonePreview({ config, festival, labels, dark }) {
  const colors = appColors(config, festival);
  const followed = colors.source === "festival";
  const hero = config.hero;
  const badge = followed && festival.greeting ? festival.greeting : hero.badge;
  const subtitle = followed && festival.tagline ? festival.tagline : hero.subtitle;
  const image = followed ? festival.images?.[0] : null;
  const ann = config.announcement;
  const promo = followed && festival.promo?.label ? festival.promo : null;
  const tone = TONES.find((t) => t.id === ann.tone) || TONES[0];
  const bg = dark ? "#0B1120" : "#F8FAFC";
  const surface = dark ? "#0F172A" : "#FFFFFF";
  const border = dark ? "#1E293B" : "#E2E8F0";
  const text = dark ? "#F1F5F9" : "#0F172A";
  const muted = dark ? "#94A3B8" : "#64748B";
  const sections = config.home_sections.filter((s) => s.enabled);

  return (
    <div className="ihw-light mx-auto w-[300px] rounded-[44px] bg-slate-900 p-3 shadow-2xl ring-1 ring-black/10">
      <div className="relative h-[600px] rounded-[34px] overflow-hidden" style={{ background: bg }}>
        <div className="h-7 flex items-center justify-between px-6 text-[10px] font-semibold" style={{ color: text }}>
          <span>9:41</span><span className="w-16 h-4 rounded-full bg-black/90" /><span>100%</span>
        </div>
        <div className="h-[calc(100%-28px-56px)] overflow-y-auto px-3.5 pb-4 [scrollbar-width:none]">
          {ann.enabled && ann.text ? (
            <div className={`rounded-xl px-3 py-2 text-[11px] font-semibold mb-2.5 ${tone.cls}`}>{ann.text}</div>
          ) : promo ? (
            <div className="rounded-xl px-3 py-2 text-[11px] font-bold mb-2.5 text-white" style={{ background: colors.heroFrom }}>
              {promo.label}
            </div>
          ) : null}

          <div className="flex items-center gap-2 py-1.5">
            <div className="w-8 h-8 rounded-lg bg-white ring-1 ring-black/5 flex items-center justify-center text-[8px] font-black text-slate-900">IHW</div>
            <div className="flex-1 min-w-0">
              <p className="text-[9px]" style={{ color: muted }}>Good evening</p>
              <p className="text-[12px] font-bold truncate" style={{ color: text }}>Indian Hair World</p>
            </div>
          </div>

          <div className="mt-2 rounded-2xl overflow-hidden shadow-md" style={{ background: `linear-gradient(135deg, ${colors.heroFrom}, ${colors.heroTo})` }}>
            {image && <img src={image} alt="" className="w-full h-[78px] object-cover" />}
            <div className="p-3.5">
              {badge && <span className="inline-block rounded-full bg-white/15 text-white text-[9px] font-semibold px-2 py-0.5">{badge}</span>}
              <p className="text-white font-bold text-[17px] leading-tight mt-1.5 whitespace-pre-line">{hero.title}</p>
              {subtitle && <p className="text-white/85 text-[10px] mt-1 leading-snug">{subtitle}</p>}
              <span className="inline-block mt-2.5 bg-white rounded-lg px-3 py-1.5 text-[10px] font-bold" style={{ color: colors.heroFrom }}>
                {hero.button}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5 mt-2.5">
            {["Book", "Shop", "Branches", "WhatsApp"].map((l, i) => (
              <div key={l} className="rounded-xl py-2 flex flex-col items-center gap-1" style={{ background: surface, border: `1px solid ${border}` }}>
                <span className="w-5 h-5 rounded-md" style={{ background: i === 0 ? colors.primarySoft : i === 1 ? `${colors.accent}33` : dark ? "#1E293B" : "#F1F5F9" }} />
                <span className="text-[8px] font-semibold" style={{ color: text }}>{l}</span>
              </div>
            ))}
          </div>

          {sections.map((s) => (
            <div key={s.id} className="mt-3">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold" style={{ color: text }}>{labels[s.id] || s.id}</p>
                <p className="text-[9px] font-semibold" style={{ color: colors.primary }}>See all</p>
              </div>
              <div className="flex gap-1.5 mt-1.5">
                {s.id === "reviews" ? (
                  <div className="flex-1 rounded-xl p-2" style={{ background: surface, border: `1px solid ${border}` }}>
                    <div className="flex gap-0.5">{[...Array(5)].map((_, i) => <FiStar key={i} size={8} fill={colors.accent} color={colors.accent} />)}</div>
                    <div className="h-1.5 rounded mt-1.5" style={{ background: border }} />
                    <div className="h-1.5 w-2/3 rounded mt-1" style={{ background: border }} />
                  </div>
                ) : s.id === "emi" ? (
                  <div className="flex-1 rounded-xl px-2 py-2 text-[9px] font-semibold" style={{ background: `${colors.accent}22`, color: text }}>No-cost EMI available</div>
                ) : (
                  [0, 1, 2].map((i) => <div key={i} className="flex-1 h-12 rounded-xl" style={{ background: dark ? "#1E293B" : "#EEF2F7" }} />)
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="absolute bottom-0 inset-x-0 h-14 flex items-center justify-around border-t" style={{ background: surface, borderColor: border }}>
          {["Home", "Shop", "Book", "Branches", "Account"].map((l, i) => (
            <div key={l} className="flex flex-col items-center gap-0.5">
              <span className="w-8 h-4 rounded-full" style={{ background: i === 0 ? colors.primarySoft : "transparent" }}>
                <span className="block w-3 h-3 mx-auto mt-0.5 rounded-sm" style={{ background: i === 0 ? colors.primary : muted, opacity: i === 0 ? 1 : 0.5 }} />
              </span>
              <span className="text-[8px] font-semibold" style={{ color: i === 0 ? text : muted }}>{l}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---- page -------------------------------------------------------------------

export default function MobileApp() {
  const { ready } = useAuthGuard();
  const { api } = useAdmin();
  const router = useRouter();
  const part = PARTS.find((p) => p.id === router.query.part?.[0]);
  const [config, setConfig] = useState(null);
  const [saved, setSaved] = useState("");
  const [defaults, setDefaults] = useState(null);
  const [labels, setLabels] = useState({});
  const [festival, setFestival] = useState(null);
  const [payments, setPayments] = useState(null); // { ready, checked } for the paid services
  const [updatedAt, setUpdatedAt] = useState(null);
  const [errors, setErrors] = useState({});
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [dark, setDark] = useState(false);
  const [closedInput, setClosedInput] = useState("");
  const [customLink, setCustomLink] = useState(false);

  const dirty = config && JSON.stringify(config) !== saved;

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const res = await api("get", "/mobile_app_config");
      const d = res.data;
      setConfig(d.config);
      setSaved(JSON.stringify(d.config));
      setDefaults(d.defaults);
      setLabels(d.sections || {});
      setFestival(d.festival || null);
      setPayments(d.payments || null);
      setUpdatedAt(d.updated_at);
      setCustomLink(!!d.config.announcement.link && !LINKS.some((l) => l.value === d.config.announcement.link));
    } catch (e) {
      setLoadError(e?.response?.status === 403
        ? "Your account can't change the mobile app. Ask an admin to give you admin access."
        : "Couldn't load the mobile app settings. Check your connection and try again.");
    }
  }, [api]);

  useEffect(() => { if (ready) load(); }, [ready, load]);

  // /mobile-app (old bookmarks, Settings) and unknown parts open the first part.
  useEffect(() => {
    if (router.isReady && !part) router.replace(hrefOf(PARTS[0]));
  }, [router, part]);

  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const set = (path, value) => {
    setConfig((c) => {
      const next = structuredClone(c);
      const keys = path.split(".");
      let o = next;
      keys.slice(0, -1).forEach((k) => { o = o[k]; });
      o[keys[keys.length - 1]] = value;
      return next;
    });
    setErrors((e) => {
      if (!e[path]) return e;
      const { [path]: _, ...rest } = e;
      return rest;
    });
  };

  const setSlots = (on) => {
    setConfig((c) => ({ ...c, booking: { ...c.booking, slots_enabled: on, ...arrivalFor(c.booking, on) } }));
  };

  const moveSection = (index, delta) => {
    const list = [...config.home_sections];
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    [list[index], list[target]] = [list[target], list[index]];
    set("home_sections", list);
  };

  const save = async () => {
    setSaving(true);
    setErrors({});
    try {
      const res = await api("post", "/update_mobile_app_config", { config });
      setConfig(res.data.config);
      setSaved(JSON.stringify(res.data.config));
      setUpdatedAt(res.data.updated_at);
      setToast({ ok: true, text: res.data.message || "Saved" });
    } catch (e) {
      setErrors(e?.response?.data?.errors || {});
      setToast({ ok: false, text: e?.response?.data?.message || "Couldn't save. Try again." });
    } finally {
      setSaving(false);
    }
  };

  const colors = useMemo(() => (config ? appColors(config, festival) : null), [config, festival]);
  const savedConfig = useMemo(() => (saved ? JSON.parse(saved) : null), [saved]);
  // Parts with unsaved changes, and parts the server found mistakes in.
  const changedParts = useMemo(() => (config && savedConfig
    ? PARTS.filter((p) => JSON.stringify(p.slice(config)) !== JSON.stringify(p.slice(savedConfig)))
    : []), [config, savedConfig]);
  const errorParts = useMemo(() => [...new Set(Object.keys(errors).map(partOfError).filter(Boolean))], [errors]);
  const otherChanged = changedParts.filter((p) => p !== part);
  const otherErrors = errorParts.filter((p) => p !== part);

  if (!ready) return null;
  const title = part ? titleOf(part) : "Mobile app";

  return (
    <AdminLayout title={title}>
      <Head><title>{`${title} · Mobile app - IHW Admin`}</title></Head>

      {loadError ? (
        <div className="max-w-lg mx-auto mt-16 text-center">
          <FiAlertCircle className="mx-auto text-rose-400" size={30} />
          <p className="text-gray-700 font-semibold mt-3">{loadError}</p>
          <button onClick={load} className="mt-4 px-4 py-2 rounded-xl bg-[#04A9FF] text-white text-sm font-semibold">Try again</button>
        </div>
      ) : !config || !part ? (
        <div className="grid xl:grid-cols-[1fr_340px] gap-6">
          <div className="space-y-4">{[...Array(4)].map((_, i) => <div key={i} className="h-48 bg-white rounded-2xl border border-gray-100 animate-pulse" />)}</div>
          <div className="hidden xl:block h-[620px] bg-white rounded-[44px] animate-pulse" />
        </div>
      ) : (
        <>
          <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] lg:top-16 z-20 -mx-3.5 sm:-mx-5 lg:-mx-8 px-3.5 sm:px-5 lg:px-8 py-3 mb-5 bg-gray-50/90 backdrop-blur border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-400"><FiSmartphone size={12} /> Mobile app</p>
              <h2 className="text-gray-900 text-lg font-bold">{title}</h2>
              <p className="text-gray-500 text-xs">
                Changes reach customers the next time they open the app (within about a minute).
                {updatedAt && <> Last saved {new Date(updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.</>}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {dirty && (
                <span className="text-xs font-semibold text-amber-600">
                  {otherChanged.length === 0 ? "Unsaved changes"
                    : changedParts.includes(part) ? <>Unsaved changes here and in <PartLinks parts={otherChanged} /></>
                    : <>Unsaved changes in <PartLinks parts={otherChanged} /></>}
                </span>
              )}
              <button disabled={!dirty || saving} onClick={() => { setConfig(JSON.parse(saved)); setErrors({}); }}
                className="px-3.5 py-2 rounded-xl text-sm font-semibold text-gray-600 hover:bg-white border border-transparent hover:border-gray-200 disabled:opacity-40">
                Discard
              </button>
              <button disabled={!dirty || saving} onClick={save}
                className="px-5 py-2 rounded-xl text-sm font-semibold bg-[#04A9FF] text-white hover:bg-[#0396e3] disabled:opacity-50 shadow-sm">
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>

          {otherErrors.length > 0 && (
            <p role="alert" className="mb-5 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <FiAlertCircle size={16} className="mt-0.5 flex-shrink-0" />
              <span>Nothing was saved. Please fix the marked fields in <PartLinks parts={otherErrors} />, then save again.</span>
            </p>
          )}

          <div className={part.preview ? "grid xl:grid-cols-[1fr_340px] gap-6 items-start" : "max-w-3xl"}>
            <div className="space-y-5 min-w-0">
              {part.id === "colours" && (
              <Card icon={FiDroplet} title="Colours" description="The app's colours. Festival themes switch on and off from Design → Website theme, just like the website.">
                <div className={`rounded-xl p-4 ${festival ? "bg-emerald-50" : "bg-gray-50"}`}>
                  {festival ? (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-emerald-900">“{festival.name}” theme is on for the website</p>
                        <div className="flex items-center gap-1.5 mt-2">
                          {Object.entries(festival.colors).filter(([, v]) => v).map(([k, v]) => (
                            <span key={k} title={`${k}: ${v}`} className="w-6 h-6 rounded-full ring-2 ring-white shadow" style={{ background: v }} />
                          ))}
                        </div>
                      </div>
                      <Link href="/website-theme" className="text-xs font-semibold text-emerald-800 hover:underline">Edit in Website theme →</Link>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-600">
                      No festival theme is on right now. <Link href="/website-theme" className="font-semibold text-[#0070CC] hover:underline">Turn one on in Website theme</Link> and the app follows it.
                    </p>
                  )}
                </div>
                <Toggle checked={config.theme.follow_festival} onChange={(v) => set("theme.follow_festival", v)}
                  label="Use the website's festival theme in the app"
                  hint="While a festival theme is on, the app uses its colours, greeting, banner image and promo line. Your app colours come back when it's switched off." />
                <div className={`grid sm:grid-cols-2 gap-5 ${colors.source === "festival" ? "opacity-60" : ""}`}>
                  <ColorField label="Main colour (buttons, links)" value={config.theme.primary} presets={PRESETS}
                    onChange={(v) => set("theme.primary", v)} error={errors["theme.primary"]}
                    note={isHex(config.theme.primary) && contrast(config.theme.primary, "#FFFFFF") < 4.5
                      ? "This colour is light, so the app darkens it slightly to keep button text readable." : null} />
                  <ColorField label="Accent (stars, highlights)" value={config.theme.accent} presets={ACCENTS}
                    onChange={(v) => set("theme.accent", v)} error={errors["theme.accent"]} />
                </div>
                {colors.source === "festival" && <p className="text-xs text-gray-500 -mt-2">The festival colours are in use now. These apply when the festival ends.</p>}
                {(config.theme.primary !== DEFAULT_PRIMARY || config.theme.accent !== DEFAULT_ACCENT) && (
                  <button type="button" onClick={() => { set("theme.primary", DEFAULT_PRIMARY); set("theme.accent", DEFAULT_ACCENT); }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-800">
                    <FiRotateCcw size={12} /> Back to IHW blue and orange
                  </button>
                )}
              </Card>
              )}

              {part.id === "announcement" && (
              <Card icon={FiBell} title="Announcement bar" description="A short message at the top of the Home screen, e.g. an offer or a holiday.">
                <Toggle checked={config.announcement.enabled} onChange={(v) => set("announcement.enabled", v)} label="Show the announcement" />
                <Field label="Message" error={errors["announcement.text"]} count={config.announcement.text.length} max={140}>
                  <input value={config.announcement.text} onChange={(e) => set("announcement.text", e.target.value)}
                    placeholder="e.g. Diwali offer: free styling with every hair patch" className={inputCls(errors["announcement.text"])} />
                </Field>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="When tapped, open" error={errors["announcement.link"]}>
                    <select value={customLink ? "custom" : config.announcement.link}
                      onChange={(e) => {
                        if (e.target.value === "custom") { setCustomLink(true); set("announcement.link", "https://"); }
                        else { setCustomLink(false); set("announcement.link", e.target.value); }
                      }}
                      className={inputCls(errors["announcement.link"])}>
                      {LINKS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                      <option value="custom">A web page…</option>
                    </select>
                  </Field>
                  <div>
                    <p className="text-xs font-semibold text-gray-600">Colour</p>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {TONES.map((t) => (
                        <button key={t.id} type="button" onClick={() => set("announcement.tone", t.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold ring-2 ${t.cls} ${config.announcement.tone === t.id ? "ring-gray-900" : "ring-transparent"}`}>
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {customLink && (
                  <Field label="Web address" error={errors["announcement.link"]} hint="Must start with https://">
                    <input value={config.announcement.link} onChange={(e) => set("announcement.link", e.target.value)}
                      className={inputCls(errors["announcement.link"])} />
                  </Field>
                )}
              </Card>
              )}

              {part.id === "home" && (
              <Card icon={FiHome} title="Home screen" description="The big card at the top and the sections below it.">
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Small label above the title" hint="Leave empty to hide it." error={errors["hero.badge"]} count={config.hero.badge.length} max={40}>
                    <input value={config.hero.badge} onChange={(e) => set("hero.badge", e.target.value)} className={inputCls(errors["hero.badge"])} />
                  </Field>
                  <Field label="Button text" error={errors["hero.button"]} count={config.hero.button.length} max={30}>
                    <input value={config.hero.button} onChange={(e) => set("hero.button", e.target.value)} className={inputCls(errors["hero.button"])} />
                  </Field>
                </div>
                <Field label="Title" hint="Press Enter for a second line." error={errors["hero.title"]} count={config.hero.title.length} max={60}>
                  <textarea rows={2} value={config.hero.title} onChange={(e) => set("hero.title", e.target.value)} className={inputCls(errors["hero.title"])} />
                </Field>
                <Field label="Text under the title" error={errors["hero.subtitle"]} count={config.hero.subtitle.length} max={160}>
                  <textarea rows={2} value={config.hero.subtitle} onChange={(e) => set("hero.subtitle", e.target.value)} className={inputCls(errors["hero.subtitle"])} />
                </Field>
                {defaults && JSON.stringify(config.hero) !== JSON.stringify(defaults.hero) && (
                  <button type="button" onClick={() => set("hero", { ...defaults.hero })}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-800">
                    <FiRotateCcw size={12} /> Use the standard text
                  </button>
                )}

                <div>
                  <p className="text-xs font-semibold text-gray-600 mb-2">Sections (top to bottom)</p>
                  <ul className="rounded-xl border border-gray-100 divide-y divide-gray-100">
                    {config.home_sections.map((s, i) => (
                      <li key={s.id} className={`flex items-center gap-3 px-3 py-2.5 ${s.enabled ? "" : "bg-gray-50"}`}>
                        <span className="w-5 text-xs font-mono text-gray-400">{i + 1}</span>
                        <span className={`flex-1 text-sm font-medium ${s.enabled ? "text-gray-800" : "text-gray-400 line-through"}`}>{labels[s.id] || s.id}</span>
                        <button type="button" onClick={() => moveSection(i, -1)} disabled={i === 0} aria-label="Move up"
                          className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 disabled:opacity-30"><FiArrowUp size={14} /></button>
                        <button type="button" onClick={() => moveSection(i, 1)} disabled={i === config.home_sections.length - 1} aria-label="Move down"
                          className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 disabled:opacity-30"><FiArrowDown size={14} /></button>
                        <button type="button" role="switch" aria-checked={s.enabled} aria-label={`Show ${labels[s.id]}`}
                          onClick={() => set("home_sections", config.home_sections.map((x, j) => (j === i ? { ...x, enabled: !x.enabled } : x)))}
                          className={`relative w-9 h-5 rounded-full flex-shrink-0 transition-colors ${s.enabled ? "bg-[#04A9FF]" : "bg-gray-300"}`}>
                          <span className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${s.enabled ? "translate-x-4" : ""}`} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </Card>
              )}

              {part.id === "booking" && (
              <Card icon={FiCalendar} title="Booking" description="How customers book a visit in the app. Bookings arrive in Appointments.">
                <Toggle checked={config.booking.enabled} onChange={(v) => set("booking.enabled", v)}
                  label="Accept bookings in the app"
                  hint="When off, the app shows your notice and offers call and WhatsApp instead." />
                {"slots_enabled" in config.booking && (
                  <SlotSettings booking={config.booking} errors={errors} set={set} setSlots={setSlots} />
                )}
                <Field label="Notice for customers (optional)" hint="Shown at the top of the booking form, e.g. holiday hours." error={errors["booking.notice"]}
                  count={config.booking.notice.length} max={200}>
                  <input value={config.booking.notice} onChange={(e) => set("booking.notice", e.target.value)}
                    placeholder="e.g. All branches close at 4 PM on 31 December" className={inputCls(errors["booking.notice"])} />
                </Field>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Arrival title" error={errors["booking.arrival_title"]} count={config.booking.arrival_title.length} max={60}>
                    <input value={config.booking.arrival_title} onChange={(e) => set("booking.arrival_title", e.target.value)} className={inputCls(errors["booking.arrival_title"])} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Days to choose from" error={errors["booking.days_ahead"]}>
                      <select value={config.booking.days_ahead} onChange={(e) => set("booking.days_ahead", Number(e.target.value))} className={inputCls(errors["booking.days_ahead"])}>
                        {[7, 10, 14, 21, 30, 45, 60].map((d) => <option key={d} value={d}>{d} days</option>)}
                      </select>
                    </Field>
                    <Field label="Same-day booking" error={errors["booking.same_day_cutoff_hour"]}>
                      <select value={config.booking.same_day_cutoff_hour} onChange={(e) => set("booking.same_day_cutoff_hour", Number(e.target.value))}
                        className={inputCls(errors["booking.same_day_cutoff_hour"])}>
                        {[11, 12, 13, 14, 15, 16, 17, 18, 19].map((h) => (
                          <option key={h} value={h}>{h === 11 ? "Not allowed" : h === 19 ? "Until 7 PM" : `Until ${hourLabel(h)}`}</option>
                        ))}
                      </select>
                    </Field>
                  </div>
                </div>
                <Field label="Arrival note" error={errors["booking.arrival_note"]} count={config.booking.arrival_note.length} max={300}>
                  <textarea rows={3} value={config.booking.arrival_note} onChange={(e) => set("booking.arrival_note", e.target.value)} className={inputCls(errors["booking.arrival_note"])} />
                </Field>
                {config.booking.slots_enabled && (
                  <Field label="Small delays" error={errors["booking.delay_note"]} count={(config.booking.delay_note || "").length} max={200}
                    hint="Shown under the visit time. Leave empty to hide it. To say an hour is late today, use Appointments → Manage a day.">
                    <textarea rows={2} value={config.booking.delay_note || ""} onChange={(e) => set("booking.delay_note", e.target.value)} className={inputCls(errors["booking.delay_note"])} />
                  </Field>
                )}
                <Toggle checked={config.booking.email_notifications} onChange={(v) => set("booking.email_notifications", v)}
                  label="Email the team about new bookings"
                  hint="Sent to the admin email address set on the server, the same one that gets new orders." />
                <p className="text-xs text-gray-500">
                  Holidays and other days with no bookings: <Link href="/mobile-app/closed-days" className="font-semibold text-[#0070CC] hover:underline">Closed days</Link>.
                  Prices of paid services: <Link href="/mobile-app/services" className="font-semibold text-[#0070CC] hover:underline">Services &amp; prices</Link>.
                </p>
              </Card>
              )}

              {part.id === "closed-days" && (
              <Card icon={LuCalendarX} title="Closed days" description="Days customers can't pick in the app at any branch, e.g. holidays. For one branch only, or to hold back some hours, use Appointments → Manage a day.">
                <div>
                  <p className="text-xs font-semibold text-gray-600">Add a closed day</p>
                  <div className="flex flex-wrap items-center gap-2 mt-2">
                    <input type="date" value={closedInput} min={todayInIndia()} onChange={(e) => setClosedInput(e.target.value)}
                      className="rounded-xl border border-gray-200 px-3 py-2 text-sm" />
                    <button type="button" disabled={!closedInput || config.booking.closed_dates.includes(closedInput)}
                      onClick={() => { set("booking.closed_dates", [...config.booking.closed_dates, closedInput].sort()); setClosedInput(""); }}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:border-[#04A9FF] hover:text-[#04A9FF] disabled:opacity-40">
                      <FiPlus size={14} /> Add
                    </button>
                  </div>
                  {config.booking.closed_dates.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {config.booking.closed_dates.map((d) => (
                        <span key={d} className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-lg bg-rose-50 text-rose-800 text-xs font-semibold">
                          {formatDay(d, { long: true })}
                          <button type="button" aria-label={`Remove ${d}`} onClick={() => set("booking.closed_dates", config.booking.closed_dates.filter((x) => x !== d))}
                            className="w-5 h-5 inline-flex items-center justify-center rounded hover:bg-rose-100"><FiX size={12} /></button>
                        </span>
                      ))}
                    </div>
                  )}
                  {config.booking.closed_dates.length === 0 && <p className="text-xs text-gray-400 mt-3">No closed days. Customers can pick any day.</p>}
                  {errors["booking.closed_dates"] && <p className="text-xs text-rose-600 mt-1">{errors["booking.closed_dates"]}</p>}
                </div>
              </Card>
              )}

              {part.id === "services" && (
                <Card icon={FiCreditCard} title="Services & prices" description="What customers can book in the app: servicing, with any add-ons they choose. It is paid online before the booking is made.">
                  {Array.isArray(config.booking.services) && payments?.ready ? (
                    <PaidServices services={config.booking.services} addons={Array.isArray(config.booking.addons) ? config.booking.addons : []} gst={config.booking.gst_percent}
                      errors={errors} payments={payments}
                      onServices={(v) => set("booking.services", v)} onAddons={(v) => set("booking.addons", v)} onGst={(v) => set("booking.gst_percent", v)} />
                  ) : (
                    <p className="flex items-start gap-2 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                      <FiInfo size={15} className="mt-0.5 flex-shrink-0" />
                      <span>Paid services need the 2026-12-21 database update on the server first. Until then, the app offers only the free consultation.</span>
                    </p>
                  )}
                </Card>
              )}

              {part.id === "contact" && (
              <Card icon={FiPhone} title="Call & WhatsApp" description="Used by the app's Call and WhatsApp buttons (branch numbers stay as they are).">
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Phone" error={errors["contact.phone"]}>
                    <input value={config.contact.phone} onChange={(e) => set("contact.phone", e.target.value)} className={inputCls(errors["contact.phone"])} />
                  </Field>
                  <Field label="WhatsApp" hint="With country code, e.g. 917980221032." error={errors["contact.whatsapp"]}>
                    <input value={config.contact.whatsapp} onChange={(e) => set("contact.whatsapp", e.target.value)} className={inputCls(errors["contact.whatsapp"])} />
                  </Field>
                </div>
                {"call_me" in config.contact && (
                  <Toggle checked={config.contact.call_me} onChange={(v) => set("contact.call_me", v)}
                    label="“Call me” button in the app"
                    hint="Customers who are signed in can ask for a call. They appear in Leads as “Call me” until you have called them and added a note." />
                )}
              </Card>
              )}
            </div>

            {/* Preview: for the parts that change the Home screen. */}
            {part.preview && (
            <aside className="xl:sticky xl:top-36">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-bold text-gray-800">Preview</p>
                <div className="inline-flex p-0.5 bg-gray-100 rounded-lg">
                  <button onClick={() => setDark(false)} aria-label="Light preview"
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 ${!dark ? "bg-white shadow-sm text-gray-900" : "text-gray-500"}`}><FiSun size={12} /> Light</button>
                  <button onClick={() => setDark(true)} aria-label="Dark preview"
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1 ${dark ? "bg-white shadow-sm text-gray-900" : "text-gray-500"}`}><FiMoon size={12} /> Dark</button>
                </div>
              </div>
              <PhonePreview config={config} festival={festival} labels={labels} dark={dark} />
              <p className="text-xs text-gray-400 text-center mt-3">
                {colors.source === "festival" ? `Showing the “${festival.name}” festival theme.` : "Showing your app colours."} A sketch of the Home screen.
              </p>
            </aside>
            )}
          </div>
        </>
      )}

      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold max-w-sm ${toast.ok ? "bg-slate-900 text-white" : "bg-rose-600 text-white"}`}>
          {toast.ok ? <FiCheckCircle size={16} className="text-emerald-400 flex-shrink-0" /> : <FiAlertCircle size={16} className="flex-shrink-0" />}
          {toast.text}
        </div>
      )}
    </AdminLayout>
  );
}
