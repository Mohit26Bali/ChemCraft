// Pure helpers for the experiment screen: which row of the setup caused a
// failure, and the checklist for a reaction the player is aiming at.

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

export type Lookup = {
  name(id: string): string;
  /** one sentence about a reagent or condition */
  description(id: string): string | undefined;
};

export function goalLabel(r: Reaction, substrate: string, lookup: Lookup): string {
  // two reactions may share a product, so say what is added as well
  const added = [...r.reactants.filter((x) => x !== substrate), ...r.reagents];
  if (r.conditions.includes("cond_ignite")) {
    if (r.reactionType === "decomposition") return "Break it down with heat";
    // starting from oxygen, name the fuel
    return substrate === "c_o2" ? `Burn ${lookup.name(added[0])} in it` : "Burn it";
  }
  const product = r.products.find((p) => p !== "c_h2o") ?? r.products[0];
  return added.length ? `Make ${lookup.name(product)} using ${lookup.name(added[0])}` : `Make ${lookup.name(product)}`;
}

export type CheckItem = {
  id: string;
  row: "reagents" | "conditions";
  label: string;
  done: boolean;
  why: string;
};

/**
 * The checklist for the accepted route closest to what is chosen, so using a
 * different correct reagent is never marked for removal.
 */
export function closestChecklist(reaction: Reaction, substrate: string, chosen: { reagents: string[]; conditions: string[] }, lookup: Lookup): CheckItem[] {
  const routes = [reaction, ...(reaction.acceptedAlternatives ?? []).map((a) => ({ ...reaction, reactants: [substrate], reagents: a.reagents, conditions: a.conditions, conditionNotes: undefined }))];
  const score = (items: CheckItem[]) => {
    const picked = chosen.reagents.length + chosen.conditions.length;
    const kept = items.filter((i) => i.done).length;
    return (picked - kept) * 100 - kept;
  };
  // ties keep the main route, which comes first
  return routes.map((r) => checklist(r, substrate, chosen, lookup)).sort((x, y) => score(x) - score(y))[0];
}

/** Everything `reaction` needs from `substrate`, ticked against what is chosen. */
export function checklist(reaction: Reaction, substrate: string, chosen: { reagents: string[]; conditions: string[] }, lookup: Lookup): CheckItem[] {
  const need = [...reaction.reactants.filter((x) => x !== substrate), ...reaction.reagents];
  const items: CheckItem[] = need.map((id) => ({
    id,
    row: "reagents",
    label: `Add ${lookup.name(id)}`,
    done: chosen.reagents.includes(id),
    why: reaction.reactants.includes(id)
      ? "It is a reactant: its atoms end up in what you make."
      : (lookup.description(id) ?? "The reaction needs it to take place."),
  }));
  // room temperature needs no choosing
  const conditions = reaction.conditions.filter((c) => c !== "cond_rt");
  for (const id of conditions) {
    items.push({
      id,
      row: "conditions",
      label: lookup.name(id),
      done: chosen.conditions.includes(id),
      why: reaction.conditionNotes?.[id] ?? lookup.description(id) ?? "This reaction needs it.",
    });
  }
  for (const id of chosen.reagents) {
    if (!need.includes(id)) items.push({ id, row: "reagents", label: `Take out ${lookup.name(id)}`, done: false, why: "It plays no part here and could cause a different reaction." });
  }
  for (const id of chosen.conditions) {
    if (id !== "cond_rt" && !conditions.includes(id)) items.push({ id, row: "conditions", label: `Remove "${lookup.name(id)}"`, done: false, why: "It could change what is formed." });
  }
  return items;
}
