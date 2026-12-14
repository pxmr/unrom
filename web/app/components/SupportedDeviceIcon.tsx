import type { SVGProps } from "react";

/**
 * A phone with a check inside: a device whose project documents support. Drawn
 * on lucide's 24-unit grid at stroke 2 with round caps, so it sits beside the
 * lucide glyphs in the header and the mobile sheet at the same weight.
 */
export function SupportedDeviceIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="6" y="2" width="12" height="20" rx="2.5" />
      <path d="m9.25 12.1 1.9 1.9 3.5-4" />
    </svg>
  );
}
