import { useCallback, useEffect, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { API_BASE } from "@/components/AdminContext";
import { fmtEstimate, fmtLongDate, fmtTime } from "@/components/queue";
import { FiCheckCircle, FiClock, FiMessageCircle, FiPhone, FiRefreshCw, FiUserX, FiXCircle, FiBell } from "react-icons/fi";

// A customer's own token, opened from the link sent on WhatsApp or printed
// on their slip. No login: the 10-character code is the key.

const POLL_MS = 20000;
const BRAND = "#0070CC";

function ago(ms) {
  const s = Math.round(ms / 1000);
  if (s < 10) return "just now";
  if (s < 60) return `${s} seconds ago`;
  const m = Math.round(s / 60);
  return `${m} minute${m === 1 ? "" : "s"} ago`;
}

export default function TrackToken() {
  const router = useRouter();
  const { code } = router.query;
  const [data, setData] = useState(null);
  const [missing, setMissing] = useState(false);
  const [offline, setOffline] = useState(false);
  const [loading, setLoading] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const lastStatus = useRef(null);

  const load = useCallback(async () => {
    if (!code) return;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/v1/queue/ticket/${encodeURIComponent(code)}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (res.status === 404) { setMissing(true); return; }
      const body = await res.json();
      if (!res.ok || !body?.status) throw new Error("bad");
      setData(body);
      setMissing(false);
      setOffline(false);
      setUpdatedAt(Date.now());
      const status = body.ticket.status;
      if (lastStatus.current && lastStatus.current !== "serving" && status === "serving") {
        try { navigator.vibrate?.([300, 150, 300]); } catch {}
      }
      lastStatus.current = status;
    } catch {
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    if (!router.isReady) return;
    load();
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, POLL_MS);
    const onVis = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
  }, [router.isReady, load]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  const t = data?.ticket;
  const contact = data?.contact || {};

  let card = null;
  if (t) {
    if (!data.is_today && ["waiting", "serving"].includes(t.status)) {
      card = { tone: "bg-gray-50 text-gray-800 ring-gray-200", icon: FiClock, title: "This token has expired", text: `It was for ${fmtLongDate(t.date)}.` };
    } else if (t.status === "waiting") {
      const n = t.people_ahead ?? 0;
      card = n === 0
        ? { tone: "bg-amber-50 text-amber-900 ring-amber-200", icon: FiBell, title: "You're next!", text: "Please stay in the waiting area. Your token will be called soon." }
        : { tone: "bg-sky-50 text-sky-900 ring-sky-200", icon: FiClock, title: `${n} ${n === 1 ? "person" : "people"} ahead of you`, text: `Estimated wait: ${fmtEstimate(t.est_wait_min)}. You can step out, but please be back in time.` };
    } else if (t.status === "serving") {
      card = { tone: "bg-emerald-50 text-emerald-900 ring-emerald-200", icon: FiBell, title: "It's your turn!", text: `Please go to ${t.counter || "the front desk"} now.` };
    } else if (t.status === "done") {
      card = { tone: "bg-emerald-50 text-emerald-900 ring-emerald-200", icon: FiCheckCircle, title: "Thank you for visiting", text: "We hope to see you again soon." };
    } else if (t.status === "skipped") {
      card = { tone: "bg-rose-50 text-rose-900 ring-rose-200", icon: FiUserX, title: "We called you but couldn't find you", text: "Please speak to the front desk and we'll put you back in the queue." };
    } else {
      card = { tone: "bg-gray-50 text-gray-800 ring-gray-200", icon: FiXCircle, title: "This token isn't in the queue", text: "If this is a mistake, please speak to the front desk." };
    }
  }
  const Icon = card?.icon;
  const showDots = t?.status === "waiting" && data?.is_today && t.people_ahead > 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 to-white">
      <Head>
        <title>{t ? `Token ${t.token}` : "Your token"} - Indian Hair World</title>
        <meta name="robots" content="noindex, nofollow" />
        <meta name="theme-color" content={BRAND} />
      </Head>

      <div className="max-w-md mx-auto px-5 py-6">
        <header className="flex items-center gap-3">
          <div className="rounded-xl text-white font-black px-2.5 py-1.5 text-sm" style={{ background: BRAND }}>IHW</div>
          <div>
            <p className="font-bold text-gray-900 leading-tight">Indian Hair World</p>
            <p className="text-xs text-gray-500">{t?.branch?.name || "Your place in the queue"}</p>
          </div>
        </header>

        {missing ? (
          <div className="mt-10 bg-white rounded-3xl shadow-sm ring-1 ring-gray-100 p-6 text-center">
            <FiXCircle className="mx-auto text-gray-300" size={36} />
            <p className="font-bold text-gray-900 mt-3">We couldn&apos;t find this token</p>
            <p className="text-sm text-gray-500 mt-1">Please check the link, or ask at the front desk.</p>
          </div>
        ) : !t ? (
          <div className="mt-8 space-y-3">
            <div className="h-44 bg-white rounded-3xl ring-1 ring-gray-100 animate-pulse" />
            <div className="h-24 bg-white rounded-3xl ring-1 ring-gray-100 animate-pulse" />
            {offline && <p className="text-center text-sm text-gray-500">Couldn&apos;t connect. Check your internet and try again.</p>}
          </div>
        ) : (
          <>
            <div className="mt-6 bg-white rounded-3xl shadow-sm ring-1 ring-gray-100 p-6 text-center">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-gray-400">Your token</p>
              <p className="text-7xl font-black text-gray-900 tracking-tight leading-none mt-2">{t.token}</p>
              <p className="text-sm text-gray-500 mt-3">{t.name ? `${t.name} · ` : ""}{t.service_name}</p>
              <p className="text-xs text-gray-400 mt-0.5">Checked in at {fmtTime(t.checked_in_at)}</p>
            </div>

            <div className={`mt-4 rounded-3xl ring-1 p-5 ${card.tone}`} role="status" aria-live="polite">
              <div className="flex items-start gap-3">
                <Icon size={22} className="shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-lg leading-snug">{card.title}</p>
                  <p className="text-sm mt-1 opacity-90">{card.text}</p>
                </div>
              </div>
              {showDots && (
                <div className="flex items-center gap-1.5 mt-4 flex-wrap" aria-hidden="true">
                  {[...Array(Math.min(t.people_ahead, 12))].map((_, i) => <span key={i} className="w-3 h-3 rounded-full bg-sky-300" />)}
                  {t.people_ahead > 12 && <span className="text-xs font-semibold">+{t.people_ahead - 12}</span>}
                  <span className="w-4 h-4 rounded-full ring-2 ring-offset-1 ring-sky-600" style={{ background: BRAND }} title="You" />
                </div>
              )}
            </div>

            {data.is_today && data.now_serving.length > 0 && (
              <div className="mt-4 bg-white rounded-3xl ring-1 ring-gray-100 p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-gray-400">Now serving</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {data.now_serving.map((s) => (
                    <span key={`${s.token}-${s.counter}`} className="inline-flex items-baseline gap-1.5 rounded-xl bg-gray-50 ring-1 ring-gray-100 px-3 py-1.5">
                      <b className="text-gray-900">{s.token}</b><span className="text-xs text-gray-500">{s.counter}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
              <span>{offline ? "Couldn't refresh. Retrying…" : `Updated ${ago(now - updatedAt)} · refreshes by itself`}</span>
              <button onClick={load} className="inline-flex items-center gap-1 font-semibold" style={{ color: BRAND }}>
                <FiRefreshCw size={12} className={loading ? "animate-spin" : ""} /> Refresh
              </button>
            </div>

            {(contact.phone || contact.whatsapp) && (
              <div className="grid grid-cols-2 gap-2 mt-6">
                {contact.phone && (
                  <a href={`tel:${contact.phone}`} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-white ring-1 ring-gray-200 py-3 text-sm font-semibold text-gray-800">
                    <FiPhone size={15} /> Call us
                  </a>
                )}
                {contact.whatsapp && (
                  <a href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(`Hi, I have token ${t.token} at ${t.branch?.name || "your branch"}.`)}`}
                    target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-3 text-sm font-semibold text-white">
                    <FiMessageCircle size={15} /> WhatsApp
                  </a>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
