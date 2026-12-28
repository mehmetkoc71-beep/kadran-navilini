import React from 'react';
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';
import { WeatherIconKind } from '../utils/weather';

interface WeatherIconProps {
  kind: WeatherIconKind;
  className?: string;
  onLight?: boolean;
}

export const WeatherIcon: React.FC<WeatherIconProps> = ({
  kind,
  className = 'h-5 w-5',
  onLight = false,
}) => {
  switch (kind) {
    case 'sun':
      return (
        <Sun
          className={`${className} ${onLight ? 'text-amber-600' : 'text-amber-500 dark:text-amber-400'}`}
          aria-hidden="true"
        />
      );
    case 'moon':
      return (
        <Moon
          className={`${className} ${onLight ? 'text-slate-800' : 'text-sky-400 dark:text-sky-300'}`}
          aria-hidden="true"
        />
      );
    case 'partly-cloudy':
      return (
        <CloudSun
          className={`${className} ${onLight ? 'text-amber-600' : 'text-amber-500 dark:text-amber-300'}`}
          aria-hidden="true"
        />
      );
    case 'partly-cloudy-night':
      return (
        <CloudMoon
          className={`${className} ${onLight ? 'text-slate-700' : 'text-sky-500 dark:text-sky-300'}`}
          aria-hidden="true"
        />
      );
    case 'cloud':
      return (
        <Cloud
          className={`${className} ${onLight ? 'text-slate-700' : 'text-slate-500 dark:text-slate-300'}`}
          aria-hidden="true"
        />
      );
    case 'fog':
      return (
        <CloudFog
          className={`${className} ${onLight ? 'text-slate-700' : 'text-slate-500 dark:text-slate-400'}`}
          aria-hidden="true"
        />
      );
    case 'drizzle':
      return (
        <CloudDrizzle
          className={`${className} ${onLight ? 'text-sky-700' : 'text-sky-500 dark:text-sky-400'}`}
          aria-hidden="true"
        />
      );
    case 'rain':
      return (
        <CloudRain
          className={`${className} ${onLight ? 'text-sky-700' : 'text-sky-600 dark:text-sky-400'}`}
          aria-hidden="true"
        />
      );
    case 'snow':
      return (
        <CloudSnow
          className={`${className} ${onLight ? 'text-sky-700' : 'text-cyan-500 dark:text-cyan-300'}`}
          aria-hidden="true"
        />
      );
    case 'thunder':
      return (
        <CloudLightning
          className={`${className} ${onLight ? 'text-amber-700' : 'text-amber-500 dark:text-amber-400'}`}
          aria-hidden="true"
        />
      );
    default:
      return (
        <Cloud
          className={`${className} ${onLight ? 'text-slate-700' : 'text-slate-500 dark:text-slate-300'}`}
          aria-hidden="true"
        />
      );
  }
};
