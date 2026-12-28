import React from 'react';

interface TurkishFlagProps {
  className?: string;
}

// Official 2893 Turkish Flag Law proportions on a 1200x800 (3:2) canvas
const STAR_POINTS = (() => {
  const cx = 716.67;
  const cy = 400;
  const outerR = 100;
  const innerR = outerR * (Math.sin((18 * Math.PI) / 180) / Math.sin((54 * Math.PI) / 180));
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angleDeg = 180 + i * 36;
    const rad = (angleDeg * Math.PI) / 180;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(`${(cx + r * Math.cos(rad)).toFixed(2)},${(cy + r * Math.sin(rad)).toFixed(2)}`);
  }
  return pts.join(' ');
})();

export const TurkishFlag: React.FC<TurkishFlagProps> = ({ className = '' }) => {
  return (
    <svg
      viewBox="0 0 1200 800"
      role="img"
      aria-label="Türk bayrağı"
      data-testid="turkish-flag"
      shapeRendering="geometricPrecision"
      className={`aspect-[3/2] overflow-hidden rounded-[4px] ring-1 ring-white/35 shadow-[0_2px_10px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.22)] select-none ${className}`}
    >
      <defs>
        <linearGradient id="tr-flag-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.14" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.02" />
          <stop offset="55%" stopColor="#000000" stopOpacity="0.03" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.16" />
        </linearGradient>
      </defs>
      <rect width="1200" height="800" fill="#E30A17" />
      <circle cx="400" cy="400" r="200" fill="#FFFFFF" />
      <circle cx="450" cy="400" r="160" fill="#E30A17" />
      <polygon points={STAR_POINTS} fill="#FFFFFF" />
      <rect width="1200" height="800" fill="url(#tr-flag-sheen)" />
      <rect
        x="2"
        y="2"
        width="1196"
        height="796"
        rx="28"
        fill="none"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="4"
      />
    </svg>
  );
};
