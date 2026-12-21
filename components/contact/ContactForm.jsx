import { useState } from "react";
import { useNavigate } from "@/components/compat/router";
import { ENV } from "@/config/env";
import { showContactSoon } from "@/components/ContactSoonPopup";

export default function ContactForm() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
    website: "", // honeypot: hidden from people, bots fill it in
  });
  const navigate = useNavigate();

  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setStatus("");
    setSending(true);

    // 1. Save it in the CRM (Sales & Leads → Enquiries).
    let saved = false;
    try {
      const token = localStorage.getItem("userToken");
      const res = await fetch(`${ENV.API_URL}/api/v1/enquiries`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ source: "contact_form", ...form, page_url: window.location.pathname }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 422) {
        // Something the customer can fix (e.g. the phone number): say what.
        setError(data?.message || "Please check your details and try again.");
        setSending(false);
        return;
      }
      saved = res.ok && !!data?.status;
    } catch {
      /* fall through to the email copy */
    }

    // 2. Keep the email copy the team already gets (Formspree).
    let emailed = false;
    if (!form.website) {
      try {
        const { website, ...fields } = form;
        const res = await fetch("https://formspree.io/f/mvzkrwjd", {
          method: "POST",
          headers: { Accept: "application/json", "Content-Type": "application/json" },
          body: JSON.stringify(fields),
        });
        emailed = res.ok;
      } catch {
        /* the CRM copy is enough */
      }
    }

    setSending(false);
    if (saved || emailed) {
      if (typeof window.gtag === "function") {
        window.gtag("event", "generate_lead", { lead_source: "contact_form" });
      }
      setStatus("Message sent successfully!");
      showContactSoon({ name: form.name, phone: form.phone });
      setForm({ name: "", email: "", phone: "", message: "", website: "" });
      navigate('/thank-you-contact');
    } else {
      setError("Couldn't send your message. Please try again, or call us.");
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {status && <p className="text-green-600 text-sm">{status}</p>}
      {error && <p className="text-red-600 text-sm">{error}</p>}

      <input
        name="name"
        placeholder="Your Name"
        value={form.name}
        onChange={handleChange}
        required
        className="w-full border p-3 text-sm"
      />

      <input
        type="email"
        name="email"
        placeholder="Your Email"
        value={form.email}
        onChange={handleChange}
        required
        className="w-full border p-3 text-sm"
      />

      <input
        type="tel"
        name="phone"
        placeholder="Your Phone Number"
        value={form.phone}
        onChange={handleChange}
        required
        className="w-full border p-3 text-sm"
      />

      <textarea
        name="message"
        rows="4"
        placeholder="Your Message"
        value={form.message}
        onChange={handleChange}
        required
        className="w-full border p-3 text-sm"
      />

      <input
        type="text"
        name="website"
        value={form.website}
        onChange={handleChange}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] w-px h-px opacity-0"
      />

      <button disabled={sending} className="bg-[#04A9FF] px-6 py-2 font-semibold disabled:opacity-60">
        {sending ? "Sending..." : "Send Message"}
      </button>
    </form>
  );
}

