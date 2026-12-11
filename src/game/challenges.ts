// One-time lab challenges shown on the result screen: balance, classify,
// redox, mechanism. Pure logic, deterministic given a seed.

import { checkBalance, parseEquation, prettyFormula, type Term } from "../chem/formula";
import type { Mechanism, Reaction, ReactionType } from "../data/types";

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffle<T>(arr: readonly T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const REACTION_TYPE_LABELS: Record<ReactionType, string> = {
  combustion: "Combustion",
  addition: "Addition",
  substitution: "Substitution",
  elimination: "Elimination",
  oxidation: "Oxidation",
  reduction: "Reduction",
  neutralisation: "Neutralisation",
  precipitation: "Precipitation",
  displacement: "Displacement",
  decomposition: "Thermal decomposition",
  condensation: "Condensation",
  hydrolysis: "Hydrolysis",
  complexation: "Complex formation",
  redox: "Redox",
  organometallic: "Organometallic",
};

export const MECHANISM_LABELS: Record<Mechanism, string> = {
  "electrophilic-addition": "Electrophilic addition",
  "electrophilic-substitution": "Electrophilic substitution",
  "nucleophilic-substitution": "Nucleophilic substitution",
  "nucleophilic-addition": "Nucleophilic addition",
  "nucleophilic-acyl-substitution": "Nucleophilic acyl substitution",
  "free-radical-substitution": "Free-radical substitution",
  "elimination-e1": "Elimination (E1)",
  "elimination-e2": "Elimination (E2)",
  "hydride-reduction": "Hydride reduction",
  disproportionation: "Disproportionation",
};

export type Choice = { id: string; label: string };
export type Question = { prompt: string; options: Choice[]; answerId: string };

const INORGANIC_TYPES: ReactionType[] = ["neutralisation", "precipitation", "displacement", "decomposition", "combustion", "redox", "complexation"];
const ORGANIC_TYPES: ReactionType[] = ["addition", "substitution", "elimination", "oxidation", "reduction", "condensation", "hydrolysis", "combustion", "organometallic"];

export function classifyQuestion(reaction: Reaction): Question {
  const rng = mulberry32(hashString(reaction.id + ":classify"));
  const pool = (reaction.tags.includes("inorganic") ? INORGANIC_TYPES : ORGANIC_TYPES).filter((t) => t !== reaction.reactionType);
  const wrong = shuffle(pool, rng).slice(0, 3);
  const options = shuffle([reaction.reactionType, ...wrong], rng).map((t) => ({ id: t, label: REACTION_TYPE_LABELS[t] }));
  return { prompt: "What type of reaction is this?", options, answerId: reaction.reactionType };
}

const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : "0");

export function redoxQuestion(reaction: Reaction): Question | null {
  const states = reaction.oxidationStates;
  if (!states || states.length < 2) return null;
  const options = states.map((s, i) => ({
    id: String(i),
    label: `${s.element} in ${prettyFormula(s.species)}: ${sign(s.before)} → ${sign(s.after)}`,
  }));
  const answer = states.findIndex((s) => s.after > s.before);
  if (answer < 0) return null;
  const rng = mulberry32(hashString(reaction.id + ":redox"));
  return { prompt: "Which change is the OXIDATION?", options: shuffle(options, rng), answerId: String(answer) };
}

export function mechanismQuestion(reaction: Reaction): Question | null {
  if (!reaction.mechanism) return null;
  const rng = mulberry32(hashString(reaction.id + ":mechanism"));
  const all = Object.keys(MECHANISM_LABELS) as Mechanism[];
  const wrong = shuffle(all.filter((m) => m !== reaction.mechanism), rng).slice(0, 3);
  const options = shuffle([reaction.mechanism, ...wrong], rng).map((m) => ({ id: m, label: MECHANISM_LABELS[m] }));
  return { prompt: "Which mechanism best describes this reaction?", options, answerId: reaction.mechanism };
}

// ---- equation balancing ------------------------------------------------------------

export type BalanceTerm = { side: "lhs" | "rhs"; raw: string; pretty: string; target: number };

export function balanceTerms(reaction: Reaction): BalanceTerm[] | null {
  if (!reaction.balancedEquation) return null;
  const eq = parseEquation(reaction.balancedEquation);
  return [
    ...eq.lhs.map((t) => ({ side: "lhs" as const, raw: t.raw, pretty: prettyFormula(t.raw), target: t.coef })),
    ...eq.rhs.map((t) => ({ side: "rhs" as const, raw: t.raw, pretty: prettyFormula(t.raw), target: t.coef })),
  ];
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

export type BalanceCheck = { ok: boolean; balanced: boolean; simplest: boolean; message: string };

export function checkCoefficients(reaction: Reaction, coefs: number[]): BalanceCheck {
  const eq = parseEquation(reaction.balancedEquation ?? "");
  const total = eq.lhs.length + eq.rhs.length;
  if (coefs.length !== total || coefs.some((c) => !Number.isInteger(c) || c < 1)) {
    return { ok: false, balanced: false, simplest: false, message: "Every species needs a whole-number coefficient of at least 1." };
  }
  const withCoef = (terms: Term[], offset: number): Term[] => terms.map((t, i) => ({ ...t, coef: coefs[offset + i] }));
  const report = checkBalance({ lhs: withCoef(eq.lhs, 0), rhs: withCoef(eq.rhs, eq.lhs.length) });
  if (!report.balanced) {
    const d = report.differences[0];
    return {
      ok: false,
      balanced: false,
      simplest: false,
      message: d ? `Not balanced yet: ${d.left} ${d.element} atom${d.left === 1 ? "" : "s"} on the left but ${d.right} on the right.` : "Charges do not balance.",
    };
  }
  const g = coefs.reduce((a, b) => gcd(a, b));
  if (g > 1) return { ok: false, balanced: true, simplest: false, message: "Balanced, but not in the simplest whole-number ratio. Divide every coefficient by the common factor." };
  return { ok: true, balanced: true, simplest: true, message: "Balanced in the simplest ratio." };
}
