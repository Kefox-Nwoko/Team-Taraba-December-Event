import type { TranslationBundle } from '../i18n/translations.ts';
import { HolidayWreath } from './HolidayWreath.tsx';

interface TopBarProps {
  t: TranslationBundle;
  activePage: 'potluck' | 'rsvp';
  onNavigate: (target: 'form' | 'rsvp') => void;
}

export function TopBar({
  t,
  activePage,
  onNavigate,
}: TopBarProps) {
  return (
    <header className="border-b border-[#E6E4DD] bg-white/95 backdrop-blur-sm">
      <div
        className={`mx-auto flex items-center justify-center px-4 py-3 sm:px-6 sm:py-3.5 ${
          activePage === 'rsvp' ? 'max-w-6xl' : 'max-w-3xl'
        }`}
      >
        <div className="relative inline-flex h-[108px] w-[206px] items-center justify-center sm:h-[124px] sm:w-[238px] md:h-[136px] md:w-[260px]">
          <HolidayWreath />
          <a
            href="#main-content"
            onClick={(e) => {
              if (activePage === 'rsvp') {
                e.preventDefault();
                onNavigate('form');
              }
            }}
            aria-label={t.brandTitle}
            className="relative z-10 flex items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#154D32]"
          >
            <img
              src="/assets/aistudio/New_Team_Taraba_URIR_logo_1a7b7f16.png"
              alt="Team Taraba River – Usosans Resident in Rivers logo"
              width={104}
              height={104}
              className="h-20 w-20 sm:h-24 sm:w-24 md:h-[104px] md:w-[104px] shrink-0 rounded-full object-contain drop-shadow-xs"
            />
          </a>
        </div>
      </div>
    </header>
  );
}

