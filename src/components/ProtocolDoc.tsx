import type { Scenario } from "@/lib/scenario";
import { Goggles } from "./Logo";
import { cn } from "@/lib/utils";

export function ProtocolDoc({ scenario, compact = false }: { scenario: Scenario; compact?: boolean }) {
  const p = scenario.protocol;
  return (
    <article className={cn("bg-white font-serif text-[15px] leading-[1.6] text-ink", compact ? "p-6" : "print-paper mx-auto w-full max-w-[820px] p-8 shadow-paper md:p-16")}>
      <header className="flex flex-wrap items-start justify-between gap-6">
        <div className="flex items-center gap-3">
          <Goggles className="h-6 w-auto" />
          <span className="label-mono text-ink/70">Practical handout · Benchwork</span>
        </div>
        <table className="border border-ink/20 font-sans text-xs">
          <tbody>
            {[["Practical", p.practical], ["Level", p.level], ["Lab time", p.labTime]].map(([k, v]) => (
              <tr key={k} className="border-b border-ink/15 last:border-0">
                <th className="label-mono border-r border-ink/15 px-3 py-1.5 text-left font-normal text-ink/60">{k}</th>
                <td className="px-3 py-1.5">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </header>
      <h1 className="mt-8 font-display text-[28px] font-semibold leading-tight">{p.practical}</h1>
      <hr className="my-6 border-ink/15" />
      <Section title="Aim"><p>{p.aim}</p></Section>
      <Section title="Background"><p>{p.background}</p></Section>
      <Section title="Materials">
        <table className="w-full border-collapse border border-ink/20 text-[14px]">
          <thead><tr className="bg-ink/5"><th className="border border-ink/20 px-3 py-2 text-left">Item</th><th className="border border-ink/20 px-3 py-2 text-left">Amount</th></tr></thead>
          <tbody>{p.materials.map((m, i) => (<tr key={i}><td className="border border-ink/20 px-3 py-2">{m.item}</td><td className="border border-ink/20 px-3 py-2">{m.amount}</td></tr>))}</tbody>
        </table>
      </Section>
      <section className="mt-7 border-l-4 border-signal pl-5">
        <h2 className="font-display text-xl font-semibold">⚠ Safety</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">{p.safety.map((s, i) => <li key={i}>{s}</li>)}</ul>
      </section>
      <Section title="Method">
        <ol className="space-y-2">
          {p.method.map((m, i) => (<li key={i} className="flex gap-3"><b className="w-6 shrink-0 text-right">{i + 1}.</b><span>{m}</span></li>))}
        </ol>
      </Section>
      <Section title="Expected results"><p>{p.expected}</p></Section>
      <footer className="mt-10 border-t border-ink/15 pt-4 font-sans text-xs text-ink/60">
        {scenario.builtBy === "example" ? "Example practical" : "Written by Pip, the Benchwork AI agent. Check against your official handout."}
      </footer>
    </article>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-7">
      <h2 className="mb-2 font-display text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export function PdfThumb({ title, name }: { title: string; name?: string }) {
  return (
    <div className="relative mx-auto flex aspect-[1/1.3] w-full max-w-[200px] flex-col gap-2 rounded-lg border border-border bg-white p-4 shadow-paper">
      <span className="label-mono absolute right-3 top-3 rounded bg-signal px-1.5 py-0.5 text-[10px] text-primary-foreground">PDF</span>
      <p className="pr-10 font-display text-[11px] font-semibold leading-tight text-ink">{title}</p>
      {[90, 75, 85, 60, 80, 70, 88, 50].map((w, i) => (
        <span key={i} className="h-1.5 rounded-full bg-ink/10" style={{ width: `${w}%` }} />
      ))}
      {name && <p className="label-mono mt-auto text-[10px] text-ink/60">{name}</p>}
    </div>
  );
}
