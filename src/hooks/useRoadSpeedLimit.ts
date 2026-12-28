import { useCallback, useEffect, useRef, useState } from 'react';
import { TrackingMode } from '../types';
import {
  buildOverpassSpeedLimitQuery,
  getDemoRoadForSpeed,
  OVERPASS_API_URLS,
  OverpassWayElement,
  RoadSpeedLimitResult,
  selectBestRoadFromOverpass,
  shouldRefetchRoadLimit,
} from '../utils/roadSpeedLimit';

interface UseRoadSpeedLimitOptions {
  enabled: boolean;
  mode: TrackingMode;
  latitude: number | null;
  longitude: number | null;
  heading: number | null;
  speedKmh: number;
  tripDurationSec: number;
}

const ERROR_BACKOFF_MS = 30_000;

export function useRoadSpeedLimit({
  enabled,
  mode,
  latitude,
  longitude,
  heading,
  speedKmh,
  tripDurationSec,
}: UseRoadSpeedLimitOptions) {
  const [roadLimit, setRoadLimit] = useState<RoadSpeedLimitResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lastQueryRef = useRef<{ lat: number; lon: number; ts: number } | null>(null);
  const errorBackoffUntilRef = useRef<number>(0);
  const abortRef = useRef<AbortController | null>(null);
  const latestCoordsRef = useRef<{
    lat: number | null;
    lon: number | null;
    heading: number | null;
  }>({ lat: latitude, lon: longitude, heading });

  useEffect(() => {
    latestCoordsRef.current = { lat: latitude, lon: longitude, heading };
  }, [latitude, longitude, heading]);

  const abortInFlight = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => abortInFlight();
  }, [abortInFlight]);

  const fetchForCoords = useCallback(
    async (lat: number, lon: number, headingDeg: number | null, force = false) => {
      const nowTs = Date.now();
      if (!force) {
        if (nowTs < errorBackoffUntilRef.current) return;
        if (!shouldRefetchRoadLimit(lastQueryRef.current, lat, lon, nowTs)) return;
      }

      abortInFlight();
      const controller = new AbortController();
      abortRef.current = controller;
      lastQueryRef.current = { lat, lon, ts: nowTs };
      setLoading(true);

      try {
        const query = buildOverpassSpeedLimitQuery(lat, lon, 45);
        const body = new URLSearchParams({ data: query }).toString();
        let payload: { elements?: OverpassWayElement[] } | null = null;
        let lastErr: Error | null = null;

        for (const endpoint of OVERPASS_API_URLS) {
          if (controller.signal.aborted) return;
          try {
            const response = await fetch(endpoint, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
              },
              body,
              signal: controller.signal,
            });
            if (!response.ok) {
              lastErr = new Error(
                response.status === 429
                  ? 'Harita servisi yoğun, birazdan tekrar denenecek.'
                  : `Yol verisi alınamadı (${response.status}).`
              );
              continue;
            }
            payload = (await response.json()) as { elements?: OverpassWayElement[] };
            break;
          } catch (fetchErr) {
            if (controller.signal.aborted) return;
            lastErr = fetchErr instanceof Error ? fetchErr : new Error('Ağ hatası.');
          }
        }

        if (!payload) {
          throw lastErr ?? new Error('Yol verisi alınamadı.');
        }
        const elements = Array.isArray(payload.elements) ? payload.elements : [];
        const matched = selectBestRoadFromOverpass(
          elements,
          lat,
          lon,
          headingDeg,
          Date.now()
        );

        if (controller.signal.aborted) return;

        if (matched) {
          setRoadLimit(matched);
          setError(null);
        } else {
          setError('Yakın yol verisi bulunamadı.');
        }
        errorBackoffUntilRef.current = 0;
      } catch (err) {
        if (controller.signal.aborted) return;
        errorBackoffUntilRef.current = Date.now() + ERROR_BACKOFF_MS;
        setError(
          err instanceof Error && err.message
            ? err.message
            : 'İnternet bağlantısı yok, son limit kullanılıyor.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          abortRef.current = null;
        }
      }
    },
    [abortInFlight]
  );

  // Clear live road data when disabled or idle, and reset GPS throttle when leaving GPS mode.
  useEffect(() => {
    if (!enabled || mode === 'idle') {
      abortInFlight();
      setLoading(false);
      setError(null);
      if (!enabled) {
        setRoadLimit(null);
        lastQueryRef.current = null;
        errorBackoffUntilRef.current = 0;
      }
    }
    if (mode !== 'gps') {
      lastQueryRef.current = null;
      errorBackoffUntilRef.current = 0;
    }
  }, [enabled, mode, abortInFlight]);

  // Simulate dynamic Turkish road transitions in Demo mode without hitting network.
  useEffect(() => {
    if (!enabled || mode !== 'demo') return;
    abortInFlight();
    setLoading(false);
    setError(null);
    const simulated = getDemoRoadForSpeed(speedKmh, tripDurationSec);
    setRoadLimit((prev) => {
      if (
        prev &&
        prev.source === 'demo' &&
        prev.limitKmh === simulated.limitKmh &&
        prev.roadName === simulated.roadName &&
        prev.roadRef === simulated.roadRef
      ) {
        return prev;
      }
      return simulated;
    });
  }, [enabled, mode, speedKmh, tripDurationSec, abortInFlight]);

  // Fetch live OSM Overpass speed limit while GPS tracking is active.
  useEffect(() => {
    if (!enabled || mode !== 'gps') return;
    if (latitude === null || longitude === null) return;
    void fetchForCoords(latitude, longitude, heading, false);
  }, [enabled, mode, latitude, longitude, heading, fetchForCoords]);

  const refresh = useCallback(() => {
    if (!enabled) return;
    if (mode === 'demo') {
      setRoadLimit(getDemoRoadForSpeed(speedKmh, tripDurationSec));
      return;
    }
    const { lat, lon, heading: h } = latestCoordsRef.current;
    if (lat === null || lon === null) return;
    errorBackoffUntilRef.current = 0;
    void fetchForCoords(lat, lon, h, true);
  }, [enabled, mode, speedKmh, tripDurationSec, fetchForCoords]);

  return {
    roadLimit,
    loading,
    error,
    refresh,
  };
}
