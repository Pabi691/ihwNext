import { useCallback, useEffect, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { API_BASE } from "@/components/AdminContext";
import { fmtEstimate, fmtLongDate, fmtTime } from "@/components/queue";
import {
  LuBellRing, LuHourglass, LuCircleCheckBig, LuClock, LuUserX, LuCircleX, LuMapPin, LuRefreshCw, LuPhone,
  LuMessageCircle, LuWifiOff, LuUser, LuSparkles, LuLogIn, LuCalendar, LuDoorOpen, LuStore, LuCheck,
  LuMessagesSquare, LuScissors,
} from "react-icons/lu";

// A customer's own token, opened from the link sent on WhatsApp or printed
// on their slip. No login: the 10-character code is the key.
// Always dark: it is the brand's "boarding pass", the same on every phone.

const POLL_MS = 20000;

function ago(ms) {
  const s = Math.round(ms / 1000);
  if (s < 10) return "just now";
  if (s < 60) return `${s} seconds ago`;
  const m = Math.round(s / 60);
  return `${m} minute${m === 1 ? "" : "s"} ago`;
}

// ---- look per state ---------------------------------------------------------------
const ACCENTS = {
  blue: { rgb: "0, 153, 255", hex: "#0099FF", light: "#7DD3FC", text: "text-sky-300", chip: "bg-sky-400/10 text-sky-300 ring-sky-400/25" },
  amber: { rgb: "245, 158, 11", hex: "#F59E0B", light: "#FDE68A", text: "text-amber-300", chip: "bg-amber-400/10 text-amber-300 ring-amber-400/25" },
  emerald: { rgb: "16, 185, 129", hex: "#10B981", light: "#A7F3D0", text: "text-emerald-300", chip: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/25" },
  rose: { rgb: "244, 63, 94", hex: "#F43F5E", light: "#FECDD3", text: "text-rose-300", chip: "bg-rose-400/10 text-rose-300 ring-rose-400/25" },
  slate: { rgb: "148, 163, 184", hex: "#94A3B8", light: "#E2E8F0", text: "text-slate-300", chip: "bg-slate-400/10 text-slate-300 ring-slate-400/20" },
};

/** What to show for this ticket: tone, words and where it is in the journey. */
function describe(t, isToday) {
  if (!isToday && ["waiting", "serving"].includes(t.status)) {
    return { kind: "expired", accent: "slate", icon: LuClock, pill: "Expired", title: "This token has expired", text: `It was for ${fmtLongDate(t.date)}.`, step: -1 };
  }
  if (t.status === "waiting") {
    const n = t.people_ahead ?? 0;
    return n === 0
      ? { kind: "next", accent: "amber", icon: LuBellRing, pill: "You're next", title: "You're next!", text: "Please stay in the waiting area. Your token will be called soon.", step: 1 }
      : { kind: "waiting", accent: "blue", icon: LuHourglass, pill: "In queue", title: `${n} ${n === 1 ? "person" : "people"} ahead of you`, text: `Estimated wait: ${fmtEstimate(t.est_wait_min)}. You can step out, but please be back in time.`, step: 1 };
  }
  if (t.status === "serving") {
    return { kind: "serving", accent: "emerald", icon: LuBellRing, pill: "Your turn", title: "It's your turn!", text: `Please go to ${t.counter || "the front desk"} now.`, step: 2 };
  }
  if (t.status === "done") {
    return { kind: "done", accent: "emerald", icon: LuCircleCheckBig, pill: "Completed", title: "Thank you for visiting", text: "We hope to see you again soon.", step: 3 };
  }
  if (t.status === "skipped") {
    return { kind: "skipped", accent: "rose", icon: LuUserX, pill: "Missed", title: "We called you but couldn't find you", text: "Please speak to the front desk and we'll put you back in the queue.", step: 2 };
  }
  return { kind: "gone", accent: "slate", icon: LuCircleX, pill: "Not in queue", title: "This token isn't in the queue", text: "If this is a mistake, please speak to the front desk.", step: -1 };
}

/**
 * Which line the customer waits in: the consultation, or their service
 * (with a tick when they've already had the consultation). Older servers
 * send no line: then nothing is shown.
 */
function WaitingFor({ t }) {
  if (!t.line) return null;
  const consult = t.line === "consult";
  const Icon = consult ? LuMessagesSquare : LuScissors;
  return (
    <div className="mt-5 flex flex-wrap items-center gap-2">
      {t.consulted && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/25">
          <LuCheck className="h-3.5 w-3.5" /> Consultation done
        </span>
      )}
      <span className={`inline-flex min-w-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ring-1 ${consult ? "bg-indigo-400/10 text-indigo-200 ring-indigo-400/25" : "bg-teal-400/10 text-teal-200 ring-teal-400/25"}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">Waiting for {consult ? "your consultation" : t.service_name || "your service"}</span>
      </span>
    </div>
  );
}

/**
 * How many people were ahead when this phone first saw the token (kept per
 * token), so the ring can show how far the customer has moved since.
 */
function useStartAhead(code, t) {
  const [start, setStart] = useState(null);
  useEffect(() => {
    if (!code || !t || t.status !== "waiting" || typeof t.people_ahead !== "number") return;
    const key = `ihw:q:start:${code}`;
    let saved = null;
    try { saved = Number(localStorage.getItem(key)); } catch {}
    const next = Math.max(Number.isFinite(saved) ? saved : 0, t.people_ahead);
    try { localStorage.setItem(key, String(next)); } catch {}
    setStart(next);
  }, [code, t]);
  return start;
}

function journeyProgress(info, t, start) {
  if (info.kind === "serving" || info.kind === "done") return 1;
  if (info.kind === "next") return 0.86;
  if (info.kind === "waiting") {
    const ahead = t.people_ahead ?? 0;
    const s = Math.max(start ?? ahead, ahead);
    return s > 0 ? 0.12 + 0.68 * ((s - ahead) / s) : 0.12;
  }
  return 0;
}

// ---- pieces -------------------------------------------------------------------------
function Backdrop({ accent }) {
  const a = ACCENTS[accent];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.10) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          WebkitMaskImage: "radial-gradient(ellipse 90% 55% at 50% 0%, #000 30%, transparent 100%)",
          maskImage: "radial-gradient(ellipse 90% 55% at 50% 0%, #000 30%, transparent 100%)",
        }}
      />
      <div className="absolute -top-48 left-1/2 h-[560px] w-[760px] max-w-[200vw] -translate-x-1/2 rounded-full"
        style={{ background: `radial-gradient(circle, rgba(${a.rgb}, 0.24) 0%, rgba(${a.rgb}, 0) 65%)` }} />
      <div className="absolute -bottom-40 left-1/2 h-[380px] w-[620px] max-w-[180vw] -translate-x-1/2 rounded-full"
        style={{ background: `radial-gradient(circle, rgba(${a.rgb}, 0.08) 0%, rgba(${a.rgb}, 0) 65%)` }} />
    </div>
  );
}

/** Glass panel; `beam` adds the rotating border light in the state's colour. */
function Glass({ children, className = "", beam = null, innerClassName = "" }) {
  return (
    <div className={`relative overflow-hidden rounded-[28px] ${beam ? "p-[1.5px]" : ""} ${className}`}>
      {beam && (
        <div aria-hidden className="pointer-events-none absolute -inset-[120%] animate-beam-spin opacity-90"
          style={{ background: `conic-gradient(from 0deg, transparent 0deg, transparent 270deg, ${beam} 330deg, transparent 360deg)` }} />
      )}
      <div className={`relative h-full overflow-hidden border border-white/10 bg-[#0c1018]/90 backdrop-blur-xl ${beam ? "rounded-[26.5px]" : "rounded-[28px]"} ${innerClassName}`}>
        {children}
      </div>
    </div>
  );
}

/** Progress ring with a watch-face scale around the token number. */
function TokenRing({ progress, accent, kind, live, children }) {
  const a = ACCENTS[accent];
  const size = 248;
  const c = size / 2;
  const stroke = 10;
  const r = c - 30;
  const len = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(progress));
    return () => cancelAnimationFrame(id);
  }, [progress]);
  const ticks = 60;
  const call = kind === "serving" || kind === "next";

  return (
    <div className="relative mx-auto grid place-items-center" style={{ width: size, height: size }}>
      {call && (
        <>
          <span className="absolute inset-[30px] rounded-full motion-safe:animate-ping" style={{ background: `rgba(${a.rgb}, 0.10)`, animationDuration: "2.2s" }} />
          <span className="absolute inset-[18px] rounded-full" style={{ boxShadow: `0 0 60px 6px rgba(${a.rgb}, 0.25)` }} />
        </>
      )}
      {/* soft inner disc */}
      <div className="absolute inset-[38px] rounded-full"
        style={{ background: `radial-gradient(circle at 50% 30%, rgba(${a.rgb}, 0.16), rgba(12, 16, 24, 0.6) 70%)`, boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }} />
      {/* rotating sweep: the queue is live */}
      {live && (
        <div className="absolute inset-[14px] rounded-full motion-safe:animate-beam-spin"
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, transparent 290deg, rgba(${a.rgb}, 0.45) 355deg, transparent 360deg)`,
            WebkitMaskImage: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))",
            maskImage: "radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 2px))",
            animationDuration: "4s",
          }} />
      )}

      <svg className="absolute inset-0" viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <defs>
          <linearGradient id="ihwTokenRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={a.light} />
            <stop offset="100%" stopColor={a.hex} />
          </linearGradient>
        </defs>
        {Array.from({ length: ticks }).map((_, i) => {
          const ang = (i / ticks) * 2 * Math.PI - Math.PI / 2;
          const major = i % 5 === 0;
          const lit = i / ticks <= shown && shown > 0;
          const r1 = r + 15;
          const r2 = r + (major ? 22 : 19);
          return (
            <line key={i}
              x1={c + r1 * Math.cos(ang)} y1={c + r1 * Math.sin(ang)} x2={c + r2 * Math.cos(ang)} y2={c + r2 * Math.sin(ang)}
              stroke={lit ? a.hex : "rgba(255,255,255,0.14)"} strokeOpacity={lit ? (major ? 0.95 : 0.6) : 1}
              strokeWidth={major ? 2 : 1.2} strokeLinecap="round"
              style={{ transition: "stroke 600ms ease" }} />
          );
        })}
        <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} />
        <circle cx={c} cy={c} r={r} fill="none" stroke="url(#ihwTokenRing)" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={len} strokeDashoffset={len * (1 - shown)} transform={`rotate(-90 ${c} ${c})`}
          style={{ transition: "stroke-dashoffset 1.4s cubic-bezier(0.16, 1, 0.3, 1)", filter: `drop-shadow(0 0 8px rgba(${a.rgb}, 0.65))` }} />
        {/* the head of the arc travels along it (rotating a group keeps it on the circle) */}
        {shown > 0 && shown < 1 && (
          <g style={{ transform: `rotate(${shown * 360}deg)`, transformOrigin: `${c}px ${c}px`, transition: "transform 1.4s cubic-bezier(0.16, 1, 0.3, 1)" }}>
            <circle cx={c} cy={c - r} r="7" fill="#fff" style={{ filter: `drop-shadow(0 0 10px ${a.hex})` }} />
          </g>
        )}
      </svg>

      <div className="relative z-10 text-center">{children}</div>
    </div>
  );
}

function TokenNumber({ token, accent }) {
  const a = ACCENTS[accent];
  const m = String(token).match(/^(.*?)-?(\d+)$/);
  const prefix = m && m[1] ? m[1] : "";
  const digits = m ? m[2] : String(token);
  const size = digits.length <= 3 ? "text-[78px]" : digits.length === 4 ? "text-[64px]" : "text-[50px]";
  return (
    <div key={token} className="animate-rise-in">
      {prefix && (
        <span className={`mb-1 inline-block rounded-md px-2 py-0.5 text-[11px] font-bold tracking-[0.2em] ring-1 ${a.chip}`}>{prefix}</span>
      )}
      <div
        className={`${size} bg-clip-text font-black leading-none tracking-tight text-transparent tabular-nums`}
        style={{
          backgroundImage: `linear-gradient(180deg, #ffffff 30%, ${a.light} 75%, ${a.hex} 120%)`,
          filter: `drop-shadow(0 0 22px rgba(${a.rgb}, 0.45))`,
        }}
      >
        {digits}
      </div>
    </div>
  );
}

function StatusPill({ info }) {
  const a = ACCENTS[info.accent];
  const live = ["waiting", "next", "serving"].includes(info.kind);
  return (
    <span className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ring-1 ${a.chip}`}>
      <span className="relative flex h-1.5 w-1.5">
        {live && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ background: a.hex }} />}
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full" style={{ background: a.hex }} />
      </span>
      {info.pill}
    </span>
  );
}

function Detail({ icon: Icon, label, value }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
        <Icon className="h-3 w-3" /> {label}
      </div>
      <div className="mt-1 truncate text-sm font-semibold text-slate-100">{value || "—"}</div>
    </div>
  );
}

/** Desk ← people ahead ← you. */
function QueueLine({ ahead, accent }) {
  const a = ACCENTS[accent];
  const shown = Math.min(ahead, 6);
  return (
    <div className="mt-5" aria-hidden>
      <div className="relative flex items-center justify-between gap-2">
        <div className="absolute inset-x-6 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-white/25 via-white/10 to-white/25" />
        <span className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#121826] text-slate-300">
          <LuDoorOpen className="h-4 w-4" />
        </span>
        <div className="relative z-10 flex flex-1 items-center justify-center gap-1.5">
          {ahead === 0 ? (
            <span className="rounded-full bg-[#0c1018] px-2 text-[11px] font-semibold text-slate-400">nobody ahead</span>
          ) : (
            <>
              {Array.from({ length: shown }).map((_, i) => (
                <span key={i} className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-[#121826] text-slate-400 motion-safe:animate-queue-hop"
                  style={{ animationDelay: `${i * 0.15}s` }}>
                  <LuUser className="h-3.5 w-3.5" />
                </span>
              ))}
              {ahead > shown && (
                <span className="rounded-full bg-[#121826] px-2 py-1 text-[11px] font-bold text-slate-300 ring-1 ring-white/10">+{ahead - shown}</span>
              )}
            </>
          )}
        </div>
        <span className="relative z-10 flex h-10 shrink-0 items-center justify-center rounded-xl px-3 text-xs font-black text-white"
          style={{ background: `linear-gradient(135deg, ${a.hex}, rgba(${a.rgb}, 0.6))`, boxShadow: `0 0 24px rgba(${a.rgb}, 0.55)` }}>
          You
        </span>
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        <span>Counter</span>
        <span>Your place</span>
      </div>
    </div>
  );
}

function Stat({ label, children, accent }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
      <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{label}</div>
      <div className={`mt-1 text-xl font-black leading-tight ${accent ? ACCENTS[accent].text : "text-white"}`}>{children}</div>
    </div>
  );
}

/** Checked in → Waiting → Your turn → Done. */
function Journey({ info, t }) {
  const a = ACCENTS[info.accent];
  const missed = info.kind === "skipped";
  const steps = [
    { label: "Checked in", time: fmtTime(t.checked_in_at) },
    { label: "Waiting", time: "" },
    { label: missed ? "Missed" : "Your turn", time: fmtTime(t.called_at) },
    { label: "Done", time: fmtTime(t.completed_at) },
  ];
  return (
    <ol className="mt-5 grid grid-cols-4 gap-1" aria-label="Your visit">
      {steps.map((s, i) => {
        const done = i < info.step || (info.kind === "done" && i === 3);
        const current = i === info.step && info.kind !== "done";
        const bar = i < 3;
        return (
          <li key={s.label} className="relative flex flex-col items-center text-center">
            {bar && (
              <span className="absolute left-1/2 top-[11px] h-0.5 w-full"
                style={{ background: i < info.step ? `linear-gradient(90deg, ${a.hex}, rgba(${a.rgb}, 0.5))` : "rgba(255,255,255,0.08)" }} />
            )}
            <span
              className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-black ${current ? "motion-safe:animate-pulse" : ""}`}
              style={
                done || current
                  ? { background: a.hex, color: "#07090e", boxShadow: `0 0 14px rgba(${a.rgb}, 0.7)` }
                  : { background: "#121826", color: "#64748b", border: "1px solid rgba(255,255,255,0.1)" }
              }
            >
              {done ? <LuCheck className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span className={`mt-1.5 text-[10px] font-bold leading-tight ${done || current ? "text-slate-100" : "text-slate-500"}`}>{s.label}</span>
            <span className="text-[10px] text-slate-500">{(done || current) && s.time ? s.time : " "}</span>
          </li>
        );
      })}
    </ol>
  );
}

// ---- page ---------------------------------------------------------------------------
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
  const info = t ? describe(t, data.is_today) : null;
  const start = useStartAhead(code, t);
  const accent = info?.accent || (missing ? "slate" : "blue");
  const a = ACCENTS[accent];
  const Icon = info?.icon;
  const live = info && ["waiting", "next", "serving"].includes(info.kind);
  const callBeam = info && (info.kind === "serving" || info.kind === "next") ? a.hex : null;

  const title = !t ? "Your token" : info.kind === "serving" ? `🔔 It's your turn! · Token ${t.token}` : `Token ${t.token}`;

  return (
    <div className="relative min-h-[100dvh] bg-[#07090e] text-slate-100 [color-scheme:dark]">
      <Head>
        <title>{`${title} - Indian Hair World`}</title>
        <meta name="robots" content="noindex, nofollow" />
        {/* dark even for phones that chose the light admin theme, overscroll included */}
        <style>{"html,body{background:#07090e}"}</style>
      </Head>
      <Backdrop accent={accent} />

      <div className="relative mx-auto max-w-md px-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-5">
        {/* Brand */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0099FF] to-sky-700 text-xs font-black tracking-tight text-white shadow-[0_0_22px_rgba(0,153,255,0.5)]">
              IHW
            </span>
            <div className="min-w-0">
              <p className="truncate font-bold leading-tight text-white">Indian Hair World</p>
              <p className="flex items-center gap-1 truncate text-xs text-slate-400">
                <LuMapPin className="h-3 w-3 shrink-0" />
                {t?.branch?.name || "Your place in the queue"}
              </p>
            </div>
          </div>
          {t && (
            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              offline ? "border-amber-500/30 bg-amber-500/10 text-amber-300" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
            }`}>
              {offline ? <LuWifiOff className="h-3 w-3" /> : (
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
              )}
              {offline ? "Offline" : "Live"}
            </span>
          )}
        </header>

        {missing ? (
          <Glass className="mt-10" innerClassName="p-7 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-slate-400">
              <LuCircleX className="h-6 w-6" />
            </span>
            <p className="mt-4 text-lg font-bold text-white">We couldn&apos;t find this token</p>
            <p className="mt-1 text-sm text-slate-400">Please check the link, or ask at the front desk.</p>
          </Glass>
        ) : !t ? (
          <div className="mt-6 space-y-4">
            <Glass innerClassName="flex flex-col items-center p-8">
              <div className="h-[200px] w-[200px] animate-pulse rounded-full border-[10px] border-white/[0.06]" />
              <div className="mt-6 h-3 w-40 animate-pulse rounded-full bg-white/[0.06]" />
            </Glass>
            <div className="h-32 animate-pulse rounded-[28px] border border-white/10 bg-white/[0.03]" />
            {offline && <p className="text-center text-sm text-slate-400">Couldn&apos;t connect. Check your internet and try again.</p>}
          </div>
        ) : (
          <>
            {/* The ticket */}
            <Glass className="mt-6 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]" beam={callBeam}>
              <div className="px-5 pb-6 pt-5 text-center">
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-slate-400">Your token</p>
                <div className="mt-1">
                  <TokenRing progress={journeyProgress(info, t, start)} accent={info.accent} kind={info.kind} live={live}>
                    <TokenNumber token={t.token} accent={info.accent} />
                    <StatusPill info={info} />
                  </TokenRing>
                </div>
              </div>

              {/* perforation */}
              <div className="relative flex items-center" aria-hidden>
                <span className="absolute -left-3 h-6 w-6 rounded-full border border-white/10 bg-[#07090e]" />
                <div className="mx-6 w-full border-t-2 border-dashed border-white/10" />
                <span className="absolute -right-3 h-6 w-6 rounded-full border border-white/10 bg-[#07090e]" />
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-4 px-6 pb-6 pt-5">
                <Detail icon={LuUser} label="Name" value={t.name} />
                <Detail icon={LuSparkles} label="Service" value={t.service_name} />
                <Detail icon={LuLogIn} label="Checked in" value={fmtTime(t.checked_in_at)} />
                <Detail icon={LuCalendar} label="Date" value={data.is_today ? "Today" : fmtLongDate(t.date)} />
              </div>
            </Glass>

            {/* Where you are */}
            <Glass className="mt-4" beam={info.kind === "serving" ? a.hex : null} innerClassName="p-5" >
              <div role="status" aria-live="polite">
                <div className="flex items-start gap-3.5">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border"
                    style={{ background: `rgba(${a.rgb}, 0.12)`, color: a.light, borderColor: `rgba(${a.rgb}, 0.35)`, boxShadow: `0 0 24px rgba(${a.rgb}, 0.25)` }}>
                    <Icon className={`h-5 w-5 ${info.kind === "serving" || info.kind === "next" ? "origin-top motion-safe:animate-wiggle" : ""}`} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-lg font-bold leading-snug text-white">{info.title}</p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-400">{info.text}</p>
                  </div>
                </div>

                {info.kind === "serving" && (
                  <div className="mt-5 rounded-2xl border px-4 py-4 text-center"
                    style={{ borderColor: `rgba(${a.rgb}, 0.35)`, background: `linear-gradient(180deg, rgba(${a.rgb}, 0.16), rgba(${a.rgb}, 0.04))` }}>
                    <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-emerald-300/80">Please go to</p>
                    <p className="mt-1 text-3xl font-black tracking-tight text-white" style={{ textShadow: `0 0 24px rgba(${a.rgb}, 0.6)` }}>
                      {t.counter || "Front desk"}
                    </p>
                    {t.called_at && <p className="mt-1 text-xs text-slate-400">Called at {fmtTime(t.called_at)}</p>}
                  </div>
                )}

                {(info.kind === "waiting" || info.kind === "next") && (
                  <>
                    <WaitingFor t={t} />
                    <div className="mt-3 grid grid-cols-2 gap-2.5">
                      <Stat label="Ahead of you" accent={info.accent}>{t.people_ahead ?? 0}</Stat>
                      <Stat label="Est. wait">
                        <span className="text-base sm:text-lg">{fmtEstimate(t.est_wait_min) || "—"}</span>
                      </Stat>
                    </div>
                    <QueueLine ahead={t.people_ahead ?? 0} accent={info.accent} />
                  </>
                )}

                {info.kind === "done" && t.completed_at && (
                  <p className="mt-4 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3 text-center text-sm text-slate-300">
                    Visit completed at <b className="text-white">{fmtTime(t.completed_at)}</b>
                  </p>
                )}

                {info.step >= 0 && <Journey info={info} t={t} />}
              </div>
            </Glass>

            {/* Now serving */}
            {data.is_today && data.now_serving?.length > 0 && (
              <Glass className="mt-4" innerClassName="p-5">
                <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  Now serving
                </p>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {data.now_serving.map((s) => {
                    const mine = s.token === t.token;
                    return (
                      <div key={`${s.token}-${s.counter}`}
                        className={`rounded-2xl border px-3 py-2.5 ${mine ? "border-emerald-400/50 bg-emerald-400/10" : "border-white/[0.07] bg-white/[0.03]"}`}>
                        <div className="font-mono text-lg font-black tabular-nums text-white">{s.token}</div>
                        <div className="flex items-center gap-1 truncate text-[11px] text-slate-400">
                          <LuStore className="h-3 w-3 shrink-0" /> {s.counter || "Front desk"}{mine ? " · you" : ""}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Glass>
            )}

            {/* Freshness */}
            <div className="mt-4 flex items-center justify-between gap-3 px-1 text-xs text-slate-500">
              <span>{offline ? "Couldn't refresh. Retrying…" : `Updated ${ago(now - updatedAt)} · refreshes by itself`}</span>
              <button onClick={load}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 font-semibold text-sky-300 transition-colors active:bg-white/[0.08]">
                <LuRefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> Refresh
              </button>
            </div>

            {/* Contact */}
            {(contact.phone || contact.whatsapp) && (
              <div className={`mt-6 grid gap-2.5 ${contact.phone && contact.whatsapp ? "grid-cols-2" : "grid-cols-1"}`}>
                {contact.phone && (
                  <a href={`tel:${contact.phone}`}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] py-3.5 text-sm font-semibold text-white backdrop-blur transition-colors active:bg-white/[0.1]">
                    <LuPhone className="h-4 w-4 text-sky-300" /> Call us
                  </a>
                )}
                {contact.whatsapp && (
                  <a href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(`Hi, I have token ${t.token} at ${t.branch?.name || "your branch"}.`)}`}
                    target="_blank" rel="noopener noreferrer"
                    className="group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-500 to-green-600 py-3.5 text-sm font-bold text-white shadow-[0_0_28px_rgba(16,185,129,0.35)] transition-transform active:scale-[0.98]">
                    <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-1/2 animate-shimmer-sweep bg-gradient-to-r from-transparent via-white/30 to-transparent" />
                    <LuMessageCircle className="relative h-4 w-4" /> <span className="relative">WhatsApp</span>
                  </a>
                )}
              </div>
            )}

            {live && info.kind !== "serving" && (
              <p className="mt-8 text-center text-[11px] text-slate-600">
                Keep this page open — it updates on its own and buzzes when it&apos;s your turn.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
