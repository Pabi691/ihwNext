import { forwardRef, useEffect, useMemo, useRef, useState } from "react";

// The visual building blocks of the CRM's look: glass cards with a mouse
// spotlight and an optional rotating border beam, an animated number, the
// shimmer button, snowfall and the sales area chart.

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Fixed dot grid + top glow behind every CRM screen. */
export function AmbientBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="ihw-dots absolute inset-0" />
      <div className="ihw-glow absolute -top-32 left-1/2 h-[380px] w-[780px] max-w-[180vw] -translate-x-1/2 rounded-full" />
    </div>
  );
}

/** Card surface classes, for panels that don't need the spotlight. */
export const SURFACE =
  "rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-white/10 dark:bg-ink-800/90 dark:shadow-none md:dark:bg-ink-800/85 md:dark:backdrop-blur-xl";

/**
 * A card with a radial glow that follows the mouse, and an optional rotating
 * border beam. `as` renders it as another element (Link for whole-card links).
 */
export const SpotlightCard = forwardRef(function SpotlightCard(
  {
    as: Tag = "div",
    children,
    className = "",
    innerClassName = "",
    spotlightColor = "rgba(0, 153, 255, 0.14)",
    borderBeam = false,
    beamColor = "#0099FF",
    ...rest
  },
  outerRef
) {
  const ref = useRef(null);
  const setRefs = (el) => {
    ref.current = el;
    if (typeof outerRef === "function") outerRef(el);
    else if (outerRef) outerRef.current = el;
  };

  const onPointerMove = (e) => {
    rest.onPointerMove?.(e);
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--sx", `${e.clientX - r.left}px`);
    ref.current.style.setProperty("--sy", `${e.clientY - r.top}px`);
  };

  return (
    <Tag
      ref={setRefs}
      {...rest}
      onPointerMove={onPointerMove}
      className={`group/spot relative block overflow-hidden rounded-2xl transition-all duration-300 ${borderBeam ? "p-[1.5px]" : ""} ${className}`}
    >
      {borderBeam && (
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-[120%] animate-beam-spin opacity-80"
          style={{
            background: `conic-gradient(from 0deg, transparent 0deg, transparent 280deg, ${beamColor} 325deg, transparent 360deg)`,
          }}
        />
      )}
      <div
        className={`relative z-10 h-full w-full overflow-hidden rounded-[15px] border border-slate-200/90 bg-white shadow-sm transition-colors duration-300 dark:border-white/10 dark:shadow-none ${
          borderBeam ? "dark:bg-ink-800/95" : "dark:bg-ink-800/90 md:dark:bg-ink-800/85 md:dark:backdrop-blur-xl"
        } ${innerClassName}`}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover/spot:opacity-100"
          style={{ background: `radial-gradient(280px circle at var(--sx, 50%) var(--sy, 50%), ${spotlightColor}, transparent 75%)` }}
        />
        <div className="relative z-10 h-full">{children}</div>
      </div>
    </Tag>
  );
});

/** Counts up to `value` (exponential ease-out). Bump `triggerKey` to replay. */
export function NumberTicker({ value, prefix = "", triggerKey = 0, className = "" }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (reducedMotion()) {
      setDisplay(target);
      return undefined;
    }
    let start = null;
    let raf;
    const step = (ts) => {
      if (start === null) start = ts;
      const p = Math.min((ts - start) / 900, 1);
      const eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      setDisplay(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, triggerKey]);

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {display.toLocaleString("en-IN")}
    </span>
  );
}

/** Gradient call-to-action with a light sweep. */
export const ShimmerButton = forwardRef(function ShimmerButton({ as: Tag = "button", className = "", children, ...rest }, ref) {
  return (
    <Tag
      ref={ref}
      {...rest}
      className={`group relative inline-flex items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-brand via-sky-500 to-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-[0_0_28px_rgba(0,153,255,0.4)] transition-transform hover:scale-[1.02] active:scale-[0.99] ${className}`}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-0 w-1/2 animate-shimmer-sweep bg-gradient-to-r from-transparent via-white/40 to-transparent"
      />
      <span className="relative z-10 inline-flex items-center gap-2">{children}</span>
    </Tag>
  );
});

/** Light snowfall over a card (Christmas effects). */
export function Snowfall() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {[10, 24, 38, 52, 66, 78, 90].map((left, i) => (
        <span
          key={left}
          className="absolute -top-2 animate-snow-fall rounded-full bg-sky-300/80 dark:bg-white/85"
          style={{
            left: `${left}%`,
            width: `${3 + (i % 3)}px`,
            height: `${3 + (i % 3)}px`,
            animationDuration: `${4.2 + (i % 3) * 1.4}s`,
            animationDelay: `${i * 0.55}s`,
          }}
        />
      ))}
    </div>
  );
}

/** Live dot (ping) used for "Live sync" and status chips. */
export function PingDot({ className = "bg-emerald-500", ping = "bg-emerald-400" }) {
  return (
    <span className="relative flex h-2 w-2">
      <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${ping}`} />
      <span className={`relative inline-flex h-2 w-2 rounded-full ${className}`} />
    </span>
  );
}

/**
 * Smooth area chart. points: [{ label, value, count }]. Drawn at the real
 * width of its box (no scaling), so labels stay readable on phones; scrub
 * with the mouse or a finger.
 */
export function AreaChart({ points, height = 176, format = (v) => `₹${Math.round(v).toLocaleString("en-IN")}`, countLabel = ["order", "orders"] }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(560);
  const [hover, setHover] = useState(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const update = () => setWidth(Math.max(240, el.clientWidth));
    update();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const padX = width < 420 ? 14 : 24;
  const padTop = 18;
  const padBottom = 26;
  const plotH = height - padTop - padBottom;
  const n = points.length;
  const max = Math.max(...points.map((p) => p.value), 1000);

  const coords = useMemo(
    () =>
      points.map((p, i) => ({
        ...p,
        x: padX + (n > 1 ? i / (n - 1) : 0.5) * (width - padX * 2),
        y: padTop + plotH - (p.value / max) * plotH,
      })),
    [points, n, width, padX, plotH, max]
  );

  if (!n) return null;

  const line = coords.reduce((acc, p, i, arr) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = arr[i - 1];
    const cx = (prev.x + p.x) / 2;
    return `${acc} C ${cx} ${prev.y}, ${cx} ${p.y}, ${p.x} ${p.y}`;
  }, "");
  const base = padTop + plotH;
  const area = `${line} L ${coords[n - 1].x} ${base} L ${coords[0].x} ${base} Z`;

  const maxLabels = Math.max(2, Math.floor(width / 72));
  const every = Math.max(1, Math.ceil(n / maxLabels));
  const showLabel = (i) => i === n - 1 || (i % every === 0 && n - 1 - i >= every * 0.6);
  const dense = n > 14;

  const pick = (e) => {
    const r = wrapRef.current.getBoundingClientRect();
    const x = e.clientX - r.left;
    const i = n > 1 ? Math.round(((x - padX) / (width - padX * 2)) * (n - 1)) : 0;
    setHover(Math.min(n - 1, Math.max(0, i)));
  };

  const hp = hover !== null ? coords[hover] : null;
  const tipLeft = hp ? Math.min(Math.max(hp.x, 64), width - 64) : 0;

  return (
    <div ref={wrapRef} className="relative mt-4 w-full select-none">
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="block w-full cursor-crosshair overflow-visible [touch-action:pan-y]"
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={() => setHover(null)}
        role="img"
        aria-label="Sales over time"
      >
        <defs>
          <linearGradient id="ihwSalesFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0099FF" className="[stop-opacity:0.26] dark:[stop-opacity:0.38]" />
            <stop offset="100%" stopColor="#0099FF" stopOpacity="0" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((r) => {
          const y = padTop + plotH - r * plotH;
          return (
            <line key={r} x1={padX} x2={width - padX} y1={y} y2={y} strokeDasharray="4 4"
              className="stroke-slate-900/[0.07] dark:stroke-white/[0.06]" />
          );
        })}

        <path d={area} fill="url(#ihwSalesFill)" />
        <path d={line} fill="none" stroke="#0099FF" strokeWidth="2.5" strokeLinecap="round"
          className="drop-shadow-[0_0_8px_rgba(0,153,255,0.6)]" />

        {hp && (
          <line x1={hp.x} x2={hp.x} y1={padTop - 6} y2={base} stroke="#0099FF" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
        )}

        {coords.map((p, i) => {
          const on = hover === i;
          return (
            <g key={i}>
              {(!dense || on) && (
                <circle cx={p.x} cy={p.y} r={on ? 6 : 3.5} stroke="#0099FF" strokeWidth="2.2"
                  className={`transition-all duration-150 ${on ? "fill-brand" : "fill-white dark:fill-ink-800"}`} />
              )}
              {showLabel(i) && (
                <text x={p.x} y={height - 6} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
                  className="fill-slate-500 text-[10px] font-medium dark:fill-slate-400">
                  {p.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hp && (
        <div
          className="pointer-events-none absolute top-0 z-20 -translate-x-1/2 rounded-xl border border-slate-200 bg-white/95 px-3 py-2 text-xs text-slate-900 shadow-xl backdrop-blur-md dark:border-white/15 dark:bg-[#090d14]/95 dark:text-white"
          style={{ left: tipLeft }}
        >
          <div className="font-semibold text-brand">{hp.label}</div>
          <div className="mt-0.5 font-mono text-sm font-bold tabular-nums">{format(hp.value)}</div>
          <div className="text-[10px] text-slate-400">
            {hp.count} {hp.count === 1 ? countLabel[0] : countLabel[1]}
          </div>
        </div>
      )}
    </div>
  );
}
