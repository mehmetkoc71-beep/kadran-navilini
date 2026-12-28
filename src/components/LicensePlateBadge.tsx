import React from 'react';

interface LicensePlateBadgeProps {
  plate: string;
  size?: 'sm' | 'md';
}

export function normalizeLicensePlate(raw: string): string {
  return raw
    .toLocaleUpperCase('tr-TR')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 14);
}

export const LicensePlateBadge: React.FC<LicensePlateBadgeProps> = ({
  plate,
  size = 'md',
}) => {
  const formatted = normalizeLicensePlate(plate);
  if (!formatted) return null;

  const isCompact = size === 'sm';

  return (
    <div
      data-testid="license-plate-badge"
      aria-label={`Araç plakası ${formatted}`}
      className={`inline-flex shrink-0 items-stretch overflow-hidden rounded-[5px] border-2 border-[#111827] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] ring-1 ring-white/30 select-none ${
        isCompact
          ? 'h-8'
          : 'h-9 sm:h-11 landscape-sm:h-8 landscape-lg:h-11'
      }`}
    >
      {/* Official TR blue left strip */}
      <div
        className={`flex flex-col items-center justify-end bg-[#003399] font-sans font-bold leading-none text-white ${
          isCompact
            ? 'w-4 pb-1 text-[8px]'
            : 'w-[18px] pb-1 text-[8px] sm:w-5 sm:pb-1.5 sm:text-[9px] landscape-sm:w-4 landscape-sm:pb-1 landscape-sm:text-[8px]'
        }`}
      >
        <span>TR</span>
      </div>

      {/* Plate characters */}
      <div
        className={`flex items-center justify-center bg-gradient-to-b from-white via-[#f8fafc] to-[#e2e8f0]/70 font-sans font-extrabold tracking-[0.07em] text-[#0b0e14] whitespace-nowrap ${
          isCompact
            ? 'px-2 text-sm'
            : 'px-2 text-sm sm:px-3 sm:text-xl landscape-sm:px-2 landscape-sm:text-[15px] landscape-lg:px-3 landscape-lg:text-xl'
        }`}
      >
        <span>{formatted}</span>
      </div>
    </div>
  );
};
