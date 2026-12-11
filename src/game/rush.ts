// Reaction Rush: timed product identification from verified reactions only.

import type { Difficulty, Reaction } from "../data/types";
import { DIFFICULTY_RANK, db as defaultDb, type Database } from "../engine/db";
import { mulberry32, shuffle } from "./challenges";

export type RushQuestion = {
  reactionId: string;
  substrate: string;
  reagents: string[];
  conditions: string[];
  options: string[];
  answer: string;
};

export const RUSH_SECONDS = 60;

export function rushPool(difficulty: Difficulty, database: Database = defaultDb): Reaction[] {
  return database.playable.filter((r) => DIFFICULTY_RANK[r.difficulty] <= DIFFICULTY_RANK[difficulty] && r.products.some((p) => p !== "c_h2o" || r.products.length === 1));
}

const mainProduct = (r: Reaction) => r.products.find((p) => p !== "c_h2o") ?? r.products[0];

/** Endless deck: no reaction repeats until every reaction has been seen once. */
export function createDeck(pool: Reaction[], seed: number): { next(): Reaction } {
  const rng = mulberry32(seed);
  let queue: Reaction[] = [];
  let last: string | null = null;
  return {
    next() {
      if (queue.length === 0) {
        queue = shuffle(pool, rng);
        if (queue.length > 1 && queue[0].id === last) queue.push(queue.shift()!);
      }
      const r = queue.shift()!;
      last = r.id;
      return r;
    },
  };
}

export function buildQuestion(reaction: Reaction, seed: number, database: Database = defaultDb): RushQuestion {
  const rng = mulberry32(seed);
  const substrates = reaction.substrates ?? reaction.reactants;
  const substrate = substrates[0];
  const reagents = [...reaction.reactants.filter((x) => x !== substrate), ...reaction.reagents];
  const answer = mainProduct(reaction);
  const answerCompound = database.compounds.get(answer);
  const exclude = new Set([...reaction.products, ...reaction.reactants]);
  const same = database.raw.compounds.filter((c) => !exclude.has(c.id) && c.family === answerCompound?.family);
  const others = database.raw.compounds.filter((c) => !exclude.has(c.id) && c.family !== answerCompound?.family && c.category === answerCompound?.category);
  const distractors = [...shuffle(same, rng), ...shuffle(others, rng)].slice(0, 3).map((c) => c.id);
  return {
    reactionId: reaction.id,
    substrate,
    reagents,
    conditions: reaction.conditions,
    options: shuffle([answer, ...distractors], rng),
    answer,
  };
}

/** Points for an answer. Wrong answers cost 5. Fast correct answers earn a bonus. */
export function scoreAnswer(correct: boolean, elapsedMs: number): number {
  if (!correct) return -5;
  return 10 + (elapsedMs < 4000 ? 5 : elapsedMs < 8000 ? 2 : 0);
}
