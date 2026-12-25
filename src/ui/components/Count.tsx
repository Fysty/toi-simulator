import { useEffect, useState } from 'preact/hooks';

/** A number; with `from`, it runs up (or down) from there once, in `ms`. */
export function Count({ value, from, ms = 600 }: { value: number; from?: number; ms?: number }) {
  const [shown, setShown] = useState(from ?? value);
  useEffect(() => {
    if (from === undefined || from === value) return;
    const start = performance.now();
    const timer = setInterval(() => {
      const done = Math.min(1, (performance.now() - start) / ms);
      setShown(Math.round(from + (value - from) * done));
      if (done === 1) clearInterval(timer);
    }, 40);
    return () => clearInterval(timer);
  }, [value, from, ms]);
  return <>{from === undefined ? value : shown}</>;
}
