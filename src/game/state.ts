// Pure game state and progression rules (no React, no storage).
// Every function takes a state and returns a new state, so everything is
// unit-testable and the store/persistence layers stay thin.

import type { Difficulty, Family, Mission, Reaction } from "../data/types";
import { db as defaultDb, DIFFICULTY_RANK, type Database } from "../engine/db";
import type { Success } from "../engine/engine";

export type Mode = "free" | "synthesis" | "rush" | "atlas";

export type PathStep = {
  reactionId: string;
  substrate: string;
  reagents: string[];
  conditions: string[];
  products: string[];
};

export type Pathway = { missionId: string; pool: string[]; steps: PathStep[] };

export type Settings = {
  haptics: boolean;
  /** show names of undiscovered compounds in the network */
  showLockedNames: boolean;
  /** show oxidation states: only from Intermediate up (auto) or always */
  oxidationStates: "auto" | "always";
};

export type GameState = {
  version: 1;
  onboarded: boolean;
  difficulty: Difficulty;
  mode: Mode;
  xp: number;
  credits: number;
  level: number;
  discoveredCompounds: string[];
  suppliedCompounds: string[];
  discoveredReactions: string[];
  completedMissions: string[];
  unlockedFamilies: Family[];
  /** "<reactionId>:<challenge>" keys for one-time lab challenges (balance, classify, redox, mechanism, yield) */
  solved: string[];
  /** reactions already answered correctly in Reaction Rush (XP only once) */
  rushMastered: string[];
  pathways: Record<string, Pathway>;
  activeMissionId: string | null;
  hintsUsed: Record<string, number>;
  rushHighScore: number;
  stats: { experiments: number; successes: number; failures: number; rushPlayed: number };
  settings: Settings;
};

export const DEFAULT_STATE: GameState = {
  version: 1,
  onboarded: false,
  difficulty: "beginner",
  mode: "free",
  xp: 0,
  credits: 30,
  level: 1,
  discoveredCompounds: [],
  suppliedCompounds: [],
  discoveredReactions: [],
  completedMissions: [],
  unlockedFamilies: ["hydrocarbons", "inorganic"],
  solved: [],
  rushMastered: [],
  pathways: {},
  activeMissionId: null,
  hintsUsed: {},
  rushHighScore: 0,
  stats: { experiments: 0, successes: 0, failures: 0, rushPlayed: 0 },
  settings: { haptics: true, showLockedNames: false, oxidationStates: "auto" },
};

export const XP_FOR_REACTION: Record<Difficulty, number> = { beginner: 20, intermediate: 30, advanced: 45 };
export const CREDITS_FOR_REACTION: Record<Difficulty, number> = { beginner: 10, intermediate: 15, advanced: 25 };
export const XP_FOR_COMPOUND = 10;
export const CREDITS_FOR_COMPOUND = 5;

export const CHALLENGE_XP: Record<string, number> = { balance: 12, classify: 8, redox: 10, mechanism: 12, yield: 12 };
export const HINT_COSTS = [0, 5, 10];

export function levelFromXp(xp: number): number {
  return Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
}
export function xpForLevel(level: number): number {
  return 50 * (level - 1) * (level - 1);
}

export function stockIds(database: Database = defaultDb): Set<string> {
  return new Set(database.raw.compounds.filter((c) => c.stock).map((c) => c.id));
}

/** Compounds available in the Free Lab. */
export function inventory(state: GameState, database: Database = defaultDb): Set<string> {
  return new Set([...stockIds(database), ...state.discoveredCompounds, ...state.suppliedCompounds]);
}

/** Compounds available while building a mission pathway (stockroom + the pathway's own pool). */
export function missionAvailable(state: GameState, missionId: string, database: Database = defaultDb): Set<string> {
  const pw = state.pathways[missionId];
  return new Set([...stockIds(database), ...(pw?.pool ?? [])]);
}

export type Reward = {
  xp: number;
  credits: number;
  newReaction: boolean;
  newCompounds: string[];
  completedMissions: Mission[];
  levelUp: boolean;
};

const EMPTY_REWARD: Reward = { xp: 0, credits: 0, newReaction: false, newCompounds: [], completedMissions: [], levelUp: false };

function withXp(state: GameState, xp: number, credits: number): GameState {
  const nextXp = state.xp + xp;
  return { ...state, xp: nextXp, credits: state.credits + credits, level: levelFromXp(nextXp) };
}

export function recordFailure(state: GameState): GameState {
  return { ...state, stats: { ...state.stats, experiments: state.stats.experiments + 1, failures: state.stats.failures + 1 } };
}

/**
 * Applies a successful reaction. Progress is only awarded for NEW discoveries:
 * repeating a reaction (or re-making a compound) gives no XP or credits.
 */
export function applyReaction(
  state: GameState,
  success: Success,
  opts: { missionId?: string | null; selection?: { substrate: string; reagents: string[]; conditions: string[] } } = {},
  database: Database = defaultDb,
): { state: GameState; reward: Reward } {
  const r = success.reaction;
  let next: GameState = { ...state, stats: { ...state.stats, experiments: state.stats.experiments + 1, successes: state.stats.successes + 1 } };
  let xp = 0;
  let credits = 0;
  const newReaction = !state.discoveredReactions.includes(r.id);
  if (newReaction) {
    xp += XP_FOR_REACTION[r.difficulty];
    credits += CREDITS_FOR_REACTION[r.difficulty];
    next = { ...next, discoveredReactions: [...next.discoveredReactions, r.id] };
  }
  const stock = stockIds(database);
  const newCompounds: string[] = [];
  for (const p of success.products) {
    if (stock.has(p) || next.discoveredCompounds.includes(p)) continue;
    newCompounds.push(p);
    xp += XP_FOR_COMPOUND;
    credits += CREDITS_FOR_COMPOUND;
  }
  if (newCompounds.length) next = { ...next, discoveredCompounds: [...next.discoveredCompounds, ...newCompounds] };

  // mission pathway bookkeeping
  const missionId = opts.missionId ?? null;
  if (missionId && next.pathways[missionId] && opts.selection) {
    const pw = next.pathways[missionId];
    const step: PathStep = {
      reactionId: r.id,
      substrate: opts.selection.substrate,
      reagents: opts.selection.reagents,
      conditions: opts.selection.conditions,
      products: success.products,
    };
    const pool = [...new Set([...pw.pool, ...success.products])];
    next = { ...next, pathways: { ...next.pathways, [missionId]: { ...pw, pool, steps: [...pw.steps, step] } } };
  }

  const before = next.level;
  next = withXp(next, xp, credits);
  const missionResult = completeEligibleMissions(next, database);
  next = missionResult.state;
  const reward: Reward = {
    xp: xp + missionResult.xp,
    credits: credits + missionResult.credits,
    newReaction,
    newCompounds,
    completedMissions: missionResult.completed,
    levelUp: next.level > before,
  };
  return { state: next, reward };
}

/** One-time bonus for answering a lab challenge (balance/classify/redox/mechanism/yield). */
export function solveChallenge(
  state: GameState,
  reactionId: string,
  kind: keyof typeof CHALLENGE_XP,
  database: Database = defaultDb,
): { state: GameState; reward: Reward } {
  const key = `${reactionId}:${kind}`;
  if (state.solved.includes(key)) return { state, reward: EMPTY_REWARD };
  const xp = CHALLENGE_XP[kind] ?? 0;
  const before = state.level;
  let next: GameState = withXp({ ...state, solved: [...state.solved, key] }, xp, Math.ceil(xp / 3));
  const m = completeEligibleMissions(next, database);
  next = m.state;
  return {
    state: next,
    reward: { ...EMPTY_REWARD, xp: xp + m.xp, credits: Math.ceil(xp / 3) + m.credits, completedMissions: m.completed, levelUp: next.level > before },
  };
}

// ---- missions ----------------------------------------------------------------

export function missionUnlocked(state: GameState, mission: Mission): boolean {
  return mission.requires.every((id) => state.completedMissions.includes(id));
}

export function missionWithinLevel(state: GameState, mission: Mission): boolean {
  return DIFFICULTY_RANK[mission.difficulty] <= DIFFICULTY_RANK[state.difficulty];
}

export type MissionProgress = { label: string; done: boolean }[];

export function missionProgress(state: GameState, mission: Mission): MissionProgress {
  const rx = mission.requiredReactions ?? [];
  const items: MissionProgress = [];
  switch (mission.kind) {
    case "discover":
      for (const id of rx) items.push({ label: `Discover ${id.replace(/^rx_/, "").replace(/_/g, " ")}`, done: state.discoveredReactions.includes(id) });
      break;
    case "balance":
      for (const id of rx) {
        items.push({ label: `Run ${id.replace(/^rx_/, "").replace(/_/g, " ")}`, done: state.discoveredReactions.includes(id) });
        items.push({ label: "Balance its equation", done: state.solved.includes(`${id}:balance`) });
      }
      break;
    case "redox":
      items.push({ label: "Run a redox reaction", done: rx.some((id) => state.discoveredReactions.includes(id)) });
      items.push({ label: "Identify the oxidation correctly", done: rx.some((id) => state.solved.includes(`${id}:redox`)) });
      break;
    case "pathway": {
      const pw = state.pathways[mission.id];
      items.push({ label: "Run at least one reaction step", done: !!pw && pw.steps.length > 0 });
      for (const t of mission.targetCompounds) {
        items.push({ label: `Reach ${defaultDb.compounds.get(t)?.name ?? t}`, done: !!pw && pw.steps.length > 0 && pw.pool.includes(t) });
      }
      break;
    }
  }
  return items;
}

export function isMissionComplete(state: GameState, mission: Mission): boolean {
  const items = missionProgress(state, mission);
  return items.length > 0 && items.every((i) => i.done);
}

export function completeEligibleMissions(
  state: GameState,
  database: Database = defaultDb,
): { state: GameState; xp: number; credits: number; completed: Mission[] } {
  let next = state;
  let xp = 0;
  let credits = 0;
  const completed: Mission[] = [];
  for (const m of database.missions) {
    if (next.completedMissions.includes(m.id)) continue;
    if (!missionUnlocked(next, m) || !missionWithinLevel(next, m)) continue;
    if (!isMissionComplete(next, m)) continue;
    completed.push(m);
    xp += m.reward.xp;
    credits += m.reward.credits;
    next = {
      ...next,
      completedMissions: [...next.completedMissions, m.id],
      unlockedFamilies: [...new Set([...next.unlockedFamilies, ...m.unlocksFamilies, m.family])],
    };
  }
  if (xp || credits) next = withXp(next, xp, credits);
  return { state: next, xp, credits, completed };
}

/** Re-checks all missions (e.g. when the Missions tab opens). */
export function refreshMissions(state: GameState, database: Database = defaultDb): GameState {
  return completeEligibleMissions(state, database).state;
}

export function startMission(state: GameState, mission: Mission, database: Database = defaultDb): GameState {
  const stock = stockIds(database);
  const supplied = mission.startingCompounds.filter((c) => !stock.has(c) && !state.suppliedCompounds.includes(c));
  const pathways = state.pathways[mission.id]
    ? state.pathways
    : { ...state.pathways, [mission.id]: { missionId: mission.id, pool: [...mission.startingCompounds], steps: [] } };
  return { ...state, mode: "synthesis", activeMissionId: mission.id, pathways, suppliedCompounds: [...state.suppliedCompounds, ...supplied] };
}

export function resetPathway(state: GameState, mission: Mission): GameState {
  const pathways = { ...state.pathways };
  delete pathways[mission.id];
  return startMission({ ...state, pathways }, mission);
}

export function undoLastStep(state: GameState, mission: Mission): GameState {
  const pw = state.pathways[mission.id];
  if (!pw || pw.steps.length === 0) return state;
  const steps = pw.steps.slice(0, -1);
  const pool = [...new Set([...mission.startingCompounds, ...steps.flatMap((s) => s.products)])];
  return { ...state, pathways: { ...state.pathways, [mission.id]: { ...pw, steps, pool } } };
}

/** Reveals the next hint. Returns null when the player cannot afford it. */
export function takeHint(state: GameState, mission: Mission): { state: GameState; index: number } | null {
  const used = state.hintsUsed[mission.id] ?? 0;
  if (used >= mission.hints.length) return null;
  const cost = HINT_COSTS[Math.min(used, HINT_COSTS.length - 1)];
  if (state.credits < cost) return null;
  return { state: { ...state, credits: state.credits - cost, hintsUsed: { ...state.hintsUsed, [mission.id]: used + 1 } }, index: used };
}

export function hintCost(state: GameState, mission: Mission): number {
  const used = state.hintsUsed[mission.id] ?? 0;
  return HINT_COSTS[Math.min(used, HINT_COSTS.length - 1)];
}

export function familyUnlocked(state: GameState, family: Family, database: Database = defaultDb): boolean {
  if (state.unlockedFamilies.includes(family)) return true;
  // a family also counts as unlocked once the player holds one of its compounds
  return database.raw.compounds.some(
    (c) => c.family === family && !c.stock && (state.discoveredCompounds.includes(c.id) || state.suppliedCompounds.includes(c.id)),
  );
}

// ---- Reaction Rush ---------------------------------------------------------------

export function recordRush(state: GameState, score: number, correctReactionIds: string[]): { state: GameState; xp: number } {
  const fresh = [...new Set(correctReactionIds)].filter((id) => !state.rushMastered.includes(id));
  const xp = fresh.length * 5;
  const before = state;
  let next: GameState = {
    ...state,
    rushMastered: [...state.rushMastered, ...fresh],
    rushHighScore: Math.max(state.rushHighScore, score),
    stats: { ...state.stats, rushPlayed: state.stats.rushPlayed + 1 },
  };
  next = withXp(next, xp, fresh.length * 2);
  void before;
  return { state: next, xp };
}

/** Spends credits; returns null when the player cannot afford it. */
export function spendCredits(state: GameState, amount: number): GameState | null {
  if (amount <= 0) return state;
  if (state.credits < amount) return null;
  return { ...state, credits: state.credits - amount };
}

// ---- simple setters -----------------------------------------------------------------

export function setDifficulty(state: GameState, difficulty: Difficulty): GameState {
  return { ...state, difficulty };
}
export function setMode(state: GameState, mode: Mode): GameState {
  return { ...state, mode };
}
export function updateSettings(state: GameState, patch: Partial<Settings>): GameState {
  return { ...state, settings: { ...state.settings, ...patch } };
}
export function resetProgress(): GameState {
  return { ...DEFAULT_STATE, settings: { ...DEFAULT_STATE.settings } };
}

export function shouldShowOxidationStates(state: GameState): boolean {
  return state.settings.oxidationStates === "always" || DIFFICULTY_RANK[state.difficulty] >= 2;
}

export function reactionAllowed(state: GameState, r: Reaction): boolean {
  return DIFFICULTY_RANK[r.difficulty] <= DIFFICULTY_RANK[state.difficulty];
}
