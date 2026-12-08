// Small motion toolkit for the landing page: smooth scroll, reveal on view,
// count-up numbers and scroll progress. Everything turns off under
// prefers-reduced-motion.
import { createElement, useEffect, useRef, useState, type ElementType, type ReactNode } from "react";
import Lenis from "lenis";

export function prefersReduced(): boolean {
  return typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Lenis smooth scrolling while the landing page is mounted. */
export function useSmoothScroll() {
  useEffect(() => {
    if (prefersReduced()) return;
    const lenis = new Lenis({ duration: 1.15, easing: (t) => 1 - Math.pow(1 - t, 4), anchors: { offset: -72 } });
    let raf = 0;
    const loop = (t: number) => {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);
}

/** True once the element has entered the viewport. */
export function useInView<T extends Element>(threshold = 0.18, once = true) {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") return setInView(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e!.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { threshold, rootMargin: "0px 0px -6% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, once]);
  return { ref, inView };
}

/** Fades and lifts its children in when scrolled into view. */
export function Reveal({
  as = "div",
  delay = 0,
  className = "",
  children,
}: {
  as?: ElementType;
  delay?: number;
  className?: string;
  children: ReactNode;
}) {
  const { ref, inView } = useInView<HTMLElement>();
  return createElement(as, { ref, className: `reveal ${className}`, "data-in": inView, style: { transitionDelay: `${delay}ms` } }, children);
}

/** Animates from 0 (or the previous value) to `target` once `run` is true. */
export function useCountUp(target: number | undefined, run = true, ms = 1400): number | undefined {
  const [v, setV] = useState<number | undefined>(undefined);
  const from = useRef(0);
  useEffect(() => {
    if (target === undefined || !run) return;
    if (prefersReduced()) {
      setV(target);
      from.current = target;
      return;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      setV(a + (target - a) * e);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run, ms]);
  return v;
}

/** 0 when the element's top hits `startAt` of the viewport, 1 when its bottom passes `endAt`. */
export function useScrollProgress<T extends HTMLElement>(startAt = 0.85, endAt = 0.35) {
  const ref = useRef<T>(null);
  const [p, setP] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReduced()) return setP(1);
    let raf = 0;
    const read = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = innerHeight;
      const start = vh * startAt;
      const end = vh * endAt;
      const total = r.height + (start - end);
      setP(Math.min(1, Math.max(0, (start - r.top) / total)));
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    return () => {
      removeEventListener("scroll", on);
      removeEventListener("resize", on);
      cancelAnimationFrame(raf);
    };
  }, [startAt, endAt]);
  return { ref, p };
}

/** Headline that rises in word by word on load. */
export function RiseText({ text, className = "", delay = 0 }: { text: string; className?: string; delay?: number }) {
  const words = text.split(" ");
  return (
    <span className={className} aria-label={text}>
      {words.map((w, i) => (
        <span key={i} aria-hidden="true">
          <span className="rise-mask">
            <span className="rise-word" style={{ animationDelay: `${delay + i * 55}ms` }}>
              {w}
            </span>
          </span>
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
    </span>
  );
}
