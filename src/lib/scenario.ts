export type Action = "wear" | "chill" | "pipette" | "vortex" | "spin" | "heat" | "gel";
export type GelLane = { label: string; bands: number[]; smear?: boolean };
export type GelResult = { lanes: GelLane[]; note?: string };
export type OutcomeResult = { icon: string; title: string; description: string; success: boolean };
export type Result = GelResult | OutcomeResult;
export type Mistake = {
  severity: "major" | "minor";
  whatHappened: string;
  why: string;
  nextTime: string;
  result?: Result;
};
export type Option = { label: string; icon: string; correct: boolean; reagentId?: string; mistake?: Mistake };
export type StepInput = {
  label: string; unit: string; min: number; max: number; start: number;
  correctMin: number; correctMax: number; low?: Mistake; high?: Mistake;
};
export type Step = {
  id: string; stage: string; instruction: string; action: Action;
  reagentId?: string; target?: string; options?: Option[]; input?: StepInput;
};
export type Reagent = { id: string; name: string; short: string; tint: string };
export type Protocol = {
  practical: string; level: string; labTime: string; aim: string; background: string;
  materials: { item: string; amount: string }[]; safety: string[]; method: string[]; expected: string;
};
export type Scenario = {
  id: string; title: string; summary: string; minutes: number;
  resultType: "gel" | "outcome"; builtBy: "example" | "pip";
  protocol: Protocol; reagents: Reagent[]; targets: string[]; steps: Step[]; idealResult: Result;
};

export const isGel = (r: Result): r is GelResult => Array.isArray((r as GelResult).lanes);

export function countMistakes(s: Scenario): number {
  let n = 0;
  for (const st of s.steps) {
    if (st.options) n += st.options.filter((o) => !o.correct && o.mistake).length;
    if (st.input) n += (st.input.low ? 1 : 0) + (st.input.high ? 1 : 0);
  }
  return n;
}

export function stagesOf(s: Scenario): string[] {
  return [...new Set(s.steps.map((st) => st.stage))];
}

export function buildLog(s: Scenario, words: number): string[] {
  return [
    `› reading protocol (${words} words)`,
    `› handout written: ${s.protocol.practical}`,
    `› ${s.reagents.length} reagents on your bench: ${s.reagents.map((r) => r.short).join(", ")}`,
    `› ${s.steps.length} steps across ${stagesOf(s).join(", ")}`,
    `› ${countMistakes(s)} realistic mistakes planted`,
    `› result type: ${s.resultType}`,
  ];
}

export function scoreFor(majors: number, minors: number, hints: number): number {
  return Math.max(0, 100 - 15 * majors - 5 * minors - 5 * hints);
}
export function badgeFor(score: number): string {
  return score >= 85 ? "Lab-ready" : score >= 60 ? "Nearly there" : "Back to the bench";
}

/* ---------- validation ---------- */
const str = (v: unknown) => typeof v === "string" && v.trim().length > 0;
const ACTIONS: Action[] = ["wear", "chill", "pipette", "vortex", "spin", "heat", "gel"];

function validResult(r: unknown): boolean {
  if (!r || typeof r !== "object") return false;
  const o = r as Record<string, unknown>;
  if (Array.isArray(o["lanes"])) {
    return (o["lanes"] as unknown[]).every((l) => {
      const lane = l as Record<string, unknown>;
      return str(lane["label"]) && Array.isArray(lane["bands"]) &&
        (lane["bands"] as unknown[]).every((b) => typeof b === "number" && Number.isFinite(b));
    });
  }
  return str(o["icon"]) && str(o["title"]) && str(o["description"]) && typeof o["success"] === "boolean";
}
function validMistake(m: unknown): boolean {
  if (!m || typeof m !== "object") return false;
  const o = m as Record<string, unknown>;
  if (o["severity"] !== "major" && o["severity"] !== "minor") return false;
  if (!str(o["whatHappened"]) || !str(o["why"]) || !str(o["nextTime"])) return false;
  if (o["severity"] === "major" && !validResult(o["result"])) return false;
  return true;
}

export function validateScenario(x: unknown): string | null {
  if (!x || typeof x !== "object") return "not an object";
  const s = x as Scenario;
  if (!str(s.title) || !str(s.summary) || typeof s.minutes !== "number") return "missing title/summary/minutes";
  if (s.resultType !== "gel" && s.resultType !== "outcome") return "bad resultType";
  const p = s.protocol;
  if (!p || !str(p.practical) || !str(p.aim) || !str(p.background) || !str(p.expected) || !str(p.level) || !str(p.labTime)) return "bad protocol";
  if (!Array.isArray(p.materials) || !p.materials.every((m) => str(m.item) && typeof m.amount === "string")) return "bad materials";
  if (!Array.isArray(p.safety) || !Array.isArray(p.method) || p.method.length === 0) return "bad method";
  if (!Array.isArray(s.reagents) || s.reagents.length < 1 || s.reagents.length > 8) return "bad reagents";
  if (!s.reagents.every((r) => str(r.id) && str(r.name) && str(r.short) && str(r.tint))) return "bad reagent";
  const ids = new Set(s.reagents.map((r) => r.id));
  if (!Array.isArray(s.targets) || s.targets.length < 1 || s.targets.length > 2 || !s.targets.every(str)) return "bad targets";
  if (!Array.isArray(s.steps) || s.steps.length < 1) return "no steps";
  for (const st of s.steps) {
    if (!str(st.id) || !str(st.stage) || !str(st.instruction) || !ACTIONS.includes(st.action)) return "bad step";
    if (st.reagentId && !ids.has(st.reagentId)) return `unknown reagent ${st.reagentId}`;
    if (st.options) {
      if (st.options.length < 2 || st.options.length > 3) return "bad options";
      if (st.options.filter((o) => o.correct === true).length !== 1) return "options need exactly one correct";
      for (const o of st.options) {
        if (!str(o.label) || !str(o.icon)) return "bad option";
        if (o.reagentId && !ids.has(o.reagentId)) return `unknown reagent ${o.reagentId}`;
        if (!o.correct && !validMistake(o.mistake)) return "bad mistake";
      }
    } else if (st.input) {
      const i = st.input;
      if (![i.min, i.max, i.start, i.correctMin, i.correctMax].every((n) => typeof n === "number")) return "bad input";
      if (i.low && !validMistake(i.low)) return "bad low mistake";
      if (i.high && !validMistake(i.high)) return "bad high mistake";
    } else return "step needs options or input";
  }
  if (!validResult(s.idealResult)) return "bad idealResult";
  return null;
}

export function parseScenario(raw: string): Scenario {
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const parsed = JSON.parse(cleaned.slice(start, end + 1)) as Scenario;
  const err = validateScenario(parsed);
  if (err) throw new Error(err);
  parsed.targets = parsed.targets.slice(0, 2);
  return { ...parsed, builtBy: "pip", id: "gen-" + Date.now() };
}

/* ---------- storage ---------- */
const KEY = "benchwork:scenarios";
const BEST = "benchwork:best";
export function loadScenarios(): Scenario[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) || "[]") as Scenario[]; } catch { return []; }
}
export function saveScenario(s: Scenario) {
  localStorage.setItem(KEY, JSON.stringify([s, ...loadScenarios().filter((x) => x.id !== s.id)]));
}
export function deleteScenario(id: string) {
  localStorage.setItem(KEY, JSON.stringify(loadScenarios().filter((x) => x.id !== id)));
}
export function getBest(id: string): number | null {
  try { const m = JSON.parse(localStorage.getItem(BEST) || "{}") as Record<string, number>; return m[id] ?? null; } catch { return null; }
}
export function setBest(id: string, score: number) {
  let m: Record<string, number> = {};
  try { m = JSON.parse(localStorage.getItem(BEST) || "{}"); } catch { /* empty */ }
  if (m[id] === undefined || score > (m[id] as number)) { m[id] = score; localStorage.setItem(BEST, JSON.stringify(m)); }
}

export type Recorded = { stepIndex: number; mistake: Mistake };
/** First major mistake decides the result; otherwise the ideal one. */
export function finalResult(s: Scenario, mistakes: Recorded[]): Result {
  return mistakes.find((m) => m.mistake.severity === "major")?.mistake.result ?? s.idealResult;
}
