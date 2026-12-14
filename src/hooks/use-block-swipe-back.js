import { useEffect } from 'react';

export function useBlockSwipeBack(active) {
  useEffect(() => {
    if (!active) return undefined;
    const targets = [document.documentElement, document.body];
    const previous = targets.map((el) => el.style.overscrollBehaviorX);
    targets.forEach((el) => {
      el.style.overscrollBehaviorX = 'none';
    });
    const blockSideways = (e) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        let el = e.target instanceof Element ? e.target : null;
        while (el && el !== document.body) {
          const { overflowX } = window.getComputedStyle(el);
          if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth) {
            const atStart = el.scrollLeft <= 0;
            const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
            if ((e.deltaX < 0 && !atStart) || (e.deltaX > 0 && !atEnd)) return;
          }
          el = el.parentElement;
        }
        e.preventDefault();
      }
    };
    window.addEventListener('wheel', blockSideways, { passive: false });
    return () => {
      window.removeEventListener('wheel', blockSideways);
      targets.forEach((el, i) => {
        el.style.overscrollBehaviorX = previous[i];
      });
    };
  }, [active]);
}
