import { useEffect, useState } from 'react';

export function useHtmlImages(srcs: string[]): Map<string, HTMLImageElement> {
  const key = srcs.slice().sort().join('|');
  const [map, setMap] = useState<Map<string, HTMLImageElement>>(() => new Map());

  useEffect(() => {
    let cancelled = false;
    const next = new Map<string, HTMLImageElement>();
    let pending = srcs.filter(Boolean).length;
    if (pending === 0) {
      setMap(next);
      return;
    }

    for (const src of srcs) {
      if (!src) {
        continue;
      }
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        next.set(src, img);
        pending -= 1;
        if (pending <= 0) setMap(new Map(next));
      };
      img.onerror = () => {
        if (cancelled) return;
        pending -= 1;
        if (pending <= 0) setMap(new Map(next));
      };
      img.src = src;
    }

    return () => {
      cancelled = true;
    };
  }, [key]);

  return map;
}
