import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOverpassSpeedLimitQuery,
  getDemoRoadForSpeed,
  inferTurkishDefaultSpeedLimit,
  parseOsmMaxspeed,
  selectBestRoadFromOverpass,
  shouldRefetchRoadLimit,
} from './roadSpeedLimit.ts';

test('parseOsmMaxspeed handles numeric, units, and TR tags', () => {
  assert.equal(parseOsmMaxspeed('50'), 50);
  assert.equal(parseOsmMaxspeed('90 km/h'), 90);
  assert.equal(parseOsmMaxspeed('130;110'), 130);
  assert.equal(parseOsmMaxspeed('30 mph'), 48);
  assert.equal(parseOsmMaxspeed('TR:urban'), 50);
  assert.equal(parseOsmMaxspeed('TR:rural'), 90);
  assert.equal(parseOsmMaxspeed('TR:trunk'), 110);
  assert.equal(parseOsmMaxspeed('TR:motorway'), 120);
  assert.equal(parseOsmMaxspeed('none'), null);
  assert.equal(parseOsmMaxspeed('5'), null);
  assert.equal(parseOsmMaxspeed(undefined), null);
});

test('inferTurkishDefaultSpeedLimit applies Karayollari rules', () => {
  assert.equal(inferTurkishDefaultSpeedLimit({ highway: 'motorway' }), 120);
  assert.equal(inferTurkishDefaultSpeedLimit({ highway: 'trunk', oneway: 'yes' }), 110);
  assert.equal(inferTurkishDefaultSpeedLimit({ highway: 'trunk' }), 90);
  assert.equal(
    inferTurkishDefaultSpeedLimit({ highway: 'primary', oneway: 'yes', lanes: '2' }),
    110
  );
  assert.equal(inferTurkishDefaultSpeedLimit({ highway: 'primary', lanes: '2' }), 90);
  assert.equal(inferTurkishDefaultSpeedLimit({ highway: 'secondary', lanes: '4' }), 90);
  assert.equal(inferTurkishDefaultSpeedLimit({ highway: 'secondary', lanes: '2' }), 70);
  assert.equal(inferTurkishDefaultSpeedLimit({ highway: 'residential' }), 50);
  assert.equal(inferTurkishDefaultSpeedLimit({ highway: 'living_street' }), 30);
});

test('selectBestRoadFromOverpass picks nearest road and prefers explicit maxspeed', () => {
  const result = selectBestRoadFromOverpass(
    [
      {
        type: 'way',
        id: 1,
        tags: { highway: 'residential', name: 'Yan Sokak' },
        geometry: [
          { lat: 41.0085, lon: 28.978 },
          { lat: 41.0085, lon: 28.979 },
        ],
      },
      {
        type: 'way',
        id: 2,
        tags: { highway: 'trunk', name: 'D-100 Karayolu', ref: 'D-100', maxspeed: '90' },
        geometry: [
          { lat: 41.0082, lon: 28.978 },
          { lat: 41.0082, lon: 28.979 },
        ],
      },
    ],
    41.00821,
    28.9784,
    90,
    1000
  );

  assert.ok(result);
  assert.equal(result.limitKmh, 90);
  assert.equal(result.roadRef, 'D-100');
  assert.equal(result.roadName, 'D-100 Karayolu');
  assert.equal(result.source, 'osm-tag');
  assert.equal(result.isExplicitTag, true);
});

test('selectBestRoadFromOverpass falls back to Turkish default when maxspeed absent', () => {
  const result = selectBestRoadFromOverpass(
    [
      {
        type: 'way',
        id: 10,
        tags: { highway: 'motorway', name: 'Anadolu Otoyolu', ref: 'O-4', oneway: 'yes' },
        geometry: [
          { lat: 40.98, lon: 29.1 },
          { lat: 40.98, lon: 29.11 },
        ],
      },
    ],
    40.98002,
    29.105,
    90
  );

  assert.ok(result);
  assert.equal(result.limitKmh, 120);
  assert.equal(result.source, 'osm-default');
  assert.equal(result.isExplicitTag, false);
});

test('shouldRefetchRoadLimit throttles by distance and time', () => {
  const base = { lat: 41.0, lon: 29.0, ts: 10_000 };
  assert.equal(shouldRefetchRoadLimit(null, 41.0, 29.0, 10_000), true);
  assert.equal(shouldRefetchRoadLimit(base, 41.0001, 29.0, 15_000), false);
  // ~111m north exceeds 80m threshold
  assert.equal(shouldRefetchRoadLimit(base, 41.001, 29.0, 15_000), true);
  // 15s elapsed exceeds 12s interval
  assert.equal(shouldRefetchRoadLimit(base, 41.0, 29.0, 25_000), true);
});

test('buildOverpassSpeedLimitQuery formats valid Overpass QL query', () => {
  const q = buildOverpassSpeedLimitQuery(41.0082, 28.9784, 45);
  assert.match(q, /^\[out:json\]\[timeout:10\];way\(around:45,41\.008200,28\.978400\)/);
});

test('getDemoRoadForSpeed transitions across Turkish road limits', () => {
  const city = getDemoRoadForSpeed(48, 2);
  const coast = getDemoRoadForSpeed(76, 14);
  const highway = getDemoRoadForSpeed(112, 25);
  const ring = getDemoRoadForSpeed(94, 35);

  assert.equal(city.limitKmh, 50);
  assert.equal(coast.limitKmh, 70);
  assert.equal(highway.limitKmh, 110);
  assert.equal(ring.limitKmh, 70);
  assert.equal(highway.source, 'demo');
});
