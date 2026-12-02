export function HolidayWreath() {
  return (
    <svg
      viewBox="0 0 260 136"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full select-none"
    >
      <defs>
        <linearGradient id="wreath-leaf-deep" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E6B45" />
          <stop offset="100%" stopColor="#123F28" />
        </linearGradient>
        <linearGradient id="wreath-leaf-bright" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2F855A" />
          <stop offset="100%" stopColor="#154D32" />
        </linearGradient>
        <linearGradient id="wreath-gold-sprig" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#E4B853" />
          <stop offset="100%" stopColor="#B88628" />
        </linearGradient>
        <radialGradient id="wreath-berry" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#EF4444" />
          <stop offset="55%" stopColor="#B91C1C" />
          <stop offset="100%" stopColor="#7F1D1D" />
        </radialGradient>
      </defs>

      <g id="wreath-wing-left">
        {/* Main curved botanical stem */}
        <path
          d="M 103 121 C 74 111, 58 90, 58 68 C 58 45, 74 24, 101 14"
          stroke="#2A5B3D"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        {/* Lower-left outer holly leaf */}
        <path
          d="M 85 112 C 74 114, 61 119, 53 125 C 58 117, 56 109, 49 104 C 58 105, 65 101, 69 94 C 74 101, 79 107, 85 112 Z"
          fill="url(#wreath-leaf-deep)"
          stroke="#0F3522"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        <path d="M 83 111 Q 69 112 56 122" stroke="#62A47A" strokeWidth="0.85" strokeLinecap="round" opacity="0.75" />

        {/* Bottom-left inner laurel leaf */}
        <path
          d="M 101 121 C 92 127, 81 128, 72 125 C 80 119, 91 116, 101 121 Z"
          fill="url(#wreath-leaf-bright)"
        />
        <path
          d="M 101 121 C 107 125, 114 126, 120 125 C 115 119, 108 117, 101 121 Z"
          fill="url(#wreath-gold-sprig)"
        />

        {/* Mid-lower outer evergreen sprig */}
        <path
          d="M 66 94 C 52 98, 37 97, 27 91 C 34 86, 36 78, 32 71 C 41 76, 51 76, 59 73 C 59 81, 61 88, 66 94 Z"
          fill="url(#wreath-leaf-bright)"
          stroke="#13422B"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        <path d="M 64 92 Q 48 89 31 89" stroke="#7CC093" strokeWidth="0.85" strokeLinecap="round" opacity="0.7" />

        {/* Mid-left hero holly leaf */}
        <path
          d="M 59 69 C 46 69, 31 63, 21 53 C 29 50, 34 43, 33 35 C 42 42, 51 44, 59 42 C 56 51, 56 60, 59 69 Z"
          fill="url(#wreath-leaf-deep)"
          stroke="#0F3522"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        <path d="M 58 67 Q 42 58 25 53" stroke="#62A47A" strokeWidth="0.85" strokeLinecap="round" opacity="0.75" />

        {/* Mid-left inner gold accent leaf */}
        <path
          d="M 60 77 C 48 79, 39 75, 33 67 C 43 65, 53 68, 60 77 Z"
          fill="url(#wreath-gold-sprig)"
        />

        {/* Upper-left holly leaf */}
        <path
          d="M 67 42 C 55 37, 45 27, 41 16 C 50 18, 57 15, 61 8 C 65 16, 71 21, 79 22 C 72 28, 68 35, 67 42 Z"
          fill="url(#wreath-leaf-bright)"
          stroke="#13422B"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
        <path d="M 67 40 Q 57 29 44 19" stroke="#7CC093" strokeWidth="0.85" strokeLinecap="round" opacity="0.7" />

        {/* Upper-left inner laurel & gold tips */}
        <path
          d="M 83 24 C 77 15, 76 7, 81 2 C 88 7, 90 15, 83 24 Z"
          fill="url(#wreath-leaf-deep)"
        />
        <path
          d="M 98 15 C 95 9, 98 4, 105 2 C 107 8, 104 13, 98 15 Z"
          fill="url(#wreath-gold-sprig)"
        />
        <path
          d="M 101 14 C 107 10, 114 9, 120 11 C 115 16, 108 17, 101 14 Z"
          fill="url(#wreath-leaf-bright)"
        />

        {/* Berry cluster 1: Lower-left */}
        <circle cx="71" cy="103" r="4.1" fill="url(#wreath-berry)" />
        <circle cx="64" cy="108" r="3.7" fill="url(#wreath-berry)" />
        <circle cx="72" cy="111" r="3.5" fill="url(#wreath-berry)" />
        <circle cx="69.5" cy="101.5" r="1.1" fill="#FECACA" opacity="0.85" />
        <circle cx="62.7" cy="106.7" r="1" fill="#FECACA" opacity="0.85" />

        {/* Berry cluster 2: Mid-left */}
        <circle cx="56" cy="68" r="4.3" fill="url(#wreath-berry)" />
        <circle cx="49" cy="63" r="3.7" fill="url(#wreath-berry)" />
        <circle cx="49" cy="73" r="3.8" fill="url(#wreath-berry)" />
        <circle cx="54.4" cy="66.5" r="1.15" fill="#FECACA" opacity="0.85" />
        <circle cx="47.7" cy="61.6" r="1" fill="#FECACA" opacity="0.85" />

        {/* Berry cluster 3: Upper-left */}
        <circle cx="72" cy="31" r="4" fill="url(#wreath-berry)" />
        <circle cx="65" cy="27" r="3.5" fill="url(#wreath-berry)" />
        <circle cx="66" cy="36" r="3.4" fill="url(#wreath-berry)" />
        <circle cx="70.6" cy="29.6" r="1.05" fill="#FECACA" opacity="0.85" />
        <circle cx="63.8" cy="25.8" r="0.9" fill="#FECACA" opacity="0.85" />

        {/* Berry accent: Bottom tip */}
        <circle cx="91" cy="120" r="3.3" fill="url(#wreath-berry)" />
        <circle cx="97" cy="123" r="3" fill="url(#wreath-berry)" />
        <circle cx="89.9" cy="118.9" r="0.9" fill="#FECACA" opacity="0.85" />
      </g>

      {/* Mirrored right wreath wing */}
      <use href="#wreath-wing-left" transform="translate(260, 0) scale(-1, 1)" />
    </svg>
  );
}
