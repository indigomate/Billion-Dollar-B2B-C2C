import { useEffect, useRef, useState } from 'react';

/** Avoid Recharts ResponsiveContainer width/height -1 when parent is hidden or not laid out yet. */
export function useChartContainerReady() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      setReady(true);
      return;
    }

    const update = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      setReady(w > 0 && h > 0);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return { ref, ready };
}
