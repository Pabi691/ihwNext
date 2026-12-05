import { forwardRef, useEffect, useRef, useState, type VideoHTMLAttributes } from "react";

type Props = Omit<VideoHTMLAttributes<HTMLVideoElement>, "src"> & {
  src: string;
  /** false pauses it, e.g. while a full-screen viewer is open on top. */
  enabled?: boolean;
};

/**
 * A muted, looping clip that costs nothing until it is about to be seen.
 *
 * Until it comes within about one screen of the viewport it has no src, so
 * nothing is downloaded and its poster shows. Then it loads, plays while at
 * least a quarter of it is visible and pauses otherwise, so a page with many
 * clips only streams the ones being looked at. Clips placed side by side in a
 * slider load as they are swiped into view.
 */
const LazyVideo = forwardRef<HTMLVideoElement, Props>(function LazyVideo(
  { src, enabled = true, ...rest },
  forwardedRef
) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const [near, setNear] = useState(false);
  const visible = useRef(false);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const setRef = (el: HTMLVideoElement | null) => {
    ref.current = el;
    if (typeof forwardedRef === "function") forwardedRef(el);
    else if (forwardedRef) forwardedRef.current = el;
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      visible.current = true;
      setNear(true);
      return undefined;
    }
    const loader = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          loader.disconnect();
        }
      },
      { rootMargin: "100% 0px 100% 0px" }
    );
    const player = new IntersectionObserver(
      ([entry]) => {
        visible.current = entry.isIntersecting;
        if (entry.isIntersecting && enabledRef.current) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.25 }
    );
    loader.observe(el);
    player.observe(el);
    return () => {
      loader.disconnect();
      player.disconnect();
    };
  }, []);

  // Start as soon as the source is in (when on screen), and follow `enabled`.
  useEffect(() => {
    const el = ref.current;
    if (!el || !near) return;
    if (enabled && visible.current) el.play().catch(() => {});
    else el.pause();
  }, [near, enabled]);

  return (
    <video
      ref={setRef}
      src={near ? src : undefined}
      muted
      loop
      playsInline
      preload={near ? "auto" : "none"}
      {...rest}
    />
  );
});

export default LazyVideo;
