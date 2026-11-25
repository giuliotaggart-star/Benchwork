import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const TYPES = `Scenario { id, title, summary, minutes, resultType: "gel" | "outcome", builtBy: "example" | "pip", protocol: Protocol, reagents: Reagent[], targets: string[], steps: Step[], idealResult: Result }
Protocol { practical, level, labTime, aim, background, materials: { item, amount }[], safety: string[], method: string[], expected }
Reagent { id, name, short (<=10 characters, printed on the tube), tint (hex) }   (2-8 reagents)
targets: 1-2 tube labels, e.g. ["Sample", "Neg control"]
Step { id, stage, instruction, action: "wear" | "chill" | "pipette" | "vortex" | "spin" | "heat" | "gel", reagentId?, target?, options?: Option[], input?: { label, unit, min, max, start, correctMin, correctMax, low?: Mistake, high?: Mistake } }
Each step has EITHER options (2-3, exactly one correct) OR input.
Option { label, icon (emoji), correct: boolean, reagentId?, mistake?: Mistake (required when not correct) }
Mistake { severity: "major" | "minor", whatHappened, why, nextTime, result?: Result } (result required when major)
Result = GelResult { lanes: { label, bands: number[] (bp), smear?: boolean }[], note? } | OutcomeResult { icon, title, description, success: boolean }`;

const RULES = `Return ONLY one valid JSON object matching Scenario with builtBy "pip". No markdown, no commentary.
Match the gold-standard example's level of detail, but build entirely from the USER'S protocol.
protocol = the user's text rewritten as a formal university practical handout (level "Year 1" unless stated, realistic lab time, aim, 2-3 sentence background, materials with amounts from the text, safety notes for the reagents and equipment used, numbered method, expected results) without adding new procedures.
2-8 reagents with short labels and soft pastel tints; 1-2 targets; 6-14 steps, each with the best-matching action ("heat" for any incubation, heat block or thermocycler; "gel" for loading or running gels).
2 options per step with exactly one correct, in varying positions; realistic, scientifically correct student mistakes, with a result for every major mistake; use "input" for temperature, time or cycle values that matter.
Every reagentId must exist in reagents. resultType "gel" if the protocol ends in electrophoresis (include a "Ladder" lane; every band a number in bp, e.g. 4500), otherwise "outcome".
Short stage names. Never add new hazardous procedures. British English.`;

export const generateSimulation = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ protocol: z.string().min(20).max(20000), example: z.unknown() }).parse(d))
  .handler(async ({ data }) => {
    const key = process.env["LOVABLE_API_KEY"];
    if (!key) throw new Error("AI is not configured");
    const input = `TYPE DEFINITIONS:\n${TYPES}\n\nRULES:\n${RULES}\n\nGOLD-STANDARD WORKED EXAMPLE (quality and format reference only, json):\n${JSON.stringify(data.example)}\n\nUSER'S PROTOCOL:\n${data.protocol}`;
    const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Lovable-AIG-SDK": "fetch" },
      body: JSON.stringify({
        model: "openai/gpt-6-astra",
        stream: true,
        store: false,
        reasoning: { effort: "low" },
        instructions: "You are Pip, an AI agent that turns lab protocols into bench simulations. Output strict JSON only.",
        input,
      }),
    });
    if (!res.ok || !res.body) {
      if (res.status === 429) throw new Error("Pip is busy right now. Try again in a minute.");
      if (res.status === 402) throw new Error("AI credits have run out for this app.");
      throw new Error(`AI request failed (${res.status})`);
    }
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "", text = "", done = "";
    for (;;) {
      const { value, done: end } = await reader.read();
      if (end) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const ev = JSON.parse(payload) as { type?: string; delta?: string; text?: string };
          if (ev.type === "response.output_text.delta" && ev.delta) text += ev.delta;
          if (ev.type === "response.output_text.done" && ev.text) done = ev.text;
          if (ev.type === "response.failed" || ev.type === "error") throw new Error("AI generation failed");
        } catch (e) {
          if (e instanceof Error && e.message === "AI generation failed") throw e;
        }
      }
    }
    return { text: done || text };
  });
