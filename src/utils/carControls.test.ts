import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectVehicleEnvironment,
  parseLaunchParams,
  resolveCarShortcut,
} from './carControls';

test('parseLaunchParams parses autostart, hud, and view query parameters', () => {
  assert.deepEqual(parseLaunchParams(''), {
    autoStart: null,
    hudMirror: false,
    initialView: 'cockpit',
  });

  assert.deepEqual(parseLaunchParams('?autostart=gps'), {
    autoStart: 'gps',
    hudMirror: false,
    initialView: 'cockpit',
  });

  assert.deepEqual(parseLaunchParams('?autostart=1&hud=1'), {
    autoStart: 'demo',
    hudMirror: true,
    initialView: 'cockpit',
  });

  assert.deepEqual(parseLaunchParams('?autostart=demo&view=stats&hud=1'), {
    autoStart: 'demo',
    hudMirror: false,
    initialView: 'stats',
  });
});

test('resolveCarShortcut maps vehicle/keyboard shortcuts and guards modals/inputs', () => {
  const base = {
    hasOpenModal: false,
    hudMirror: false,
    isTypingTarget: false,
    hasModifier: false,
  };

  assert.equal(resolveCarShortcut('g', base), 'cycle-gauge');
  assert.equal(resolveCarShortcut('H', base), 'toggle-hud');
  assert.equal(resolveCarShortcut('l', base), 'cycle-limit');
  assert.equal(resolveCarShortcut('s', base), 'toggle-gps');
  assert.equal(resolveCarShortcut('d', base), 'toggle-demo');
  assert.equal(resolveCarShortcut('t', base), 'toggle-theme');
  assert.equal(resolveCarShortcut('f', base), 'toggle-fullscreen');
  assert.equal(resolveCarShortcut('i', base), 'toggle-view');
  assert.equal(resolveCarShortcut('x', base), null);

  // Blocked while typing or with Ctrl/Meta/Alt
  assert.equal(resolveCarShortcut('g', { ...base, isTypingTarget: true }), null);
  assert.equal(resolveCarShortcut('g', { ...base, hasModifier: true }), null);
  assert.equal(resolveCarShortcut('g', { ...base, hasOpenModal: true }), null);

  // Escape closes overlays or HUD mirror
  assert.equal(resolveCarShortcut('Escape', { ...base, hasOpenModal: true }), 'close-overlay');
  assert.equal(resolveCarShortcut('Escape', { ...base, hudMirror: true }), 'close-overlay');
  assert.equal(resolveCarShortcut('Escape', base), null);
});

test('detectVehicleEnvironment identifies Android and Automotive user agents', () => {
  assert.deepEqual(
    detectVehicleEnvironment('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126', true),
    { isAndroid: true, isAutomotiveBrowser: false, isStandalone: true },
  );

  assert.deepEqual(
    detectVehicleEnvironment('Mozilla/5.0 (Linux; Android 12; Automotive) Chrome/120', false),
    { isAndroid: true, isAutomotiveBrowser: true, isStandalone: false },
  );

  assert.deepEqual(
    detectVehicleEnvironment('Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)', false),
    { isAndroid: false, isAutomotiveBrowser: false, isStandalone: false },
  );
});
