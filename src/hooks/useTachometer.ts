import { useEffect, useMemo, useRef, useState } from 'react';
import { useAnimatedNumber } from './useAnimatedNumber';
import { evaluateGearShift } from '../utils/engineSound';
import {
  buildRpmTicks,
  calculateRpmFromSpeedAndGear,
  computeIdleRpmJitter,
  computeShiftDisplayRpm,
  getGearRpmMultiplier,
  getRpmScale,
  isRpmInRedline,
  SHIFT_RPM_TOTAL_MS,
} from '../utils/rpm';

export interface UseTachometerResult {
  rpm: number;
  rpmMultiplier: number;
  rpmProgress: number;
  rpmScale: ReturnType<typeof getRpmScale>;
  rpmTicks: ReturnType<typeof buildRpmTicks>;
  inRedline: boolean;
  isIdle: boolean;
  gear: number;
  gearLabel: string;
}

/**
 * Shared live tachometer state for 3D RPM gauges:
 * - Starts at 20x GPS RPM scaling in 1st gear and drops by 3x per upshift (20x -> 5x floor)
 * - Keeps organic idle vibration around 850 RPM at 0 km/h while engine is running
 * - Smoothly dips toward idle and climbs back up on every 30 km/h upshift
 * - Drops smoothly to 0 RPM when STOP is pressed (engineRunning === false)
 */
export function useTachometer(
  speedKmh: number,
  smoothSpeedKmh: number,
  maxScaleKmh: number,
  engineRunning: boolean,
): UseTachometerResult {
  const isIdle = engineRunning && speedKmh <= 0.5;
  const [idleJitterRpm, setIdleJitterRpm] = useState(0);
  const [gear, setGear] = useState<number>(() => evaluateGearShift(speedKmh, 1).nextGear);
  const lastGearRef = useRef<number>(gear);
  const [shiftStartMs, setShiftStartMs] = useState<number | null>(null);
  const [shiftElapsedMs, setShiftElapsedMs] = useState<number>(SHIFT_RPM_TOTAL_MS);

  useEffect(() => {
    if (!engineRunning) {
      const resetGear = evaluateGearShift(speedKmh, 1).nextGear;
      lastGearRef.current = resetGear;
      setGear(resetGear);
      setShiftStartMs(null);
      setShiftElapsedMs(SHIFT_RPM_TOTAL_MS);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const shift = evaluateGearShift(speedKmh, lastGearRef.current);
    if (shift.nextGear !== lastGearRef.current) {
      lastGearRef.current = shift.nextGear;
      setGear(shift.nextGear);
      if (shift.didUpshift && !reducedMotion) {
        setShiftStartMs(performance.now());
        setShiftElapsedMs(0);
      }
    }
  }, [engineRunning, speedKmh]);

  useEffect(() => {
    if (shiftStartMs === null || !engineRunning) return;
    let rafId = 0;
    const step = (nowMs: number) => {
      const elapsed = nowMs - shiftStartMs;
      if (elapsed >= SHIFT_RPM_TOTAL_MS) {
        setShiftElapsedMs(SHIFT_RPM_TOTAL_MS);
        setShiftStartMs(null);
        return;
      }
      setShiftElapsedMs(elapsed);
      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [engineRunning, shiftStartMs]);

  useEffect(() => {
    if (!isIdle) {
      setIdleJitterRpm(0);
      return;
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setIdleJitterRpm(0);
      return;
    }

    let rafId = 0;
    const tick = (nowMs: number) => {
      setIdleJitterRpm(computeIdleRpmJitter(nowMs / 1000));
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isIdle]);

  const rpmMultiplier = getGearRpmMultiplier(gear);
  const baseRpm = calculateRpmFromSpeedAndGear(smoothSpeedKmh, gear);
  const shiftedRpm =
    engineRunning && !isIdle && shiftStartMs !== null
      ? computeShiftDisplayRpm(baseRpm, shiftElapsedMs)
      : baseRpm;
  const targetRpm = engineRunning ? Math.max(0, shiftedRpm + (isIdle ? idleJitterRpm : 0)) : 0;
  const rawSmoothRpm = useAnimatedNumber(targetRpm, engineRunning ? 0.28 : 0.14);
  const rpm = rawSmoothRpm < 4 && !engineRunning ? 0 : Math.max(0, rawSmoothRpm);
  const rpmScale = useMemo(() => getRpmScale(maxScaleKmh), [maxScaleKmh]);
  const rpmTicks = useMemo(() => buildRpmTicks(maxScaleKmh), [maxScaleKmh]);
  const inRedline = isRpmInRedline(rpm, maxScaleKmh);
  const rpmProgress = Math.max(0, Math.min(1, rpm / rpmScale.maxRpm));
  const gearLabel = !engineRunning ? 'P' : isIdle ? 'N' : String(Math.min(8, gear));

  return {
    rpm,
    rpmMultiplier,
    rpmProgress,
    rpmScale,
    rpmTicks,
    inRedline,
    isIdle,
    gear,
    gearLabel,
  };
}
