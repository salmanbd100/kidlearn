/** The sky and hills behind the top of home. Brand hues are the game-art exception (design.md §2.2); high contrast drops them. */
export function HomeScenery() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 -z-10 overflow-hidden bg-sky/30 in-[.high-contrast]:hidden"
    >
      <svg
        viewBox="0 0 1200 120"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-2/5 w-full"
        aria-hidden="true"
        focusable="false"
      >
        <path d="M0 60Q220 0 520 48T1200 22V120H0Z" className="fill-mint/35" />
        <path d="M0 96Q320 44 700 86T1200 74V120H0Z" className="fill-mint/45" />
      </svg>
      <svg
        viewBox="0 0 220 90"
        className="absolute top-20 right-[38%] hidden w-44 lg:block short:hidden"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx={160} cy={42} r={30} className="fill-sunshine" />
        <path
          d="M30 78a20 20 0 0 1 4-39 32 32 0 0 1 60-4 24 24 0 0 1 30 43Z"
          className="fill-card"
        />
      </svg>
    </div>
  );
}
