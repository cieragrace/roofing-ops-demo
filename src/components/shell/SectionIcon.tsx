import type { SectionIcon as IconName } from "@/lib/sections";

// Simple line icons, one per section. Stroke inherits `currentColor`.
const PATHS: Record<IconName, string[]> = {
  estimating: ["M6 3h12v18H6z", "M9 7h6", "M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"],
  orders: ["M5 4h3l2 3h9v11H5z", "M9 12h7M9 15h4", "M3 20h18"],
  ap: ["M3 7h18v11H3z", "M3 11h18", "M7 15h4"],
  contractors: ["M4 20v-1a5 5 0 0 1 10 0v1", "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z", "M16 11a3 3 0 0 0 0-6", "M17 14.5a4.5 4.5 0 0 1 3 4.5v1"],
  materials: ["M3 8l9-5 9 5-9 5-9-5z", "M3 8v8l9 5 9-5V8", "M12 13v8"],
  production: ["M3 20h18", "M4 20v-7l5-4 5 4v7", "M14 20V9l6-4v15", "M8 20v-4h2v4"],
  gm: ["M4 20V10", "M10 20V4", "M16 20v-7", "M22 20H2"],
  licensing: ["M7 3h8l4 4v14H7z", "M15 3v4h4", "M10 12h6M10 16h6"],
  reports: ["M4 4v16h16", "M8 15l3-4 3 2 4-6"],
  users: ["M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z", "M9.5 12l2 2 3.5-4"],
};

export function SectionIcon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {PATHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
