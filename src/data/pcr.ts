import type { GelResult, Mistake, Scenario } from "@/lib/scenario";

const L = { label: "Ladder", bands: [100, 200, 300, 500, 1000] };
export const IDEAL: GelResult = { lanes: [L, { label: "Sample", bands: [500] }, { label: "Neg control", bands: [] }] };
export const NOBAND: GelResult = { lanes: [L, { label: "Sample", bands: [] }, { label: "Neg control", bands: [] }] };
export const CONTAM: GelResult = { lanes: [L, { label: "Sample", bands: [500] }, { label: "Neg control", bands: [500] }] };
export const SMEAR: GelResult = { lanes: [L, { label: "Sample", bands: [150, 300, 500, 800], smear: true }, { label: "Neg control", bands: [] }] };
export const RUNOFF: GelResult = {
  lanes: [{ label: "Ladder", bands: [] }, { label: "Sample", bands: [] }, { label: "Neg control", bands: [] }],
  note: "Your DNA ran off the gel into the buffer.",
};
export const NOLADDER: GelResult = { lanes: [{ label: "Sample", bands: [500] }, { label: "Neg control", bands: [] }] };

const minor = (whatHappened: string, why: string, nextTime: string): Mistake => ({ severity: "minor", whatHappened, why, nextTime });
const major = (result: GelResult, whatHappened: string, why: string, nextTime: string): Mistake => ({ severity: "major", whatHappened, why, nextTime, result });

export const PCR_TEXT =
  "PCR practical (Taq polymerase). Aim: amplify a 500 bp fragment from plasmid DNA and check it on an agarose gel. 1. Wear a lab coat, gloves and safety glasses. 2. Thaw the buffer, dNTPs and primers on ice; keep the Taq on ice at all times. 3. Label two PCR tubes: Sample and Neg control. 4. Add 19.875 µL nuclease-free water and 2.5 µL 10X Standard Taq Reaction Buffer to each tube. 5. Add 0.5 µL 10 mM dNTPs to each tube. 6. Add 0.5 µL each of 10 µM forward and reverse primer to each tube. 7. Add 1 µL template DNA (plasmid, 1 ng/µL) to the Sample tube only. 8. With a fresh tip, add 1 µL nuclease-free water to the Neg control. 9. Add 0.125 µL Taq DNA polymerase to each tube last. 10. Mix gently and spin down for 5 s. 11. Thermocycle: 95 °C 30 s; 30 cycles of 95 °C 30 s, 55 °C 30 s, 68 °C 30 s; 68 °C 5 min; hold at 4 °C. 12. Place the gel in the tank with the wells at the black (−) electrode. 13. Load 5 µL 100 bp ladder in lane 1, then 10 µL of each reaction with loading dye. 14. Run at 100 V for 30 min, switch off and image the gel. Expected: one band at about 500 bp in the Sample lane and no band in the Neg control.";

const annealFix = "Anneal about 5 °C below the primers' melting temperature (≈55 °C).";

export const PCR: Scenario = {
  id: "pcr",
  title: "PCR: amplify a 500 bp gene",
  summary: "Set up a Taq PCR, run it, and check your product on a gel.",
  minutes: 6,
  resultType: "gel",
  builtBy: "example",
  targets: ["Sample", "Neg control"],
  reagents: [
    { id: "buffer", name: "10X Standard Taq Reaction Buffer", short: "Buffer", tint: "#93C5FD" },
    { id: "dntps", name: "10 mM dNTPs", short: "dNTPs", tint: "#C4B5FD" },
    { id: "primers", name: "Forward + reverse primers (10 µM)", short: "Primers", tint: "#FDE68A" },
    { id: "template", name: "Template DNA (plasmid)", short: "DNA", tint: "#F9A8D4" },
    { id: "water", name: "Nuclease-free water", short: "Water", tint: "#E5E7EB" },
    { id: "taq", name: "Taq DNA polymerase (5 U/µL)", short: "Taq", tint: "#FDBA74" },
  ],
  protocol: {
    practical: "Practical 3: Amplifying DNA by PCR",
    level: "Year 1",
    labTime: "3 hours",
    aim: "Amplify a 500 bp fragment from plasmid DNA using Taq polymerase and check the product by agarose gel electrophoresis.",
    background:
      "PCR copies a chosen DNA sequence exponentially. Each cycle separates the strands (95 °C), lets the primers anneal (about 55 °C) and lets Taq polymerase extend new strands (68 °C). A negative control with water instead of template shows whether anything is contaminated.",
    materials: [
      { item: "10X Standard Taq Reaction Buffer", amount: "2.5 µL" },
      { item: "10 mM dNTPs", amount: "0.5 µL" },
      { item: "10 µM forward primer", amount: "0.5 µL" },
      { item: "10 µM reverse primer", amount: "0.5 µL" },
      { item: "Template DNA (plasmid, 1 ng/µL)", amount: "1 µL (Sample only)" },
      { item: "Nuclease-free water", amount: "to 25 µL (1 µL replaces template in Neg control)" },
      { item: "Taq DNA polymerase (5 U/µL)", amount: "0.125 µL" },
      { item: "100 bp DNA ladder", amount: "5 µL" },
      { item: "1% agarose gel with DNA stain", amount: "1" },
      { item: "Gloves, ice, P2 and P20 pipettes, filter tips, vortex, mini centrifuge, thermocycler", amount: "as needed" },
    ],
    safety: [
      "Wear a lab coat, gloves and safety glasses.",
      "DNA stains may be mutagenic: handle gels with gloves.",
      "Electrophoresis uses high voltage: switch off the power before opening the tank.",
      "Dispose of tips and tubes in the designated waste.",
    ],
    method: [
      "Wear a lab coat, gloves and safety glasses.",
      "Thaw the buffer, dNTPs and primers on ice; keep the Taq polymerase on ice at all times.",
      "Label two PCR tubes: Sample and Neg control.",
      "Add 19.875 µL nuclease-free water and 2.5 µL 10X Standard Taq Reaction Buffer to each tube.",
      "Add 0.5 µL dNTPs to each tube.",
      "Add 0.5 µL forward primer and 0.5 µL reverse primer to each tube.",
      "Add 1 µL template DNA to the Sample tube only.",
      "With a fresh tip, add 1 µL nuclease-free water to the Neg control.",
      "Add 0.125 µL Taq polymerase to each tube last.",
      "Mix gently, then spin down for 5 s to collect the liquid.",
      "Thermocycle: 95 °C for 30 s; 30 cycles of 95 °C for 30 s, 55 °C for 30 s and 68 °C for 30 s; 68 °C for 5 min; hold at 4 °C.",
      "Place the gel in the tank with the wells at the black (−) electrode and cover with buffer.",
      "Load 5 µL ladder in lane 1, then 10 µL of each reaction with loading dye.",
      "Run at 100 V for 30 min, switch off, then image the gel.",
    ],
    expected: "One band at about 500 bp in the Sample lane and no band in the Neg control.",
  },
  idealResult: IDEAL,
  steps: [
    { id: "s1", stage: "Prep", action: "wear", instruction: "Put on your PPE.", options: [
      { icon: "🧤", label: "Gloves, lab coat and glasses", correct: true },
      { icon: "🙌", label: "Bare hands, it's a quick job", correct: false, mistake: minor("You started without gloves.", "Skin carries nucleases and DNA that can contaminate a reaction, and some reagents are hazardous.", "PPE on before you touch anything.") },
    ] },
    { id: "s2", stage: "Prep", action: "chill", instruction: "Get your reagents ready.", options: [
      { icon: "🌡️", label: "Let them warm up on the bench", correct: false, mistake: minor("You left the reagents and Taq on the warm bench.", "Enzymes lose activity as they warm up.", "Thaw on ice; Taq stays on ice.") },
      { icon: "🧊", label: "Thaw everything on ice", correct: true },
    ] },
    { id: "s3", stage: "Mix", action: "pipette", reagentId: "buffer", target: "Sample", instruction: "Add 2.5 µL 10X Taq buffer to each tube.", options: [
      { icon: "🧪", label: "10X Taq buffer", correct: true, reagentId: "buffer" },
      { icon: "💧", label: "Just water, buffer is optional", correct: false, reagentId: "water", mistake: major(NOBAND, "You left out the buffer.", "The buffer supplies the Mg²⁺ and pH that Taq needs, so nothing was copied.", "Buffer goes in every reaction.") },
    ] },
    { id: "s4", stage: "Mix", action: "pipette", reagentId: "dntps", target: "Sample", instruction: "Add 0.5 µL dNTPs.", options: [
      { icon: "⏭️", label: "Skip, the buffer has everything", correct: false, mistake: major(NOBAND, "You skipped the dNTPs.", "dNTPs are the building blocks of new DNA; without them no strands can be made.", "Check the materials list line by line.") },
      { icon: "🔤", label: "dNTPs", correct: true, reagentId: "dntps" },
    ] },
    { id: "s5", stage: "Mix", action: "pipette", reagentId: "primers", target: "Sample", instruction: "Add 0.5 µL of each primer.", options: [
      { icon: "↔️", label: "Forward and reverse primers", correct: true, reagentId: "primers" },
      { icon: "➡️", label: "Forward primer only", correct: false, reagentId: "primers", mistake: major(NOBAND, "You only added one primer.", "With one primer each cycle makes only a single copy, not a doubling, so there's too little to see.", "PCR needs a primer pair.") },
    ] },
    { id: "s6", stage: "Mix", action: "pipette", reagentId: "template", target: "Sample", instruction: "Add 1 µL template DNA.", options: [
      { icon: "🧬", label: "Into the Sample tube only", correct: true, reagentId: "template" },
      { icon: "🧬🧬", label: "Into both tubes to be safe", correct: false, reagentId: "template", mistake: major(CONTAM, "You put template into the Neg control.", "The negative control must have no template; now it amplifies and proves nothing.", "Template goes in the Sample only.") },
    ] },
    { id: "s7", stage: "Mix", action: "pipette", reagentId: "water", target: "Neg control", instruction: "Add 1 µL water to the Neg control instead of template.", options: [
      { icon: "♻️", label: "Same tip, then water", correct: false, reagentId: "water", mistake: major(CONTAM, "You reused the tip that had touched the template.", "Traces of template got into the Neg control, so it amplified too. Now no band can be trusted.", "Fresh tip for every addition, especially after template.") },
      { icon: "🆕", label: "Fresh tip, then water", correct: true, reagentId: "water" },
    ] },
    { id: "s8", stage: "Mix", action: "pipette", reagentId: "taq", target: "Sample", instruction: "Add 0.125 µL Taq polymerase, last.", options: [
      { icon: "🔥", label: "Taq polymerase", correct: true, reagentId: "taq" },
      { icon: "🖥️", label: "Not needed, the machine does the copying", correct: false, mistake: major(NOBAND, "You never added Taq polymerase.", "The thermocycler only changes temperature; Taq is the enzyme that builds new DNA.", "Enzyme last, but never forgotten.") },
    ] },
    { id: "s9", stage: "Mix", action: "vortex", target: "Sample", instruction: "Mix the reaction.", options: [
      { icon: "🌀", label: "Vortex hard for 30 s", correct: false, mistake: minor("You vortexed the enzyme mix hard.", "Vigorous vortexing makes bubbles and can damage the enzyme, weakening your product.", "Mix gently: flick or a brief pulse.") },
      { icon: "👌", label: "Mix gently", correct: true },
    ] },
    { id: "s10", stage: "Mix", action: "spin", target: "Sample", instruction: "Collect the liquid at the bottom of the tubes.", options: [
      { icon: "🔄", label: "Quick 5 s spin", correct: true },
      { icon: "⏭️", label: "Skip the spin", correct: false, mistake: minor("You skipped the spin.", "Droplets on the tube wall change the volumes in the reaction.", "Always spin down before cycling.") },
    ] },
    { id: "s11", stage: "Thermocycler", action: "heat", instruction: "Set the annealing temperature. The primers melt at about 60 °C.", input: {
      label: "Annealing temperature", unit: "°C", min: 40, max: 75, start: 70, correctMin: 50, correctMax: 62,
      low: major(SMEAR, "Annealing too cold: primers stuck in the wrong places.", "Low temperatures let primers bind partly matching sequences, giving several wrong products.", annealFix),
      high: major(NOBAND, "Annealing too hot: primers couldn't bind.", "Above their melting temperature primers won't stay on the template, so nothing is copied.", annealFix),
    } },
    { id: "s12", stage: "Thermocycler", action: "heat", instruction: "Set the number of cycles and run.", input: {
      label: "Cycles", unit: "cycles", min: 5, max: 50, start: 10, correctMin: 25, correctMax: 35,
      low: major(NOBAND, "Too few cycles to see a product.", "Each cycle roughly doubles the product; too few and there isn't enough DNA to see.", "Run 25–35 cycles."),
      high: minor("More cycles than needed.", "Beyond ~35 cycles the reaction plateaus and side products build up.", "Stick to 25–35 cycles."),
    } },
    { id: "s13", stage: "Gel", action: "gel", instruction: "Place the gel in the tank.", options: [
      { icon: "🔴", label: "Wells at the red (+) end", correct: false, mistake: major(RUNOFF, "You put the wells at the red (+) end.", "DNA is negatively charged and moves towards the positive electrode, so it ran straight off the gel.", "Run to red: wells at the black end.") },
      { icon: "⚫", label: "Wells at the black (−) end", correct: true },
    ] },
    { id: "s14", stage: "Gel", action: "gel", instruction: "Load and run the gel.", options: [
      { icon: "📏", label: "Ladder in lane 1, then samples", correct: true },
      { icon: "🚫", label: "Samples only, save the ladder", correct: false, mistake: major(NOLADDER, "You skipped the DNA ladder.", "You can see a band but can't tell its size, so you can't show it's your 500 bp product.", "Always load a ladder.") },
    ] },
  ],
};

export function getScenario(id: string, stored: Scenario[]): Scenario | undefined {
  return id === "pcr" ? PCR : stored.find((s) => s.id === id);
}
