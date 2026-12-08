import { useCallback, useEffect, useRef, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { API_BASE } from "@/components/AdminContext";
import { announcement, chime, speak } from "@/components/queue";

// The TV in a branch's waiting area: who is being served where, who is next,
// and a chime + spoken announcement for every call. No login: the link
// carries the display key (CRM → Live queue → TV display).

const POLL_MS = 4000;
const TZ = "Asia/Kolkata";
const SPOTLIGHT_MS = 7000;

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
      setSpotlight(call);
      const shownAt = Date.now();
      const d = display.current || {};
      if (startedRef.current) {
        await chime(audio.current);
        if (d.voice !== false) {
          const lang = d.language || "en-IN";
          await speak(announcement(lang, call.token, call.counter), lang);
        }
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
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) { audio.current = new Ctx(); await audio.current.resume(); }
    } catch {}
    try {
      window.speechSynthesis?.getVoices();
      const warm = new SpeechSynthesisUtterance(" ");
      warm.volume = 0;
      window.speechSynthesis?.speak(warm);
    } catch {}
    try { await document.documentElement.requestFullscreen?.(); } catch {}
    startedRef.current = true;
    setStarted(true);
  };

  const clock = now == null ? null : new Date(now + offset);
  const time = clock ? clock.toLocaleTimeString("en-IN", { timeZone: TZ, hour: "numeric", minute: "2-digit" }) : "";
  const day = clock ? clock.toLocaleDateString("en-IN", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }) : "";

  const head = (
    <Head>
      <title>{data ? `Queue · ${data.branch.name}` : "Queue display"} - Indian Hair World</title>
      <meta name="robots" content="noindex, nofollow" />
    </Head>
  );

  if (router.isReady && (!branch || !key || error)) {
    return (
      <div className="min-h-screen bg-[#0b1220] text-white flex items-center justify-center p-8 text-center">
        {head}
        <div>
          <p className="text-3xl font-bold">Queue display</p>
          <p className="text-white/70 text-lg mt-3 max-w-xl">
            {error || "Open this screen from the CRM: Live queue → TV display."}
          </p>
        </div>
      </div>
    );
  }

  const serving = (data?.serving || []).slice(0, 6);
  const next = data?.next || [];
  const latestId = serving[0]?.id;
  const cols = serving.length <= 1 ? 1 : serving.length <= 4 ? 2 : 3;

  return (
    <div className="min-h-screen bg-[#0b1220] text-white flex flex-col select-none overflow-hidden" style={{ cursor: started ? "none" : "auto" }}>
      {head}
      <style>{`
        @keyframes ihwMarquee { from { transform: translateX(100vw); } to { transform: translateX(-100%); } }
        @keyframes ihwPop { 0% { transform: scale(.85); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
      `}</style>

      <header className="flex items-center justify-between px-[3vw] py-[2vh] bg-white/[0.04] border-b border-white/10">
        <div className="flex items-center gap-[1.2vw]">
          <div className="rounded-2xl bg-[#04A9FF] font-black px-[1vw] py-[0.6vw] text-[1.6vw] leading-none">IHW</div>
          <div>
            <p className="text-[1.9vw] font-bold leading-tight">Indian Hair World</p>
            <p className="text-[1.25vw] text-sky-300 font-semibold">{data?.branch?.name || " "}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-[2.8vw] font-bold leading-none tabular-nums min-h-[1em]">{time}</p>
          <p className="text-[1.1vw] text-white/60 mt-1">{day}</p>
        </div>
      </header>

      <main className="flex-1 grid gap-[2vw] p-[2.5vw]" style={{ gridTemplateColumns: "1.75fr 1fr" }}>
        <section className="flex flex-col min-h-0">
          <h2 className="uppercase tracking-[0.3em] text-[1.15vw] text-sky-300 font-bold mb-[1.6vh]">Now serving</h2>
          {serving.length === 0 ? (
            <div className="flex-1 rounded-3xl border border-dashed border-white/15 flex flex-col items-center justify-center text-center px-[3vw]">
              <p className="text-[2.6vw] font-bold">Please take a seat</p>
              <p className="text-[1.5vw] text-white/60 mt-[1vh]">Your token number will be shown and called here.</p>
            </div>
          ) : (
            <div className="flex-1 grid gap-[1.4vw] content-start" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
              {serving.map((s) => {
                const hot = s.id === latestId;
                return (
                  <div key={s.id}
                    className={`rounded-3xl p-[1.6vw] border ${hot ? "bg-[#04A9FF]/15 border-[#04A9FF] ring-4 ring-[#04A9FF]/30" : "bg-white/[0.05] border-white/10"}`}>
                    <p className={`text-[1.5vw] font-semibold ${hot ? "text-sky-200" : "text-white/70"}`}>{s.counter}</p>
                    <p className={`${cols === 1 ? "text-[9vw]" : cols === 2 ? "text-[5.6vw]" : "text-[4.2vw]"} font-black leading-none tracking-tight tabular-nums mt-[0.6vh]`}>{s.token}</p>
                    {s.name && <p className="text-[1.4vw] text-white/70 mt-[0.8vh] truncate">{s.name}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <aside className="rounded-3xl bg-white/[0.04] border border-white/10 p-[1.6vw] flex flex-col min-h-0">
          <h2 className="uppercase tracking-[0.3em] text-[1.15vw] text-sky-300 font-bold mb-[1.6vh]">Next in line</h2>
          {next.length === 0 ? (
            <p className="text-[1.5vw] text-white/50">No one waiting.</p>
          ) : (
            <ol className="space-y-[1vh]">
              {next.map((n, i) => (
                <li key={n.token} className={`flex items-center gap-[1vw] rounded-2xl px-[1vw] py-[0.9vh] ${i === 0 ? "bg-white/10" : ""}`}>
                  <span className="text-[2.4vw] font-extrabold tabular-nums w-[8vw]">{n.token}</span>
                  <span className="flex-1 min-w-0 text-[1.4vw] text-white/75 truncate">{n.name || ""}</span>
                  {i === 0 && <span className="text-[1vw] font-bold uppercase tracking-wider bg-[#04A9FF] rounded-lg px-[0.7vw] py-[0.3vh]">Next</span>}
                </li>
              ))}
            </ol>
          )}
          <div className="mt-auto pt-[2vh] border-t border-white/10 text-[1.25vw] text-white/70">
            <b className="text-white">{data?.waiting ?? 0}</b> waiting
            {data && data.waiting > 0 && <> · about <b className="text-white">{Math.max(5, Math.round(data.est_wait_min / 5) * 5)} min</b> for new arrivals</>}
          </div>
        </aside>
      </main>

      {data?.display?.message && (
        <footer className="bg-[#04A9FF] py-[1.3vh] overflow-hidden whitespace-nowrap">
          <p className="inline-block text-[1.5vw] font-semibold" style={{ animation: "ihwMarquee 28s linear infinite" }}>{data.display.message}</p>
        </footer>
      )}

      {spotlight && (
        <div className="fixed inset-0 z-40 bg-[#04A9FF] flex flex-col items-center justify-center text-center" style={{ animation: "ihwPop .35s ease-out" }}>
          <p className="uppercase tracking-[0.4em] text-[2vw] font-bold text-white/80">Token</p>
          <p className="text-[18vw] font-black leading-none tabular-nums">{spotlight.token}</p>
          <p className="text-[3vw] font-semibold mt-[2vh]">Please go to <b>{spotlight.counter}</b></p>
          {spotlight.name && <p className="text-[2vw] text-white/80 mt-[1vh]">{spotlight.name}</p>}
        </div>
      )}

      {!online && (
        <div className="fixed top-[2vh] left-1/2 -translate-x-1/2 z-50 rounded-full bg-amber-400 text-slate-900 text-[1vw] font-bold px-[1.2vw] py-[0.5vh]">
          Reconnecting…
        </div>
      )}

      {!started && (
        <button autoFocus onClick={start}
          className="fixed inset-0 z-50 bg-[#0b1220]/95 flex flex-col items-center justify-center text-center focus:outline-none">
          <span className="rounded-full bg-[#04A9FF] px-[3vw] py-[2vh] text-[2.4vw] font-bold">Start the queue display</span>
          <span className="text-white/60 text-[1.3vw] mt-[2.5vh] max-w-[60vw]">
            Click, tap, or press OK on the TV remote. This turns on the chime and spoken announcements and goes full screen.
          </span>
        </button>
      )}
    </div>
  );
}
