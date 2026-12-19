import { useId } from "react";

/** The mark from the approved redesign mockup: a dark square with the S drawn in the site's gradient. */
export function LogoMark() {
  const id = `rd-logo-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--g1)" />
          <stop offset=".55" stopColor="var(--g2)" />
          <stop offset="1" stopColor="var(--g3)" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="#030712" />
      <path d="M9 20.5c1.6 1.4 3.9 2.1 6.4 2.1 3.6 0 6.1-1.6 6.1-4.3 0-5.6-11.4-3.3-11.4-8.6 0-2.4 2.3-4.2 5.8-4.2 2.2 0 4.2.6 5.6 1.7" fill="none" stroke={`url(#${id})`} strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}
