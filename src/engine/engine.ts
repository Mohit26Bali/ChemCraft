// Deterministic reaction engine. The chemistry database decides every answer;
// nothing here guesses or generates products.
//
// A reaction attempt is: one starting compound ("substrate"), a set of
// reagents (catalog reagents and/or compounds from the inventory) and a
// set of conditions (at most one per group). The attempt only succeeds when
//   1. the substrate is one of the reaction's allowed substrates,
//   2. the chosen reagents equal the reaction's required reagent set, and
//   3. the chosen conditions match the required ones (extras are rejected).

import type { Compound, ConditionGroup, Difficulty, Reaction } from "../data/types";
import { DIFFICULTY_RANK, db as defaultDb, type Database } from "./db";
import { toleratedExtras } from "./validate";

export type Selection = { substrate: string; reagents: string[]; conditions: string[] };
export type AttemptContext = { available: ReadonlySet<string>; maxDifficulty: Difficulty };

export type FailureKind =
  | "not-available"
  | "no-reagent"
  | "no-reaction"
  | "wrong-reagents"
  | "missing-reagent"
  | "extra-reagent"
  | "incompatible"
  | "wrong-conditions"
  | "above-level";

export type Success = {
  ok: true;
  reaction: Reaction;
  /** -1 for the primary recipe, otherwise the index into acceptedAlternatives */
  optionIndex: number;
  products: string[];
  byproducts: string[];
  /** the compound carried forward by default (first product that is not water) */
  carry: string;
};

export type Failure = {
  ok: false;
  kind: FailureKind;
  title: string;
  message: string;
  details: string[];
  /** extra lines revealed by the "lab notebook" hint */
  hint: string[];
};

export type AttemptResult = Success | Failure;

export const NOT_IN_DATABASE = "Reaction not available in the current laboratory database.";

export const GROUP_LABELS: Record<ConditionGroup, string> = {
  setup: "Temperature / set-up",
  energy: "Light / pressure",
  medium: "Solvent / medium",
  ratio: "Proportions",
};

type Option = {
  reaction: Reaction;
  index: number;
  reagents: string[];
  conditions: string[];
  products: string[];
};

const setEq = (a: Iterable<string>, b: Iterable<string>) => {
  const A = new Set(a);
  const B = new Set(b);
  if (A.size !== B.size) return false;
  for (const x of A) if (!B.has(x)) return false;
  return true;
};

/** The reaction as run by one route: an alternative may change the equation and explanation. */
export function resolveRoute(reaction: Reaction, optionIndex: number): Reaction {
  const alt = optionIndex >= 0 ? reaction.acceptedAlternatives?.[optionIndex] : undefined;
  if (!alt) return reaction;
  return {
    ...reaction,
    balancedEquation: alt.balancedEquation ?? reaction.balancedEquation,
    stateEquation: alt.stateEquation ?? reaction.stateEquation,
    explanation: alt.explanation ?? reaction.explanation,
    observation: alt.observation ?? reaction.observation,
    conditions: alt.conditions,
    conditionNotes: undefined,
    // a different route need not share the mechanism
    mechanism: alt.balancedEquation && !alt.sameMechanism ? undefined : reaction.mechanism,
  };
}

export function createEngine(database: Database = defaultDb) {
  const { compounds, reagents, conditions } = database;

  const nameOf = (id: string): string => reagents.get(id)?.name ?? compounds.get(id)?.name ?? conditions.get(id)?.name ?? id;
  const condGroup = (id: string) => conditions.get(id)?.group;

  const playable = database.playable;

  function substratesOf(r: Reaction): string[] {
    return r.substrates ?? r.reactants;
  }

  function optionsFor(r: Reaction, substrate: string): Option[] {
    const primary: Option = {
      reaction: r,
      index: -1,
      reagents: [...r.reactants.filter((x) => x !== substrate), ...r.reagents],
      conditions: r.conditions,
      products: r.products,
    };
    const alts = (r.acceptedAlternatives ?? []).map((a, i) => ({
      reaction: r,
      index: i,
      reagents: a.reagents,
      conditions: a.conditions,
      products: a.products,
    }));
    return [primary, ...alts];
  }

  function carryOf(products: string[]): string {
    return products.find((p) => p !== "c_h2o") ?? products[0];
  }

  type CondEval = { wrong: string[]; missing: string[]; extra: string[]; score: number };

  function evalConditions(opt: Option, selected: Map<string, string>): CondEval {
    const wrong: string[] = [];
    const missing: string[] = [];
    const extra: string[] = [];
    const required = new Map<string, string>();
    for (const c of opt.conditions) {
      const g = condGroup(c);
      if (g) required.set(g, c);
    }
    const tolerated = toleratedExtras(opt.conditions, opt.reaction.optionalConditions, condGroup);
    for (const [g, req] of required) {
      const sel = selected.get(g);
      if (!sel) missing.push(req);
      else if (sel !== req) wrong.push(sel);
    }
    for (const [g, sel] of selected) {
      if (!required.has(g) && !tolerated.has(sel)) extra.push(sel);
    }
    return { wrong, missing, extra, score: wrong.length * 2 + missing.length + extra.length };
  }

  function describeRecipe(opt: Option): string[] {
    const lines: string[] = [];
    const reagentNames = opt.reagents.map(nameOf);
    lines.push(`Reagents: ${reagentNames.length ? reagentNames.join(" + ") : "none needed"}`);
    if (opt.conditions.length) {
      lines.push(`Conditions: ${opt.conditions.map(nameOf).join("; ")}`);
      for (const c of opt.conditions) {
        const note = opt.reaction.conditionNotes?.[c];
        if (note) lines.push(`• ${nameOf(c)}: ${note}`);
      }
    } else {
      lines.push("Conditions: none required");
    }
    return lines;
  }

  function fail(kind: FailureKind, title: string, message: string, details: string[] = [], hint: string[] = []): Failure {
    return { ok: false, kind, title, message, details, hint };
  }

  function attempt(sel: Selection, ctx: AttemptContext): AttemptResult {
    const sub = compounds.get(sel.substrate);
    if (!sub) return fail("no-reaction", "Unknown compound", NOT_IN_DATABASE);

    if (!ctx.available.has(sel.substrate)) {
      return fail("not-available", "Not in your inventory", `${sub.name} is not in your inventory yet. Make or collect it first.`);
    }
    for (const id of sel.reagents) {
      if (id.startsWith("c_") && !ctx.available.has(id)) {
        return fail("not-available", "Not in your inventory", `${nameOf(id)} is not in your inventory yet, so it cannot be used as a reagent.`);
      }
    }

    const chosen = new Set(sel.reagents);
    const candidates = playable.filter((r) => substratesOf(r).includes(sel.substrate));
    if (candidates.length === 0) {
      return fail("no-reaction", "No recorded reaction", NOT_IN_DATABASE, [`${sub.name} has no recorded reactions as a starting compound.`]);
    }
    const allOptions = candidates.flatMap((r) => optionsFor(r, sel.substrate));

    // ---- 1. reagents ------------------------------------------------------
    const reagentMatches = allOptions.filter((o) => setEq(o.reagents, chosen));
    if (reagentMatches.length === 0) return diagnoseReagents(sub, chosen, allOptions);

    // ---- 2. conditions ----------------------------------------------------
    // nothing chosen for temperature means the bench is at room temperature
    const selected = new Map<string, string>([["setup", "cond_rt"]]);
    for (const c of sel.conditions) {
      const g = condGroup(c);
      if (g) selected.set(g, c);
    }
    const evals = reagentMatches.map((o) => ({ o, e: evalConditions(o, selected) }));
    const okOnes = evals.filter((x) => x.e.score === 0);
    if (okOnes.length > 0) {
      okOnes.sort((a, b) => b.o.conditions.length - a.o.conditions.length);
      const best = okOnes[0].o;
      if (DIFFICULTY_RANK[best.reaction.difficulty] > DIFFICULTY_RANK[ctx.maxDifficulty]) {
        const label = best.reaction.difficulty === "intermediate" ? "Level 2 (Intermediate)" : "Level 3 (Advanced)";
        return fail(
          "above-level",
          "Beyond your current level",
          `That setup works in the lab, but it belongs to ${label} chemistry. Switch difficulty in Settings to run it and earn progress for it.`,
        );
      }
      return {
        ok: true,
        reaction: best.reaction,
        optionIndex: best.index,
        products: best.products,
        byproducts: best.reaction.byproducts ?? [],
        carry: carryOf(best.products),
      };
    }
    return diagnoseConditions(sub, reagentMatches, evals, selected);
  }

  function diagnoseReagents(sub: Compound, chosen: Set<string>, options: Option[]): Failure {
    const summary = (): string[] => {
      const seen = new Set<string>();
      const lines: string[] = [];
      for (const o of options) {
        if (o.index !== -1) continue;
        const key = `${o.reaction.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const names = o.reagents.map(nameOf);
        lines.push(`${o.reaction.subtype ?? o.reaction.reactionType}: ${names.length ? names.join(" + ") : "no reagent needed"}`);
      }
      return [`Recorded reactions for ${sub.name} use:`, ...lines];
    };

    if (chosen.size === 0) {
      return fail(
        "no-reagent",
        "Choose a reagent",
        `${sub.name} needs something to react with. Pick at least one reagent from the shelf.`,
        [],
        summary(),
      );
    }

    // near misses: the chosen set is a strict subset or superset of a recipe
    let bestSubset: { o: Option; missing: string[] } | null = null;
    let bestSuperset: { o: Option; extra: string[] } | null = null;
    for (const o of options) {
      const req = new Set(o.reagents);
      const missing = o.reagents.filter((x) => !chosen.has(x));
      const extra = [...chosen].filter((x) => !req.has(x));
      if (extra.length === 0 && missing.length > 0 && (!bestSubset || missing.length < bestSubset.missing.length)) bestSubset = { o, missing };
      if (missing.length === 0 && extra.length > 0 && (!bestSuperset || extra.length < bestSuperset.extra.length)) bestSuperset = { o, extra };
    }
    if (bestSubset) {
      const r = bestSubset.o.reaction;
      return fail(
        "missing-reagent",
        "Reagents incomplete",
        r.hints?.missingReagent ?? "Your reagent set is incomplete: this reaction needs something more, such as a second reactant or a catalyst.",
        [`You chose: ${[...chosen].map(nameOf).join(" + ")}`, `${bestSubset.missing.length === 1 ? "One more reagent is" : `${bestSubset.missing.length} more reagents are`} needed.`],
        [`Missing: ${bestSubset.missing.map(nameOf).join(" + ")}`, ...describeRecipe(bestSubset.o)],
      );
    }
    if (bestSuperset) {
      const names = bestSuperset.extra.map(nameOf).join(", ");
      return fail(
        "extra-reagent",
        "Too many reagents",
        `${names} ${bestSuperset.extra.length === 1 ? "plays" : "play"} no part in this reaction. Unneeded reagents can open up side reactions or a different product, so take ${bestSuperset.extra.length === 1 ? "it" : "them"} out.`,
        [`You chose: ${[...chosen].map(nameOf).join(" + ")}`],
        describeRecipe(bestSuperset.o),
      );
    }

    // reagent is chemically aimed at a functional group the substrate does not have
    for (const id of chosen) {
      const r = reagents.get(id);
      if (r?.targets && !r.targets.some((t) => sub.functionalGroups.includes(t))) {
        const parts = [`${r.name} acts on ${r.targets.join(", ")} groups, but ${sub.name} contains ${sub.functionalGroups.join(", ")}.`];
        if (r.limitation) parts.push(r.limitation);
        return fail("incompatible", "Reagent does not suit this compound", parts.join(" "), [], summary());
      }
    }

    return fail(
      "no-reaction",
      "No recorded reaction",
      NOT_IN_DATABASE,
      [`No recorded reaction for ${sub.name} with ${[...chosen].map(nameOf).join(" + ")}.`],
      summary(),
    );
  }

  function diagnoseConditions(
    sub: Compound,
    matches: Option[],
    evals: { o: Option; e: CondEval }[],
    selected: Map<string, string>,
  ): Failure {
    const sorted = [...evals].sort((a, b) => a.e.score - b.e.score);
    const { o, e } = sorted[0];
    const distinctReactions = new Set(matches.map((m) => m.reaction.id)).size;
    const lead =
      distinctReactions > 1
        ? `These reagents react with ${sub.name} in more than one way, and your conditions do not match any recorded outcome.`
        : `These reagents do react with ${sub.name}, but not under the conditions you chose.`;
    const details: string[] = [];
    for (const c of e.wrong) details.push(`${GROUP_LABELS[condGroup(c) as ConditionGroup]}: "${nameOf(c)}" does not suit this reaction.`);
    for (const c of e.missing) details.push(`${GROUP_LABELS[condGroup(c) as ConditionGroup]}: this procedure needs a specific choice here.`);
    for (const c of e.extra) details.push(`${GROUP_LABELS[condGroup(c) as ConditionGroup]}: "${nameOf(c)}" is not part of this procedure and could change the product.`);
    const why = o.reaction.hints?.wrongCondition;
    void selected;
    return fail("wrong-conditions", "Conditions do not fit", why ? `${lead} ${why}` : lead, details, describeRecipe(o));
  }

  // ---- queries used by the UI ---------------------------------------------

  /** Distinct reactions in which this compound can be the starting compound. */
  function reactionsForSubstrate(substrate: string, maxDifficulty: Difficulty): Reaction[] {
    return playable.filter(
      (r) => substratesOf(r).includes(substrate) && DIFFICULTY_RANK[r.difficulty] <= DIFFICULTY_RANK[maxDifficulty],
    );
  }

  function producers(compoundId: string): Reaction[] {
    return playable.filter((r) => r.products.includes(compoundId));
  }

  function consumers(compoundId: string): Reaction[] {
    return playable.filter((r) => r.reactants.includes(compoundId));
  }

  /** Compounds that can be formed directly from a compound (as a starting compound). */
  function nextCompounds(compoundId: string, maxDifficulty: Difficulty): { reaction: Reaction; product: string }[] {
    const out: { reaction: Reaction; product: string }[] = [];
    for (const r of reactionsForSubstrate(compoundId, maxDifficulty)) {
      for (const p of r.products) if (p !== "c_h2o" && p !== compoundId) out.push({ reaction: r, product: p });
    }
    return out;
  }

  /** Co-reactant compounds the player would still need to own for a reaction. */
  function missingCompoundReagents(r: Reaction, substrate: string, available: ReadonlySet<string>): string[] {
    return r.reactants.filter((x) => x !== substrate && !available.has(x));
  }

  /**
   * Finds valid reaction sequences from the starting compounds to the target
   * using only playable (verified) reactions. Returns shortest first.
   */
  function findPathways(
    starts: string[],
    target: string,
    opts: { maxSteps?: number; maxDifficulty?: Difficulty; limit?: number; stock?: ReadonlySet<string> } = {},
  ): string[][] {
    const maxSteps = opts.maxSteps ?? 4;
    let budget = 300000; // safety cap on search effort
    const maxDiff = opts.maxDifficulty ?? "advanced";
    const limit = opts.limit ?? 12;
    const stock = opts.stock ?? new Set(database.raw.compounds.filter((c) => c.stock).map((c) => c.id));
    const results: string[][] = [];
    const seen = new Set<string>();
    // only reactions that can feed the target, working backwards from it; without
    // this the search runs out of budget as the database grows
    const wanted = new Set([target]);
    const relevant = new Set<Reaction>();
    let grew = true;
    while (grew) {
      grew = false;
      for (const r of playable) {
        if (relevant.has(r) || DIFFICULTY_RANK[r.difficulty] > DIFFICULTY_RANK[maxDiff] || !r.products.some((p) => wanted.has(p))) continue;
        relevant.add(r);
        grew = true;
        for (const x of r.reactants) if (!stock.has(x)) wanted.add(x);
      }
    }
    const usable = playable.filter((r) => relevant.has(r));

    // A route is minimal when every step feeds a later step or the target.
    const isMinimal = (steps: string[]): boolean => {
      const needed = new Set([target]);
      for (let i = steps.length - 1; i >= 0; i--) {
        const r = database.reactionById.get(steps[i])!;
        if (!r.products.some((p) => needed.has(p))) return false;
        for (const x of r.reactants) if (!stock.has(x)) needed.add(x);
      }
      return true;
    };

    // `owned` = what this pathway has produced or started with (what a mission checks);
    // reagents may also come from the stockroom.
    const dfs = (owned: Set<string>, steps: string[]) => {
      if (budget-- <= 0) return;
      if (steps.length > 0 && owned.has(target)) {
        const key = steps.join(">");
        if (!seen.has(key) && isMinimal(steps)) {
          seen.add(key);
          results.push([...steps]);
        }
        return;
      }
      if (steps.length >= maxSteps) return;
      const available = new Set([...owned, ...stock]);
      for (const r of usable) {
        if (steps.includes(r.id)) continue;
        const canRun = substratesOf(r).some((s) => available.has(s)) && r.reactants.every((x) => available.has(x));
        if (!canRun) continue;
        if (r.products.every((p) => owned.has(p))) continue;
        const next = new Set(owned);
        for (const p of r.products) next.add(p);
        dfs(next, [...steps, r.id]);
      }
    };
    dfs(new Set(starts), []);
    results.sort((a, b) => a.length - b.length);
    return results.slice(0, limit);
  }

  return {
    db: database,
    attempt,
    nameOf,
    reactionsForSubstrate,
    producers,
    consumers,
    nextCompounds,
    missingCompoundReagents,
    findPathways,
    carryOf,
  };
}

export type Engine = ReturnType<typeof createEngine>;
export const engine: Engine = createEngine();
