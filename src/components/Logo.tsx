/** Symbole et logotype reproduits d'après la charte (§ 4.2). */
export function Logo() {
  return (
    <div className="flex items-center gap-3">
      <svg viewBox="0 0 200 232" className="h-11 w-auto shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id="logo-hex" x1="0" y1="4" x2="0" y2="228" gradientUnits="userSpaceOnUse">
            <stop stopColor="#3B5CCD" />
            <stop offset=".25" stopColor="#6647C1" />
            <stop offset=".5" stopColor="#DA4EC6" />
            <stop offset=".75" stopColor="#FE6B8F" />
            <stop offset="1" stopColor="#FFBD62" />
          </linearGradient>
          <linearGradient id="logo-v" x1="0" y1="72" x2="0" y2="150" gradientUnits="userSpaceOnUse">
            <stop stopColor="#DA4EC6" />
            <stop offset=".5" stopColor="#6647C1" />
            <stop offset="1" stopColor="#3B5CCD" />
          </linearGradient>
          <linearGradient id="logo-l" x1="68" y1="0" x2="146" y2="0" gradientUnits="userSpaceOnUse">
            <stop stopColor="#3B5CCD" />
            <stop offset=".5" stopColor="#6647C1" />
            <stop offset="1" stopColor="#DA4EC6" />
          </linearGradient>
        </defs>
        <path d="M100 6 194 60v112l-94 54L6 172V60Z" fill="none" stroke="url(#logo-hex)" strokeWidth="9" strokeLinejoin="round" />
        <path d="M68 72v78" stroke="url(#logo-v)" strokeWidth="8" strokeLinecap="round" />
        <path d="M68 150h78" stroke="url(#logo-l)" strokeWidth="8" strokeLinecap="round" />
        <circle cx="68" cy="72" r="9" fill="#DA4EC6" />
        <circle cx="146" cy="150" r="9" fill="#FE6B8F" />
      </svg>
      <div className="font-titre">
        <p className="text-xl font-medium tracking-[0.14em] text-texte">LEONIDA</p>
        <p
          className="bg-clip-text text-[0.5625rem] leading-none font-light tracking-[0.2em] whitespace-nowrap text-transparent"
          style={{ backgroundImage: "var(--degrade)" }}
        >
          PEOPLE PLATFORM
        </p>
      </div>
    </div>
  );
}
