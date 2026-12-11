// Limiting-reagent and theoretical-yield calculations from a balanced equation.

import type { Compound, Reaction } from "../data/types";
import { molarMass, parseEquation } from "./formula";

export type StoichRow = { id: string; name: string; coef: number; grams: number; moles: number; extent: number; leftoverGrams: number };
export type StoichProduct = { id: string; name: string; coef: number; theoreticalMoles: number; theoreticalGrams: number };
export type StoichResult = { rows: StoichRow[]; limitingId: string; products: StoichProduct[] };

const species = (c: Compound) => (c.condensed ?? c.formula).replace(/\s/g, "");

export function stoichiometry(
  reaction: Reaction,
  compounds: Map<string, Compound>,
  grams: Record<string, number>,
): StoichResult | null {
  if (!reaction.balancedEquation) return null;
  const eq = parseEquation(reaction.balancedEquation);
  const rows: StoichRow[] = [];
  for (const id of reaction.reactants) {
    const c = compounds.get(id);
    if (!c) return null;
    const term = eq.lhs.find((t) => t.raw.replace(/\s/g, "") === species(c));
    if (!term) return null;
    const g = grams[id];
    if (!(g >= 0)) return null;
    const moles = g / molarMass(c.formula);
    rows.push({ id, name: c.name, coef: term.coef, grams: g, moles, extent: moles / term.coef, leftoverGrams: 0 });
  }
  if (rows.length === 0) return null;
  const limiting = rows.reduce((a, b) => (b.extent < a.extent ? b : a));
  for (const row of rows) {
    const c = compounds.get(row.id)!;
    row.leftoverGrams = Math.max(0, row.grams - limiting.extent * row.coef * molarMass(c.formula));
  }
  const products: StoichProduct[] = [];
  for (const id of reaction.products) {
    const c = compounds.get(id);
    if (!c) continue;
    const term = eq.rhs.find((t) => t.raw.replace(/\s/g, "") === species(c));
    if (!term) continue;
    const moles = limiting.extent * term.coef;
    products.push({ id, name: c.name, coef: term.coef, theoreticalMoles: moles, theoreticalGrams: moles * molarMass(c.formula) });
  }
  return { rows, limitingId: limiting.id, products };
}
