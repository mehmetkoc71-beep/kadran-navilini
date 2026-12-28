import { useEffect, useRef, useState } from 'react';

export function useAnimatedNumber(target: number, smoothing = 0.14): number {
  const [display, setDisplay] = useState(target);
  const currentRef = useRef(target);
  const targetRef = useRef(target);
  targetRef.current = target;

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      currentRef.current = targetRef.current;
      setDisplay(targetRef.current);
      return;
    }

    let rafId = 0;
    const step = () => {
      const diff = targetRef.current - currentRef.current;
      if (Math.abs(diff) < 0.05) {
        if (currentRef.current !== targetRef.current) {
          currentRef.current = targetRef.current;
          setDisplay(targetRef.current);
        }
      } else {
        currentRef.current += diff * smoothing;
        setDisplay(currentRef.current);
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [smoothing]);

  return display;
}
