import { useEffect, useId, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";

export type PipState = "idle" | "listening" | "working" | "done" | "error";
const WORDS = ["READING", "REAGENTS", "HANDOUT", "BENCH", "MISTAKES"];

function useReducedMotion() {
  const [r, setR] = useState(false);
  useEffect(() => setR(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  return r;
}

export function Pip({
  state = "idle",
  size = 96,
  tone = "ink",
  bubble,
  className,
}: {
  state?: PipState;
  size?: number;
  tone?: "ink" | "paper";
  bubble?: string | undefined;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const reduced = useReducedMotion();
  const [wi, setWi] = useState(0);
  const [doneWord, setDoneWord] = useState(false);

  useEffect(() => {
    if (state !== "working" || reduced) return;
    const t = setInterval(() => setWi((i) => (i + 1) % WORDS.length), 1200);
    return () => clearInterval(t);
  }, [state, reduced]);
  useEffect(() => {
    setDoneWord(false);
    if (state !== "done") return;
    const t = setTimeout(() => setDoneWord(true), 900);
    return () => clearTimeout(t);
  }, [state]);

  const fill = tone === "paper" ? "var(--paper)" : "var(--ink)";
  const eye = tone === "paper" ? "var(--signal)" : "var(--paper)";
  const prev = (wi + WORDS.length - 1) % WORDS.length;
  const textStyle: CSSProperties = { fontFamily: "Outfit, sans-serif", fontWeight: 700, stroke: fill, strokeWidth: 1.2, strokeLinejoin: "round" };

  return (
    <div className={cn("flex items-center gap-4", className)}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        role="img"
        aria-label={`Pip is ${state}`}
        className="shrink-0 overflow-visible"
      >
        <defs>
          <filter id={`goo-${id}`} x="-60%" y="-40%" width="220%" height="180%">
            <feGaussianBlur in="SourceGraphic" stdDeviation={state === "working" || state === "done" ? 1.4 : 6} />
            <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
          </filter>
        </defs>

        <g filter={`url(#goo-${id})`} fill={fill}>
          {(state === "idle" || state === "listening") && (
            <g className="pip-anim" style={{ animation: state === "idle" ? "pip-breathe 3.2s ease-in-out infinite" : "pip-lean 1.6s ease-in-out infinite" }}>
              <ellipse cx="60" cy="66" rx="30" ry="30" />
              <circle cx="60" cy="38" r="12" />
              <circle cx={state === "listening" ? 88 : 80} cy="70" r="8" className="pip-anim" style={{ animation: "pip-breathe 1.4s ease-in-out infinite" }} />
            </g>
          )}

          {state === "working" && (
            <>
              {reduced ? (
                <text x="60" y="68" textAnchor="middle" fontSize="22" style={textStyle}>{WORDS[wi]}</text>
              ) : (
                <>
                  <text key={`p${prev}-${wi}`} x="60" y="68" textAnchor="middle" fontSize="22" style={{ ...textStyle, animation: "pip-out 700ms ease forwards" }} className="pip-anim">
                    {WORDS[prev]}
                  </text>
                  <text key={`c${wi}`} x="60" y="68" textAnchor="middle" fontSize="22" style={{ ...textStyle, animation: "pip-in 700ms ease both" }} className="pip-anim">
                    {WORDS[wi]}
                  </text>
                </>
              )}
              {[0, 1, 2, 3].map((i) => (
                <g key={i} style={{ transformOrigin: "60px 60px", animation: reduced ? undefined : `pip-orbit ${3 + i * 0.9}s linear infinite ${i % 2 ? "reverse" : ""}` }}>
                  <circle cx={60 + 34 + i * 3} cy="60" r={5 + (i % 2) * 2} />
                </g>
              ))}
            </>
          )}

          {state === "done" && (
            <>
              {!doneWord ? (
                <path d="M34 62 L52 80 L88 40" fill="none" stroke={fill} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" className="pip-anim" style={{ animation: "pip-in 500ms ease both" }} />
              ) : (
                <text x="60" y="68" textAnchor="middle" fontSize="24" style={{ ...textStyle, animation: "pip-in 600ms ease both" }} className="pip-anim">READY</text>
              )}
              {[[-40, -30], [42, -34], [-46, 26], [44, 30], [0, -48]].map(([dx, dy], i) => (
                <circle key={i} cx="60" cy="60" r="7" className="pip-anim" style={{ ["--dx" as string]: `${dx}px`, ["--dy" as string]: `${dy}px`, animation: "pip-splash 900ms ease-out both" } as CSSProperties} />
              ))}
            </>
          )}

          {state === "error" && (
            <>
              <g className="pip-anim" style={{ animation: "pip-sag 900ms ease forwards" }}>
                <ellipse cx="60" cy="68" rx="30" ry="28" />
                <circle cx="60" cy="42" r="10" />
              </g>
              <circle cx="60" cy="94" r="6" className="pip-anim" style={{ animation: "pip-drip 1.4s ease-in 0.6s both" }} />
            </>
          )}
        </g>

        {(state === "idle" || state === "listening" || state === "error") && (
          <g fill={eye} style={{ transform: state === "listening" ? "translateX(6px)" : state === "error" ? "translateY(8px)" : undefined }}>
            <ellipse cx="51" cy="62" rx="3.2" ry={state === "error" ? 1.6 : 3.6} className="pip-anim" style={{ animation: "pip-blink 4s infinite" }} />
            <ellipse cx="69" cy="62" rx="3.2" ry={state === "error" ? 1.6 : 3.6} className="pip-anim" style={{ animation: "pip-blink 4s infinite" }} />
          </g>
        )}
        {state === "listening" && (
          <g fill="none" stroke={fill} strokeWidth="1.5">
            <circle cx="100" cy="64" r="8" className="pip-anim" style={{ animation: "pip-ripple 1.4s ease-out infinite" }} />
            <circle cx="100" cy="64" r="8" className="pip-anim" style={{ animation: "pip-ripple 1.4s ease-out 0.7s infinite" }} />
          </g>
        )}
      </svg>

      {bubble && (
        <div
          key={bubble}
          className={cn(
            "anim-fade-up relative max-w-[260px] rounded-2xl px-4 py-3 text-[15px] leading-snug",
            tone === "paper" ? "bg-paper/15 text-paper" : "border border-border bg-card text-foreground shadow-sm",
          )}
          aria-live="polite"
        >
          {bubble}
        </div>
      )}
    </div>
  );
}
