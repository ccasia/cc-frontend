import { useLayoutEffect } from 'react';

import { useMainContext } from 'src/layouts/dashboard/hooks/dsahboard-context';

const MIN_HEIGHT = 320;
const BOTTOM_SPACE = 16;
const ANIMATION_MS = 220;
const EXTEND_AFTER_PX = 40;

export default function useFitTableHeight(boxEl, bottomBarRef) {
  const mainRef = useMainContext()?.mainRef;

  useLayoutEffect(() => {
    const main = mainRef?.current;
    if (!boxEl || !main) return undefined;

    let atEnd = false;
    let frame = 0;
    let animating = false;

    const heights = () => {
      const top =
        boxEl.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop;
      const full = Math.max(MIN_HEIGHT, Math.floor(main.clientHeight - top));
      const bar = bottomBarRef?.current?.offsetHeight ?? 0;
      return { full, short: Math.max(MIN_HEIGHT, full - bar - BOTTOM_SPACE) };
    };
    const setHeight = (height) => {
      const value = `${height}px`;
      if (boxEl.style.maxHeight !== value) boxEl.style.maxHeight = value;
    };
    const distanceToEnd = () => boxEl.scrollHeight - boxEl.scrollTop - boxEl.clientHeight;

    const animateTo = (target, keepAtEnd) => {
      cancelAnimationFrame(frame);
      const from = boxEl.offsetHeight;
      const start = performance.now();
      animating = true;
      const step = (now) => {
        const t = Math.min(1, (now - start) / ANIMATION_MS);
        const eased = 1 - (1 - t) ** 3;
        setHeight(Math.round(from + (target - from) * eased));
        if (keepAtEnd) boxEl.scrollTop = boxEl.scrollHeight;
        if (t < 1) {
          frame = requestAnimationFrame(step);
        } else {
          animating = false;
        }
      };
      frame = requestAnimationFrame(step);
    };

    const update = (animate) => {
      if (animating) return;
      const { full, short } = heights();
      if (!atEnd && distanceToEnd() <= 2) {
        atEnd = true;
        if (animate) animateTo(short, true);
        else setHeight(short);
      } else if (atEnd && distanceToEnd() > full - short + EXTEND_AFTER_PX) {
        atEnd = false;
        if (animate) animateTo(full, false);
        else setHeight(full);
      } else {
        setHeight(atEnd ? short : full);
      }
    };

    setHeight(heights().full);
    update(false);

    const onScroll = () => update(true);
    boxEl.addEventListener('scroll', onScroll, { passive: true });
    const observer = new ResizeObserver(() => update(false));
    observer.observe(main);
    if (main.firstElementChild) observer.observe(main.firstElementChild);
    if (boxEl.firstElementChild) observer.observe(boxEl.firstElementChild);
    if (bottomBarRef?.current) observer.observe(bottomBarRef.current);

    return () => {
      cancelAnimationFrame(frame);
      boxEl.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, [boxEl, mainRef, bottomBarRef]);
}
