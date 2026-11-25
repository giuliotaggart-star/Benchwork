import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { AlertTriangle, ArrowLeft, ArrowRight, BookOpen, Check, FileText, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Logo, Waves } from "@/components/Logo";
import { Pip, type PipState } from "@/components/Pip";
import { Button } from "@/components/ui/button";
import { PCR, PCR_TEXT } from "@/data/pcr";
import { generateSimulation } from "@/lib/generate.functions";
import { buildLog, countMistakes, parseScenario, saveScenario, type Scenario } from "@/lib/scenario";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/create")({
  validateSearch: z.object({ example: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Create a simulation · Benchwork" },
      { name: "description", content: "Give Pip your lab protocol and watch it build a hands-on 3D bench simulation with realistic mistakes." },
      { property: "og:title", content: "Create a simulation · Benchwork" },
      { property: "og:description", content: "Give Pip your lab protocol and watch it build your bench." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Create,
});

const STAGES = [
  ["READ", "Finding every step and value"],
  ["REAGENTS", "Putting each tube on your bench"],
  ["HANDOUT", "Writing a formal practical handout"],
  ["BENCH", "Building your 3D workspace"],
  ["MISTAKES", "Planting the errors real students make"],
] as const;
const BUBBLES = ["Reading your protocol…", "Finding the reagents…", "Writing your handout…", "Building your bench…", "Planting realistic mistakes…"];

type Phase = "idle" | "running" | "done" | "error";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function Create() {
  const { example } = Route.useSearch();
  const generate = useServerFn(generateSimulation);
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [isExample, setIsExample] = useState(false);
  const [showDoc, setShowDoc] = useState(false);
  const [stage, setStage] = useState(-1);
  const [log, setLog] = useState<string[]>([]);
  const [result, setResult] = useState<Scenario | null>(null);
  const runId = useRef(0);
  const logRef = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }); }, [log]);
  useEffect(() => {
    if (example === "pcr" && !started.current) { started.current = true; runExample(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [example]);

  async function typeLog(lines: string[], id: number) {
    for (const l of lines) {
      if (runId.current !== id) return;
      setLog((x) => [...x, l]);
      await sleep(260);
    }
  }

  async function runExample() {
    const id = ++runId.current;
    setIsExample(true); setShowDoc(true); setResult(null); setLog([]); setStage(-1);
    setText(""); setPhase("running");
    // fill textarea progressively
    const words = PCR_TEXT.split(" ");
    for (let i = 0; i < words.length; i += 12) {
      if (runId.current !== id) return;
      setText(words.slice(0, i + 12).join(" "));
      await sleep(40);
    }
    for (let s = 0; s < STAGES.length; s++) {
      if (runId.current !== id) return;
      setStage(s);
      await sleep(2500);
    }
    setStage(STAGES.length);
    await typeLog(buildLog(PCR, words.length), id);
    if (runId.current !== id) return;
    setResult(PCR); setPhase("done");
  }

  async function runLive() {
    const id = ++runId.current;
    const protocol = text.trim();
    setIsExample(false); setShowDoc(false); setResult(null); setLog([]); setStage(0); setPhase("running");
    let finished = false;
    (async () => {
      for (let s = 1; s < STAGES.length; s++) {
        await sleep(5000);
        if (finished || runId.current !== id) return;
        setStage(s);
      }
    })();
    try {
      const res = await Promise.race([
        generate({ data: { protocol, example: PCR } }),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 60000)),
      ]);
      finished = true;
      if (runId.current !== id) return;
      const scenario = parseScenario(res.text);
      saveScenario(scenario);
      setStage(STAGES.length);
      await typeLog(buildLog(scenario, protocol.split(/\s+/).length), id);
      setResult(scenario); setPhase("done");
      toast.success("Simulation built");
    } catch (e) {
      finished = true;
      if (runId.current !== id) return;
      console.error(e);
      setLog((x) => [...x, "› build failed"]);
      setPhase("error");
    }
  }

  const pipState: PipState = phase === "running" ? "working" : phase === "done" ? "done" : phase === "error" ? "error" : text.trim() ? "listening" : "idle";
  const bubble =
    phase === "running" ? BUBBLES[Math.min(Math.max(stage, 0), 4)] :
    phase === "done" ? "Your bench is ready!" :
    phase === "error" ? "I couldn't build this one." :
    text.trim() ? "Ooh, a protocol. Ready when you are." : "I turn protocols into practice runs.";

  return (
    <div className="min-h-screen">
      <div className="relative isolate overflow-hidden pb-10">
        <Waves />
        <div className="page-wrap relative z-10">
          <nav className="flex min-h-20 items-center justify-between">
            <Link to="/" className="inline-flex min-h-12 items-center gap-2 font-medium text-foreground/80 hover:text-foreground"><ArrowLeft className="size-4" /> Home</Link>
            <Logo size={20} />
          </nav>
        </div>
      </div>

      <main className="page-wrap grid gap-12 pb-24 lg:grid-cols-[1.1fr_1fr]">
        {/* left */}
        <section className="flex flex-col gap-5">
          <p className="label-mono text-foreground/60">Step 1</p>
          <h1 className="text-[clamp(32px,4vw,44px)] font-semibold leading-tight">Give Pip your protocol</h1>
          <div className="flex flex-col gap-4 rounded-[20px] border-2 border-dashed border-ink/20 bg-card/60 p-4">
            {showDoc && (
              <div className="anim-slide-doc flex items-center gap-4 rounded-2xl border border-border bg-white p-3 shadow-sm">
                <div className="flex h-16 w-12 shrink-0 items-center justify-center rounded-md border border-border bg-background"><FileText className="size-6 text-foreground/60" /></div>
                <div>
                  <p className="font-medium">PCR_practical.pdf</p>
                  <p className="label-mono text-foreground/50">Example · 1 page</p>
                </div>
                <span className="label-mono ml-auto rounded bg-signal px-2 py-1 text-[10px] text-primary-foreground">PDF</span>
              </div>
            )}
            <label htmlFor="protocol" className="sr-only">Protocol text</label>
            <textarea
              id="protocol"
              value={text}
              onChange={(e) => { setText(e.target.value); if (phase !== "running") { setPhase("idle"); setShowDoc(false); setIsExample(false); } }}
              disabled={phase === "running"}
              placeholder="Paste your protocol text here…"
              className="min-h-[320px] w-full resize-y rounded-xl bg-transparent p-3 text-[15px] leading-relaxed outline-none placeholder:text-foreground/40"
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="outline" size="lg" onClick={runExample} disabled={phase === "running"}><FileText /> Use the PCR example</Button>
            <Button size="lg" onClick={runLive} disabled={!text.trim() || phase === "running"}><Sparkles /> Let Pip build it <ArrowRight /></Button>
          </div>
          <p className="text-sm text-foreground/60">AI-generated. Check it against your handout and follow your lab's safety rules.</p>
        </section>

        {/* right: agent panel */}
        <aside className="flex flex-col gap-6 self-start rounded-[20px] border border-signal/40 bg-card p-6 md:p-8">
          <div className="flex items-start justify-between gap-4">
            <Pip state={pipState} size={160} bubble={bubble} className="flex-wrap" />
            {isExample && <span className="label-mono shrink-0 rounded-full border border-ink/20 px-3 py-1 text-foreground/70">Example run</span>}
          </div>

          <ol className="relative flex flex-col gap-4 pl-8">
            <span className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-ink/10" aria-hidden="true" />
            <span className="absolute left-[11px] top-2 w-0.5 bg-signal transition-all duration-700" style={{ height: `${(Math.min(Math.max(stage, 0), 4) / 4) * 100}%`, opacity: stage >= 0 ? 1 : 0 }} aria-hidden="true" />
            {STAGES.map(([label, line], i) => {
              const done = stage > i || (phase === "done");
              const active = phase === "running" && stage === i;
              return (
                <li key={label} className="relative">
                  <span className={cn("absolute -left-8 top-0.5 flex size-6 items-center justify-center rounded-full border-2 bg-card transition-all duration-200",
                    done ? "border-signal bg-signal text-primary-foreground" : active ? "anim-pulse border-signal" : "border-ink/20")}>
                    {done && <Check className="size-3.5" />}
                  </span>
                  <p className={cn("label-mono", done || active ? "text-signal" : "text-foreground/50")}>{label}</p>
                  <p className="text-[15px] text-foreground/80">{line}</p>
                </li>
              );
            })}
          </ol>

          <div>
            <p className="label-mono mb-2 text-foreground/60">Agent log</p>
            <div ref={logRef} className="max-h-[180px] min-h-[72px] overflow-y-auto rounded-xl bg-ink p-4 font-mono text-[13px] leading-relaxed text-paper">
              {log.length === 0 ? <span className="text-paper/40">› waiting for a protocol</span> : log.map((l, i) => <div key={i} className="anim-fade-up">{l}</div>)}
            </div>
          </div>

          {phase === "error" && (
            <div className="anim-fade-up flex flex-col gap-3 rounded-[20px] border border-border bg-background p-5">
              <p className="flex items-center gap-2 font-medium"><AlertTriangle className="size-4 text-signal" /> Pip couldn't turn that text into a working bench.</p>
              <Button asChild><Link to="/create" search={{ example: "pcr" }} onClick={() => { started.current = true; runExample(); }}><Sparkles /> Open the PCR example instead</Link></Button>
            </div>
          )}

          {result && phase === "done" && (
            <div className="anim-fade-up flex flex-col gap-4 rounded-[20px] border border-border bg-background p-5">
              <h2 className="text-xl font-semibold leading-snug">{result.title}</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[["Reagents", result.reagents.length], ["Steps", result.steps.length], ["Mistakes planted", countMistakes(result)], ["Result type", result.resultType]].map(([k, val]) => (
                  <div key={k} className="rounded-xl border border-border bg-card p-3">
                    <p className="font-display text-2xl font-semibold capitalize">{val}</p>
                    <p className="label-mono text-[10px] text-foreground/60">{k}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-3">
                <Button asChild variant="outline"><Link to="/protocol/$id" params={{ id: result.id }}><BookOpen /> Read the handout</Link></Button>
                <Button asChild><Link to="/play/$id" params={{ id: result.id }}>Enter the bench <ArrowRight /></Link></Button>
              </div>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
