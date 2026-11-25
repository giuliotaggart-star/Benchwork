import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ArrowRight, BookOpen, Check, Download, Home, Lightbulb, LogOut, RotateCcw, Sparkles, X } from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/Logo";
import { Lab3D, type LabAnim } from "@/components/Lab3D";
import { Gel, gelRange } from "@/components/Gel";
import { Outcome } from "@/components/Outcome";
import { ProtocolDoc } from "@/components/ProtocolDoc";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { getScenario } from "@/data/pcr";
import { badgeFor, finalResult, isGel, loadScenarios, scoreFor, setBest, type Recorded, type Scenario } from "@/lib/scenario";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/play/$id")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "On the bench · Benchwork" },
      { name: "description", content: "Work through your lab protocol step by step on a first-person 3D bench. Mistakes are allowed." },
      { property: "og:title", content: "On the bench · Benchwork" },
      { property: "og:description", content: "Practise your lab protocol on a 3D bench, mistakes included." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PlayPage,
});

function PlayPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [s, setS] = useState<Scenario | null>(null);
  const [run, setRun] = useState(0);
  useEffect(() => {
    const found = getScenario(id, loadScenarios());
    if (!found) navigate({ to: "/", replace: true }); else setS(found);
  }, [id, navigate]);
  if (!s) return <div className="h-screen bg-ink" />;
  return <Game key={run} s={s} onRestart={() => setRun((r) => r + 1)} />;
}

function Game({ s, onRestart }: { s: Scenario; onRestart: () => void }) {
  const [i, setI] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [value, setValue] = useState<number>(s.steps[0]?.input?.start ?? 0);
  const [committed, setCommitted] = useState(false);
  const [anim, setAnim] = useState<LabAnim | null>(null);
  const [animDone, setAnimDone] = useState(false);
  const [mistakes, setMistakes] = useState<Recorded[]>([]);
  const [hints, setHints] = useState(0);
  const [hintShown, setHintShown] = useState(false);
  const [finished, setFinished] = useState(false);
  const gelSteps = useRef(0);
  const key = useRef(0);
  const step = s.steps[i]!;

  const commit = useCallback((optIndex: number | null, val?: number) => {
    if (committed) return;
    setCommitted(true);
    let correct = true, sourceId: string | undefined, fresh = false, display: string | undefined;
    if (step.options && optIndex !== null) {
      const o = step.options[optIndex]!;
      correct = o.correct;
      sourceId = o.reagentId ?? step.reagentId;
      if (o.reagentId === undefined && !o.correct && step.action === "pipette") sourceId = undefined;
      fresh = /fresh/i.test(o.label);
      if (!o.correct && o.mistake) setMistakes((m) => [...m, { stepIndex: i, mistake: o.mistake! }]);
    } else if (step.input && val !== undefined) {
      const inp = step.input;
      display = `${val} ${inp.unit.replace("cycles", "CYC")}`.toUpperCase();
      if (val < inp.correctMin && inp.low) { correct = false; setMistakes((m) => [...m, { stepIndex: i, mistake: inp.low! }]); }
      if (val > inp.correctMax && inp.high) { correct = false; setMistakes((m) => [...m, { stepIndex: i, mistake: inp.high! }]); }
    }
    const gelPhase = step.action === "gel" ? (gelSteps.current++ === 0 ? "load" : "run") : "load";
    setAnim({
      key: ++key.current, action: step.action, correct, sourceId, fresh, display,
      target: step.target, gelPhase,
      cycling: !!step.input && /cycle/i.test(step.input.unit + step.input.label),
    });
  }, [committed, step, i]);

  const next = useCallback(() => {
    if (!animDone) return;
    if (i + 1 >= s.steps.length) { setFinished(true); return; }
    const ns = s.steps[i + 1]!;
    setI(i + 1); setChoice(null); setCommitted(false); setAnim(null); setAnimDone(false); setHintShown(false);
    setValue(ns.input?.start ?? 0);
  }, [animDone, i, s.steps]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (e.key === "Enter" && !finished) next(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [next, finished]);

  const majors = mistakes.filter((m) => m.mistake.severity === "major").length;
  const minors = mistakes.length - majors;
  const score = scoreFor(majors, minors, hints);
  useEffect(() => { if (finished) setBest(s.id, score); }, [finished, s.id, score]);

  const hintText = step.options
    ? `Think about it: "${step.options.find((o) => o.correct)?.label}" is what the protocol asks for.`
    : step.input ? `Aim for ${step.input.correctMin}–${step.input.correctMax} ${step.input.unit}.` : "";

  if (finished) return <ResultScreen s={s} mistakes={mistakes} score={score} onRestart={onRestart} />;

  return (
    <div className="grid h-screen grid-rows-[64px_1fr_auto] overflow-hidden bg-ink lg:grid-rows-[64px_1fr_208px]">
      {/* top bar */}
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-6 bg-ink px-4 text-paper md:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link to="/" aria-label="Benchwork home"><Logo size={18} tone="paper" /></Link>
          <span className="hidden truncate font-medium text-paper/80 xl:inline">{s.title}</span>
          {s.builtBy === "pip" && <span className="label-mono hidden items-center gap-1 rounded-full border border-paper/30 px-2 py-0.5 text-[10px] lg:inline-flex"><Sparkles className="size-3" /> Built by Pip</span>}
        </div>
        <div className="mx-auto flex w-full max-w-md flex-col gap-1.5">
          <div className="flex justify-between gap-2">
            <span className="label-mono text-paper/90">Step {i + 1} / {s.steps.length}</span>
            <span className="label-mono text-paper/60">{step.stage}</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-paper/15">
            <div className="h-full rounded-full bg-signal transition-all duration-500" style={{ width: `${((i + (animDone ? 1 : 0)) / s.steps.length) * 100}%` }} />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Sheet>
            <SheetTrigger asChild><Button variant="ghost" className="text-paper hover:bg-paper/10 hover:text-paper"><BookOpen /> <span className="hidden sm:inline">Protocol</span></Button></SheetTrigger>
            <SheetContent side="right" className="w-full overflow-y-auto p-0 sm:max-w-[520px]">
              <SheetHeader className="sr-only"><SheetTitle>Protocol</SheetTitle></SheetHeader>
              <ProtocolDoc scenario={s} compact />
            </SheetContent>
          </Sheet>
          <Button asChild variant="ghost" className="text-paper hover:bg-paper/10 hover:text-paper"><Link to="/"><LogOut /> <span className="hidden sm:inline">Exit</span></Link></Button>
        </div>
      </header>

      {/* scene */}
      <div className="min-h-[300px]">
        <Lab3D scenario={s} action={step.action} anim={anim} onDone={() => setAnimDone(true)} />
      </div>

      {/* control panel */}
      <section className="grid grid-cols-1 items-center gap-4 border-t border-border bg-background px-4 py-4 md:px-8 lg:grid-cols-[1fr_1.4fr_auto] lg:gap-8 lg:py-0">
        <div>
          <p className="label-mono text-foreground/60">{step.stage}</p>
          <h1 className="mt-1 font-display text-[clamp(18px,1.8vw,22px)] font-semibold leading-snug">{step.instruction}</h1>
          {hintShown && <p className="mt-1 text-sm text-foreground/70">{hintText}</p>}
        </div>

        <div>
          {step.options ? (
            <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${step.options.length}, minmax(0, 1fr))` }}>
              {step.options.map((o, k) => (
                <button
                  key={k}
                  type="button"
                  disabled={committed}
                  onClick={() => { setChoice(k); commit(k); }}
                  className={cn(
                    "flex min-h-[88px] items-center gap-3 rounded-[20px] border-2 bg-card px-4 py-3 text-left transition-all duration-200 ease-out",
                    choice === k ? "border-ink shadow-md" : "border-border hover:-translate-y-0.5 hover:border-ink/40",
                    committed && choice !== k && "opacity-35",
                  )}
                >
                  <span className="text-[28px] leading-none" aria-hidden="true">{o.icon}</span>
                  <span className="text-base font-medium leading-snug">{o.label}</span>
                </button>
              ))}
            </div>
          ) : step.input ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between">
                <span className="label-mono text-foreground/70">{step.input.label}</span>
                <span className="text-xs text-foreground/50">{step.input.min}–{step.input.max} {step.input.unit}</span>
              </div>
              <div className="flex items-center gap-4">
                <Slider className="flex-1" min={step.input.min} max={step.input.max} step={1} value={[value]} disabled={committed} onValueChange={(v) => setValue(v[0] ?? value)} />
                <div className="flex items-center gap-1 rounded-xl border border-input bg-card px-3">
                  <input
                    type="number"
                    aria-label={step.input.label}
                    className="h-12 w-16 bg-transparent text-right font-display text-lg font-semibold outline-none"
                    value={value}
                    min={step.input.min}
                    max={step.input.max}
                    disabled={committed}
                    onChange={(e) => { const n = Number(e.target.value); if (!Number.isNaN(n)) setValue(Math.min(step.input!.max, Math.max(step.input!.min, n))); }}
                  />
                  <span className="text-sm text-foreground/60">{step.input.unit}</span>
                </div>
                <Button variant="ink" disabled={committed} onClick={() => commit(null, value)}><Check /> Set</Button>
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex flex-col items-end gap-2">
          <button
            type="button"
            disabled={hintShown || committed}
            onClick={() => { setHintShown(true); setHints((h) => h + 1); }}
            className="inline-flex items-center gap-1 text-sm text-foreground/70 hover:text-foreground disabled:opacity-35"
          >
            <Lightbulb className="size-4" /> Hint (−5)
          </button>
          <Button onClick={next} disabled={!animDone} className="min-h-16 min-w-[180px] text-base">
            {committed && !animDone ? "Working…" : "Next"} <ArrowRight />
          </Button>
        </div>
      </section>
    </div>
  );
}

function ResultScreen({ s, mistakes, score, onRestart }: { s: Scenario; mistakes: Recorded[]; score: number; onRestart: () => void }) {
  const result = finalResult(s, mistakes);
  const range = useMemo(() => gelRange(s), [s]);
  const [report, setReport] = useState<number | null>(null);
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  async function download() {
    const W = 1200, H = 900;
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#1C2035"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#F4E7E2";
    ctx.font = "700 40px Outfit, sans-serif"; ctx.fillText(s.title, 60, 90);
    ctx.font = "400 22px Inter, sans-serif"; ctx.fillStyle = "rgba(244,231,226,0.7)";
    ctx.fillText(`Benchwork · ${date}`, 60, 130);
    ctx.fillStyle = "#E66A4E"; ctx.font = "700 40px Outfit, sans-serif";
    ctx.textAlign = "right"; ctx.fillText(`${score} / 100`, W - 60, 90); ctx.textAlign = "left";
    if (isGel(result)) {
      const svg = renderToStaticMarkup(<Gel result={result} range={range} animate={false} />);
      const img = new Image();
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = rej; img.src = url; });
      const gw = 900, gh = gw * (img.height / img.width || 0.78);
      ctx.drawImage(img, (W - gw) / 2, 170, gw, Math.min(gh, H - 200));
      URL.revokeObjectURL(url);
    } else {
      ctx.textAlign = "center";
      ctx.font = "160px serif"; ctx.fillText(result.icon, W / 2, 420);
      ctx.fillStyle = "#F4E7E2"; ctx.font = "600 44px Outfit, sans-serif"; ctx.fillText(result.title, W / 2, 530);
      ctx.font = "400 24px Inter, sans-serif"; ctx.fillStyle = "rgba(244,231,226,0.75)"; ctx.fillText(result.description.slice(0, 90), W / 2, 590);
    }
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `benchwork-${s.id}-result.png`;
    a.click();
    toast.success("Result image downloaded");
  }

  const reportOpts = [
    { label: "The result I actually got, with my explanation", ok: true },
    { label: "The result the protocol says I should get", ok: false },
    { label: "Another group's result", ok: false },
  ];

  return (
    <div className="min-h-screen bg-background lg:h-screen lg:overflow-hidden">
      <div className="grid h-full gap-12 p-4 md:p-10 lg:grid-cols-[58fr_42fr]">
        <section className="flex min-h-0 flex-col gap-4">
          <div className="flex items-center justify-between"><Logo size={20} /><p className="label-mono text-foreground/60">Your result</p></div>
          <div className="flex min-h-0 flex-1 items-center justify-center rounded-[20px] bg-ink p-6">
            {isGel(result) ? <Gel result={result} range={range} className="max-h-full w-full max-w-[640px]" /> : <Outcome result={result} />}
          </div>
          <p className="text-sm text-foreground/70"><b className="font-semibold text-foreground">{s.title}</b> · {date}</p>
        </section>

        <section className="flex min-h-0 flex-col gap-5 lg:overflow-y-auto lg:pr-2">
          <div className="flex items-end gap-4">
            <span className="font-display text-[88px] font-bold leading-none">{score}</span>
            <span className="label-mono mb-3 rounded-full bg-signal px-3 py-1 text-primary-foreground">{badgeFor(score)}</span>
          </div>

          {mistakes.length === 0 ? (
            <div className="rounded-[20px] border border-border bg-card p-5">
              <p className="flex items-center gap-2 font-display text-xl font-semibold"><Check className="size-5 text-signal" /> Clean run!</p>
              <p className="mt-1 text-foreground/70">Every step matched the protocol. You're ready for the real bench.</p>
            </div>
          ) : (
            mistakes.map((m, k) => (
              <article key={k} className="rounded-[20px] border border-border bg-card p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="label-mono text-foreground/60">Step {m.stepIndex + 1} · {s.steps[m.stepIndex]?.stage}</p>
                  <span className={cn("label-mono rounded-full px-2 py-0.5 text-[10px]", m.mistake.severity === "major" ? "bg-signal text-primary-foreground" : "border border-ink/20")}>{m.mistake.severity}</span>
                </div>
                <dl className="mt-3 grid gap-2 text-[15px]">
                  <div><dt className="font-semibold">What you did</dt><dd className="text-foreground/75">{m.mistake.whatHappened}</dd></div>
                  <div><dt className="font-semibold">Why it matters</dt><dd className="text-foreground/75">{m.mistake.why}</dd></div>
                  <div><dt className="font-semibold">Next time</dt><dd className="text-foreground/75">{m.mistake.nextTime}</dd></div>
                </dl>
              </article>
            ))
          )}

          <div className="rounded-[20px] border border-border bg-card p-5">
            <h2 className="text-xl font-semibold">What goes in your lab report?</h2>
            <div className="mt-3 flex flex-col gap-2">
              {reportOpts.map((o, k) => (
                <button key={k} type="button" onClick={() => setReport(k)}
                  className={cn("flex min-h-12 items-center gap-3 rounded-xl border px-4 py-2 text-left transition-all duration-200",
                    report === k ? (o.ok ? "border-ink bg-ink/5" : "border-signal bg-signal/10") : "border-border hover:border-ink/40")}>
                  {report === k ? (o.ok ? <Check className="size-4 shrink-0" /> : <X className="size-4 shrink-0 text-signal" />) : <span className="size-4 shrink-0 rounded-full border border-ink/30" />}
                  {o.label}
                </button>
              ))}
            </div>
            {report !== null && (
              <p className="anim-fade-up mt-3 font-medium">
                {reportOpts[report]!.ok ? "Exactly. A failed run is still data." : "That's fabrication. Report what you got and explain it."}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-3 pb-4">
            <Button onClick={download}><Download /> Download result image</Button>
            <Button variant="outline" onClick={onRestart}><RotateCcw /> Try again</Button>
            <Button asChild variant="ghost"><Link to="/"><Home /> Home</Link></Button>
          </div>
        </section>
      </div>
    </div>
  );
}
