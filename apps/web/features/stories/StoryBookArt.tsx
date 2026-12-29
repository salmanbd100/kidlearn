/** An open storybook. Decorative: the card's words are beside it. */
export function StoryBookArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 104"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 18H156V100H4Z" className="fill-secondary" />
      <path
        d="M80 20Q48 0 14 10V90Q48 80 80 96Q112 80 146 90V10Q112 0 80 20Z"
        className="fill-card"
      />
      <path d="M80 20V96M96 38Q113 30 130 32M96 54Q113 46 130 48M96 70Q107 64 118 64" />
      <path
        d="M46 28L52 41L66 43L56 53L58 67L46 60L34 67L36 53L26 43L40 41Z"
        className="fill-accent"
      />
    </svg>
  );
}
