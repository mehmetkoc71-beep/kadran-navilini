import { useEffect, useRef } from 'react';

export function useSpeedAlert(isOverLimit: boolean, enabled: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);
  const lastAlertTsRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled || !isOverLimit) return;

    const now = Date.now();
    if (now - lastAlertTsRef.current < 4500) return;
    lastAlertTsRef.current = now;

    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!ctxRef.current) {
        ctxRef.current = new AudioCtx();
      }
      const ctx = ctxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const start = ctx.currentTime;
      // Soft automotive double chime (two clean sine tones)
      [880, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start + i * 0.14);

        gain.gain.setValueAtTime(0.0001, start + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.11, start + i * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + i * 0.14 + 0.24);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start + i * 0.14);
        osc.stop(start + i * 0.14 + 0.26);
      });
    } catch {
      // ignore if autoplay audio policy blocks until user gesture
    }
  }, [isOverLimit, enabled]);

  useEffect(() => {
    return () => {
      if (ctxRef.current) {
        void ctxRef.current.close().catch(() => {});
        ctxRef.current = null;
      }
    };
  }, []);
}
