import { useEffect, useState } from 'react';

/**
 * True while the user is scrolling down the page, so floating buttons can slide out
 * of the way of what they are reading. They come back on scroll up, near the top,
 * and at the very bottom of the page (where the layout leaves room for them).
 */
export function useHideOnScroll(enabled = true, threshold = 8): boolean {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setHidden(false);
      return;
    }

    let lastY = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const nearTop = y < 80;
      const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 24;
      const delta = y - lastY;

      if (nearTop || atBottom) setHidden(false);
      else if (delta > threshold) setHidden(true);
      else if (delta < -threshold) setHidden(false);

      if (Math.abs(delta) > threshold) lastY = y;
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [enabled, threshold]);

  return hidden;
}
