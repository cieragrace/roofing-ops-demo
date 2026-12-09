"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

/** Short enough to fit on one line at 390px. */
const MESSAGES = [
  "Demo site · All data is fictional",
  "A partial version of an app built for a roofing company",
  "Real company data stays private, so this uses sample data",
  "Click anything · Refresh anytime to reset the demo",
];

const INTERVAL_MS = 5000;

/**
 * Thin, one-line banner that rotates through short notes. The server renders the first
 * message and rotation starts after mount, so there is no hydration mismatch. The rotating
 * text is hidden from assistive tech; one static sentence carries the meaning.
 */
export function DemoBanner() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setIndex((i) => (i + 1) % MESSAGES.length), INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [paused]);

  return (
    <div
      className="relative h-7 overflow-hidden bg-wine px-4 text-blush"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <p className="sr-only">Demo site with fictional sample data; a partial version of an app built for a roofing company.</p>
      <div aria-hidden="true" className="relative mx-auto h-full max-w-7xl">
        {MESSAGES.map((text, i) => (
          <span
            key={text}
            className={cn(
              "absolute inset-0 flex items-center justify-center truncate whitespace-nowrap text-[0.7rem] font-medium leading-none tracking-wide transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none sm:text-xs",
              i === index ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0 motion-reduce:translate-y-0",
            )}
          >
            <span className="truncate">{text}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
