import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { TrackingMode } from '../types';
import {
  parseOpenMeteoResponse,
  shouldRefetchWeather,
  WeatherData,
  WeatherLocation,
} from '../utils/weather';

const WEATHER_STORAGE_KEY = 'kadran_auto_weather_v1';
const WEATHER_LOC_KEY = 'kadran_auto_weather_loc_v1';

export interface GeoSearchResult {
  id: number;
  name: string;
  region?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

function readStoredWeather(): WeatherData | null {
  try {
    const raw = window.localStorage.getItem(WEATHER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherData;
    if (!parsed || typeof parsed.temperatureC !== 'number' || !parsed.location) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function readStoredLocation(): WeatherLocation | null {
  try {
    const raw = window.localStorage.getItem(WEATHER_LOC_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WeatherLocation;
    if (
      !parsed ||
      typeof parsed.latitude !== 'number' ||
      typeof parsed.longitude !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredWeather(data: WeatherData) {
  try {
    window.localStorage.setItem(WEATHER_STORAGE_KEY, JSON.stringify(data));
    window.localStorage.setItem(WEATHER_LOC_KEY, JSON.stringify(data.location));
  } catch {
    // ignore storage quota errors
  }
}

async function resolveLocalityName(
  latitude: number,
  longitude: number,
  signal: AbortSignal,
): Promise<{ name: string; region?: string }> {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&localityLanguage=tr`;
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error('reverse geocode failed');
    const json = (await res.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
    };
    const name = json.city || json.locality || json.principalSubdivision;
    if (name && typeof name === 'string') {
      return {
        name,
        region:
          json.principalSubdivision && json.principalSubdivision !== name
            ? json.principalSubdivision
            : undefined,
      };
    }
  } catch {
    // Fallback to coordinates if reverse geocoding is blocked or offline
  }
  return { name: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°` };
}

export async function searchWeatherCities(
  query: string,
  signal?: AbortSignal,
): Promise<GeoSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=tr&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error('Şehir araması başarısız oldu.');
  }
  const json = (await res.json()) as {
    results?: Array<{
      id: number;
      name: string;
      admin1?: string;
      country?: string;
      latitude: number;
      longitude: number;
    }>;
  };
  if (!Array.isArray(json.results)) return [];
  return json.results.map((r) => ({
    id: r.id,
    name: r.name,
    region: r.admin1,
    country: r.country,
    latitude: r.latitude,
    longitude: r.longitude,
  }));
}

interface UseWeatherOptions {
  mode: TrackingMode;
  latitude: number | null;
  longitude: number | null;
}

export function useWeather({ mode, latitude, longitude }: UseWeatherOptions) {
  const [weather, setWeather] = useState<WeatherData | null>(() => readStoredWeather());
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const weatherRef = useRef<WeatherData | null>(weather);
  weatherRef.current = weather;

  const manualOverrideRef = useRef<WeatherLocation | null>(
    (() => {
      const loc = readStoredLocation();
      return loc?.source === 'manual' ? loc : null;
    })(),
  );

  const activeAbortRef = useRef<AbortController | null>(null);

  const fetchForLocation = useCallback(async (location: WeatherLocation, force = false) => {
    if (!force && !shouldRefetchWeather(weatherRef.current, location.latitude, location.longitude, Date.now())) {
      return;
    }

    activeAbortRef.current?.abort();
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      let resolvedLocation = location;
      if (location.source === 'gps' && !location.region && location.name === 'GPS Konumu') {
        const place = await resolveLocalityName(
          location.latitude,
          location.longitude,
          controller.signal,
        );
        resolvedLocation = {
          ...location,
          name: place.name,
          region: place.region,
        };
      }

      const params = new URLSearchParams({
        latitude: resolvedLocation.latitude.toFixed(4),
        longitude: resolvedLocation.longitude.toFixed(4),
        current:
          'temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure',
        hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
        timezone: 'auto',
        forecast_days: '2',
      });

      const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`Hava durumu sunucusu yanıt vermedi (${res.status}).`);
      }

      const payload: unknown = await res.json();
      const parsed = parseOpenMeteoResponse(payload, resolvedLocation, Date.now());
      if (!parsed) {
        throw new Error('Hava durumu verisi okunamadı.');
      }

      weatherRef.current = parsed;
      setWeather(parsed);
      writeStoredWeather(parsed);
    } catch (err) {
      if (controller.signal.aborted) return;
      const msg =
        err instanceof Error && err.message.includes('Failed to fetch')
          ? 'Hava durumu alınamadı. İnternet bağlantınızı kontrol edin.'
          : err instanceof Error
            ? err.message
            : 'Hava durumu güncellenemedi.';
      setError(msg);
    } finally {
      if (activeAbortRef.current === controller) {
        setLoading(false);
        activeAbortRef.current = null;
      }
    }
  }, []);

  // Refresh cached location on initial mount if stale
  useEffect(() => {
    const savedLoc = readStoredLocation();
    if (savedLoc) {
      void fetchForLocation(savedLoc, false);
    }
  }, [fetchForLocation]);

  // Automatically fetch live weather when GPS locks or Demo mode runs
  useEffect(() => {
    if (mode === 'gps' && latitude !== null && longitude !== null) {
      // Live GPS overrides previous manual choice when user actively drives
      manualOverrideRef.current = null;
      void fetchForLocation(
        {
          name: 'GPS Konumu',
          latitude,
          longitude,
          source: 'gps',
        },
        false,
      );
    } else if (mode === 'demo' && latitude !== null && longitude !== null && !manualOverrideRef.current) {
      void fetchForLocation(
        {
          name: 'İstanbul',
          region: 'Marmara',
          latitude,
          longitude,
          source: 'demo',
        },
        false,
      );
    }
  }, [mode, latitude, longitude, fetchForLocation]);

  useEffect(() => {
    return () => {
      activeAbortRef.current?.abort();
    };
  }, []);

  const selectCity = useCallback(
    (city: WeatherLocation) => {
      const manualLoc: WeatherLocation = { ...city, source: 'manual' };
      manualOverrideRef.current = manualLoc;
      void fetchForLocation(manualLoc, true);
    },
    [fetchForLocation],
  );

  const refresh = useCallback(() => {
    if (mode === 'gps' && latitude !== null && longitude !== null) {
      void fetchForLocation(
        {
          name: weatherRef.current?.location.source === 'gps' ? weatherRef.current.location.name : 'GPS Konumu',
          region: weatherRef.current?.location.source === 'gps' ? weatherRef.current.location.region : undefined,
          latitude,
          longitude,
          source: 'gps',
        },
        true,
      );
      return;
    }

    const existing = weatherRef.current?.location ?? readStoredLocation();
    if (existing) {
      void fetchForLocation(existing, true);
    }
  }, [mode, latitude, longitude, fetchForLocation]);

  const requestCurrentLocation = useCallback(() => {
    if (mode === 'gps' && latitude !== null && longitude !== null) {
      manualOverrideRef.current = null;
      void fetchForLocation(
        { name: 'GPS Konumu', latitude, longitude, source: 'gps' },
        true,
      );
      return;
    }

    const isNative = Capacitor.isNativePlatform();
    if (!isNative && (typeof navigator === 'undefined' || !('geolocation' in navigator))) {
      setError('Bu cihazda konum desteği bulunamadı. Aşağıdan şehir seçebilirsiniz.');
      return;
    }

    setLocating(true);
    setError(null);

    if (isNative) {
      void (async () => {
        try {
          let perms = await Geolocation.checkPermissions();
          if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
            perms = await Geolocation.requestPermissions({
              permissions: ['location', 'coarseLocation'],
            });
          }
          if (perms.location !== 'granted' && perms.coarseLocation !== 'granted') {
            setLocating(false);
            setError('Konum izni verilmedi. Aşağıdan bir şehir arayarak seçebilirsiniz.');
            return;
          }
          const pos = await Geolocation.getCurrentPosition({
            enableHighAccuracy: false,
            timeout: 10000,
            maximumAge: 300_000,
          });
          setLocating(false);
          manualOverrideRef.current = null;
          void fetchForLocation(
            {
              name: 'GPS Konumu',
              latitude: pos.coords.latitude,
              longitude: pos.coords.longitude,
              source: 'gps',
            },
            true,
          );
        } catch (err) {
          setLocating(false);
          const rawMsg = err instanceof Error ? err.message : String(err);
          if (rawMsg.toLowerCase().includes('permission') || rawMsg.toLowerCase().includes('denied')) {
            setError('Konum izni verilmedi. Aşağıdan bir şehir arayarak seçebilirsiniz.');
          } else {
            setError('Konum alınamadı. Aşağıdan bir şehir seçebilirsiniz.');
          }
        }
      })();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        manualOverrideRef.current = null;
        void fetchForLocation(
          {
            name: 'GPS Konumu',
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            source: 'gps',
          },
          true,
        );
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setError('Konum izni verilmedi. Aşağıdan bir şehir arayarak seçebilirsiniz.');
        } else {
          setError('Konum alınamadı. Aşağıdan bir şehir seçebilirsiniz.');
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300_000 },
    );
  }, [mode, latitude, longitude, fetchForLocation]);

  return {
    weather,
    loading,
    locating,
    error,
    selectCity,
    refresh,
    requestCurrentLocation,
  };
}
