import { describe, expect, it } from "vitest";
import { PCR, CONTAM, RUNOFF, IDEAL } from "@/data/pcr";
import { badgeFor, finalResult, scoreFor, validateScenario, type Mistake } from "@/lib/scenario";

const opt = (step: number, k: number) => PCR.steps[step]!.options![k]!.mistake as Mistake;

describe("Benchwork rules", () => {
  it("built-in PCR scenario passes validation", () => expect(validateScenario(PCR)).toBeNull());
  it("score: 100 − 15 per major − 5 per minor − 5 per hint, min 0", () => {
    expect(scoreFor(1, 2, 1)).toBe(70);
    expect(scoreFor(9, 0, 0)).toBe(0);
  });
  it("badges at 85 and 60", () => {
    expect(badgeFor(85)).toBe("Lab-ready");
    expect(badgeFor(60)).toBe("Nearly there");
    expect(badgeFor(59)).toBe("Back to the bench");
  });
  it("perfect run gives the ideal gel", () => expect(finalResult(PCR, [])).toBe(IDEAL));
  it("same tip at step 7 contaminates the Neg control", () =>
    expect(finalResult(PCR, [{ stepIndex: 6, mistake: opt(6, 0) }])).toBe(CONTAM));
  it("first major mistake wins", () =>
    expect(finalResult(PCR, [{ stepIndex: 0, mistake: opt(0, 1) }, { stepIndex: 12, mistake: opt(12, 0) }, { stepIndex: 6, mistake: opt(6, 0) }])).toBe(RUNOFF));
});
