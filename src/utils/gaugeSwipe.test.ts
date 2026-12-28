import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampDragOffset,
  GAUGE_STYLE_ORDER,
  resolveGaugeSwipe,
  stepGaugeStyle,
} from './gaugeSwipe.ts';

test('resolveGaugeSwipe maps horizontal left/right swipes and ignores taps or vertical scrolls', () => {
  assert.equal(resolveGaugeSwipe(-80, 5), 1); // left -> next
  assert.equal(resolveGaugeSwipe(80, -10), -1); // right -> previous
  assert.equal(resolveGaugeSwipe(-30, 0), 0); // too short
  assert.equal(resolveGaugeSwipe(45, 0), 0); // below threshold
  assert.equal(resolveGaugeSwipe(-70, 65), 0); // diagonal / mostly vertical
  assert.equal(resolveGaugeSwipe(0, 120), 0); // pure vertical scroll
  assert.equal(resolveGaugeSwipe(Number.NaN, 0), 0);
});

test('stepGaugeStyle wraps cleanly in both directions', () => {
  assert.equal(GAUGE_STYLE_ORDER.length, 11);
  assert.equal(stepGaugeStyle('arc', 1), 'twin');
  assert.equal(stepGaugeStyle('twin', 1), 'viper');
  assert.equal(stepGaugeStyle('viper', 1), 'mustang');
  assert.equal(stepGaugeStyle('mustang', 1), 'apex');
  assert.equal(stepGaugeStyle('apex', 1), 'porsche');
  assert.equal(stepGaugeStyle('porsche', 1), 'turbine');
  assert.equal(stepGaugeStyle('turbine', 1), 'chronograph');
  assert.equal(stepGaugeStyle('chronograph', 1), 'binnacle');
  assert.equal(stepGaugeStyle('binnacle', 1), 'navcockpit');
  assert.equal(stepGaugeStyle('navcockpit', 1), 'hud');
  assert.equal(stepGaugeStyle('hud', 1), 'arc');
  assert.equal(stepGaugeStyle('arc', -1), 'hud');
  assert.equal(stepGaugeStyle('hud', -1), 'navcockpit');
  assert.equal(stepGaugeStyle('navcockpit', -1), 'binnacle');
  assert.equal(stepGaugeStyle('binnacle', -1), 'chronograph');
  assert.equal(stepGaugeStyle('porsche', -1), 'apex');
});

test('clampDragOffset dampens and clamps pointer drag feedback', () => {
  assert.equal(clampDragOffset(0), 0);
  assert.equal(clampDragOffset(200), 42);
  assert.equal(clampDragOffset(-200), -42);
  assert.ok(Math.abs(clampDragOffset(50) - 19) < 0.01);
  assert.equal(clampDragOffset(Number.NaN), 0);
});
