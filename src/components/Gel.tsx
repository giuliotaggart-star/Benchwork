import { forwardRef, useId } from "react";
import type { GelResult, Mistake, Result, Scenario } from "@/lib/scenario";
import { isGel } from "@/lib/scenario";

/** Largest/smallest band size across every result in a scenario (fallback 100–1000 bp). */
export function gelRange(s: Scenario): [number, number] {
  const results: Result[] = [s.idealResult];
  const push = (m?: Mistake) => m?.result && results.push(m.result);
  s.steps.forEach((st) => { st.options?.forEach((o) => push(o.mistake)); push(st.input?.low); push(st.input?.high); });
  const bands = results.filter(isGel).flatMap((r) => r.lanes.flatMap((l) => l.bands)).filter((b) => b > 0);
  if (!bands.length) return [100, 1000];
  const min = Math.min(...bands), max = Math.max(...bands);
  return min === max ? [min / 2, max * 2] : [min, max];
}

const W = 520, H = 400, TOP = 56, BOT = 360, AXIS = 64;

export const Gel = forwardRef<SVGSVGElement, { result: GelResult; range: [number, number]; animate?: boolean; className?: string }>(
  function Gel({ result, range, animate = true, className }, ref) {
    const id = useId().replace(/:/g, "");
    const [lo, hi] = range;
    const lmin = Math.log10(lo), lmax = Math.log10(hi), span = lmax - lmin || 1;
    const pad = (BOT - TOP) * 0.1;
    const y = (bp: number) => TOP + pad + ((lmax - Math.log10(bp)) / span) * (BOT - TOP - 2 * pad);
    const ladder = result.lanes.find((l) => l.label.toLowerCase() === "ladder");
    const n = result.lanes.length;
    const laneW = (W - AXIS - 24) / Math.max(n, 1);

    return (
      <svg ref={ref} viewBox={`0 0 ${W} ${H + (result.note ? 34 : 0)}`} className={className} xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Gel image">
        <defs>
          <filter id={`glow-${id}`} x="-50%" y="-200%" width="200%" height="500%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <linearGradient id={`smear-${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#E6FBFF" stopOpacity="0.15" />
            <stop offset="0.5" stopColor="#BDF4FF" stopOpacity="0.55" />
            <stop offset="1" stopColor="#E6FBFF" stopOpacity="0.1" />
          </linearGradient>
          {animate && <style>{`.band-${id}{animation:bandin-${id} 1.5s ease both}@keyframes bandin-${id}{from{opacity:0}to{opacity:1}}`}</style>}
        </defs>
        <rect width={W} height={H + (result.note ? 34 : 0)} rx="16" fill="#0B1020" />
        {/* axis */}
        <text x="14" y="34" fill="#8C93B0" fontSize="11" fontFamily="JetBrains Mono, monospace">bp</text>
        {ladder ? (
          ladder.bands.map((b) => (
            <text key={b} x={AXIS - 10} y={y(b) + 4} textAnchor="end" fill="#8C93B0" fontSize="11" fontFamily="JetBrains Mono, monospace">{b}</text>
          ))
        ) : (
          <text x="14" y={(TOP + BOT) / 2} fill="#8C93B0" fontSize="11" fontFamily="JetBrains Mono, monospace">Size: ?</text>
        )}
        {result.lanes.map((lane, i) => {
          const cx = AXIS + 12 + laneW * i + laneW / 2;
          const bw = Math.min(laneW * 0.6, 72);
          return (
            <g key={i}>
              <text x={cx} y="30" textAnchor="middle" fill="#E6E9F5" fontSize="12" fontFamily="Inter, sans-serif">{lane.label}</text>
              <rect x={cx - bw / 2} y={TOP - 8} width={bw} height="8" rx="2" fill="#1E2640" />
              {lane.smear && lane.bands.length > 0 && (
                <rect className={animate ? `band-${id}` : undefined} x={cx - bw / 2} y={y(Math.max(...lane.bands)) - 6} width={bw} height={y(Math.min(...lane.bands)) - y(Math.max(...lane.bands)) + 12} rx="6" fill={`url(#smear-${id})`} filter={`url(#glow-${id})`} />
              )}
              {lane.bands.map((b, j) => (
                <rect key={j} className={animate ? `band-${id}` : undefined} x={cx - bw / 2} y={y(b) - 3.5} width={bw} height="7" rx="3.5" fill="#E6FBFF" opacity={lane.smear ? 0.7 : 0.95} filter={`url(#glow-${id})`} />
              ))}
            </g>
          );
        })}
        {result.note && (
          <text x={W / 2} y={H + 16} textAnchor="middle" fill="#E66A4E" fontSize="14" fontFamily="Inter, sans-serif">{result.note}</text>
        )}
      </svg>
    );
  },
);
