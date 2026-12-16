import { useId } from "preact/hooks";

/**
 * The Tachikoma mark: a small walker pod with one lens, on the brand
 * gradient. Drawn from theme tokens so it follows light and dark mode; the
 * favicon in index.html is the same drawing with fixed colours.
 */
export function BrandMark({ size = 28 }: { size?: number }) {
  const gradient = `brand-gradient-${useId()}`;
  return (
    <svg class="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" style="stop-color: var(--brand)" />
          <stop offset="1" style="stop-color: color-mix(in oklch, var(--brand) 45%, var(--violet))" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill={`url(#${gradient})`} />
      <g fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M10.5 17.5 7 20l.5 3.5M14.5 19l-1 4.5M19 19l1 4.5M22.5 17l3 3-.5 3.5" />
      </g>
      <g fill="#fff">
        <circle cx="7.5" cy="24.6" r="1.5" />
        <circle cx="13.5" cy="24.6" r="1.5" />
        <circle cx="20" cy="24.6" r="1.5" />
        <circle cx="25" cy="24.6" r="1.5" />
        <circle cx="10" cy="11.5" r="4.6" />
        <path d="M12 7.6C16 5.6 24.5 6.6 25.5 12.5 26.2 16.8 22.5 19.6 17 19.6 12.5 19.6 10.2 17.6 10.2 14Z" />
      </g>
      <circle cx="20.6" cy="12.6" r="3.1" fill={`url(#${gradient})`} />
      <circle cx="21.5" cy="11.7" r="1" fill="#fff" />
    </svg>
  );
}
