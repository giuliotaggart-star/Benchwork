import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, Clock, FileText, Play, Sparkles, Trash2, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Logo, Waves } from "@/components/Logo";
import { Pip } from "@/components/Pip";
import { PdfThumb } from "@/components/ProtocolDoc";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { PCR } from "@/data/pcr";
import { deleteScenario, getBest, loadScenarios, type Scenario } from "@/lib/scenario";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Benchwork: turn your lab into a video game" },
      { name: "description", content: "Paste any lab protocol. Pip, your AI lab partner, builds a hands-on 3D bench simulation to practise it, mistakes included." },
      { property: "og:title", content: "Benchwork: turn your lab into a video game" },
      { property: "og:description", content: "Paste any lab protocol and practise it on a 3D bench before the real practical." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const navigate = useNavigate();
  const [mine, setMine] = useState<Scenario[]>([]);
  const [best, setBestMap] = useState<Record<string, number | null>>({});
  useEffect(() => {
    const s = loadScenarios();
    setMine(s);
    setBestMap(Object.fromEntries(s.map((x) => [x.id, getBest(x.id)])));
  }, []);

  return (
    <div className="min-h-screen">
      <div className="relative isolate overflow-hidden">
        <Waves />
        <div className="page-wrap relative z-10">
          <nav className="flex min-h-20 items-center justify-between">
            <Logo size={22} />
            <Link to="/protocol/$id" params={{ id: "pcr" }} className="inline-flex min-h-12 items-center gap-2 font-medium text-foreground/80 hover:text-foreground">
              <FileText className="size-4" /> Example protocol
            </Link>
          </nav>

          <section className="flex min-h-[70vh] flex-col items-center justify-center gap-6 py-16 text-center">
            <h1 className="sr-only">Benchwork</h1>
            <Logo form size="clamp(64px, 10vw, 150px)" />
            <p className="font-display text-[clamp(24px,3vw,32px)] font-semibold">Turn your lab into a video game.</p>
            <p className="max-w-xl text-lg text-foreground/70 md:text-xl">
              Paste any protocol. Pip, your AI lab partner, builds a hands-on simulation of it.
            </p>

            <div
              role="link"
              tabIndex={0}
              onClick={() => navigate({ to: "/create" })}
              onKeyDown={(e) => e.key === "Enter" && navigate({ to: "/create" })}
              className="mt-6 grid w-full max-w-[760px] cursor-pointer grid-cols-1 items-center gap-6 rounded-[28px] bg-signal p-10 text-left text-primary-foreground shadow-signal transition-all duration-200 ease-out hover:-translate-y-1 sm:grid-cols-[auto_1fr]"
            >
              <Pip state="idle" size={96} tone="paper" className="justify-center" />
              <div className="flex flex-col items-start gap-3">
                <h2 className="text-[clamp(22px,2.6vw,28px)] font-semibold leading-tight">Create a simulation from your lab protocol</h2>
                <p className="label-mono text-primary-foreground/80">AI agent · reads your protocol · builds the bench · plants real mistakes</p>
                <Button variant="paper" size="lg" className="mt-2" onClick={(e) => { e.stopPropagation(); navigate({ to: "/create" }); }}>
                  <Sparkles /> Start with Pip <ArrowRight />
                </Button>
              </div>
            </div>
          </section>
        </div>
      </div>

      <main className="page-wrap pb-24">
        <p className="label-mono text-foreground/60">Try the example</p>
        <h2 className="mt-2 text-[28px] font-semibold">See Pip build a bench</h2>
        <div className="mt-6 grid gap-8 rounded-[20px] border border-border bg-card p-6 md:grid-cols-[200px_1fr] md:p-8">
          <PdfThumb title={PCR.protocol.practical} />
          <div className="flex flex-col justify-center gap-3">
            <h3 className="text-2xl font-semibold">{PCR.title}</h3>
            <p className="text-foreground/70">{PCR.summary}</p>
            <div className="mt-2 flex flex-wrap gap-3">
              <Button asChild size="lg"><Link to="/create" search={{ example: "pcr" }}><Sparkles /> Watch Pip build it</Link></Button>
              <Button asChild size="lg" variant="outline"><Link to="/protocol/$id" params={{ id: "pcr" }}><FileText /> View protocol PDF</Link></Button>
            </div>
          </div>
        </div>

        {mine.length > 0 && (
          <section className="mt-16">
            <p className="label-mono text-foreground/60">Saved on this device</p>
            <h2 className="mt-2 text-[28px] font-semibold">Your simulations</h2>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {mine.map((s) => (
                <article key={s.id} className="flex flex-col gap-3 rounded-[20px] border border-border bg-card p-6">
                  <span className="label-mono inline-flex w-fit items-center gap-1.5 rounded-full bg-foreground px-3 py-1 text-background"><Sparkles className="size-3" /> Built by Pip</span>
                  <h3 className="text-xl font-semibold leading-snug">{s.title}</h3>
                  <p className="text-sm text-foreground/70">{s.summary}</p>
                  <div className="flex flex-wrap gap-4 text-sm text-foreground/60">
                    <span className="inline-flex items-center gap-1"><Clock className="size-4" /> {s.minutes} min</span>
                    <span className="inline-flex items-center gap-1"><Trophy className="size-4" /> {best[s.id] != null ? `Best ${best[s.id]}` : "Not played"}</span>
                  </div>
                  <div className="mt-auto flex items-center gap-2 pt-2">
                    <Button asChild><Link to="/play/$id" params={{ id: s.id }}><Play /> Play</Link></Button>
                    <Button asChild variant="outline"><Link to="/protocol/$id" params={{ id: s.id }}><BookOpen /> Protocol</Link></Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" aria-label="Delete simulation" className="ml-auto"><Trash2 /></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this simulation?</AlertDialogTitle>
                          <AlertDialogDescription>"{s.title}" and its best score will be removed from this device.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => { deleteScenario(s.id); setMine(loadScenarios()); toast("Simulation deleted"); }}>
                            <Trash2 /> Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

