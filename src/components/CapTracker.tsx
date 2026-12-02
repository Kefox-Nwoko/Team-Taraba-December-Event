import { Calendar, MapPin } from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';

interface CapTrackerProps {
  t: TranslationBundle;
}

export function CapTracker({ t }: CapTrackerProps) {
  return (
    <section
      id="menu-caps-section"
      aria-labelledby="hero-heading"
      className="border-b border-[#E6E4DD] bg-white"
    >
      <div className="mx-auto max-w-3xl px-4 pt-5 pb-7 sm:px-6 lg:pt-6 lg:pb-8">
        <div className="mb-5 border-b border-[#EFECE6] pb-5 text-center space-y-2.5">
          <h1
            id="hero-heading"
            className="font-display text-[28px] leading-[1.15] font-semibold tracking-tight text-[#17211B] sm:text-[34px] text-balance"
          >
            {t.heroTitle}
          </h1>
          <div className="flex flex-col items-center justify-center gap-1.5">
            <p className="inline-flex items-center gap-1.5 text-[15px] font-bold text-[#154D32] sm:text-base">
              <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.eventDateValue}</span>
            </p>
            <p className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#445249] sm:text-sm max-w-[330px] sm:max-w-none">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#B45309]" aria-hidden="true" />
              <span>{t.eventVenueShort}</span>
            </p>
          </div>
        </div>

        <p className="w-full text-base leading-relaxed text-[#445249]">{t.heroSubtitle}</p>
      </div>
    </section>
  );
}
