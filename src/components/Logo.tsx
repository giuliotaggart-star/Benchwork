import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/utils";

type Tone = "ink" | "paper";

export function Goggles({ tone = "ink", className }: { tone?: Tone; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 132 64"
      className={cn(tone === "paper" ? "text-paper" : "text-ink", className)}
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <defs>
        <filter id={`wob-${id}`} x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="2.6" />
        </filter>
      </defs>
      <g filter={`url(#wob-${id})`} transform="rotate(-6 66 32)">
        {/* strap stubs */}
        <path d="M6 30 C2 31 2 36 5 38" strokeWidth="2.4" />
        <path d="M126 26 C130 27 131 32 128 34" strokeWidth="2.4" />
        {/* wraparound frame */}
        <path
          d="M8 24 C16 12 42 9 66 12 C90 9 116 11 124 22 C128 30 124 44 112 48 C100 52 86 50 76 42 C71 38 61 38 56 42 C46 50 30 53 18 48 C8 44 4 33 8 24 Z"
          strokeWidth="3.2"
        />
        {/* inner lens edge */}
        <path d="M14 26 C22 17 44 15 64 18 C86 15 110 16 118 25" strokeWidth="1.3" opacity="0.8" />
        {/* nose bridge */}
        <path d="M58 41 C62 35 68 35 73 41" strokeWidth="2" />
        {/* vents */}
        <path d="M30 14 l1.5 3 M38 12.5 l1.2 3 M96 12.5 l-1.2 3 M104 14 l-1.5 3" strokeWidth="1.4" />
        {/* glare hatch */}
        <path d="M22 40 L32 26 M27 42 L37 28 M33 43 L40 33" strokeWidth="1.1" opacity="0.75" />
        <path d="M88 40 L97 27 M93 42 L101 30" strokeWidth="1.1" opacity="0.75" />
      </g>
    </svg>
  );
}

/** Wordmark "Benchwork" + goggles. `form` makes it condense out of ink blobs on mount. */
export function Logo({
  size = 22,
  tone = "ink",
  form = false,
  className,
}: {
  size?: number | string;
  tone?: Tone;
  form?: boolean;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const [forming, setForming] = useState(form);
  useEffect(() => {
    if (!form) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setForming(false); return; }
    const t = setTimeout(() => setForming(false), 1300);
    return () => clearTimeout(t);
  }, [form]);

  return (
    <span
      className={cn("inline-flex items-center gap-4 font-display font-bold leading-none", tone === "paper" ? "text-paper" : "text-ink", className)}
      style={{ fontSize: size }}
    >
      {form && (
        <svg width="0" height="0" className="absolute" aria-hidden="true">
          <filter id={`goo-${id}`}>
            <feGaussianBlur in="SourceGraphic" stdDeviation="6">
              <animate attributeName="stdDeviation" values="22;14;6;0.01" keyTimes="0;0.35;0.7;1" dur="1.2s" fill="freeze" />
            </feGaussianBlur>
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
          </filter>
        </svg>
      )}
      <span
        style={{ filter: forming ? `url(#goo-${id})` : undefined, letterSpacing: "-0.03em" }}
        className="whitespace-nowrap"
      >
        Benchwork
      </span>
      <Goggles tone={tone} className="h-[1.05em] w-auto shrink-0" />
    </span>
  );
}

export function Waves() {
  return (
    <div className="waves" aria-hidden="true">
      <span className="w1" />
      <span className="w2" />
      <span className="w3" />
    </div>
  );
}
