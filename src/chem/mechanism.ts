// Mechanism drawings as electron bookkeeping. Each frame lists its bonds and
// non-bonding electrons, so formal charges are calculated rather than typed,
// and curly arrows can be checked against the frame that follows.

/** "CH", "Me", "Et", "SO3H" and "FeBr3" are groups drawn as one unit, as textbooks do. */
export type AtomEl = "C" | "H" | "O" | "N" | "Br" | "Cl" | "Mg" | "CH" | "Me" | "Et" | "SO3H" | "FeBr3";

/** [atom, atom, order]; "partial" is a bond half formed or half broken. */
export type MechBond = [string, string, 1 | 2 | 3 | "partial"];

export type ArrowEnd = { lone: string } | { bond: [string, string] } | { atom: string };
/** A curly arrow: an electron pair (or, if `single`, one electron) moving from `from` to `to`. */
export type Arrow = { from: Exclude<ArrowEnd, { atom: string }>; to: Exclude<ArrowEnd, { lone: string }>; bend?: number; single?: boolean };

export type Frame = {
  caption: string;
  pos: Record<string, [number, number]>;
  bonds: MechBond[];
  /** non-bonding electrons per atom (atoms not listed have none) */
  lone: Record<string, number>;
  partialCharge?: Record<string, "δ+" | "δ−">;
  arrows?: Arrow[];
  /** a snapshot halfway through the arrows; not a stable species */
  transition?: boolean;
};

export type Mechanism = { title: string; atoms: Record<string, AtomEl>; frames: Frame[]; note?: string };

// outer electrons each unit brings; FeBr3 only has an empty orbital to offer
const VALENCE: Record<AtomEl, number> = { C: 4, H: 1, O: 6, N: 5, Br: 7, Cl: 7, Mg: 2, CH: 3, Me: 1, Et: 1, SO3H: 1, FeBr3: 0 };
/** Most electrons the unit can have around it in the drawing. */
export const SHELL: Record<AtomEl, number> = { C: 8, H: 2, O: 8, N: 8, Br: 8, Cl: 8, Mg: 8, CH: 6, Me: 2, Et: 2, SO3H: 2, FeBr3: 2 };
export const bondKey = (a: string, b: string) => [a, b].sort().join("-");

export function formalCharge(m: Mechanism, f: Frame, atom: string): number {
  const bonds = f.bonds.reduce((n, [a, b, order]) => (a === atom || b === atom ? n + (order === "partial" ? 0 : order) : n), 0);
  return VALENCE[m.atoms[atom]] - (f.lone[atom] ?? 0) - bonds;
}

export function bondOrders(bonds: MechBond[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [a, b, order] of bonds) out[bondKey(a, b)] = order === "partial" ? 0.5 : order;
  return out;
}

/** Moves the electron pairs of a frame's arrows and returns what should result. */
export function applyArrows(f: Frame): { orders: Record<string, number>; lone: Record<string, number> } {
  const orders = bondOrders(f.bonds);
  const lone = { ...f.lone };
  for (const { from, to, single } of f.arrows ?? []) {
    const electrons = single ? 1 : 2;
    if ("lone" in from) lone[from.lone] = (lone[from.lone] ?? 0) - electrons;
    else orders[bondKey(...from.bond)] = (orders[bondKey(...from.bond)] ?? 0) - electrons / 2;
    if ("atom" in to) lone[to.atom] = (lone[to.atom] ?? 0) + electrons;
    else orders[bondKey(...to.bond)] = (orders[bondKey(...to.bond)] ?? 0) + electrons / 2;
  }
  for (const key of Object.keys(orders)) if (orders[key] === 0) delete orders[key];
  for (const key of Object.keys(lone)) if (lone[key] === 0) delete lone[key];
  return { orders, lone };
}
