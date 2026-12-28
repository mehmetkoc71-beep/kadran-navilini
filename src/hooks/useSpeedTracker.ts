import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import {
  downsampleSamples,
  haversineKm,
  SpeedSample,
  TelemetryState,
  TrackingMode,
} from '../types';

const INITIAL_TELEMETRY: TelemetryState = {
  mode: 'idle',
  speedKmh: 0,
  heading: null,
  altitudeM: null,
  accuracyM: null,
  accelMs2: 0,
  latitude: null,
  longitude: null,
  tripDistanceKm: 0,
  tripDurationSec: 0,
  movingDurationSec: 0,
  overLimitSec: 0,
  startedAtISO: null,
  maxSpeedKmh: 0,
  avgSpeedKmh: 0,
  samples: [],
  tripSamples: [],
  gpsError: null,
  gpsStatus: 'ready',
  lastUpdateTs: null,
};

interface UseSpeedTrackerOptions {
  calibrationPct: number;
  speedLimitKmh: number;
  onDistanceDelta?: (deltaKm: number) => void;
}

export function useSpeedTracker({
  calibrationPct,
  speedLimitKmh,
  onDistanceDelta,
}: UseSpeedTrackerOptions) {
  const [telemetry, setTelemetry] = useState<TelemetryState>(INITIAL_TELEMETRY);
  const watchIdRef = useRef<number | null>(null);
  const capWatchIdRef = useRef<string | null>(null);
  const gpsSessionRef = useRef<number>(0);
  const demoTimerRef = useRef<number | null>(null);
  const clockTimerRef = useRef<number | null>(null);

  const lastPosRef = useRef<{ lat: number; lon: number; ts: number; speedKmh: number } | null>(null);
  const startTsRef = useRef<number | null>(null);
  const startedAtISORef = useRef<string | null>(null);
  const movingSecondsRef = useRef<number>(0);
  const overLimitSecondsRef = useRef<number>(0);
  const tripDistanceRef = useRef<number>(0);
  const maxSpeedRef = useRef<number>(0);
  const demoTickRef = useRef<number>(0);
  const demoSpeedRef = useRef<number>(0);
  const demoHeadingRef = useRef<number>(42);
  const demoAltRef = useRef<number>(118);
  const tripSamplesRef = useRef<SpeedSample[]>([]);

  const calibrationRef = useRef(calibrationPct);
  calibrationRef.current = calibrationPct;

  const speedLimitRef = useRef(speedLimitKmh);
  speedLimitRef.current = speedLimitKmh;

  const onDistanceDeltaRef = useRef(onDistanceDelta);
  onDistanceDeltaRef.current = onDistanceDelta;

  const clearTimers = useCallback(() => {
    gpsSessionRef.current += 1;
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (capWatchIdRef.current !== null) {
      const activeId = capWatchIdRef.current;
      capWatchIdRef.current = null;
      void Geolocation.clearWatch({ id: activeId }).catch(() => {});
    }
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    if (clockTimerRef.current !== null) {
      window.clearInterval(clockTimerRef.current);
      clockTimerRef.current = null;
    }
  }, []);

  const recordTripSample = (speedKmh: number, ts: number): SpeedSample[] => {
    const arr = tripSamplesRef.current;
    const last = arr[arr.length - 1];
    // Sample roughly every ~1s to avoid memory bloat on long road trips
    if (!last || ts - last.t >= 900) {
      arr.push({ t: ts, speedKmh });
      if (arr.length > 240) {
        tripSamplesRef.current = downsampleSamples(arr, 120);
      }
    }
    return tripSamplesRef.current;
  };

  const pushSample = (prevSamples: SpeedSample[], speedKmh: number, ts: number): SpeedSample[] => {
    const next = [...prevSamples, { t: ts, speedKmh }];
    const cutoff = ts - 60_000;
    const filtered = next.filter((s) => s.t >= cutoff);
    return filtered.length > 90 ? filtered.slice(filtered.length - 90) : filtered;
  };

  const startClockTicker = useCallback(() => {
    if (clockTimerRef.current !== null) window.clearInterval(clockTimerRef.current);
    if (!startTsRef.current) {
      startTsRef.current = Date.now();
      startedAtISORef.current = new Date(startTsRef.current).toISOString();
    }
    clockTimerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - (startTsRef.current ?? Date.now())) / 1000);
      setTelemetry((prev) => {
        if (prev.mode === 'idle') return prev;
        if (prev.speedKmh >= 3) {
          movingSecondsRef.current += 1;
        }
        if (speedLimitRef.current > 0 && prev.speedKmh > speedLimitRef.current) {
          overLimitSecondsRef.current += 1;
        }
        const avg = elapsed > 0 ? tripDistanceRef.current / (elapsed / 3600) : 0;
        return {
          ...prev,
          tripDurationSec: elapsed,
          movingDurationSec: movingSecondsRef.current,
          overLimitSec: overLimitSecondsRef.current,
          startedAtISO: startedAtISORef.current,
          avgSpeedKmh: Number.isFinite(avg) ? Math.min(avg, 300) : 0,
        };
      });
    }, 1000);
  }, []);

  const stopTracking = useCallback(() => {
    clearTimers();
    lastPosRef.current = null;
    setTelemetry((prev) => ({
      ...prev,
      mode: 'idle',
      speedKmh: 0,
      accelMs2: 0,
      gpsStatus: 'ready',
      gpsError: null,
    }));
  }, [clearTimers]);

  const resetTrip = useCallback(() => {
    const isRunning =
      watchIdRef.current !== null ||
      capWatchIdRef.current !== null ||
      demoTimerRef.current !== null;
    const now = Date.now();
    startTsRef.current = isRunning ? now : null;
    startedAtISORef.current = isRunning ? new Date(now).toISOString() : null;
    movingSecondsRef.current = 0;
    overLimitSecondsRef.current = 0;
    tripDistanceRef.current = 0;
    maxSpeedRef.current = 0;
    tripSamplesRef.current = [];
    lastPosRef.current = null;
    setTelemetry((prev) => ({
      ...prev,
      tripDistanceKm: 0,
      tripDurationSec: 0,
      movingDurationSec: 0,
      overLimitSec: 0,
      startedAtISO: startedAtISORef.current,
      maxSpeedKmh: 0,
      avgSpeedKmh: 0,
      samples: [],
      tripSamples: [],
    }));
  }, []);

  const handlePositionUpdate = useCallback(
    (
      timestamp: number | undefined,
      coords: {
        latitude: number;
        longitude: number;
        speed: number | null;
        heading: number | null;
        course?: number | null;
        altitude: number | null;
        accuracy: number | null;
      },
    ) => {
      const now = timestamp || Date.now();
      const { latitude, longitude, speed, heading, course, altitude, accuracy } = coords;

      const accurate = accuracy === null || accuracy <= 65;

      let derivedKmh = 0;
      let deltaKm = 0;
      let accelMs2 = 0;

      const prev = lastPosRef.current;
      if (prev && now > prev.ts) {
        const dtSec = (now - prev.ts) / 1000;
        const dist = haversineKm(prev.lat, prev.lon, latitude, longitude);

        if (accurate && dist > 0.004 && dtSec > 0.2) {
          deltaKm = dist;
        }

        if (speed !== null && Number.isFinite(speed) && speed >= 0) {
          derivedKmh = speed * 3.6;
        } else if (accurate && dtSec >= 0.5 && dist > 0.005) {
          const calculated = (dist / dtSec) * 3600;
          if (calculated < 260) derivedKmh = calculated;
        }

        if (derivedKmh < 1.8) derivedKmh = 0;

        const factor = 1 + calibrationRef.current / 100;
        derivedKmh = Math.max(0, derivedKmh * factor);

        if (dtSec > 0.15) {
          accelMs2 = ((derivedKmh - prev.speedKmh) / 3.6) / dtSec;
          accelMs2 = Math.max(-12, Math.min(12, accelMs2));
        }
      } else if (speed !== null && Number.isFinite(speed) && speed >= 0) {
        const factor = 1 + calibrationRef.current / 100;
        derivedKmh = speed * 3.6 < 1.8 ? 0 : speed * 3.6 * factor;
      }

      if (deltaKm > 0) {
        tripDistanceRef.current += deltaKm;
        onDistanceDeltaRef.current?.(deltaKm);
      }
      if (derivedKmh > maxSpeedRef.current) {
        maxSpeedRef.current = derivedKmh;
      }

      lastPosRef.current = { lat: latitude, lon: longitude, ts: now, speedKmh: derivedKmh };
      const tSamples = recordTripSample(derivedKmh, now);
      const resolvedHeading =
        heading !== null && Number.isFinite(heading)
          ? heading
          : course !== undefined && course !== null && Number.isFinite(course)
            ? course
            : null;

      setTelemetry((prevState) => ({
        ...prevState,
        mode: 'gps',
        gpsStatus: 'locked',
        gpsError: null,
        speedKmh: derivedKmh,
        heading: resolvedHeading !== null ? resolvedHeading : prevState.heading,
        altitudeM: altitude !== null && Number.isFinite(altitude) ? altitude : prevState.altitudeM,
        accuracyM: accuracy !== null && Number.isFinite(accuracy) ? accuracy : null,
        accelMs2,
        latitude,
        longitude,
        tripDistanceKm: tripDistanceRef.current,
        maxSpeedKmh: maxSpeedRef.current,
        samples: pushSample(prevState.samples, derivedKmh, now),
        tripSamples: [...tSamples],
        lastUpdateTs: now,
      }));
    },
    [],
  );

  const startGPS = useCallback(() => {
    clearTimers();
    const sessionId = gpsSessionRef.current;
    const isNative = Capacitor.isNativePlatform();

    if (!isNative && (typeof navigator === 'undefined' || !('geolocation' in navigator))) {
      setTelemetry((prev) => ({
        ...prev,
        mode: 'idle',
        gpsStatus: 'error',
        gpsError: 'Bu cihazda veya tarayıcıda GPS konum desteği bulunamadı. Demo modunu deneyebilirsiniz.',
      }));
      return;
    }

    if (!startTsRef.current) {
      startTsRef.current = Date.now();
      startedAtISORef.current = new Date(startTsRef.current).toISOString();
    }
    lastPosRef.current = null;
    setTelemetry((prev) => ({
      ...prev,
      mode: 'gps',
      gpsStatus: 'searching',
      gpsError: null,
      startedAtISO: startedAtISORef.current,
    }));
    startClockTicker();

    if (isNative) {
      void (async () => {
        try {
          let perms = await Geolocation.checkPermissions();
          if (gpsSessionRef.current !== sessionId) return;

          if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
            perms = await Geolocation.requestPermissions({
              permissions: ['location', 'coarseLocation'],
            });
            if (gpsSessionRef.current !== sessionId) return;
          }

          if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
            setTelemetry((prev) => ({
              ...prev,
              gpsStatus: 'error',
              gpsError:
                'Konum izni reddedildi. Android uygulama ayarlarından Konum iznini açın veya Demo modunu başlatın.',
            }));
            return;
          }

          const watchId = await Geolocation.watchPosition(
            {
              enableHighAccuracy: true,
              maximumAge: 800,
              timeout: 12000,
              interval: 1000,
              minimumUpdateInterval: 500,
              enableLocationFallback: true,
            },
            (pos, err) => {
              if (gpsSessionRef.current !== sessionId) return;
              if (err) {
                const rawMsg =
                  typeof err === 'object' && err !== null && 'message' in err
                    ? String((err as { message?: unknown }).message ?? '')
                    : String(err);
                const lower = rawMsg.toLowerCase();
                let msg = 'GPS sinyali alınamadı.';
                if (lower.includes('permission') || lower.includes('denied')) {
                  msg =
                    'Konum izni reddedildi. Android uygulama ayarlarından Konum iznini açın veya Demo modunu başlatın.';
                } else if (lower.includes('disabled') || lower.includes('location services')) {
                  msg = 'Cihazın GPS / Konum servisi kapalı. Lütfen konum servisini açıp tekrar deneyin.';
                } else if (lower.includes('timeout')) {
                  msg = 'GPS sinyali zaman aşımına uğradı. Tekrar deneniyor...';
                } else if (lower.includes('unavailable')) {
                  msg = 'GPS konumu kullanılamıyor. Açık alana çıkın veya Demo modunu kullanın.';
                }
                setTelemetry((prev) => ({
                  ...prev,
                  gpsStatus: 'error',
                  gpsError: msg,
                }));
                return;
              }
              if (pos) {
                handlePositionUpdate(pos.timestamp, pos.coords);
              }
            },
          );

          if (gpsSessionRef.current !== sessionId) {
            void Geolocation.clearWatch({ id: watchId }).catch(() => {});
            return;
          }
          capWatchIdRef.current = watchId;
        } catch (err) {
          if (gpsSessionRef.current !== sessionId) return;
          const rawMsg = err instanceof Error ? err.message : String(err);
          const lower = rawMsg.toLowerCase();
          let msg = 'GPS başlatılamadı. Konum ayarlarını kontrol edin veya Demo modunu deneyin.';
          if (lower.includes('disabled') || lower.includes('location services')) {
            msg = 'Cihazın GPS / Konum servisi kapalı. Lütfen konum servisini açıp tekrar deneyin.';
          } else if (lower.includes('permission') || lower.includes('denied')) {
            msg =
              'Konum izni reddedildi. Android uygulama ayarlarından Konum iznini açın veya Demo modunu başlatın.';
          }
          setTelemetry((prev) => ({
            ...prev,
            gpsStatus: 'error',
            gpsError: msg,
          }));
        }
      })();
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        if (gpsSessionRef.current !== sessionId) return;
        handlePositionUpdate(pos.timestamp, pos.coords);
      },
      (err) => {
        if (gpsSessionRef.current !== sessionId) return;
        let msg = 'GPS sinyali alınamadı.';
        if (err.code === err.PERMISSION_DENIED) {
          msg = 'Konum izni reddedildi. Tarayıcı ayarlarından izin verin veya Demo modunu başlatın.';
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          msg = 'GPS konumu kullanılamıyor. Açık alana çıkın veya Demo modunu kullanın.';
        } else if (err.code === err.TIMEOUT) {
          msg = 'GPS sinyali zaman aşımına uğradı. Tekrar deneniyor...';
        }
        setTelemetry((prev) => ({
          ...prev,
          gpsStatus: 'error',
          gpsError: msg,
        }));
      },
      {
        enableHighAccuracy: true,
        maximumAge: 800,
        timeout: 12000,
      },
    );
  }, [clearTimers, handlePositionUpdate, startClockTicker]);

  const startDemo = useCallback(() => {
    clearTimers();
    if (!startTsRef.current) {
      startTsRef.current = Date.now();
      startedAtISORef.current = new Date(startTsRef.current).toISOString();
    }
    demoTickRef.current = 0;
    demoSpeedRef.current = 18;
    demoHeadingRef.current = 35;
    demoAltRef.current = 112;

    setTelemetry((prev) => ({
      ...prev,
      mode: 'demo',
      gpsStatus: 'demo',
      gpsError: null,
      accuracyM: 3.5,
      latitude: 41.0082,
      longitude: 28.9784,
      startedAtISO: startedAtISORef.current,
    }));

    startClockTicker();

    demoTimerRef.current = window.setInterval(() => {
      demoTickRef.current += 0.25;
      const t = demoTickRef.current;

      const targetSpeed = (() => {
        const phase = t % 48;
        if (phase < 8) return 48 + phase * 3.5;
        if (phase < 16) return 76 + (phase - 8) * 4.5;
        if (phase < 24) return 112 - (phase - 16) * 2.2;
        if (phase < 32) return 94 - (phase - 24) * 5.2;
        if (phase < 38) return Math.max(0, 52 - (phase - 32) * 8.5);
        if (phase < 41) return 0;
        return (phase - 41) * 7;
      })();

      const prevSpeed = demoSpeedRef.current;
      const wave = Math.sin(t * 0.9) * 1.4;
      const nextRaw = Math.max(0, prevSpeed + (targetSpeed - prevSpeed) * 0.22 + wave * 0.2);
      const factor = 1 + calibrationRef.current / 100;
      const nextSpeed = Math.max(0, nextRaw * factor);
      demoSpeedRef.current = nextRaw;

      const accelMs2 = Math.max(-9, Math.min(9, ((nextSpeed - prevSpeed) / 3.6) / 0.25));
      const deltaKm = (nextSpeed / 3600) * 0.25;
      tripDistanceRef.current += deltaKm;
      onDistanceDeltaRef.current?.(deltaKm);

      if (nextSpeed > maxSpeedRef.current) {
        maxSpeedRef.current = nextSpeed;
      }

      demoHeadingRef.current = (demoHeadingRef.current + Math.sin(t * 0.17) * 1.8 + 360) % 360;
      demoAltRef.current = Math.max(10, demoAltRef.current + Math.sin(t * 0.09) * 0.45);

      const now = Date.now();
      const tSamples = recordTripSample(nextSpeed, now);

      setTelemetry((prev) => ({
        ...prev,
        mode: 'demo',
        gpsStatus: 'demo',
        gpsError: null,
        speedKmh: nextSpeed,
        heading: demoHeadingRef.current,
        altitudeM: demoAltRef.current,
        accuracyM: 3.2 + Math.sin(t * 0.5) * 0.8,
        accelMs2,
        tripDistanceKm: tripDistanceRef.current,
        maxSpeedKmh: maxSpeedRef.current,
        samples: pushSample(prev.samples, nextSpeed, now),
        tripSamples: [...tSamples],
        lastUpdateTs: now,
      }));
    }, 250);
  }, [clearTimers, startClockTicker]);

  const setMode = useCallback(
    (nextMode: TrackingMode) => {
      if (nextMode === 'gps') startGPS();
      else if (nextMode === 'demo') startDemo();
      else stopTracking();
    },
    [startGPS, startDemo, stopTracking],
  );

  useEffect(() => {
    return () => {
      clearTimers();
    };
  }, [clearTimers]);

  return {
    telemetry,
    startGPS,
    startDemo,
    stopTracking,
    resetTrip,
    setMode,
  };
}
