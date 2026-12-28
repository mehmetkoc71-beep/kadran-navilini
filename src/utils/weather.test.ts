import test from 'node:test';
import assert from 'node:assert/strict';
import {
  convertTemp,
  describeWeatherCode,
  formatTemp,
  formatWind,
  getDrivingAdvisory,
  parseOpenMeteoResponse,
  shouldRefetchWeather,
  WEATHER_CACHE_TTL_MS,
} from './weather';

test('describeWeatherCode maps day/night clear and severe codes to Turkish', () => {
  assert.equal(describeWeatherCode(0, true).icon, 'sun');
  assert.equal(describeWeatherCode(0, false).icon, 'moon');
  assert.equal(describeWeatherCode(0, true).label, 'Açık');
  assert.equal(describeWeatherCode(45, true).severity, 'warning');
  assert.equal(describeWeatherCode(45, true).label, 'Sisli');
  assert.equal(describeWeatherCode(63, true).severity, 'caution');
  assert.equal(describeWeatherCode(95, true).icon, 'thunder');
});

test('getDrivingAdvisory detects ice, fog, wind, rain, and clear conditions', () => {
  assert.equal(getDrivingAdvisory({ temperatureC: 1, weatherCode: 0, windSpeedKmh: 5 }).level, 'warning');
  assert.match(getDrivingAdvisory({ temperatureC: 1, weatherCode: 0, windSpeedKmh: 5 }).title, /Buzlanma/i);

  assert.equal(getDrivingAdvisory({ temperatureC: 12, weatherCode: 45, windSpeedKmh: 5 }).level, 'warning');
  assert.equal(getDrivingAdvisory({ temperatureC: 15, weatherCode: 61, windSpeedKmh: 10 }).level, 'caution');
  assert.equal(getDrivingAdvisory({ temperatureC: 18, weatherCode: 2, windSpeedKmh: 45 }).level, 'caution');
  assert.equal(getDrivingAdvisory({ temperatureC: 20, weatherCode: 0, windSpeedKmh: 10 }).level, 'normal');
});

test('temperature and wind conversions format properly', () => {
  assert.equal(convertTemp(0, 'f'), 32);
  assert.equal(convertTemp(100, 'f'), 212);
  assert.equal(formatTemp(14.4, 'c'), '14°C');
  assert.equal(formatTemp(0, 'f'), '32°F');
  assert.equal(formatWind(30, 'kmh'), '30 km/s');
  assert.equal(formatWind(100, 'mph'), '62 mph');
});

test('parseOpenMeteoResponse parses valid payload and slices next 8 hours', () => {
  const payload = {
    current: {
      time: '2026-12-23T14:15',
      temperature_2m: 13.6,
      apparent_temperature: 12.1,
      relative_humidity_2m: 68,
      is_day: 1,
      weather_code: 2,
      wind_speed_10m: 18.4,
      wind_direction_10m: 220,
      surface_pressure: 1016.2,
    },
    hourly: {
      time: [
        '2026-12-23T13:00',
        '2026-12-23T14:00',
        '2026-12-23T15:00',
        '2026-12-23T16:00',
        '2026-12-23T17:00',
      ],
      temperature_2m: [12, 13.6, 14, 13, 11],
      weather_code: [1, 2, 2, 3, 61],
      precipitation_probability: [0, 10, 15, 30, 55],
      is_day: [1, 1, 1, 1, 0],
    },
    daily: {
      temperature_2m_max: [15.2],
      temperature_2m_min: [8.1],
      precipitation_probability_max: [55],
    },
  };

  const parsed = parseOpenMeteoResponse(
    payload,
    { name: 'İstanbul', latitude: 41.0082, longitude: 28.9784, source: 'manual' },
    1000,
  );
  assert.ok(parsed);
  assert.equal(parsed.temperatureC, 13.6);
  assert.equal(parsed.humidityPct, 68);
  assert.equal(parsed.precipitationProbPct, 10);
  assert.equal(parsed.pressureHpa, 1016);
  assert.equal(parsed.hourly.length, 4);
  assert.equal(parsed.hourly[0].timeISO, '2026-12-23T14:00');
  assert.equal(parsed.hourly[3].isDay, false);
});

test('parseOpenMeteoResponse returns null on malformed payload', () => {
  const loc = { name: 'Test', latitude: 40, longitude: 30, source: 'manual' as const };
  assert.equal(parseOpenMeteoResponse(null, loc), null);
  assert.equal(parseOpenMeteoResponse({}, loc), null);
  assert.equal(parseOpenMeteoResponse({ current: { humidity: 40 } }, loc), null);
});

test('shouldRefetchWeather honors TTL and distance threshold', () => {
  const sample = parseOpenMeteoResponse(
    { current: { temperature_2m: 10, weather_code: 0 } },
    { name: 'İstanbul', latitude: 41.0082, longitude: 28.9784, source: 'gps' },
    1000,
  );
  assert.ok(sample);
  assert.equal(shouldRefetchWeather(null, 41.0, 29.0, 2000), true);
  assert.equal(shouldRefetchWeather(sample, 41.01, 28.98, 1000 + 60_000), false);
  assert.equal(shouldRefetchWeather(sample, 41.01, 28.98, 1000 + WEATHER_CACHE_TTL_MS), true);
  // Move ~11 km north
  assert.equal(shouldRefetchWeather(sample, 41.11, 28.9784, 1000 + 60_000), true);
});
