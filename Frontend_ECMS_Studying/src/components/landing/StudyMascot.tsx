interface StudyMascotProps {
  className?: string;
  /** Text shown in the floating speech bubble. Pass an empty string to hide it. */
  bubbleText?: string;
  /** Accessible label. When omitted the SVG is decorative (aria-hidden). */
  title?: string;
}

/**
 * A friendly cartoon student learning English: headphones, waving hand and an
 * open English book. Rendered inline as SVG so it stays crisp at any size and
 * needs no extra asset/dependency.
 */
export default function StudyMascot({ className, bubbleText = 'ABC', title }: StudyMascotProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 280 320"
      xmlns="http://www.w3.org/2000/svg"
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}

      <defs>
        <linearGradient id="mascot-hoodie" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#1d4ed8" />
        </linearGradient>
        <linearGradient id="mascot-skin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe4c9" />
          <stop offset="1" stopColor="#f7c8a4" />
        </linearGradient>
        <linearGradient id="mascot-book" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f97362" />
          <stop offset="1" stopColor="#df5247" />
        </linearGradient>
      </defs>

      {/* soft ground shadow */}
      <ellipse cx="140" cy="300" rx="66" ry="12" fill="#0e1b36" opacity="0.12" />

      {/* body / hoodie */}
      <path
        d="M95 208c3-26 21-42 45-42s42 16 45 42l6 46c1 12-7 20-19 20h-64c-12 0-20-8-19-20l6-46Z"
        fill="url(#mascot-hoodie)"
      />
      <path d="M112 172c7 14 18 21 28 21s21-7 28-21c-6 19-16 27-28 27s-22-8-28-27Z" fill="#1e40af" />
      <path d="M120 232c12 8 28 8 40 0l-3 18c-10 6-24 6-34 0l-3-18Z" fill="#1e40af" opacity="0.45" />

      {/* left arm — waving */}
      <path d="M104 198c-15-9-27-25-34-45" fill="none" stroke="#2563eb" strokeWidth="22" strokeLinecap="round" />
      <circle cx="66" cy="146" r="15" fill="url(#mascot-skin)" />
      <path d="M60 133c2-6 8-8 12-5" fill="none" stroke="#efb48c" strokeWidth="3" strokeLinecap="round" />

      {/* right arm */}
      <path d="M177 200c10 11 17 22 19 36" fill="none" stroke="#2563eb" strokeWidth="22" strokeLinecap="round" />

      {/* open English book */}
      <g transform="translate(170 216) rotate(7)">
        <rect width="82" height="58" rx="10" fill="url(#mascot-book)" />
        <rect x="7" y="7" width="34" height="44" rx="4" fill="#fff8e7" />
        <rect x="41" y="7" width="34" height="44" rx="4" fill="#fff8e7" />
        <rect x="13" y="17" width="22" height="3" rx="1.5" fill="#cbd5e1" />
        <rect x="13" y="25" width="18" height="3" rx="1.5" fill="#cbd5e1" />
        <rect x="13" y="33" width="22" height="3" rx="1.5" fill="#cbd5e1" />
        <rect x="47" y="17" width="22" height="3" rx="1.5" fill="#cbd5e1" />
        <rect x="47" y="25" width="18" height="3" rx="1.5" fill="#cbd5e1" />
        <rect x="47" y="33" width="22" height="3" rx="1.5" fill="#cbd5e1" />
      </g>

      {/* right hand holding the book */}
      <circle cx="196" cy="245" r="13" fill="url(#mascot-skin)" />

      {/* ears */}
      <circle cx="80" cy="126" r="12" fill="url(#mascot-skin)" />
      <circle cx="200" cy="126" r="12" fill="url(#mascot-skin)" />

      {/* head */}
      <circle cx="140" cy="122" r="64" fill="url(#mascot-skin)" />

      {/* hair */}
      <path
        d="M78 120c-2-42 24-68 62-68s64 26 62 68c-8-18-20-28-34-30-8-16-48-16-56 0-14 2-26 12-34 30Z"
        fill="#16294d"
      />
      <path d="M130 56c8-10 22-12 32-2-10-2-20 2-26 10-1-4-3-6-6-8Z" fill="#16294d" />

      {/* eyebrows */}
      <path d="M110 112c6-4 13-4 19 0" fill="none" stroke="#16294d" strokeWidth="4" strokeLinecap="round" />
      <path d="M151 112c6-4 13-4 19 0" fill="none" stroke="#16294d" strokeWidth="4" strokeLinecap="round" />

      {/* eyes */}
      <circle cx="116" cy="126" r="8" fill="#1e293b" />
      <circle cx="164" cy="126" r="8" fill="#1e293b" />
      <circle cx="118.5" cy="123" r="2.6" fill="#ffffff" />
      <circle cx="166.5" cy="123" r="2.6" fill="#ffffff" />

      {/* blush */}
      <ellipse cx="98" cy="143" rx="10" ry="6" fill="#ff9aa2" opacity="0.55" />
      <ellipse cx="182" cy="143" rx="10" ry="6" fill="#ff9aa2" opacity="0.55" />

      {/* smile */}
      <path d="M124 148c5 8 11 12 16 12s11-4 16-12" fill="none" stroke="#a1543a" strokeWidth="4.5" strokeLinecap="round" />

      {/* headphones */}
      <path d="M74 116c4-46 30-70 66-70s62 24 66 70" fill="none" stroke="#0e1b36" strokeWidth="10" strokeLinecap="round" />
      <rect x="58" y="102" width="28" height="46" rx="14" fill="#1d4ed8" />
      <rect x="66" y="111" width="12" height="28" rx="6" fill="#93c5fd" />
      <rect x="194" y="102" width="28" height="46" rx="14" fill="#1d4ed8" />
      <rect x="202" y="111" width="12" height="28" rx="6" fill="#93c5fd" />

      {/* speech bubble */}
      {bubbleText ? (
        <g>
          <path
            d="M200 26h52c7 0 12 5 12 12v26c0 7-5 12-12 12h-18l-14 12 4-12h-24c-7 0-12-5-12-12V38c0-7 5-12 12-12Z"
            fill="#ffffff"
            stroke="#dbeafe"
            strokeWidth="3"
          />
          <text
            x="232"
            y="60"
            textAnchor="middle"
            fontFamily="Arial, sans-serif"
            fontSize="20"
            fontWeight="700"
            fill="#1d4ed8"
          >
            {bubbleText}
          </text>
        </g>
      ) : null}

      {/* sparkles */}
      <path d="M44 74c2 8 4 10 12 12-8 2-10 4-12 12-2-8-4-10-12-12 8-2 10-4 12-12Z" fill="#fbbf24" />
      <path d="M238 188c1.5 6 3 7.5 9 9-6 1.5-7.5 3-9 9-1.5-6-3-7.5-9-9 6-1.5 7.5-3 9-9Z" fill="#93c5fd" />
    </svg>
  );
}
