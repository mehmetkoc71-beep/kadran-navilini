import type { GaugeStyle } from '../types';

export const GAUGE_STYLE_ORDER: readonly GaugeStyle[] = [
  'arc',
  'twin',
  'viper',
  'mustang',
  'apex',
  'porsche',
  'turbine',
  'chronograph',
  'binnacle',
  'navcockpit',
  'hud',
];

export const GAUGE_STYLE_NAMES: Record<GaugeStyle, string> = {
  arc: 'Dijital Yay',
  twin: 'Hız + Devir',
  viper: 'Viper V10 3D',
  mustang: 'Mach 1 Klasik',
  apex: 'Apex F1 3D',
  porsche: 'GT3 Kalkan',
  turbine: 'Türbin Jet',
  chronograph: 'Kronograf 3D',
  binnacle: 'GT Çift Pod 3D',
  navcockpit: 'Navigasyon 3D',
  hud: 'Minimal HUD',
};

export const GAUGE_STYLE_SHORT_LABELS: Record<GaugeStyle, string> = {
  arc: 'Yay',
  twin: 'Devir',
  viper: 'Viper',
  mustang: 'Mach 1',
  apex: 'Apex',
  porsche: 'GT3',
  turbine: 'Türbin',
  chronograph: 'Kronograf',
  binnacle: 'Çift Pod',
  navcockpit: 'Navigasyon',
  hud: 'Minimal',
};

export const SWIPE_THRESHOLD_PX = 52;
export const SWIPE_DIRECTION_RATIO = 1.35;

/**
 * Resolves a horizontal swipe gesture into a gauge step:
 * - swipe left  (dx < 0) -> +1 (next gauge)
 * - swipe right (dx > 0) -> -1 (previous gauge)
 * - short drag or vertical scroll -> 0 (no change)
 */
export function resolveGaugeSwipe(
  dx: number,
  dy: number,
  thresholdPx: number = SWIPE_THRESHOLD_PX,
): -1 | 0 | 1 {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return 0;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX < thresholdPx) return 0;
  if (absX <= absY * SWIPE_DIRECTION_RATIO) return 0;
  return dx < 0 ? 1 : -1;
}

/**
 * Returns the next or previous gauge style wrapping circularly around GAUGE_STYLE_ORDER.
 */
export function stepGaugeStyle(current: GaugeStyle, step: -1 | 1): GaugeStyle {
  const idx = GAUGE_STYLE_ORDER.indexOf(current);
  const safeIdx = idx === -1 ? 0 : idx;
  const nextIdx = (safeIdx + step + GAUGE_STYLE_ORDER.length) % GAUGE_STYLE_ORDER.length;
  return GAUGE_STYLE_ORDER[nextIdx];
}

/**
 * Clamps live drag feedback offset so the gauge subtly follows the finger/cursor.
 */
export function clampDragOffset(dx: number, maxPx: number = 42): number {
  if (!Number.isFinite(dx)) return 0;
  return Math.max(-maxPx, Math.min(maxPx, dx * 0.38));
}
