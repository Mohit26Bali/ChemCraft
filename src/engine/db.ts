// Loads the JSON chemistry database, validates it, and builds fast indexes.
// Reactions that fail validation (or are not "verified") are kept out of play.

import compoundsJson from "../data/compounds.json";
import conditionsJson from "../data/conditions.json";
import missionsJson from "../data/missions.json";
import reactionsJson from "../data/reactions.json";
import reagentsJson from "../data/reagents.json";
import type { Compound, Condition, Difficulty, Mission, Reaction, Reagent, ValidationIssue } from "../data/types";
import { validateDatabase, type RawDatabase } from "./validate";

export const DIFFICULTY_RANK: Record<Difficulty, number> = { beginner: 1, intermediate: 2, advanced: 3 };

export type Database = {
  raw: RawDatabase;
  issues: ValidationIssue[];
  compounds: Map<string, Compound>;
  reagents: Map<string, Reagent>;
  conditions: Map<string, Condition>;
  missions: Mission[];
  /** Verified, error-free reactions: the only ones used by gameplay. */
  playable: Reaction[];
  excluded: { id: string; reason: string }[];
  reactionById: Map<string, Reaction>;
};

export function buildDatabase(raw: RawDatabase): Database {
  const issues = validateDatabase(raw);
  const bad = new Map<string, string>();
  for (const i of issues) {
    if (i.level !== "error") continue;
    for (const part of i.where.split(" / ")) {
      const id = part.split("#")[0];
      if (!bad.has(id)) bad.set(id, i.message);
    }
  }
  const excluded: { id: string; reason: string }[] = [];
  const playable: Reaction[] = [];
  for (const r of raw.reactions) {
    if (bad.has(r.id)) excluded.push({ id: r.id, reason: bad.get(r.id)! });
    else if (r.source.verificationStatus !== "verified") excluded.push({ id: r.id, reason: `verification status is "${r.source.verificationStatus}"` });
    else playable.push(r);
  }
  return {
    raw,
    issues,
    compounds: new Map(raw.compounds.map((c) => [c.id, c])),
    reagents: new Map(raw.reagents.map((r) => [r.id, r])),
    conditions: new Map(raw.conditions.map((c) => [c.id, c])),
    missions: raw.missions,
    playable,
    excluded,
    reactionById: new Map(playable.map((r) => [r.id, r])),
  };
}

export const RAW_DATABASE: RawDatabase = {
  compounds: compoundsJson as unknown as Compound[],
  reactions: reactionsJson as unknown as Reaction[],
  reagents: reagentsJson as unknown as Reagent[],
  conditions: conditionsJson as unknown as Condition[],
  missions: missionsJson as unknown as Mission[],
};

export const db: Database = buildDatabase(RAW_DATABASE);

export const FAMILY_LABELS: Record<string, string> = {
  hydrocarbons: "Hydrocarbons",
  derivatives: "Haloalkanes & derivatives",
  alcohols: "Alcohols",
  carbonyl: "Carbonyl compounds",
  acids: "Carboxylic acids",
  esters: "Esters",
  aromatic: "Aromatic chemistry",
  inorganic: "Inorganic chemistry",
};

export const FAMILY_ORDER = ["hydrocarbons", "derivatives", "alcohols", "carbonyl", "acids", "esters", "aromatic", "inorganic"] as const;

export function compoundName(id: string, database: Database = db): string {
  return database.compounds.get(id)?.name ?? id;
}
