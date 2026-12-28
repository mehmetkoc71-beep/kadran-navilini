import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  APIProvider,
  ColorScheme,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import { Car, LocateFixed, Minus, Plus } from 'lucide-react';
import type { ThemeMode } from '../types';

export interface LiveNavMapProps {
  latitude: number | null;
  longitude: number | null;
  heading: number | null;
  speedKmh: number;
  theme: ThemeMode;
  roadLabel?: string | null;
  accentColor: string;
  isLiveGps: boolean;
  isDemo: boolean;
}

// Istanbul fallback matching useSpeedTracker Demo origin
const DEFAULT_LAT = 41.0082;
const DEFAULT_LNG = 28.9784;
const MAX_TRAIL_POINTS = 160;
const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

function distanceMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function bearingDegrees(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLng = toRad(to.lng - from.lng);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Steps a continuous angle in degrees along the shortest circular arc
 * so crossing 359° -> 1° rotates +2° instead of spinning backwards.
 */
function stepHeadingAngle(currentContinuous: number, targetDeg: number): number {
  const normalizedTarget = ((targetDeg % 360) + 360) % 360;
  const normalizedCurrent = ((currentContinuous % 360) + 360) % 360;
  let delta = normalizedTarget - normalizedCurrent;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return currentContinuous + delta;
}

interface NavMapInnerProps {
  activeLat: number;
  activeLng: number;
  hasCoords: boolean;
  heading: number | null;
  speedKmh: number;
  theme: ThemeMode;
  roadLabel: string | null;
  accentColor: string;
  isLiveGps: boolean;
  isDemo: boolean;
}

const NavMapInner: React.FC<NavMapInnerProps> = ({
  activeLat,
  activeLng,
  hasCoords,
  heading,
  speedKmh,
  theme,
  roadLabel,
  accentColor,
  isLiveGps,
  isDemo,
}) => {
  const map = useMap();
  const loadingStatus = useApiLoadingStatus();
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);
  const trailPointsRef = useRef<Array<{ lat: number; lng: number }>>([]);
  const lastHeadingPtRef = useRef<{ lat: number; lng: number } | null>(null);
  const headingAngleRef = useRef<number>(
    heading !== null && Number.isFinite(heading) ? heading : 0,
  );
  const followRef = useRef(true);
  const [follow, setFollow] = useState(true);
  const [showTraffic, setShowTraffic] = useState(true);
  const [arrowAngle, setArrowAngle] = useState<number>(headingAngleRef.current);

  useEffect(() => {
    followRef.current = follow;
  }, [follow]);

  useEffect(() => {
    if (loadingStatus === APILoadingStatus.AUTH_FAILURE) {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
  }, [loadingStatus]);

  // Attach imperative breadcrumb polyline via useRef so StrictMode/re-renders never leak overlays
  useEffect(() => {
    if (!map) return;

    const line = new google.maps.Polyline({
      path: trailPointsRef.current,
      geodesic: true,
      strokeColor: accentColor,
      strokeOpacity: 0.85,
      strokeWeight: 4,
      map,
    });
    polylineRef.current = line;

    return () => {
      line.setMap(null);
      polylineRef.current = null;
    };
  }, [map, accentColor]);

  // Attach live Google Maps TrafficLayer (enabled by default, toggleable)
  useEffect(() => {
    if (!map || !showTraffic) {
      if (trafficLayerRef.current) {
        trafficLayerRef.current.setMap(null);
        trafficLayerRef.current = null;
      }
      return;
    }

    const traffic = new google.maps.TrafficLayer();
    traffic.setMap(map);
    trafficLayerRef.current = traffic;

    return () => {
      traffic.setMap(null);
      trafficLayerRef.current = null;
    };
  }, [map, showTraffic]);

  // Follow live coordinates, append breadcrumb trail, and orient vehicle arrow toward travel direction
  useEffect(() => {
    const nextPt = { lat: activeLat, lng: activeLng };
    let nextHeadingTarget: number | null = null;

    if (heading !== null && Number.isFinite(heading) && (speedKmh >= 3 || isDemo)) {
      nextHeadingTarget = heading;
    }

    if (hasCoords) {
      const prevHeadingPt = lastHeadingPtRef.current;
      if (!prevHeadingPt) {
        lastHeadingPtRef.current = nextPt;
      } else if (distanceMeters(prevHeadingPt, nextPt) >= 3) {
        if (nextHeadingTarget === null) {
          nextHeadingTarget = bearingDegrees(prevHeadingPt, nextPt);
        }
        lastHeadingPtRef.current = nextPt;
      }

      const pts = trailPointsRef.current;
      const last = pts[pts.length - 1];
      if (!last || distanceMeters(last, nextPt) > 3) {
        pts.push(nextPt);
        if (pts.length > MAX_TRAIL_POINTS) {
          pts.splice(0, pts.length - MAX_TRAIL_POINTS);
        }
        polylineRef.current?.setPath(pts);
      }
    }

    if (nextHeadingTarget !== null) {
      const smoothed = stepHeadingAngle(headingAngleRef.current, nextHeadingTarget);
      if (Math.abs(smoothed - headingAngleRef.current) >= 0.4) {
        headingAngleRef.current = smoothed;
        setArrowAngle(smoothed);
      }
    }

    if (map && followRef.current) {
      map.panTo(nextPt);
      if (isLiveGps || isDemo) {
        const targetZoom = speedKmh > 105 ? 14 : speedKmh > 55 ? 15 : 16;
        const currentZoom = map.getZoom();
        if (typeof currentZoom === 'number' && Math.abs(currentZoom - targetZoom) >= 1) {
          map.setZoom(targetZoom);
        }
      }
    }
  }, [map, activeLat, activeLng, hasCoords, heading, speedKmh, isLiveGps, isDemo]);

  const handleDragStart = useCallback(() => {
    if (followRef.current) {
      followRef.current = false;
      setFollow(false);
    }
  }, []);

  const handleZoomIn = () => {
    if (!map) return;
    const z = map.getZoom() ?? 15;
    map.setZoom(Math.min(20, z + 1));
  };

  const handleZoomOut = () => {
    if (!map) return;
    const z = map.getZoom() ?? 15;
    map.setZoom(Math.max(3, z - 1));
  };

  const handleRecenter = () => {
    setFollow(true);
    followRef.current = true;
    if (map) {
      map.panTo({ lat: activeLat, lng: activeLng });
      map.setZoom(15);
    }
  };

  const showErrorFallback =
    loadingStatus === APILoadingStatus.FAILED || loadingStatus === APILoadingStatus.AUTH_FAILURE;

  return (
    <>
      {!showErrorFallback && (
        <GoogleMap
          key={theme}
          defaultCenter={{ lat: activeLat, lng: activeLng }}
          defaultZoom={15}
          mapId="DEMO_MAP_ID"
          colorScheme={theme === 'dark' ? ColorScheme.DARK : ColorScheme.LIGHT}
          disableDefaultUI
          gestureHandling="greedy"
          clickableIcons={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          onDragstart={handleDragStart}
          style={{ width: '100%', height: '100%' }}
        >
          <AdvancedMarker position={{ lat: activeLat, lng: activeLng }}>
            <div
              data-testid="live-nav-arrow"
              data-heading={Math.round(((arrowAngle % 360) + 360) % 360)}
              className="relative flex h-8 w-8 items-center justify-center transition-transform duration-200 ease-linear"
              style={{ transform: `rotate(${arrowAngle.toFixed(1)}deg)` }}
            >
              {(isLiveGps || isDemo) && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1.5 rounded-full border-2 opacity-45"
                  style={{ borderColor: accentColor }}
                />
              )}
              <svg
                width="26"
                height="26"
                viewBox="0 0 28 28"
                className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
              >
                <path
                  d="M14 2.5 L23.5 23 L14 18.2 L4.5 23 Z"
                  fill={accentColor}
                  stroke="#0b0f17"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path d="M14 6.5 L18.4 18.5 L14 16.3 Z" fill="#ffffff" fillOpacity="0.45" />
              </svg>
            </div>
          </AdvancedMarker>
        </GoogleMap>
      )}

      {showErrorFallback && (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-4 text-center font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Harita şu an yüklenemedi. Ağ veya API kotasını kontrol edin.
        </div>
      )}

      {/* Compact top-right map controls */}
      <div className="absolute top-2.5 right-2.5 z-20 flex flex-col gap-1.5">
        <button
          type="button"
          onClick={handleZoomIn}
          aria-label="Haritayı yakınlaştır"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300/80 bg-white/90 text-slate-800 shadow-sm backdrop-blur-sm transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700/80 dark:bg-slate-900/88 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          aria-label="Haritayı uzaklaştır"
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-300/80 bg-white/90 text-slate-800 shadow-sm backdrop-blur-sm transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700/80 dark:bg-slate-900/88 dark:text-slate-100 dark:hover:bg-slate-800"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleRecenter}
          aria-label={follow ? 'Harita takibi açık' : 'Konuma ortala ve takip et'}
          className={`flex h-7 w-7 items-center justify-center rounded-lg border shadow-sm backdrop-blur-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
            follow
              ? 'border-sky-500/80 bg-sky-500/90 text-white dark:border-sky-400/80 dark:bg-sky-500/85'
              : 'border-slate-300/80 bg-white/90 text-slate-700 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/88 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <LocateFixed className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          data-testid="live-nav-traffic-toggle"
          aria-pressed={showTraffic}
          onClick={() => setShowTraffic((prev) => !prev)}
          aria-label={showTraffic ? 'Canlı trafiği kapat' : 'Canlı trafiği aç'}
          title={showTraffic ? 'Canlı trafik açık' : 'Canlı trafik kapalı'}
          className={`flex h-7 w-7 items-center justify-center rounded-lg border shadow-sm backdrop-blur-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
            showTraffic
              ? 'border-emerald-500/85 bg-emerald-500/90 text-white dark:border-emerald-400/85 dark:bg-emerald-500/85'
              : 'border-slate-300/80 bg-white/90 text-slate-700 hover:bg-white dark:border-slate-700/80 dark:bg-slate-900/88 dark:text-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Car className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Compact bottom road overlay */}
      {roadLabel && (
        <div className="pointer-events-none absolute inset-x-2.5 bottom-6 z-20 flex justify-center">
          <span className="max-w-full truncate rounded-md border border-slate-300/70 bg-white/90 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-800 shadow-sm backdrop-blur-sm dark:border-slate-700/70 dark:bg-slate-950/84 dark:text-slate-100">
            {roadLabel}
          </span>
        </div>
      )}
    </>
  );
};

export const LiveNavMap: React.FC<LiveNavMapProps> = ({
  latitude,
  longitude,
  heading,
  speedKmh,
  theme,
  roadLabel = null,
  accentColor,
  isLiveGps,
  isDemo,
}) => {
  const hasCoords =
    latitude !== null && longitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude);
  const activeLat = hasCoords ? latitude : DEFAULT_LAT;
  const activeLng = hasCoords ? longitude : DEFAULT_LNG;

  const stopBubble = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <div
      data-testid="live-nav-map"
      onPointerDown={stopBubble}
      onPointerMove={stopBubble}
      onTouchStart={stopBubble}
      onClick={stopBubble}
      className="relative h-full w-full overflow-hidden rounded-[22px] border-[3px] border-slate-300/90 bg-[#e8edf3] shadow-[0_14px_34px_rgba(0,0,0,0.28),inset_0_2px_10px_rgba(255,255,255,0.6)] dark:border-[#2a3140] dark:bg-[#090d14] dark:shadow-[0_18px_40px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.12)]"
    >
      {/* Tactical grid fallback visible while loading or offline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            theme === 'dark'
              ? 'linear-gradient(rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.08) 1px, transparent 1px)'
              : 'linear-gradient(rgba(71,85,105,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(71,85,105,0.09) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {MAPS_API_KEY ? (
        <APIProvider apiKey={MAPS_API_KEY} language="tr" region="TR">
          <NavMapInner
            activeLat={activeLat}
            activeLng={activeLng}
            hasCoords={hasCoords}
            heading={heading}
            speedKmh={speedKmh}
            theme={theme}
            roadLabel={roadLabel}
            accentColor={accentColor}
            isLiveGps={isLiveGps}
            isDemo={isDemo}
          />
        </APIProvider>
      ) : (
        <div className="absolute inset-0 z-10 flex items-center justify-center p-4 text-center font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          Google Maps API anahtarı yapılandırılmadı.
        </div>
      )}

      {/* Subtle glass inner rim */}
      <div className="pointer-events-none absolute inset-0 z-20 rounded-[19px] ring-1 ring-inset ring-black/10 dark:ring-white/10" />
    </div>
  );
};
