import React, { useEffect, useRef, useState } from "react";
import { ENV } from "@/config/env";
import { getGuestInfo } from "@/components/GuestInfoModal";
import { themeBgColor } from "@/styles/typography";
import { formatRupees } from "@/hooks/useMinOrder";

/** The cart lines as the customer sees them, for the CRM. */
export function cartToEnquiryItems(cart) {
  return (Array.isArray(cart) ? cart : []).map((item) => {
    const v = item.product_variation;
    const sameVariation = v && (v.id === item.prod_variation_id || item.prod_variation_id == null);
    const name = (sameVariation && v.variations_name) || item.prod_name || item.product?.prod_name || "Product";
    const price = Number((sameVariation ? v.sale_price : null) ?? item.sale_price);
    return {
      product_id: item.product_id ?? null,
      prod_variation_id: item.prod_variation_id ?? null,
      name: String(name).slice(0, 200),
      quantity: Number(item.quantity) || 1,
      price: Number.isFinite(price) ? price : null,
    };
  });
}

/**
 * "Send an enquiry" for a cart below the minimum order value. It lands in the
 * CRM (Sales & Leads → Enquiries) with the cart attached, and the team calls back.
 */
export default function EnquiryModal({ open, onClose, cart, cartTotal }) {
  const [form, setForm] = useState({ name: "", phone: "", email: "", message: "", website: "" });
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [failure, setFailure] = useState("");
  const [done, setDone] = useState(false);
  const firstField = useRef(null);
  const items = cartToEnquiryItems(cart);

  // Fill in what we already know about the customer.
  useEffect(() => {
    if (!open) return;
    setDone(false); setFailure(""); setErrors({});
    const guest = getGuestInfo();
    setForm((f) => ({
      ...f,
      name: f.name || guest?.name || "",
      phone: f.phone || guest?.mobile || "",
      message: f.message || "I'd like to buy the items in my cart. Please call me.",
    }));
    const token = typeof window !== "undefined" ? localStorage.getItem("userToken") : null;
    if (token) {
      fetch(`${ENV.API_URL}/api/v1/get_customer_details`, { headers: { Accept: "application/json", Authorization: `Bearer ${token}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const c = d?.customer_data;
          if (!c) return;
          setForm((f) => ({
            ...f,
            name: f.name || [c.first_name, c.last_name].filter(Boolean).join(" "),
            phone: f.phone || String(c.mobile_number || "").replace(/\D/g, "").slice(-10),
            email: f.email || c.email || "",
          }));
        })
        .catch(() => {});
    }
    setTimeout(() => firstField.current?.focus(), 50);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const validate = () => {
    const errs = {};
    if (form.name.trim().length < 2) errs.name = "Please enter your name";
    const digits = form.phone.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
    if (!/^[6-9]\d{9}$/.test(digits)) errs.phone = "Please enter a valid 10-digit mobile number";
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errs.email = "Please check your email";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async (e) => {
    e.preventDefault();
    setFailure("");
    if (!validate()) return;
    setSending(true);
    try {
      const token = localStorage.getItem("userToken");
      const res = await fetch(`${ENV.API_URL}/api/v1/enquiries`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          source: "cart",
          name: form.name.trim(),
          phone: form.phone,
          email: form.email.trim() || null,
          message: form.message.trim() || null,
          cart_items: items,
          cart_total: Math.round((Number(cartTotal) || 0) * 100) / 100,
          page_url: window.location.pathname,
          website: form.website,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.status) {
        setDone(true);
        if (typeof window.gtag === "function") {
          window.gtag("event", "generate_lead", { currency: "INR", value: Number(cartTotal) || 0, lead_source: "cart_enquiry" });
        }
      } else if (res.status === 429) {
        setFailure("You've sent a few enquiries already. Please wait a minute, or call us.");
      } else {
        setFailure(data?.message || "Couldn't send your enquiry. Please try again.");
      }
    } catch {
      setFailure("Network error. Please check your connection and try again.");
    }
    setSending(false);
  };

  const input = "w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#04A9FF]";

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="enquiry-title">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto">
        <button type="button" onClick={onClose} aria-label="Close"
          className="absolute right-3 top-3 w-9 h-9 rounded-full text-gray-400 hover:bg-gray-100 text-xl leading-none">×</button>

        {done ? (
          <div className="px-6 py-10 text-center">
            <div className="mx-auto w-14 h-14 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-3xl contact-soon-blink">✓</div>
            <h2 id="enquiry-title" className="mt-4 text-lg font-bold text-gray-900">Thank you, {form.name.trim().split(" ")[0]}!</h2>
            <p className="mt-2 text-sm text-gray-600">
              We&apos;ve received your enquiry. <b>Indian Hair World</b> will contact you soon on <b>+91 {form.phone.replace(/\D/g, "").slice(-10)}</b>.
            </p>
            <button type="button" onClick={onClose} className={`mt-6 ${themeBgColor} text-white px-6 py-2.5 rounded-lg font-semibold`}>
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate className="px-6 pt-6 pb-5 space-y-3">
            <div className="pr-8">
              <h2 id="enquiry-title" className="text-lg font-bold text-gray-900">Send us an enquiry</h2>
              <p className="text-sm text-gray-500 mt-0.5">
                We&apos;ll call you about your cart{cartTotal ? ` (${formatRupees(cartTotal)})` : ""} and help you with your order.
              </p>
            </div>

            {items.length > 0 && (
              <ul className="rounded-lg bg-gray-50 border border-gray-100 divide-y divide-gray-100 text-xs text-gray-700 max-h-28 overflow-y-auto">
                {items.map((i, idx) => (
                  <li key={idx} className="flex justify-between gap-3 px-3 py-1.5">
                    <span className="truncate">{i.quantity} × {i.name}</span>
                    {i.price != null && <span className="whitespace-nowrap text-gray-500">{formatRupees(i.price * i.quantity)}</span>}
                  </li>
                ))}
              </ul>
            )}

            <div>
              <label htmlFor="enq-name" className="text-xs font-semibold text-gray-700">Your name</label>
              <input id="enq-name" ref={firstField} value={form.name} onChange={set("name")} autoComplete="name" maxLength={120} className={input} />
              {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
            </div>
            <div>
              <label htmlFor="enq-phone" className="text-xs font-semibold text-gray-700">Mobile number</label>
              <input id="enq-phone" type="tel" inputMode="numeric" value={form.phone} onChange={set("phone")} autoComplete="tel" maxLength={16}
                placeholder="10-digit mobile number" className={input} />
              {errors.phone && <p className="text-xs text-red-600 mt-1">{errors.phone}</p>}
            </div>
            <div>
              <label htmlFor="enq-email" className="text-xs font-semibold text-gray-700">Email <span className="font-normal text-gray-400">(optional)</span></label>
              <input id="enq-email" type="email" value={form.email} onChange={set("email")} autoComplete="email" maxLength={190} className={input} />
              {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
            </div>
            <div>
              <label htmlFor="enq-message" className="text-xs font-semibold text-gray-700">Message <span className="font-normal text-gray-400">(optional)</span></label>
              <textarea id="enq-message" rows={3} value={form.message} onChange={set("message")} maxLength={2000} className={input} />
            </div>
            {/* Left empty by people; bots fill it in. */}
            <input type="text" name="website" value={form.website} onChange={set("website")} tabIndex={-1} autoComplete="off"
              aria-hidden="true" className="absolute -left-[9999px] w-px h-px opacity-0" />

            {failure && <p className="text-sm text-red-600">{failure}</p>}

            <button type="submit" disabled={sending}
              className={`w-full ${themeBgColor} text-white py-2.5 rounded-lg font-semibold disabled:opacity-60`}>
              {sending ? "Sending…" : "Send enquiry"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
