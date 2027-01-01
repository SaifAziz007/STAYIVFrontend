import { useLayoutEffect, useRef, useState } from 'react';

/** Height that fills the rest of the window, whatever stands above the element. */
export function useRestOfWindow(min = 460) {
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number>();
  useLayoutEffect(() => {
    const measure = () => {
      const top = ref.current?.getBoundingClientRect().top ?? 0;
      setHeight(Math.max(min, window.innerHeight - (top + window.scrollY) - 24));
    };
    measure();
    // Banners and filters above can grow after the first paint.
    const watcher = new ResizeObserver(measure);
    watcher.observe(document.body);
    if (ref.current?.previousElementSibling) watcher.observe(ref.current.previousElementSibling);
    window.addEventListener('resize', measure);
    return () => {
      watcher.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [min]);
  return { ref, height };
}
