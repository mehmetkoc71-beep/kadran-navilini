import React, { useEffect, useState } from 'react';
import { formatDigitalClockParts } from '../utils/clock';

interface DigitalClockProps {
  /** Large high-contrast style used in windshield HUD mirror mode */
  hudMode?: boolean;
}

export const DigitalClock: React.FC<DigitalClockProps> = ({ hudMode = false }) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timeoutId: number | undefined;

    const scheduleTick = () => {
      const current = new Date();
      setNow(current);
      const msUntilNextMinute =
        60_000 - (current.getSeconds() * 1000 + current.getMilliseconds());
      timeoutId = window.setTimeout(scheduleTick, Math.max(250, msUntilNextMinute));
    };

    const initial = new Date();
    const initialDelay =
      60_000 - (initial.getSeconds() * 1000 + initial.getMilliseconds());
    timeoutId = window.setTimeout(scheduleTick, Math.max(250, initialDelay));

    return () => {
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId);
      }
    };
  }, []);

  const parts = formatDigitalClockParts(now);

  if (hudMode) {
    return (
      <div className="mx-auto mb-3 flex items-center justify-center self-center text-center select-none landscape-sm:mb-1.5">
        <time
          dateTime={`${parts.hours}:${parts.minutes}`}
          aria-label={`Saat ${parts.hours}:${parts.minutes}`}
          data-testid="gauge-digital-clock"
          className="flex items-center justify-center font-mono text-6xl font-semibold leading-none tracking-[0.04em] text-white tabular-nums pl-[0.04em] sm:text-7xl landscape-sm:text-5xl"
        >
          <span>{parts.hours}</span>
          <span aria-hidden="true" className="mx-[2px] text-white/60">
            :
          </span>
          <span>{parts.minutes}</span>
        </time>
      </div>
    );
  }

  return (
    <div className="clock-3d-stage mx-auto flex items-center justify-center self-center text-center select-none">
      <div className="clock-3d-bezel p-[3px] landscape-sm:p-[2.5px]">
        {/* Subtle luminous bezel accent lines */}
        <span
          aria-hidden="true"
          className="clock-3d-accent-line pointer-events-none absolute top-0 left-1/2 h-[1.5px] w-3/5 -translate-x-1/2 rounded-full"
        />
        <span
          aria-hidden="true"
          className="clock-3d-accent-line pointer-events-none absolute bottom-0 left-1/2 h-[1px] w-2/5 -translate-x-1/2 rounded-full opacity-70"
        />

        <div className="clock-3d-well px-2.5 py-1.5 landscape-md:px-2.5 landscape-md:py-1 landscape-lg:px-3 landscape-lg:py-1.5 landscape-sm:px-2 landscape-sm:py-1">
          <time
            dateTime={`${parts.hours}:${parts.minutes}`}
            aria-label={`Saat ${parts.hours}:${parts.minutes}`}
            data-testid="gauge-digital-clock"
            className="relative z-10 flex items-center justify-center gap-1.5 font-mono text-[3.4rem] font-bold leading-none tabular-nums sm:text-[3.8rem] landscape-md:gap-1.5 landscape-md:text-[2.75rem] landscape-lg:gap-2 landscape-lg:text-[3.25rem] landscape-sm:gap-1 landscape-sm:text-[2.5rem]"
          >
            <span className="clock-3d-tile overflow-hidden px-2.5 py-1 landscape-md:px-2 landscape-md:py-0.5 landscape-lg:px-2.5 landscape-lg:py-1 landscape-sm:px-2 landscape-sm:py-0.5">
              <span className="clock-3d-digit tracking-[0.04em] pl-[0.04em]">
                {parts.hours}
              </span>
              <span aria-hidden="true" className="clock-3d-split" />
            </span>

            <span
              aria-hidden="true"
              className="flex flex-col items-center justify-center gap-2.5 px-0.5 landscape-md:gap-2 landscape-sm:gap-1.5"
            >
              <span className="clock-3d-colon-dot h-2.5 w-2.5 landscape-md:h-2 landscape-md:w-2 landscape-sm:h-1.5 landscape-sm:w-1.5" />
              <span className="clock-3d-colon-dot h-2.5 w-2.5 landscape-md:h-2 landscape-md:w-2 landscape-sm:h-1.5 landscape-sm:w-1.5" />
            </span>

            <span className="clock-3d-tile overflow-hidden px-2.5 py-1 landscape-md:px-2 landscape-md:py-0.5 landscape-lg:px-2.5 landscape-lg:py-1 landscape-sm:px-2 landscape-sm:py-0.5">
              <span className="clock-3d-digit tracking-[0.04em] pl-[0.04em]">
                {parts.minutes}
              </span>
              <span aria-hidden="true" className="clock-3d-split" />
            </span>
          </time>

          {/* Subtle curved glass sheen overlay */}
          <span aria-hidden="true" className="clock-3d-glass" />
        </div>
      </div>
    </div>
  );
};
