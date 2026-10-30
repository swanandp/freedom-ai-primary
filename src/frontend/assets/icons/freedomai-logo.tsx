import { SVGProps } from "react";

/**
 * Minimal FreedomAI logo mark (F + dot). Use currentColor to inherit text color.
 */
const FreedomAILogo = (props: SVGProps<SVGSVGElement>) => (
  <svg
    width="32"
    height="32"
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden
    {...props}
  >
    <path
      d="M8 6h12v2.5h-7v5h5v2.5h-5v8H8V6z"
      fill="currentColor"
    />
    <circle cx="22" cy="14" r="2" fill="currentColor" />
  </svg>
);

export { FreedomAILogo };
