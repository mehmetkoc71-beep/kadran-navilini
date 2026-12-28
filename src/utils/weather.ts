import { haversineKm, SpeedUnit, TempUnit } from '../types';

export type WeatherIconKind =
  | 'sun'
  | 'moon'
  | 'partly-cloudy'
  | 'partly-cloudy-night'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'snow'
  | 'thunder';

export type WeatherSeverity = 'normal' | 'caution' | 'warning';

export interface WeatherConditionMeta {
  code: number;
  label: string;
  icon: WeatherIconKind;
  severity: WeatherSeverity;
}

export interface HourlyForecastItem {
  timeISO: string;
  tempC: number;
  weatherCode: number;
  isDay: boolean;
  precipitationProbPct: number;
}

export interface WeatherLocation {
  name: string;
  region?: string;
  latitude: number;
  longitude: number;
  source: 'gps' | 'manual' | 'demo';
}

export interface WeatherData {
  location: WeatherLocation;
  temperatureC: number;
  apparentTempC: number;
  humidityPct: number;
  windSpeedKmh: number;
  windDirectionDeg: number | null;
  weatherCode: number;
  isDay: boolean;
  precipitationProbPct: number;
  tempMaxC: number | null;
  tempMinC: number | null;
  pressureHpa: number | null;
  hourly: HourlyForecastItem[];
  fetchedAtMs: number;
}

export interface DrivingAdvisory {
  level: WeatherSeverity;
  title: string;
  detail: string;
}

export const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const WEATHER_REFETCH_DISTANCE_KM = 5;

export const QUICK_CITIES: WeatherLocation[] = [
  { name: 'İstanbul', region: 'Marmara', latitude: 41.0082, longitude: 28.9784, source: 'manual' },
  { name: 'Ankara', region: 'İç Anadolu', latitude: 39.9334, longitude: 32.8597, source: 'manual' },
  { name: 'İzmir', region: 'Ege', latitude: 38.4237, longitude: 27.1428, source: 'manual' },
  { name: 'Bursa', region: 'Marmara', latitude: 40.1885, longitude: 29.061, source: 'manual' },
  { name: 'Antalya', region: 'Akdeniz', latitude: 36.8969, longitude: 30.7133, source: 'manual' },
  { name: 'Adana', region: 'Akdeniz', latitude: 37.0, longitude: 35.3213, source: 'manual' },
  { name: 'Konya', region: 'İç Anadolu', latitude: 37.8746, longitude: 32.4932, source: 'manual' },
  { name: 'Trabzon', region: 'Karadeniz', latitude: 41.0027, longitude: 39.7168, source: 'manual' },
];

export function describeWeatherCode(code: number, isDay = true): WeatherConditionMeta {
  if (code === 0) {
    return { code, label: 'Açık', icon: isDay ? 'sun' : 'moon', severity: 'normal' };
  }
  if (code === 1) {
    return { code, label: 'Az Bulutlu', icon: isDay ? 'partly-cloudy' : 'partly-cloudy-night', severity: 'normal' };
  }
  if (code === 2) {
    return { code, label: 'Parçalı Bulutlu', icon: isDay ? 'partly-cloudy' : 'partly-cloudy-night', severity: 'normal' };
  }
  if (code === 3) {
    return { code, label: 'Kapalı', icon: 'cloud', severity: 'normal' };
  }
  if (code === 45 || code === 48) {
    return {
      code,
      label: code === 48 ? 'Kırağılı Sis' : 'Sisli',
      icon: 'fog',
      severity: 'warning',
    };
  }
  if (code >= 51 && code <= 55) {
    return { code, label: 'Çisenti', icon: 'drizzle', severity: 'caution' };
  }
  if (code === 56 || code === 57) {
    return { code, label: 'Dondurucu Çisenti', icon: 'snow', severity: 'warning' };
  }
  if (code === 61) {
    return { code, label: 'Hafif Yağmur', icon: 'rain', severity: 'caution' };
  }
  if (code === 63) {
    return { code, label: 'Yağmurlu', icon: 'rain', severity: 'caution' };
  }
  if (code === 65) {
    return { code, label: 'Şiddetli Yağmur', icon: 'rain', severity: 'warning' };
  }
  if (code === 66 || code === 67) {
    return { code, label: 'Dondurucu Yağmur', icon: 'snow', severity: 'warning' };
  }
  if (code === 71 || code === 73) {
    return { code, label: 'Kar Yağışlı', icon: 'snow', severity: 'warning' };
  }
  if (code === 75 || code === 77) {
    return { code, label: 'Yoğun Kar', icon: 'snow', severity: 'warning' };
  }
  if (code === 80 || code === 81) {
    return { code, label: 'Sağanak Yağış', icon: 'rain', severity: 'caution' };
  }
  if (code === 82) {
    return { code, label: 'Şiddetli Sağanak', icon: 'rain', severity: 'warning' };
  }
  if (code === 85 || code === 86) {
    return { code, label: 'Kar Sağanağı', icon: 'snow', severity: 'warning' };
  }
  if (code === 95) {
    return { code, label: 'Gök Gürültülü', icon: 'thunder', severity: 'warning' };
  }
  if (code === 96 || code === 99) {
    return { code, label: 'Dolu ve Fırtına', icon: 'thunder', severity: 'warning' };
  }
  return { code, label: 'Bulutlu', icon: 'cloud', severity: 'normal' };
}

export function getDrivingAdvisory(weather: Pick<WeatherData, 'temperatureC' | 'weatherCode' | 'windSpeedKmh'>): DrivingAdvisory {
  const { temperatureC, weatherCode, windSpeedKmh } = weather;

  if (weatherCode === 95 || weatherCode === 96 || weatherCode === 99) {
    return {
      level: 'warning',
      title: 'Fırtına uyarısı',
      detail: 'Görüş mesafesi düşebilir, hızınızı azaltın ve ani manevralardan kaçının.',
    };
  }
  if (weatherCode === 56 || weatherCode === 57 || weatherCode === 66 || weatherCode === 67) {
    return {
      level: 'warning',
      title: 'Gizli buzlanma riski',
      detail: 'Dondurucu yağış yol tutuşunu ciddi azaltır. Fren mesafesini artırın.',
    };
  }
  if ((weatherCode >= 71 && weatherCode <= 77) || weatherCode === 85 || weatherCode === 86) {
    return {
      level: 'warning',
      title: 'Karlı yol koşulları',
      detail: 'Yumuşak gaz ve fren kullanın, takip mesafesini en az iki katına çıkarın.',
    };
  }
  if (weatherCode === 45 || weatherCode === 48) {
    return {
      level: 'warning',
      title: 'Sis nedeniyle düşük görüş',
      detail: 'Kısa farları veya sis farlarını kullanın, takip mesafesini koruyun.',
    };
  }
  if (temperatureC <= 2) {
    return {
      level: 'warning',
      title: 'Buzlanma riski',
      detail: 'Hava sıcaklığı 2°C ve altında. Köprü ve gölgeli yollarda dikkatli olun.',
    };
  }
  if (weatherCode === 65 || weatherCode === 82) {
    return {
      level: 'warning',
      title: 'Şiddetli yağış',
      detail: 'Suda kızaklama riski var. Şerit değiştirirken ve virajlarda yavaşlayın.',
    };
  }
  if (windSpeedKmh >= 40) {
    return {
      level: 'caution',
      title: 'Kuvvetli rüzgar',
      detail: 'Özellikle açık alanlarda ve köprü geçişlerinde yan rüzgara dikkat edin.',
    };
  }
  if ((weatherCode >= 51 && weatherCode <= 63) || weatherCode === 80 || weatherCode === 81) {
    return {
      level: 'caution',
      title: 'Islak zemin',
      detail: 'Yağışlı yolda fren mesafesi uzar. Takip mesafesini artırın.',
    };
  }
  return {
    level: 'normal',
    title: 'Görüş ve yol koşulları uygun',
    detail: 'Anlık hava verisine göre sürüş için olumsuz bir uyarı bulunmuyor.',
  };
}

export function convertTemp(tempC: number, unit: TempUnit): number {
  return unit === 'f' ? (tempC * 9) / 5 + 32 : tempC;
}

export function formatTemp(tempC: number, unit: TempUnit): string {
  const value = Math.round(convertTemp(tempC, unit));
  return `${value}°${unit === 'f' ? 'F' : 'C'}`;
}

export function formatTempShort(tempC: number, unit: TempUnit): string {
  const value = Math.round(convertTemp(tempC, unit));
  return `${value}°`;
}

export function formatWind(windSpeedKmh: number, unit: SpeedUnit): string {
  const val = unit === 'mph' ? windSpeedKmh * 0.621371 : windSpeedKmh;
  const label = unit === 'mph' ? 'mph' : 'km/s';
  return `${Math.round(Math.max(0, val))} ${label}`;
}

export function shouldRefetchWeather(
  cached: WeatherData | null,
  lat: number,
  lon: number,
  nowMs: number,
  ttlMs = WEATHER_CACHE_TTL_MS,
  minDistanceKm = WEATHER_REFETCH_DISTANCE_KM,
): boolean {
  if (!cached) return true;
  if (nowMs - cached.fetchedAtMs >= ttlMs) return true;
  const dist = haversineKm(cached.location.latitude, cached.location.longitude, lat, lon);
  return dist >= minDistanceKm;
}

interface RawOpenMeteoPayload {
  current?: {
    time?: string;
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    is_day?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
    surface_pressure?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    weather_code?: number[];
    precipitation_probability?: number[];
    is_day?: number[];
  };
  daily?: {
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    precipitation_probability_max?: number[];
  };
}

export function parseOpenMeteoResponse(
  payload: unknown,
  location: WeatherLocation,
  fetchedAtMs = Date.now(),
): WeatherData | null {
  if (!payload || typeof payload !== 'object') return null;
  const data = payload as RawOpenMeteoPayload;
  const cur = data.current;
  if (!cur || typeof cur.temperature_2m !== 'number' || !Number.isFinite(cur.temperature_2m)) {
    return null;
  }

  const hourlyTimes = data.hourly?.time ?? [];
  const hourlyTemps = data.hourly?.temperature_2m ?? [];
  const hourlyCodes = data.hourly?.weather_code ?? [];
  const hourlyPrecip = data.hourly?.precipitation_probability ?? [];
  const hourlyIsDay = data.hourly?.is_day ?? [];

  const currentIsoPrefix = typeof cur.time === 'string' ? cur.time.slice(0, 13) : '';
  let startIdx = 0;
  if (currentIsoPrefix) {
    const foundIdx = hourlyTimes.findIndex((t) => t.startsWith(currentIsoPrefix));
    if (foundIdx >= 0) startIdx = foundIdx;
  }

  const hourly: HourlyForecastItem[] = [];
  for (let i = startIdx; i < hourlyTimes.length && hourly.length < 8; i++) {
    const tempVal = hourlyTemps[i];
    if (typeof tempVal !== 'number' || !Number.isFinite(tempVal)) continue;
    hourly.push({
      timeISO: hourlyTimes[i],
      tempC: tempVal,
      weatherCode: typeof hourlyCodes[i] === 'number' ? hourlyCodes[i] : 0,
      isDay: typeof hourlyIsDay[i] === 'number' ? hourlyIsDay[i] === 1 : true,
      precipitationProbPct:
        typeof hourlyPrecip[i] === 'number' && Number.isFinite(hourlyPrecip[i])
          ? Math.max(0, Math.min(100, Math.round(hourlyPrecip[i])))
          : 0,
    });
  }

  const currentPrecipProb =
    hourly[0]?.precipitationProbPct ??
    (typeof data.daily?.precipitation_probability_max?.[0] === 'number'
      ? Math.round(data.daily.precipitation_probability_max[0])
      : 0);

  return {
    location,
    temperatureC: cur.temperature_2m,
    apparentTempC:
      typeof cur.apparent_temperature === 'number' && Number.isFinite(cur.apparent_temperature)
        ? cur.apparent_temperature
        : cur.temperature_2m,
    humidityPct:
      typeof cur.relative_humidity_2m === 'number' && Number.isFinite(cur.relative_humidity_2m)
        ? Math.max(0, Math.min(100, Math.round(cur.relative_humidity_2m)))
        : 0,
    windSpeedKmh:
      typeof cur.wind_speed_10m === 'number' && Number.isFinite(cur.wind_speed_10m)
        ? Math.max(0, cur.wind_speed_10m)
        : 0,
    windDirectionDeg:
      typeof cur.wind_direction_10m === 'number' && Number.isFinite(cur.wind_direction_10m)
        ? cur.wind_direction_10m
        : null,
    weatherCode: typeof cur.weather_code === 'number' ? cur.weather_code : 0,
    isDay: cur.is_day === undefined ? true : cur.is_day === 1,
    precipitationProbPct: currentPrecipProb,
    tempMaxC:
      typeof data.daily?.temperature_2m_max?.[0] === 'number' &&
      Number.isFinite(data.daily.temperature_2m_max[0])
        ? data.daily.temperature_2m_max[0]
        : null,
    tempMinC:
      typeof data.daily?.temperature_2m_min?.[0] === 'number' &&
      Number.isFinite(data.daily.temperature_2m_min[0])
        ? data.daily.temperature_2m_min[0]
        : null,
    pressureHpa:
      typeof cur.surface_pressure === 'number' && Number.isFinite(cur.surface_pressure)
        ? Math.round(cur.surface_pressure)
        : null,
    hourly,
    fetchedAtMs,
  };
}
