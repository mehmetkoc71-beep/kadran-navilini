import React, { useEffect, useState } from 'react';
import { formatTurkishDate } from '../utils/clock';

interface DateBadgeProps {
  className?: string;
}

export const DateBadge: React.FC<DateBadgeProps> = ({ className = '' }) => {
  const [label, setLabel] = useState(() => formatTurkishDate(new Date()));

  useEffect(() => {
    let timeoutId: number | undefined;

    const scheduleMidnightTick = () => {
      const now = new Date();
      setLabel(formatTurkishDate(now));
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
      );
      timeoutId = window.setTimeout(
        scheduleMidnightTick,
        Math.max(60_000, nextMidnight.getTime() - now.getTime()),
      );
    };

    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      1,
    );
    timeoutId = window.setTimeout(
      scheduleMidnightTick,
      Math.max(1_000, nextMidnight.getTime() - now.getTime()),
    );

    return () => {
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
    };
  }, []);

  return (
    <div
      data-testid="date-badge"
      aria-label={`Tarih ${label}`}
      className={`inline-flex h-9 shrink-0 items-center justify-center rounded-[5px] border border-slate-200/80 bg-white/80 px-2.5 font-sans text-sm font-bold leading-none tracking-[0.02em] text-slate-900 shadow-[0_2px_8px_rgba(0,0,0,0.35)] backdrop-blur-sm whitespace-nowrap select-none sm:h-11 sm:px-3.5 sm:text-xl landscape-sm:h-8 landscape-sm:px-2.5 landscape-sm:text-[15px] landscape-lg:h-11 landscape-lg:px-3.5 landscape-lg:text-xl dark:border-slate-700/80 dark:bg-[#0b0e14]/90 dark:text-slate-100 ${className}`}
    >
      <span>{label}</span>
    </div>
  );
};
