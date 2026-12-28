import { AppView } from '../types';

export type AutoStartMode = 'gps' | 'demo' | null;

export interface LaunchParams {
  autoStart: AutoStartMode;
  hudMirror: boolean;
  initialView: AppView;
}

export type CarShortcutAction =
  | 'close-overlay'
  | 'cycle-gauge'
  | 'toggle-hud'
  | 'cycle-limit'
  | 'toggle-gps'
  | 'toggle-demo'
  | 'toggle-theme'
  | 'toggle-fullscreen'
  | 'toggle-view';

export interface CarShortcutContext {
  hasOpenModal: boolean;
  hudMirror: boolean;
  isTypingTarget: boolean;
  hasModifier: boolean;
}

export interface VehicleEnvHints {
  isAndroid: boolean;
  isAutomotiveBrowser: boolean;
  isStandalone: boolean;
}

export function parseLaunchParams(search: string): LaunchParams {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);

  const rawAuto = (params.get('autostart') ?? '').toLowerCase();
  let autoStart: AutoStartMode = null;
  if (rawAuto === 'gps') {
    autoStart = 'gps';
  } else if (rawAuto === 'demo' || rawAuto === '1' || rawAuto === 'true') {
    autoStart = 'demo';
  }

  const rawHud = (params.get('hud') ?? '').toLowerCase();
  const hudMirror = rawHud === '1' || rawHud === 'true';

  const rawView = (params.get('view') ?? '').toLowerCase();
  const initialView: AppView = rawView === 'stats' ? 'stats' : 'cockpit';

  return {
    autoStart,
    hudMirror: initialView === 'cockpit' ? hudMirror : false,
    initialView,
  };
}

export function resolveCarShortcut(
  key: string,
  ctx: CarShortcutContext,
): CarShortcutAction | null {
  if (key === 'Escape') {
    if (ctx.hasOpenModal || ctx.hudMirror) {
      return 'close-overlay';
    }
    return null;
  }

  if (ctx.hasModifier || ctx.isTypingTarget || ctx.hasOpenModal) {
    return null;
  }

  switch (key.toLowerCase()) {
    case 'g':
      return 'cycle-gauge';
    case 'h':
      return 'toggle-hud';
    case 'l':
      return 'cycle-limit';
    case 's':
      return 'toggle-gps';
    case 'd':
      return 'toggle-demo';
    case 't':
      return 'toggle-theme';
    case 'f':
      return 'toggle-fullscreen';
    case 'i':
      return 'toggle-view';
    default:
      return null;
  }
}

export function detectVehicleEnvironment(
  userAgent: string,
  isStandalone: boolean,
): VehicleEnvHints {
  const ua = userAgent.toLowerCase();
  const isAndroid = ua.includes('android');
  const isAutomotiveBrowser =
    ua.includes('automotive') ||
    ua.includes('aaos') ||
    ua.includes('android auto') ||
    ua.includes('carbrowser');

  return {
    isAndroid,
    isAutomotiveBrowser,
    isStandalone,
  };
}
