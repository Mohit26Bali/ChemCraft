// Pure helpers for the experiment screen: which row of the setup caused a
// failure, and what a first-time player should do next.

import type { Reaction } from "../data/types";
import type { FailureKind } from "../engine/engine";

export type BenchRow = "start" | "reagents" | "conditions";

/** The setup row the player should change after a failed run, if any. */
export function rowForFailure(kind: FailureKind): BenchRow | null {
  switch (kind) {
    case "wrong-conditions":
      return "conditions";
    case "above-level":
      return null;
    default:
      return "reagents";
  }
}

export type CoachStep = { row: BenchRow | "run"; text: string };

/**
 * The next thing to do to run `reaction` from `substrate`. With no reaction
 * to follow, the player is told to pick a different starting compound.
 */
export function coachStep(
  reaction: Reaction | undefined,
  substrate: string,
  chosen: { reagents: string[]; conditions: string[] },
  nameOf: (id: string) => string,
): CoachStep {
  if (!reaction) return { row: "start", text: `${nameOf(substrate)} has nothing to react with here. Change the starting compound.` };

  const need = [...reaction.reactants.filter((x) => x !== substrate), ...reaction.reagents];
  const extra = chosen.reagents.find((x) => !need.includes(x));
  if (extra) return { row: "reagents", text: `Take out ${nameOf(extra)}: tap Add, then tap it again.` };
  const missing = need.filter((x) => !chosen.reagents.includes(x));
  if (missing.length) return { row: "reagents", text: `Tap Add and choose ${missing.map(nameOf).join(" and ")}.` };

  const missingCondition = reaction.conditions.filter((c) => c !== "cond_rt" && !chosen.conditions.includes(c));
  if (missingCondition.length) return { row: "conditions", text: `Tap Conditions and choose "${missingCondition.map(nameOf).join('" and "')}".` };
  const extraCondition = chosen.conditions.find((c) => c !== "cond_rt" && !reaction.conditions.includes(c));
  if (extraCondition) return { row: "conditions", text: `Take out "${nameOf(extraCondition)}": tap Conditions, then tap it again.` };

  return { row: "run", text: "Your setup is ready. Tap Run reaction." };
}

/**
 * Of the reactions open to the player, the one closest to what is already
 * chosen, so the guide never argues against a different valid choice.
 */
export function closestReaction(reactions: Reaction[], substrate: string, chosen: { reagents: string[]; conditions: string[] }): Reaction | undefined {
  const distance = (r: Reaction) => {
    const need = [...r.reactants.filter((x) => x !== substrate), ...r.reagents];
    const extra = chosen.reagents.filter((x) => !need.includes(x)).length;
    const matched = chosen.reagents.length - extra + chosen.conditions.filter((c) => r.conditions.includes(c)).length;
    return extra * 100 - matched;
  };
  return [...reactions].sort((a, b) => distance(a) - distance(b))[0];
}
