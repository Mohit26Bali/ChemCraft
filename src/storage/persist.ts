// Local persistence. Works with any key-value store that has the
// AsyncStorage interface, so the same code is tested with an in-memory store.

import { DEFAULT_STATE, levelFromXp, type GameState, type Pathway } from "../game/state";
import { db as defaultDb, type Database } from "../engine/db";

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const STATE_KEY = "chemcraft/state/v1";

export function memoryStore(initial: Record<string, string> = {}): KeyValueStore & { dump(): Record<string, string> } {
  const map = new Map(Object.entries(initial));
  return {
    async getItem(k) {
      return map.has(k) ? map.get(k)! : null;
    },
    async setItem(k, v) {
      map.set(k, v);
    },
    async removeItem(k) {
      map.delete(k);
    },
    dump() {
      return Object.fromEntries(map);
    },
  };
}

const strArr = (v: unknown, valid?: (s: string) => boolean): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && (!valid || valid(x))))] : [];

/** Merge stored data into defaults and drop ids that no longer exist in the database. */
export function sanitizeState(raw: unknown, database: Database = defaultDb): GameState {
  const d = DEFAULT_STATE;
  if (!raw || typeof raw !== "object") return { ...d, settings: { ...d.settings } };
  const s = raw as Record<string, unknown>;
  const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback);
  const hasC = (id: string) => database.compounds.has(id);
  const hasR = (id: string) => database.raw.reactions.some((r) => r.id === id);
  const hasM = (id: string) => database.missions.some((m) => m.id === id);
  const diffs = ["beginner", "intermediate", "advanced"];
  const modes = ["free", "synthesis", "rush", "atlas"];
  const fams = ["hydrocarbons", "derivatives", "alcohols", "carbonyl", "acids", "esters", "aromatic", "inorganic"];

  const pathways: Record<string, Pathway> = {};
  if (s.pathways && typeof s.pathways === "object") {
    for (const [mid, p] of Object.entries(s.pathways as Record<string, any>)) {
      if (!hasM(mid) || !p || !Array.isArray(p.steps)) continue;
      pathways[mid] = {
        missionId: mid,
        pool: strArr(p.pool, hasC),
        steps: p.steps
          .filter((st: any) => st && typeof st.reactionId === "string" && hasR(st.reactionId))
          .map((st: any) => ({
            reactionId: st.reactionId,
            substrate: String(st.substrate),
            reagents: strArr(st.reagents),
            conditions: strArr(st.conditions),
            products: strArr(st.products, hasC),
          })),
      };
    }
  }
  const hints: Record<string, number> = {};
  if (s.hintsUsed && typeof s.hintsUsed === "object") {
    for (const [k, v] of Object.entries(s.hintsUsed as Record<string, unknown>)) if (hasM(k) && typeof v === "number") hints[k] = v;
  }
  const st = (s.stats ?? {}) as Record<string, unknown>;
  const se = (s.settings ?? {}) as Record<string, unknown>;
  const xp = num(s.xp, 0);
  const activeMissionId = typeof s.activeMissionId === "string" && hasM(s.activeMissionId) ? s.activeMissionId : null;
  return {
    version: 1,
    onboarded: s.onboarded === true,
    difficulty: diffs.includes(s.difficulty as string) ? (s.difficulty as GameState["difficulty"]) : d.difficulty,
    mode: modes.includes(s.mode as string) ? (s.mode as GameState["mode"]) : d.mode,
    xp,
    credits: num(s.credits, d.credits),
    level: levelFromXp(xp),
    discoveredCompounds: strArr(s.discoveredCompounds, hasC),
    suppliedCompounds: strArr(s.suppliedCompounds, hasC),
    discoveredReactions: strArr(s.discoveredReactions, hasR),
    completedMissions: strArr(s.completedMissions, hasM),
    unlockedFamilies: [...new Set([...d.unlockedFamilies, ...strArr(s.unlockedFamilies, (f) => fams.includes(f))])] as GameState["unlockedFamilies"],
    solved: strArr(s.solved),
    rushMastered: strArr(s.rushMastered, hasR),
    pathways,
    activeMissionId,
    hintsUsed: hints,
    rushHighScore: num(s.rushHighScore, 0),
    stats: {
      experiments: num(st.experiments, 0),
      successes: num(st.successes, 0),
      failures: num(st.failures, 0),
      rushPlayed: num(st.rushPlayed, 0),
    },
    settings: {
      haptics: se.haptics !== false,
      showLockedNames: se.showLockedNames === true,
      oxidationStates: se.oxidationStates === "always" ? "always" : "auto",
    },
  };
}

export async function loadState(kv: KeyValueStore, database: Database = defaultDb): Promise<GameState> {
  try {
    const text = await kv.getItem(STATE_KEY);
    if (!text) return sanitizeState(null, database);
    return sanitizeState(JSON.parse(text), database);
  } catch {
    // corrupted storage: start fresh rather than crash
    return sanitizeState(null, database);
  }
}

export async function saveState(kv: KeyValueStore, state: GameState): Promise<void> {
  await kv.setItem(STATE_KEY, JSON.stringify(state));
}

export async function clearState(kv: KeyValueStore): Promise<void> {
  await kv.removeItem(STATE_KEY);
}
