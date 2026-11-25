import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Play, Printer } from "lucide-react";
import { ProtocolDoc } from "@/components/ProtocolDoc";
import { Button } from "@/components/ui/button";
import { getScenario } from "@/data/pcr";
import { loadScenarios, type Scenario } from "@/lib/scenario";

export const Route = createFileRoute("/protocol/$id")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Practical handout · Benchwork" },
      { name: "description", content: "A formal practical handout for your Benchwork simulation: aim, materials, safety and method." },
      { property: "og:title", content: "Practical handout · Benchwork" },
      { property: "og:description", content: "Read the practical handout before you enter the bench." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ProtocolPage,
});

function ProtocolPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const [s, setS] = useState<Scenario | null>(null);
  useEffect(() => {
    const found = getScenario(id, loadScenarios());
    if (!found) navigate({ to: "/", replace: true }); else setS(found);
  }, [id, navigate]);
  if (!s) return <div className="min-h-screen bg-ink/5" />;

  return (
    <div className="print-bg min-h-screen bg-ink/5 pb-16">
      <div className="no-print page-wrap flex flex-wrap items-center justify-between gap-3 py-5">
        <Button asChild variant="ghost"><Link to="/"><ArrowLeft /> Home</Link></Button>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => window.print()}><Printer /> Save as PDF</Button>
          <Button asChild><Link to="/play/$id" params={{ id: s.id }}><Play /> Start simulation</Link></Button>
        </div>
      </div>
      <div className="px-4">
        <ProtocolDoc scenario={s} />
      </div>
    </div>
  );
}
