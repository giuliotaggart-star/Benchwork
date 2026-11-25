import type { OutcomeResult } from "@/lib/scenario";
import { cn } from "@/lib/utils";

export function Outcome({ result }: { result: OutcomeResult }) {
  return (
    <div className={cn("rounded-[20px] border-2 bg-card p-10 text-center text-foreground", result.success ? "border-ink" : "border-signal")}>
      <div className="text-7xl" aria-hidden="true">{result.icon}</div>
      <h3 className="mt-4 text-2xl font-semibold">{result.title}</h3>
      <p className="mx-auto mt-3 max-w-md text-muted-foreground">{result.description}</p>
    </div>
  );
}
