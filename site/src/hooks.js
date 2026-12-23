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
