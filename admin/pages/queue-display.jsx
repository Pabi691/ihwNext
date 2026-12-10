import { useCallback, useEffect, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { API_BASE } from "@/components/AdminContext";
import { announcement, chime, speak } from "@/components/queue";
import {
  LuArmchair, LuBellRing, LuClock, LuDoorOpen, LuMapPin, LuMaximize, LuMegaphone, LuMonitor, LuPlay,
  LuStar, LuUsers, LuVolume2, LuVolumeX, LuWifiOff, LuCircleCheckBig, LuMessagesSquare, LuScissors,
} from "react-icons/lu";

// With consultation and service rooms the branch has two lines: each waiting
// token is tagged, and the first of each line is marked "Next".
const TV_LINES = {
  consult: { label: "Consultation", icon: LuMessagesSquare, cls: "bg-indigo-400/15 text-indigo-200 ring-indigo-400/30" },
  service: { label: "Service", icon: LuScissors, cls: "bg-teal-400/15 text-teal-200 ring-teal-400/30" },
};

// The TV in a branch's waiting area: who is being served where, who is next,
// and a chime + spoken announcement for every call. No login: the link
// carries the display key (CRM → Live queue → TV display).
// Sized in vw/vh so it fills any TV; always dark.

const POLL_MS = 4000;
const TZ = "Asia/Kolkata";
const SPOTLIGHT_MS = 7000;

const KEYFRAMES = `
  @keyframes ihwMarquee { from { transform: translateX(100vw); } to { transform: translateX(-100%); } }
  @keyframes ihwRipple { 0% { transform: scale(.55); opacity: .55; } 100% { transform: scale(2.3); opacity: 0; } }
  @keyframes ihwDrain { from { transform: scaleX(1); } to { transform: scaleX(0); } }
  @keyframes ihwEq { 0%, 100% { transform: scaleY(.3); } 50% { transform: scaleY(1); } }
  @keyframes ihwZoom { 0% { transform: scale(.82); opacity: 0; filter: blur(12px); } 100% { transform: scale(1); opacity: 1; filter: blur(0); } }
  @keyframes ihwFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-0.8vh); } }
  @media (prefers-reduced-motion: reduce) { .ihw-tv-anim { animation: none !important; } }
`;

function Backdrop({ hot }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      <div className="absolute inset-0"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)",
          backgroundSize: "2.2vw 2.2vw",
          WebkitMaskImage: "radial-gradient(ellipse 80% 70% at 30% 0%, #000 20%, transparent 100%)",
          maskImage: "radial-gradient(ellipse 80% 70% at 30% 0%, #000 20%, transparent 100%)",
        }} />
      <div className="absolute -top-[30vh] -left-[10vw] h-[80vh] w-[70vw] rounded-full transition-colors duration-700"
        style={{ background: `radial-gradient(circle, ${hot ? "rgba(16,185,129,0.20)" : "rgba(0,153,255,0.20)"} 0%, transparent 65%)` }} />
      <div className="absolute -bottom-[35vh] -right-[15vw] h-[80vh] w-[60vw] rounded-full"
        style={{ background: "radial-gradient(circle, rgba(99,102,241,0.14) 0%, transparent 65%)" }} />
    </div>
  );
}

/** Glass panel; `beam` adds a rotating light around the edge. */
function Glass({ children, className = "", innerClassName = "", beam = null, style }) {
  return (
    <div className={`relative overflow-hidden rounded-[1.6vw] ${beam ? "p-[3px]" : ""} ${className}`} style={style}>
      {beam && (
        <div aria-hidden className="ihw-tv-anim pointer-events-none absolute -inset-[60%] animate-beam-spin"
          style={{ background: `conic-gradient(from 0deg, transparent 0deg, transparent 250deg, ${beam} 330deg, transparent 360deg)`, animationDuration: "4s" }} />
      )}
      <div className={`relative h-full overflow-hidden border border-white/10 bg-[#0c1018]/85 backdrop-blur-xl ${beam ? "rounded-[calc(1.6vw_-_3px)]" : "rounded-[1.6vw]"} ${innerClassName}`}>
        {children}
      </div>
    </div>
  );
}

function SectionTitle({ children, right }) {
  return (
    <div className="mb-[1.6vh] flex items-center justify-between gap-[1vw]">
      <h2 className="flex items-center gap-[0.7vw] text-[1.05vw] font-bold uppercase tracking-[0.32em] text-sky-300">{children}</h2>
      {right}
    </div>
  );
}

function LiveDot({ color = "bg-emerald-400" }) {
  return (
    <span className="relative flex h-[0.7vw] w-[0.7vw]">
      <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${color}`} />
      <span className={`relative inline-flex h-[0.7vw] w-[0.7vw] rounded-full ${color}`} />
    </span>
  );
}

/** Little moving bars while the voice is reading. */
function Equalizer({ on, className = "" }) {
  return (
    <span className={`inline-flex h-[1.4vw] items-end gap-[0.18vw] ${className}`} aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className="ihw-tv-anim w-[0.28vw] origin-bottom rounded-full bg-current"
          style={{ height: "100%", transform: on ? undefined : "scaleY(.3)", animation: on ? `ihwEq 0.9s ease-in-out ${i * 0.15}s infinite` : "none" }} />
      ))}
    </span>
  );
}

// Token size: as big as the card allows (cards share the whole column).
const DIGITS = { "1x1": 14, "2x1": 9.5, "2x2": 6.4, "3x1": 6.6, "3x2": 5 };

function ServingCard({ s, hot, cols, rows }) {
  const base = DIGITS[`${cols}x${rows}`] || 5;
  const size = String(s.token).length > 3 ? base * 0.72 : base;
  const solo = cols === 1;
  return (
    <Glass beam={hot ? "#10B981" : null} className={`h-full ${hot ? "shadow-[0_0_4vw_rgba(16,185,129,0.25)]" : ""}`}
      innerClassName={`flex h-full flex-col p-[1.6vw] ${hot ? "bg-gradient-to-br from-emerald-500/[0.14] via-[#0c1018]/90 to-[#0c1018]/90" : ""}`}>
      <div className="flex items-center justify-between gap-[1vw]">
        <span className={`inline-flex items-center gap-[0.5vw] rounded-full px-[0.9vw] py-[0.45vh] text-[1.3vw] font-bold ring-1 ${
          hot ? "bg-emerald-400/15 text-emerald-200 ring-emerald-400/40" : "bg-white/[0.05] text-slate-200 ring-white/10"
        }`}>
          <LuDoorOpen className="h-[1.2vw] w-[1.2vw]" /> {s.counter}
        </span>
        {hot && (
          <span className="inline-flex items-center gap-[0.4vw] text-[1vw] font-bold uppercase tracking-[0.2em] text-emerald-300">
            <LuBellRing className="ihw-tv-anim h-[1.2vw] w-[1.2vw] origin-top animate-wiggle" /> Calling
          </span>
        )}
      </div>
      <div className={`flex min-h-0 flex-1 items-center ${solo ? "justify-center" : ""}`}>
      <p className="mt-[1.2vh] bg-clip-text font-black leading-none tracking-tight text-transparent tabular-nums"
        style={{
          fontSize: `${size}vw`,
          backgroundImage: hot ? "linear-gradient(180deg,#ffffff 35%,#A7F3D0 80%,#10B981 120%)" : "linear-gradient(180deg,#ffffff 40%,#BAE6FD 90%,#0099FF 130%)",
          filter: hot ? "drop-shadow(0 0 2vw rgba(16,185,129,0.45))" : "drop-shadow(0 0 1.4vw rgba(0,153,255,0.25))",
        }}>
        {s.token}
      </p>
      </div>
      {s.name && <p className={`truncate pt-[1vh] font-medium text-slate-300 ${solo ? "text-center text-[2.2vw]" : "text-[1.45vw]"}`}>{s.name}</p>}
    </Glass>
  );
}

export default function QueueDisplay() {
  const router = useRouter();
  const { branch, key } = router.query;
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [online, setOnline] = useState(true);
  const [started, setStarted] = useState(false);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(null); // set after mount, so the built page and the browser agree
  const [spotlight, setSpotlight] = useState(null);
  const [speaking, setSpeaking] = useState(false);

  const audio = useRef(null);
  const startedRef = useRef(false);
  const seen = useRef(null);
  const pending = useRef([]);
  const running = useRef(false);
  const display = useRef({});
  const wakeLock = useRef(null);

  // Plays queued announcements one after another.
  const runAnnouncements = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    while (pending.current.length) {
      const call = pending.current.shift();
      setSpotlight({ ...call, shownAt: Date.now() });
      const shownAt = Date.now();
      const d = display.current || {};
      if (startedRef.current) {
        setSpeaking(true);
        await chime(audio.current);
        if (d.voice !== false) {
          const lang = d.language || "en-IN";
          await speak(announcement(lang, call.token, call.counter, call.name), lang);
        }
        setSpeaking(false);
      }
      const left = SPOTLIGHT_MS - (Date.now() - shownAt);
      if (left > 0) await new Promise((r) => setTimeout(r, left));
    }
    setSpotlight(null);
    running.current = false;
  }, []);

  const load = useCallback(async () => {
    if (!branch || !key) return;
    try {
      const res = await fetch(`${API_BASE}/v1/queue/display/${encodeURIComponent(branch)}?key=${encodeURIComponent(key)}`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.status) {
        if (res.status === 403 || res.status === 422) setError(body?.message || "This TV link no longer works.");
        else setOnline(false);
        return;
      }
      setError("");
      setOnline(true);
      setData(body);
      display.current = body.display || {};
      const serverNow = new Date(body.server_time).getTime();
      setOffset(serverNow - Date.now());

      // New calls (or "call again") since the last look → announce, oldest first.
      if (seen.current === null) {
        seen.current = new Map(body.serving.map((s) => [s.id, s.call_count]));
        return;
      }
      const fresh = [];
      for (const s of body.serving) {
        if (seen.current.get(s.id) !== s.call_count) {
          seen.current.set(s.id, s.call_count);
          if (serverNow - new Date(s.called_at).getTime() < 90000) fresh.push(s);
        }
      }
      fresh.sort((a, b) => new Date(a.called_at) - new Date(b.called_at));
      if (fresh.length) {
        pending.current.push(...fresh);
        runAnnouncements();
      }
    } catch {
      setOnline(false);
    }
  }, [branch, key, runAnnouncements]);

  useEffect(() => {
    if (!router.isReady) return;
    load();
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [router.isReady, load]);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Keep the screen on (where the browser allows it).
  useEffect(() => {
    if (!started) return;
    const grab = async () => {
      try { wakeLock.current = await navigator.wakeLock?.request("screen"); } catch {}
    };
    grab();
    const onVis = () => { if (document.visibilityState === "visible") grab(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [started]);

  // Browsers only allow sound after a tap/click (or OK on a TV remote).
  const start = async () => {
    // Never wait on resume(): where sound stays blocked its promise never
    // settles, and the screen must start anyway (calls still show).
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) { audio.current = new Ctx(); audio.current.resume()?.catch?.(() => {}); }
    } catch {}
    try {
      window.speechSynthesis?.getVoices();
      const warm = new SpeechSynthesisUtterance(" ");
      warm.volume = 0;
      window.speechSynthesis?.speak(warm);
    } catch {}
    startedRef.current = true;
    setStarted(true);
    try { await document.documentElement.requestFullscreen?.(); } catch {}
  };

  const clock = now == null ? null : new Date(now + offset);
  const time = clock ? clock.toLocaleTimeString("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit" }) : "";
  const day = clock ? clock.toLocaleDateString("en-IN", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }) : "";

  const head = (
    <Head>
      <title>{data ? `Queue · ${data.branch.name}` : "Queue display"} - Indian Hair World</title>
      <meta name="robots" content="noindex, nofollow" />
      <style>{`html,body{background:#07090e}${KEYFRAMES}`}</style>
    </Head>
  );

  if (router.isReady && (!branch || !key || error)) {
    return (
      <div className="relative flex min-h-screen items-center justify-center bg-[#07090e] p-8 text-center text-white">
        {head}
        <Backdrop />
        <Glass className="relative max-w-[46rem]" innerClassName="px-10 py-12">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-sky-300">
            <LuMonitor className="h-8 w-8" />
          </span>
          <p className="mt-5 text-3xl font-bold">Queue display</p>
          <p className="mt-3 text-lg text-slate-400">
            {error || "Open this screen from the CRM: Live queue → TV display."}
          </p>
        </Glass>
      </div>
    );
  }

  const serving = (data?.serving || []).slice(0, 6);
  const next = data?.next || [];
  const split = !!data?.split;
  const latestId = serving[0]?.id;
  const cols = serving.length <= 1 ? 1 : serving.length <= 4 ? 2 : 3;
  const rows = Math.max(1, Math.ceil(serving.length / cols));
  const voiceOn = data?.display?.voice !== false;
  const estimate = data && data.waiting > 0 ? Math.max(5, Math.round(data.est_wait_min / 5) * 5) : null;

  return (
    <div className="relative flex min-h-screen select-none flex-col overflow-hidden bg-[#07090e] text-white" style={{ cursor: started ? "none" : "auto" }}>
      {head}
      <Backdrop hot={!!spotlight} />

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between gap-[2vw] border-b border-white/[0.07] bg-white/[0.02] px-[3vw] py-[2.2vh] backdrop-blur-xl">
        <div className="flex items-center gap-[1.2vw]">
          <span className="flex h-[4.2vw] w-[4.2vw] items-center justify-center rounded-full bg-gradient-to-br from-[#0099FF] to-sky-700 text-[1.35vw] font-black tracking-tight shadow-[0_0_2.4vw_rgba(0,153,255,0.55)]">
            IHW
          </span>
          <div>
            <p className="text-[1.9vw] font-bold leading-tight">Indian Hair World</p>
            <p className="flex items-center gap-[0.4vw] text-[1.2vw] font-semibold text-sky-300">
              <LuMapPin className="h-[1.1vw] w-[1.1vw]" /> {data?.branch?.name || " "}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-[0.8vw]">
          <span className={`inline-flex items-center gap-[0.5vw] rounded-full border px-[1vw] py-[0.6vh] text-[1vw] font-semibold ${
            online ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300" : "border-amber-500/30 bg-amber-500/10 text-amber-300"
          }`}>
            {online ? <LiveDot /> : <LuWifiOff className="h-[1vw] w-[1vw]" />} {online ? "Live" : "Reconnecting"}
          </span>
          <span className={`inline-flex items-center gap-[0.5vw] rounded-full border px-[1vw] py-[0.6vh] text-[1vw] font-semibold ${
            started && voiceOn ? "border-sky-400/30 bg-sky-400/10 text-sky-300" : "border-white/10 bg-white/[0.04] text-slate-400"
          }`}>
            {started && voiceOn ? <LuVolume2 className="h-[1vw] w-[1vw]" /> : <LuVolumeX className="h-[1vw] w-[1vw]" />}
            {!started ? "Sound off" : voiceOn ? "Voice on" : "Chime only"}
          </span>
        </div>

        <div className="text-right">
          <p className="min-h-[1em] bg-gradient-to-b from-white to-slate-400 bg-clip-text text-[3vw] font-black leading-none text-transparent tabular-nums">{time}</p>
          <p className="mt-[0.6vh] text-[1.1vw] text-slate-400">{day}</p>
        </div>
      </header>

      <main className="relative z-10 grid min-h-0 flex-1 gap-[2vw] p-[2.5vw]" style={{ gridTemplateColumns: "1.75fr 1fr" }}>
        {/* Now serving */}
        <section className="flex min-h-0 flex-col">
          <SectionTitle right={data && (
            <span className="inline-flex items-center gap-[0.5vw] text-[1.05vw] font-semibold text-slate-400">
              <LuCircleCheckBig className="h-[1.1vw] w-[1.1vw] text-emerald-400" /> {data.served_today ?? 0} served today
            </span>
          )}>
            <LiveDot /> Now serving
          </SectionTitle>

          {serving.length === 0 ? (
            <Glass className="flex-1" innerClassName="flex flex-col items-center justify-center px-[3vw] text-center">
              <div className="relative flex h-[11vw] w-[11vw] items-center justify-center">
                {[0, 1, 2].map((i) => (
                  <span key={i} className="ihw-tv-anim absolute inset-0 rounded-full border border-sky-400/40"
                    style={{ animation: `ihwRipple 3.6s ease-out ${i * 1.2}s infinite` }} />
                ))}
                <span className="ihw-tv-anim relative flex h-[6vw] w-[6vw] items-center justify-center rounded-full bg-gradient-to-br from-sky-400/25 to-sky-600/10 text-sky-200 ring-1 ring-sky-400/30 shadow-[0_0_3vw_rgba(0,153,255,0.35)]"
                  style={{ animation: "ihwFloat 4s ease-in-out infinite" }}>
                  <LuArmchair className="h-[2.8vw] w-[2.8vw]" />
                </span>
              </div>
              <p className="mt-[3vh] text-[2.8vw] font-black tracking-tight">Please take a seat</p>
              <p className="mt-[1vh] text-[1.5vw] text-slate-400">Your token number will be shown and called here.</p>
            </Glass>
          ) : (
            <div className="grid min-h-0 flex-1 gap-[1.4vw]"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
              {serving.map((s) => (
                <ServingCard key={s.id} s={s} hot={s.id === latestId} cols={cols} rows={rows} />
              ))}
            </div>
          )}
        </section>

        {/* Next in line */}
        <Glass innerClassName="flex h-full min-h-0 flex-col p-[1.6vw]">
          <SectionTitle right={next.length > 0 && (
            <span className="rounded-full bg-white/[0.06] px-[0.8vw] py-[0.3vh] text-[1vw] font-bold text-slate-300 ring-1 ring-white/10">{data?.waiting ?? next.length}</span>
          )}>
            Next in line
          </SectionTitle>

          {next.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <LuUsers className="h-[3vw] w-[3vw] text-slate-600" />
              <p className="mt-[1.4vh] text-[1.5vw] text-slate-400">No one waiting.</p>
            </div>
          ) : (
            <ol className="min-h-0 space-y-[1vh] overflow-hidden">
              {next.map((n, i) => {
                const L = split ? TV_LINES[n.line] : null;
                const sameLine = L ? next.slice(0, i + 1).filter((x) => x.line === n.line).length : i + 1;
                const first = sameLine === 1;
                return (
                  <li key={n.token}
                    className={`relative flex items-center gap-[1vw] overflow-hidden rounded-[1vw] border px-[1vw] py-[1.1vh] ${
                      first
                        ? "border-amber-400/40 bg-gradient-to-r from-amber-400/[0.16] to-amber-400/[0.03] shadow-[0_0_2vw_rgba(245,158,11,0.15)]"
                        : "border-white/[0.06] bg-white/[0.025]"
                    }`}>
                    <span className={`flex h-[2.2vw] w-[2.2vw] shrink-0 items-center justify-center rounded-full text-[0.95vw] font-black ${
                      first ? "bg-amber-400 text-[#07090e]" : "bg-white/[0.06] text-slate-400"
                    }`}>{sameLine}</span>
                    <span className={`w-[8.5vw] shrink-0 font-black tabular-nums ${first ? "text-[2.5vw] text-white" : "text-[2vw] text-slate-100"}`}>{n.token}</span>
                    <span className="min-w-0 flex-1 truncate text-[1.35vw] text-slate-300">{n.name || ""}</span>
                    {n.priority && <LuStar className="h-[1.2vw] w-[1.2vw] shrink-0 fill-amber-300 text-amber-300" />}
                    {L && (
                      <span className={`inline-flex shrink-0 items-center gap-[0.35vw] rounded-[0.5vw] px-[0.6vw] py-[0.35vh] text-[0.85vw] font-bold ring-1 ${L.cls}`}>
                        <L.icon className="h-[0.95vw] w-[0.95vw]" /> {L.label}
                      </span>
                    )}
                    {first && !L && (
                      <span className="shrink-0 rounded-[0.5vw] bg-amber-400 px-[0.7vw] py-[0.35vh] text-[0.95vw] font-black uppercase tracking-wider text-[#07090e]">Next</span>
                    )}
                  </li>
                );
              })}
            </ol>
          )}

          <div className="mt-auto grid grid-cols-2 gap-[0.8vw] pt-[2vh]">
            <div className="rounded-[1vw] border border-white/[0.07] bg-white/[0.03] px-[1vw] py-[1.2vh]">
              <p className="flex items-center gap-[0.4vw] text-[0.85vw] font-bold uppercase tracking-[0.18em] text-slate-500">
                <LuUsers className="h-[0.95vw] w-[0.95vw]" /> Waiting
              </p>
              <p className="mt-[0.4vh] text-[2.2vw] font-black leading-none text-sky-300 tabular-nums">{data?.waiting ?? 0}</p>
            </div>
            <div className="rounded-[1vw] border border-white/[0.07] bg-white/[0.03] px-[1vw] py-[1.2vh]">
              <p className="flex items-center gap-[0.4vw] text-[0.85vw] font-bold uppercase tracking-[0.18em] text-slate-500">
                <LuClock className="h-[0.95vw] w-[0.95vw]" /> New arrivals
              </p>
              <p className="mt-[0.4vh] text-[2.2vw] font-black leading-none text-white">
                {estimate ? <>~{estimate}<span className="ml-[0.3vw] text-[1.1vw] font-bold text-slate-400">min</span></> : <span className="text-[1.5vw] text-emerald-300">No wait</span>}
              </p>
            </div>
          </div>
        </Glass>
      </main>

      {/* Message along the bottom */}
      {data?.display?.message && (
        <footer className="relative z-10 flex items-stretch overflow-hidden bg-gradient-to-r from-[#0099FF] via-sky-500 to-indigo-500">
          <span className="relative z-10 flex shrink-0 items-center gap-[0.6vw] bg-[#07090e]/25 px-[1.6vw] text-[1.2vw] font-bold backdrop-blur">
            <LuMegaphone className="h-[1.4vw] w-[1.4vw]" />
          </span>
          <div className="relative flex-1 overflow-hidden whitespace-nowrap py-[1.3vh]">
            <p className="ihw-tv-anim inline-block text-[1.5vw] font-semibold" style={{ animation: "ihwMarquee 28s linear infinite" }}>{data.display.message}</p>
          </div>
        </footer>
      )}

      {/* A call: the whole screen */}
      {spotlight && (
        <div key={`${spotlight.id}-${spotlight.call_count}`} className="fixed inset-0 z-40 flex flex-col items-center justify-center overflow-hidden bg-[#050a0d]/95 text-center backdrop-blur-xl">
          <div aria-hidden className="absolute inset-0" style={{ background: "radial-gradient(circle at 50% 45%, rgba(16,185,129,0.28) 0%, rgba(0,153,255,0.10) 35%, transparent 65%)" }} />
          <div aria-hidden className="absolute left-1/2 top-[45%] h-[44vw] w-[44vw] -translate-x-1/2 -translate-y-1/2">
            {[0, 1, 2].map((i) => (
              <span key={i} className="ihw-tv-anim absolute inset-0 rounded-full border-2 border-emerald-400/50"
                style={{ animation: `ihwRipple 2.8s ease-out ${i * 0.9}s infinite` }} />
            ))}
          </div>

          <div className="ihw-tv-anim relative" style={{ animation: "ihwZoom .6s cubic-bezier(0.16,1,0.3,1) both" }}>
            <span className="inline-flex items-center gap-[0.8vw] rounded-full border border-emerald-400/40 bg-emerald-400/10 px-[1.6vw] py-[1vh] text-[1.5vw] font-bold uppercase tracking-[0.3em] text-emerald-200">
              <LuBellRing className="ihw-tv-anim h-[1.6vw] w-[1.6vw] origin-top animate-wiggle" /> Now calling
              <Equalizer on={speaking} className="ml-[0.4vw] text-emerald-300" />
            </span>
            <p className="mt-[2vh] text-[1.8vw] font-bold uppercase tracking-[0.5em] text-slate-400">Token</p>
            <p className="bg-clip-text text-[19vw] font-black leading-[0.95] tracking-tight text-transparent tabular-nums"
              style={{ backgroundImage: "linear-gradient(180deg,#ffffff 35%,#A7F3D0 75%,#10B981 115%)", filter: "drop-shadow(0 0 4vw rgba(16,185,129,0.5))" }}>
              {spotlight.token}
            </p>
            <div className="mt-[2.5vh] flex items-center justify-center gap-[1.2vw]">
              <span className="text-[2.4vw] font-semibold text-slate-300">Please go to</span>
              <span className="inline-flex items-center gap-[0.8vw] rounded-[1.2vw] bg-gradient-to-r from-emerald-500 to-teal-500 px-[1.8vw] py-[1.2vh] text-[3vw] font-black shadow-[0_0_3vw_rgba(16,185,129,0.5)]">
                <LuDoorOpen className="h-[2.6vw] w-[2.6vw]" /> {spotlight.counter}
              </span>
            </div>
            {spotlight.name && <p className="mt-[2.2vh] text-[2.2vw] font-medium text-slate-300">{spotlight.name}</p>}
          </div>

          <div className="absolute inset-x-0 bottom-0 h-[0.8vh] bg-white/[0.06]">
            <div className="ihw-tv-anim h-full origin-left bg-gradient-to-r from-emerald-400 to-sky-400"
              style={{ animation: `ihwDrain ${SPOTLIGHT_MS}ms linear both` }} />
          </div>
        </div>
      )}

      {/* Sound needs one tap/click (or OK on the remote) */}
      {!started && (
        <button autoFocus onClick={start}
          className="group fixed inset-0 z-50 flex items-center justify-center bg-[#07090e]/90 p-[3vw] text-center backdrop-blur-md focus:outline-none">
          <Glass beam="#0099FF" className="w-[min(46vw,900px)]" innerClassName="px-[3vw] py-[5vh]">
            <span className="mx-auto flex h-[5vw] w-[5vw] items-center justify-center rounded-full bg-gradient-to-br from-[#0099FF] to-sky-700 text-[1.6vw] font-black shadow-[0_0_3vw_rgba(0,153,255,0.6)]">
              IHW
            </span>
            <p className="mt-[3vh] text-[2.4vw] font-black tracking-tight">Start the queue display</p>
            <p className="mx-auto mt-[1.2vh] max-w-[34vw] text-[1.15vw] text-slate-400">
              Click, tap, or press OK on the TV remote. This turns on the chime and spoken announcements and goes full screen.
            </p>
            <span className="relative mt-[4vh] inline-flex items-center gap-[0.8vw] overflow-hidden rounded-full bg-gradient-to-r from-[#0099FF] to-sky-500 px-[2.6vw] py-[1.8vh] text-[1.6vw] font-bold shadow-[0_0_3vw_rgba(0,153,255,0.45)] transition-transform group-focus-visible:ring-4 group-focus-visible:ring-sky-300/60 group-active:scale-[0.98]">
              <span aria-hidden className="ihw-tv-anim pointer-events-none absolute inset-y-0 left-0 w-1/2 animate-shimmer-sweep bg-gradient-to-r from-transparent via-white/35 to-transparent" />
              <LuPlay className="relative h-[1.6vw] w-[1.6vw] fill-white" /> <span className="relative">Start</span>
            </span>
            <div className="mt-[4vh] flex flex-wrap items-center justify-center gap-[0.8vw] text-[1vw] text-slate-300">
              {[[LuVolume2, "Chime + voice"], [LuMaximize, "Full screen"], [LuMonitor, "Screen stays on"]].map(([Icon, label]) => (
                <span key={label} className="inline-flex items-center gap-[0.5vw] rounded-full border border-white/10 bg-white/[0.04] px-[1vw] py-[0.6vh]">
                  <Icon className="h-[1vw] w-[1vw] text-sky-300" /> {label}
                </span>
              ))}
            </div>
          </Glass>
        </button>
      )}
    </div>
  );
}
