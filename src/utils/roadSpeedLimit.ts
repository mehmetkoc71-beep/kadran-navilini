export type RoadSpeedLimitSource = 'osm-tag' | 'osm-default' | 'demo';

export interface RoadSpeedLimitResult {
  limitKmh: number;
  roadName: string | null;
  roadRef: string | null;
  highway: string;
  source: RoadSpeedLimitSource;
  isExplicitTag: boolean;
  lat: number;
  lon: number;
  fetchedAt: number;
}

export interface OverpassNodeCoord {
  lat: number;
  lon: number;
}

export interface OverpassWayElement {
  type: string;
  id: number;
  tags?: Record<string, string | undefined>;
  geometry?: OverpassNodeCoord[];
}

export const OVERPASS_API_URL = 'https://overpass-api.de/api/interpreter';
export const OVERPASS_API_URLS = [
  OVERPASS_API_URL,
  'https://overpass.kumi.systems/api/interpreter',
] as const;
export const ROAD_REFETCH_DISTANCE_M = 80;
export const ROAD_REFETCH_INTERVAL_MS = 12_000;

const MIN_SANE_LIMIT_KMH = 20;
const MAX_SANE_LIMIT_KMH = 160;

const HIGHWAY_PRIORITY: Record<string, number> = {
  motorway: 10,
  trunk: 9,
  primary: 8,
  secondary: 7,
  tertiary: 6,
  motorway_link: 5,
  trunk_link: 5,
  primary_link: 4,
  secondary_link: 4,
  tertiary_link: 3,
  unclassified: 2,
  residential: 2,
  living_street: 1,
};

const NAMED_MAXSPEED_KMH: Record<string, number> = {
  'tr:urban': 50,
  'tr:rural': 90,
  'tr:trunk': 110,
  'tr:motorway': 120,
  'tr:living_street': 30,
  'tr:zone30': 30,
  'zone:maxspeed:30': 30,
};

const SUPPORTED_HIGHWAY_REGEX =
  '^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|unclassified|residential|living_street)$';

function clampLimit(kmh: number): number | null {
  if (!Number.isFinite(kmh)) return null;
  const rounded = Math.round(kmh);
  if (rounded < MIN_SANE_LIMIT_KMH || rounded > MAX_SANE_LIMIT_KMH) {
    return null;
  }
  return rounded;
}

/**
 * Parses OpenStreetMap `maxspeed` tag values into integer km/h limits.
 * Supports plain numeric km/h, `km/h`, `mph`, and Turkish `TR:*` zone values.
 */
export function parseOsmMaxspeed(raw: string | undefined): number | null {
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return null;

  if (normalized in NAMED_MAXSPEED_KMH) {
    return NAMED_MAXSPEED_KMH[normalized];
  }

  // Handle conditional/composite strings such as "50;30" by taking the leading numeric limit.
  const firstSegment = normalized.split(/[;,]/)[0]?.trim() ?? '';

  const mphMatch = firstSegment.match(/^(\d+(?:\.\d+)?)\s*mph$/);
  if (mphMatch) {
    const mph = Number.parseFloat(mphMatch[1]);
    return clampLimit(mph * 1.60934);
  }

  const kmhMatch = firstSegment.match(/^(\d+(?:\.\d+)?)(?:\s*(?:km\/h|kmh|kph))?$/);
  if (kmhMatch) {
    const kmh = Number.parseFloat(kmhMatch[1]);
    return clampLimit(kmh);
  }

  return null;
}

function parseLaneCount(raw: string | undefined): number {
  if (!raw) return 0;
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function isDividedRoad(tags: Record<string, string | undefined>): boolean {
  const oneway = (tags.oneway ?? '').trim().toLowerCase();
  const dualCarriageway = (tags.dual_carriageway ?? '').trim().toLowerCase();
  const lanes = parseLaneCount(tags.lanes);
  if (dualCarriageway === 'yes') return true;
  if (lanes >= 4) return true;
  if ((oneway === 'yes' || oneway === '1' || oneway === 'true') && lanes >= 2) {
    return true;
  }
  return false;
}

/**
 * Applies official Turkish traffic law (Karayolları Trafik Yönetmeliği) defaults
 * for passenger cars (otomobil) when an explicit OSM `maxspeed` tag is missing.
 */
export function inferTurkishDefaultSpeedLimit(
  tags: Record<string, string | undefined>
): number | null {
  const highway = (tags.highway ?? '').trim().toLowerCase();
  if (!highway) return null;

  const lanes = parseLaneCount(tags.lanes);
  const divided = isDividedRoad(tags);

  switch (highway) {
    case 'motorway':
      return 120;
    case 'motorway_link':
      return 80;
    case 'trunk':
      return divided || (tags.oneway ?? '').trim().toLowerCase() === 'yes' ? 110 : 90;
    case 'trunk_link':
      return 70;
    case 'primary':
      return divided ? 110 : 90;
    case 'primary_link':
      return 60;
    case 'secondary':
      return lanes >= 4 ? 90 : 70;
    case 'secondary_link':
      return 50;
    case 'tertiary':
    case 'tertiary_link':
    case 'unclassified':
    case 'residential':
      return 50;
    case 'living_street':
      return 30;
    default:
      return null;
  }
}

/**
 * Returns planar distance in meters from point (lat, lon) to segment (lat1, lon1)-(lat2, lon2).
 * Uses local equirectangular projection which is sub-meter accurate at road-matching radii (<500m).
 */
export function pointToSegmentDistanceM(
  lat: number,
  lon: number,
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const metersPerDegLat = 111_320;
  const metersPerDegLon = metersPerDegLat * Math.cos((lat * Math.PI) / 180);

  const ax = (lon1 - lon) * metersPerDegLon;
  const ay = (lat1 - lat) * metersPerDegLat;
  const bx = (lon2 - lon) * metersPerDegLon;
  const by = (lat2 - lat) * metersPerDegLat;

  const abx = bx - ax;
  const aby = by - ay;
  const abLenSq = abx * abx + aby * aby;

  if (abLenSq === 0) {
    return Math.hypot(ax, ay);
  }

  const t = Math.max(0, Math.min(1, -(ax * abx + ay * aby) / abLenSq));
  const closestX = ax + t * abx;
  const closestY = ay + t * aby;
  return Math.hypot(closestX, closestY);
}

function minDistanceToWayM(lat: number, lon: number, geometry: OverpassNodeCoord[]): number {
  if (geometry.length === 0) return Number.POSITIVE_INFINITY;
  if (geometry.length === 1) {
    const p = geometry[0];
    return pointToSegmentDistanceM(lat, lon, p.lat, p.lon, p.lat, p.lon);
  }
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < geometry.length - 1; i++) {
    const a = geometry[i];
    const b = geometry[i + 1];
    const dist = pointToSegmentDistanceM(lat, lon, a.lat, a.lon, b.lat, b.lon);
    if (dist < best) best = dist;
  }
  return best;
}

function bearingDiffDeg(a: number, b: number): number {
  const diff = Math.abs(a - b) % 360;
  return diff > 180 ? 360 - diff : diff;
}

function segmentAlignmentPenaltyM(
  lat: number,
  lon: number,
  geometry: OverpassNodeCoord[],
  headingDeg: number | null | undefined,
  oneway: string | undefined
): number {
  if (headingDeg === null || headingDeg === undefined || !Number.isFinite(headingDeg)) {
    return 0;
  }
  if (geometry.length < 2) return 0;

  let bestDist = Number.POSITIVE_INFINITY;
  let bestA = geometry[0];
  let bestB = geometry[1];
  for (let i = 0; i < geometry.length - 1; i++) {
    const a = geometry[i];
    const b = geometry[i + 1];
    const d = pointToSegmentDistanceM(lat, lon, a.lat, a.lon, b.lat, b.lon);
    if (d < bestDist) {
      bestDist = d;
      bestA = a;
      bestB = b;
    }
  }

  const dLat = bestB.lat - bestA.lat;
  const dLon = (bestB.lon - bestA.lon) * Math.cos((lat * Math.PI) / 180);
  if (dLat === 0 && dLon === 0) return 0;

  const segBearing = ((Math.atan2(dLon, dLat) * 180) / Math.PI + 360) % 360;
  const diffForward = bearingDiffDeg(headingDeg, segBearing);
  const diffReverse = bearingDiffDeg(headingDeg, (segBearing + 180) % 360);
  const isOneway = (oneway ?? '').trim().toLowerCase() === 'yes';
  const minDiff = isOneway ? diffForward : Math.min(diffForward, diffReverse);

  if (minDiff <= 35) return 0;
  if (minDiff <= 65) return 4;
  return 10;
}

function extractRoadDisplay(tags: Record<string, string | undefined>): {
  roadName: string | null;
  roadRef: string | null;
} {
  const name = tags.name?.trim() || null;
  const rawRef = tags.ref?.trim() || null;
  const roadRef = rawRef ? rawRef.split(';')[0]?.trim() || null : null;
  return { roadName: name, roadRef };
}

export function selectBestRoadFromOverpass(
  elements: OverpassWayElement[],
  lat: number,
  lon: number,
  headingDeg?: number | null,
  fetchedAt = Date.now()
): RoadSpeedLimitResult | null {
  let bestScore = Number.POSITIVE_INFINITY;
  let bestResult: RoadSpeedLimitResult | null = null;

  for (const el of elements) {
    if (el.type !== 'way' || !el.tags || !el.geometry || el.geometry.length === 0) {
      continue;
    }
    const highway = (el.tags.highway ?? '').trim().toLowerCase();
    if (!highway) continue;

    const explicitLimit =
      parseOsmMaxspeed(el.tags.maxspeed) ??
      parseOsmMaxspeed(el.tags['maxspeed:forward']) ??
      parseOsmMaxspeed(el.tags['maxspeed:conditional']);
    const inferredLimit = explicitLimit ?? inferTurkishDefaultSpeedLimit(el.tags);
    if (inferredLimit === null) continue;

    const distM = minDistanceToWayM(lat, lon, el.geometry);
    const headingPenalty = segmentAlignmentPenaltyM(
      lat,
      lon,
      el.geometry,
      headingDeg,
      el.tags.oneway
    );
    const explicitBonus = explicitLimit !== null ? -3 : 0;
    const priority = HIGHWAY_PRIORITY[highway] ?? 0;
    // Slight preference for higher-class roads only on near distance ties (~6m band).
    const classBonus = -(priority * 0.45);
    const score = distM + headingPenalty + explicitBonus + classBonus;

    if (score < bestScore) {
      bestScore = score;
      const { roadName, roadRef } = extractRoadDisplay(el.tags);
      bestResult = {
        limitKmh: inferredLimit,
        roadName,
        roadRef,
        highway,
        source: explicitLimit !== null ? 'osm-tag' : 'osm-default',
        isExplicitTag: explicitLimit !== null,
        lat,
        lon,
        fetchedAt,
      };
    }
  }

  return bestResult;
}

export function buildOverpassSpeedLimitQuery(lat: number, lon: number, radiusM = 45): string {
  const safeLat = lat.toFixed(6);
  const safeLon = lon.toFixed(6);
  const safeRadius = Math.max(15, Math.min(120, Math.round(radiusM)));
  return `[out:json][timeout:10];way(around:${safeRadius},${safeLat},${safeLon})["highway"~"${SUPPORTED_HIGHWAY_REGEX}"];out geom tags;`;
}

function approxDistanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  return pointToSegmentDistanceM(lat1, lon1, lat2, lon2, lat2, lon2);
}

export function shouldRefetchRoadLimit(
  last: { lat: number; lon: number; ts: number } | null,
  lat: number,
  lon: number,
  nowTs: number
): boolean {
  if (!last) return true;
  if (nowTs - last.ts >= ROAD_REFETCH_INTERVAL_MS) return true;
  if (approxDistanceM(last.lat, last.lon, lat, lon) >= ROAD_REFETCH_DISTANCE_M) {
    return true;
  }
  return false;
}

export function formatRoadShortLabel(road: RoadSpeedLimitResult | null): string | null {
  if (!road) return null;
  if (road.roadRef && road.roadName) {
    return road.roadRef;
  }
  if (road.roadRef) return road.roadRef;
  if (road.roadName) {
    return road.roadName.length > 18 ? `${road.roadName.slice(0, 17)}…` : road.roadName;
  }
  return null;
}

export function formatRoadFullLabel(road: RoadSpeedLimitResult | null): string | null {
  if (!road) return null;
  if (road.roadRef && road.roadName) {
    return `${road.roadRef} · ${road.roadName}`;
  }
  if (road.roadName) return road.roadName;
  if (road.roadRef) return road.roadRef;

  const fallbackNames: Record<string, string> = {
    motorway: 'Otoyol',
    motorway_link: 'Otoyol Bağlantısı',
    trunk: 'Bölünmüş Yol',
    trunk_link: 'Karayolu Bağlantısı',
    primary: 'Ana Arter',
    primary_link: 'Ana Yol Bağlantısı',
    secondary: 'İl Yolu',
    secondary_link: 'Bağlantı Yolu',
    tertiary: 'Cadde',
    residential: 'Şehir İçi Sokak',
    living_street: 'Yaya Öncelikli Bölge',
  };
  return fallbackNames[road.highway] ?? 'Yol';
}

/**
 * Simulates realistic Turkish road segments synced to the 48s demo speed cycle
 * so Demo mode demonstrates live speed-limit transitions and over-limit alerts.
 */
export function getDemoRoadForSpeed(
  speedKmh: number,
  elapsedSec: number,
  nowTs = Date.now()
): RoadSpeedLimitResult {
  const phase = ((elapsedSec % 48) + 48) % 48;

  if (phase < 10) {
    return {
      limitKmh: 50,
      roadName: 'Atatürk Bulvarı',
      roadRef: null,
      highway: 'residential',
      source: 'demo',
      isExplicitTag: false,
      lat: 41.0082,
      lon: 28.9784,
      fetchedAt: nowTs,
    };
  }
  if (phase < 20) {
    return {
      limitKmh: 70,
      roadName: 'Sahil Yolu',
      roadRef: 'D-100',
      highway: 'secondary',
      source: 'demo',
      isExplicitTag: false,
      lat: 41.0082,
      lon: 28.9784,
      fetchedAt: nowTs,
    };
  }
  if (phase < 32) {
    return {
      limitKmh: speedKmh >= 105 ? 110 : 90,
      roadName: 'TEM Bağlantı',
      roadRef: 'O-4',
      highway: 'motorway',
      source: 'demo',
      isExplicitTag: false,
      lat: 41.0082,
      lon: 28.9784,
      fetchedAt: nowTs,
    };
  }
  if (phase < 40) {
    return {
      limitKmh: 70,
      roadName: 'E-5 Çevre Yolu',
      roadRef: 'D-100',
      highway: 'trunk',
      source: 'demo',
      isExplicitTag: false,
      lat: 41.0082,
      lon: 28.9784,
      fetchedAt: nowTs,
    };
  }
  return {
    limitKmh: 50,
    roadName: 'İstiklal Caddesi',
    roadRef: null,
    highway: 'tertiary',
    source: 'demo',
    isExplicitTag: false,
    lat: 41.0082,
    lon: 28.9784,
    fetchedAt: nowTs,
  };
}
