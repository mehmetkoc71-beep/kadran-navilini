import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeEngineSoundParams,
  EngineSoundProfile,
  evaluateGearShift,
  STUDIO_SAMPLE_RATE,
} from '../utils/engineSound';
import {
  applyParamsToGraph,
  applyProfileToGraph,
  createEngineGraph,
  disposeGraph,
  EngineGraph,
  playStarterSound,
  triggerGearShift,
} from '../utils/engineSynth';
import {
  calculateRpmFromSpeed,
  getEngineAudioMaxRpm,
  RPM_IDLE,
  SHIFT_RPM_TOTAL_MS,
} from '../utils/rpm';

interface UseEngineSoundOptions {
  active: boolean;
  speedKmh: number;
  maxScaleKmh: number;
  accelMs2: number;
  volume: number; // 0..1
  profile: EngineSoundProfile;
}

/**
 * Creates a studio-grade AudioContext requesting 48,000 Hz sample rate
 * (Web Audio mixes internally at 32-bit float, exceeding 24-bit integer headroom).
 * Falls back gracefully if a device rejects explicit sampleRate options.
 */
function createStudioAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    return new AudioCtx({ sampleRate: STUDIO_SAMPLE_RATE, latencyHint: 'playback' });
  } catch {
    try {
      return new AudioCtx();
    } catch {
      return null;
    }
  }
}

export function useEngineSound({
  active,
  speedKmh,
  maxScaleKmh,
  accelMs2,
  volume,
  profile,
}: UseEngineSoundOptions) {
  const graphRef = useRef<EngineGraph | null>(null);
  const lastGearRef = useRef<number | null>(null);
  const lastShiftTsRef = useRef<number>(0);
  const shiftHoldUntilRef = useRef<number>(0);
  const previewTimerRef = useRef<number | null>(null);
  const previewSubTimersRef = useRef<number[]>([]);
  const previewGraphRef = useRef<EngineGraph | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);

  const stopActivePreview = useCallback(() => {
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
      previewTimerRef.current = null;
    }
    for (const id of previewSubTimersRef.current) {
      window.clearTimeout(id);
    }
    previewSubTimersRef.current = [];
    if (previewGraphRef.current) {
      const g = previewGraphRef.current;
      previewGraphRef.current = null;
      disposeGraph(g);
    }
  }, []);

  const ensureGraph = useCallback((targetProfile: EngineSoundProfile) => {
    if (typeof window === 'undefined') return null;
    if (graphRef.current) {
      if (graphRef.current.appliedProfile !== targetProfile) {
        applyProfileToGraph(graphRef.current, targetProfile);
      }
      return graphRef.current;
    }

    const ctx = createStudioAudioContext();
    if (!ctx) {
      setAudioBlocked(true);
      return null;
    }

    try {
      const graph = createEngineGraph(ctx, targetProfile);
      graphRef.current = graph;
      if (ctx.state === 'suspended') {
        void ctx
          .resume()
          .then(() => setAudioBlocked(ctx.state === 'suspended'))
          .catch(() => setAudioBlocked(true));
      } else {
        setAudioBlocked(false);
      }
      return graph;
    } catch {
      setAudioBlocked(true);
      return null;
    }
  }, []);

  const unlock = useCallback(() => {
    if (!active) return;
    const graph = ensureGraph(profile);
    if (!graph) return;
    if (graph.ctx.state === 'suspended' && 'resume' in graph.ctx) {
      void (graph.ctx as AudioContext)
        .resume()
        .then(() => setAudioBlocked(false))
        .catch(() => setAudioBlocked(true));
    } else {
      setAudioBlocked(false);
    }
  }, [active, ensureGraph, profile]);

  const triggerStarter = useCallback(() => {
    const graph = ensureGraph(profile);
    if (!graph) return;
    if (graph.ctx.state === 'suspended' && 'resume' in graph.ctx) {
      void (graph.ctx as AudioContext)
        .resume()
        .then(() => setAudioBlocked(false))
        .catch(() => setAudioBlocked(true));
    } else {
      setAudioBlocked(false);
    }
    if (graph.appliedProfile !== profile) {
      applyProfileToGraph(graph, profile);
    }
    const rpm = calculateRpmFromSpeed(speedKmh);
    const targetParams = computeEngineSoundParams(rpm, maxScaleKmh, accelMs2, volume, profile);
    lastGearRef.current = evaluateGearShift(speedKmh, 1).nextGear;
    shiftHoldUntilRef.current = Date.now() + 1150;
    try {
      playStarterSound(graph, profile, volume, targetParams);
    } catch {
      // ignore if AudioContext is closing
    }
  }, [accelMs2, ensureGraph, maxScaleKmh, profile, speedKmh, volume]);

  /**
   * Plays a silky 1.5-second 48 kHz studio rev blip (idle -> high RPM -> smooth upshift -> idle)
   * so the user can audition each engine sound right inside Settings.
   */
  const previewProfile = useCallback(
    (targetProfile: EngineSoundProfile) => {
      const ctx = createStudioAudioContext();
      if (!ctx) return;

      stopActivePreview();

      try {
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
        const graph = createEngineGraph(ctx, targetProfile);
        previewGraphRef.current = graph;
        const startRpm = RPM_IDLE;
        const peakRpm = Math.round(getEngineAudioMaxRpm(maxScaleKmh) * 0.85);
        const pIdle = computeEngineSoundParams(startRpm, maxScaleKmh, 0, volume, targetProfile);
        const pPeak = computeEngineSoundParams(peakRpm, maxScaleKmh, 2.5, volume, targetProfile);

        applyParamsToGraph(graph, pIdle, 0.06);

        const tPeak = window.setTimeout(() => {
          if (previewGraphRef.current !== graph) return;
          try {
            applyParamsToGraph(graph, pPeak, 0.22);
          } catch {
            // ignore
          }
        }, 100);

        const tShift = window.setTimeout(() => {
          if (previewGraphRef.current !== graph) return;
          try {
            triggerGearShift(graph, targetProfile, volume, pPeak, pIdle);
          } catch {
            // ignore
          }
        }, 560);

        const tDrop = window.setTimeout(() => {
          if (previewGraphRef.current !== graph) return;
          try {
            applyParamsToGraph(graph, pIdle, 0.26);
          } catch {
            // ignore
          }
        }, 980);

        previewSubTimersRef.current = [tPeak, tShift, tDrop];

        previewTimerRef.current = window.setTimeout(() => {
          if (previewGraphRef.current !== graph) return;
          try {
            graph.idleAmpGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
            graph.masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.08);
          } catch {
            // ignore
          }
          const tDispose = window.setTimeout(() => {
            if (previewGraphRef.current === graph) {
              previewGraphRef.current = null;
            }
            disposeGraph(graph);
          }, 220);
          previewSubTimersRef.current.push(tDispose);
          previewTimerRef.current = null;
        }, 1360);
      } catch {
        // ignore if audio blocked
      }
    },
    [maxScaleKmh, stopActivePreview, volume],
  );

  // Create or smoothly silence/teardown graph when `active` changes
  useEffect(() => {
    if (!active) {
      if (graphRef.current) {
        const g = graphRef.current;
        graphRef.current = null;
        lastGearRef.current = null;
        try {
          g.idleAmpGain.gain.setTargetAtTime(0, g.ctx.currentTime, 0.05);
          g.masterGain.gain.setTargetAtTime(0.0001, g.ctx.currentTime, 0.06);
        } catch {
          // ignore
        }
        window.setTimeout(() => disposeGraph(g), 220);
      }
      setAudioBlocked(false);
      return;
    }

    const graph = ensureGraph(profile);
    if (!graph) return;

    const handleGesture = () => {
      if (graphRef.current && graphRef.current.ctx.state === 'suspended' && 'resume' in graphRef.current.ctx) {
        void (graphRef.current.ctx as AudioContext)
          .resume()
          .then(() => setAudioBlocked(false))
          .catch(() => {});
      }
    };

    const handleVisibility = () => {
      const g = graphRef.current;
      if (!g) return;
      if (document.hidden) {
        g.idleAmpGain.gain.setTargetAtTime(0, g.ctx.currentTime, 0.04);
        g.masterGain.gain.setTargetAtTime(0.0001, g.ctx.currentTime, 0.06);
      }
    };

    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('pointerdown', handleGesture);
      window.removeEventListener('keydown', handleGesture);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [active, ensureGraph, profile]);

  // Smoothly modulate frequencies, filters, and layer gains from live RPM and profile
  useEffect(() => {
    if (!active) return;
    const graph = graphRef.current;
    if (!graph || document.hidden) return;

    if (graph.appliedProfile !== profile) {
      applyProfileToGraph(graph, profile);
    }

    const rpm = calculateRpmFromSpeed(speedKmh);
    const params = computeEngineSoundParams(rpm, maxScaleKmh, accelMs2, volume, profile);

    try {
      const nowMs = Date.now();
      const inShiftCut = nowMs < shiftHoldUntilRef.current;
      applyParamsToGraph(graph, params, 0.085, inShiftCut);

      // Sync initial gear silently so enabling sound mid-drive doesn't fire a fake shift
      if (lastGearRef.current === null) {
        lastGearRef.current = evaluateGearShift(speedKmh, 1).nextGear;
      } else {
        const shift = evaluateGearShift(speedKmh, lastGearRef.current);
        lastGearRef.current = shift.nextGear;
        if (shift.didUpshift && nowMs - lastShiftTsRef.current >= 520) {
          const idleParams = computeEngineSoundParams(RPM_IDLE, maxScaleKmh, 0, volume, profile);
          lastShiftTsRef.current = nowMs;
          shiftHoldUntilRef.current = nowMs + SHIFT_RPM_TOTAL_MS;
          triggerGearShift(graph, profile, volume, params, idleParams);
        }
      }
    } catch {
      // ignore if AudioContext is closing
    }
  }, [active, speedKmh, maxScaleKmh, accelMs2, volume, profile]);

  useEffect(() => {
    return () => {
      stopActivePreview();
      if (graphRef.current) {
        disposeGraph(graphRef.current);
        graphRef.current = null;
      }
    };
  }, [stopActivePreview]);

  return { audioBlocked, unlock, triggerStarter, previewProfile };
}
