# Benchwork

Paste a lab protocol. Get a 3D bench simulation of it, with realistic mistakes planted throughout, so you can practise a practical before you do it for real.

Undergraduate lab time is scarce and expensive, and most students meet a protocol for the first time while standing at the bench holding a pipette. Benchwork lets them make the mistakes in advance — contaminating a negative control, annealing at the wrong temperature, running the DNA off the end of the gel — and see the consequence on a simulated agarose gel rather than in a wasted session.

## How it works

A **scenario** is the unit of everything. It holds a formal practical handout, a set of reagents, the tube labels, a sequence of steps, and the ideal result.

Each step is one bench action — `wear`, `chill`, `pipette`, `vortex`, `spin`, `heat`, `gel` — and asks for either a choice between options with exactly one correct answer, or a numeric input with a correct range. Every wrong option carries a typed mistake.

```
Mistake {
  severity: "major" | "minor"
  whatHappened   what the student sees
  why            the reason it goes wrong
  nextTime       what to do instead
  result?        the gel this mistake actually produces (required for major)
}
```

That last field is the point. A major mistake does not just show a warning — it changes the output. Contaminate the negative control and a band appears in the control lane. Anneal too far from the primers' melting temperature and you get a smear. Forget the ladder and there is nothing to size against. The student reads their own gel and works out what went wrong.

Scoring is deliberately blunt: start at 100, lose 15 per major mistake, 5 per minor, 5 per hint taken. Above 85 is Lab-ready, above 60 is Nearly there, below that is Back to the bench.

## Pip

Pip is the agent that turns a pasted protocol into a scenario. It is given the type definitions, a set of rules, and one gold-standard worked example — a Taq PCR amplifying a 500 bp fragment, which ships with the app — and must return a scenario matching that level of detail, built entirely from the user's own protocol.

The rules constrain it in ways that matter for a teaching tool. It may not invent procedures the protocol does not contain, it may never add a hazardous step, every `reagentId` must resolve to a real reagent, every band must be a number in base pairs, and it must choose a gel result only when the protocol actually ends in electrophoresis.

Generation runs in a server function, never from the browser, so the gateway key stays server-side.

## Design decisions worth naming

**Rules live outside the UI.** Scenario types, validation, scoring and persistence are all in `src/lib/scenario.ts`. Components only render what it returns. That keeps every rule unit-testable without mounting a single React component, and it means an AI-generated scenario is validated against the same contract as the hand-written one.

**Generated content is not trusted.** Anything Pip returns is parsed and validated before it reaches the bench, because a model that returns a reagent id that does not exist should fail loudly rather than render a broken lab.

**The 3D lab is frame-rate independent.** `Lab3D` keeps per-frame state in refs, and a single `useFrame` drives every animation from `performance.now()`. A 2.2 second timer commits world state. Timing therefore does not drift between a 60 Hz laptop and a 120 Hz tablet.

**Routes that depend on the browser say so.** `/play/$id` and `/protocol/$id` set `ssr: false`, because scenarios come from localStorage and the canvas cannot render on a server.

## Layout

```
src/
  lib/scenario.ts            types, validation, scoring, persistence
  lib/generate.functions.ts  Pip, server-side only
  data/pcr.ts                the PCR worked example and its planted mistakes
  components/Lab3D.tsx       the 3D bench
  components/Gel.tsx         agarose gel rendering, lanes and bands in bp
  components/Pip.tsx         Pip's animated states
  components/ProtocolDoc.tsx the generated practical handout
  routes/                    index, create, play/$id, protocol/$id
```

## Running it

```sh
npm install
npm run dev
```

`npm test` runs the suite. Pip needs `LOVABLE_API_KEY` in the environment — without it the app still runs and the PCR example still plays, and only generation is disabled.

Stack: React, TypeScript, TanStack Router and Start, react-three-fiber and drei, Zod, Tailwind, Vitest. UI primitives are shadcn/ui. The scaffolding was generated with Lovable, and the scenario model, mistake taxonomy, scoring, gel rendering and generation constraints described above were designed for this project.
