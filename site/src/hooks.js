import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// The width of an element, so charts are drawn at their real size and text is never stretched.
export function useWidth(initial = 1000) {
  const ref = useRef(null);
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return [ref, width];
}

// State kept in the address, so a search or a chosen view can be linked to.
export function useUrlState(name, initial, allowed) {
  const [value, setValue] = useState(() => {
    const given = new URLSearchParams(window.location.search).get(name);
    return given !== null && (!allowed || allowed.includes(given)) ? given : initial;
  });
  useEffect(() => {
    const url = new URL(window.location.href);
    if (value === initial) url.searchParams.delete(name);
    else url.searchParams.set(name, value);
    window.history.replaceState(window.history.state, '', url);
  }, [name, value, initial]);
  return [value, setValue];
}

export function useReducedMotion() {
  const [still, setStill] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setStill(query.matches);
    query.addEventListener('change', change);
    return () => query.removeEventListener('change', change);
  }, []);
  return still;
}

// Runs draw(seconds since the last frame) on every frame, but only while the element is on screen.
export function useFrames(ref, draw) {
  const latest = useRef(draw);
  useEffect(() => {
    latest.current = draw;
  });
  useEffect(() => {
    let frame = 0;
    let before = 0;
    const tick = (now) => {
      latest.current(Math.min((now - before) / 1000, 0.25));
      before = now;
      frame = requestAnimationFrame(tick);
    };
    const watch = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting) return;
      before = performance.now();
      frame = requestAnimationFrame(tick);
    });
    watch.observe(ref.current);
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}

// Sizes a canvas for its box and the screen's pixel density, and returns its context.
export function fit(canvas) {
  const density = Math.min(window.devicePixelRatio || 1, 2);
  const { clientWidth: w, clientHeight: h } = canvas;
  if (canvas.width !== Math.round(w * density) || canvas.height !== Math.round(h * density)) {
    canvas.width = Math.round(w * density);
    canvas.height = Math.round(h * density);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(density, 0, 0, density, 0, 0);
  return { ctx, w, h };
}
