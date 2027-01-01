import type { LogoProps } from "@/types/logo";

export function Logo({ className }: LogoProps) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 32 32"
    >
      <rect fill="#ffd23f" height="32" rx="8" width="32" />
      <path
        d="M20.5 11.5v7a5.75 5.75 0 0 1-11.5 0v-3.25l3.5 2.75"
        stroke="#14171d"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.75"
      />
      <circle cx="20.5" cy="8.5" r="2.5" stroke="#14171d" strokeWidth="2.5" />
    </svg>
  );
}
