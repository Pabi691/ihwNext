import { useEffect, useRef, useState } from "react";

const EVENT = "ihw:contact-soon";
const SHOW_FOR_MS = 9000;

/**
 * Shows the "Indian Hair World will contact you soon" popup. Call it once a
 * customer's details have really been saved, from any form on the site.
 */
export function showContactSoon({ name = "", phone = "" } = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: { name, phone } }));
}

/**
 * Mounted once in _app, outside the page, so it stays up when a form moves the
 * customer to another page. It never blocks the page behind it.
 */
export default function ContactSoonPopup() {
  const [popup, setPopup] = useState(null); // { id, firstName, phone }
  const [paused, setPaused] = useState(false);
  const nextId = useRef(0);

  useEffect(() => {
    const onShow = (e) => {
      const digits = String(e.detail?.phone || "").replace(/\D/g, "").slice(-10);
      setPaused(false);
      setPopup({
        id: ++nextId.current, // a new id restarts the blink and the timer
        firstName: String(e.detail?.name || "").trim().split(/\s+/)[0].slice(0, 30),
        phone: digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : "",
      });
    };
    window.addEventListener(EVENT, onShow);
    return () => window.removeEventListener(EVENT, onShow);
  }, []);

  // Closes by itself, but not while someone is reading it (mouse over it).
  useEffect(() => {
    if (!popup || paused) return undefined;
    const t = setTimeout(() => setPopup(null), SHOW_FOR_MS);
    return () => clearTimeout(t);
  }, [popup, paused]);

  return (
    <div className="contact-soon" role="status" aria-live="polite">
      {popup && (
        <div key={popup.id} className="contact-soon-card"
          onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          <div className="contact-soon-brand">
            <img src="/logo.png" alt="Indian Hair World" width={500} height={150} />
            <button type="button" onClick={() => setPopup(null)} aria-label="Close">×</button>
          </div>
          <p className="contact-soon-title">Thank you{popup.firstName ? `, ${popup.firstName}` : ""}!</p>
          <p className="contact-soon-text">
            <span className="contact-soon-dot contact-soon-blink" aria-hidden="true" />
            <span>
              <b>Indian Hair World</b> will contact you soon
              {popup.phone ? <> on <span className="contact-soon-phone">{popup.phone}</span></> : null}.
            </span>
          </p>
        </div>
      )}
    </div>
  );
}
