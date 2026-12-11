import { db } from "../src/engine/db";
import { engine, type AttemptContext } from "../src/engine/engine";
import type { Reaction } from "../src/data/types";

export const ALL: AttemptContext = { available: new Set(db.raw.compounds.map((c) => c.id)), maxDifficulty: "advanced" };

export function recipe(r: Reaction, substrate: string) {
  return {
    substrate,
    reagents: [...r.reactants.filter((x) => x !== substrate), ...r.reagents],
    conditions: [...r.conditions],
  };
}

export const attempt = (substrate: string, reagents: string[], conditions: string[], ctx: AttemptContext = ALL) =>
  engine.attempt({ substrate, reagents, conditions }, ctx);
