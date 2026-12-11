// React binding for the game state: a tiny external store with debounced
// persistence to AsyncStorage. All rules live in state.ts; this file only
// wires them to React and storage.

import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";
import type { Difficulty, Mission } from "../data/types";
import type { Success } from "../engine/engine";
import { clearState, loadState, saveState } from "../storage/persist";
import * as S from "./state";

let state: S.GameState = S.DEFAULT_STATE;
let hydrated = false;
let saveTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const notify = () => listeners.forEach((l) => l());

export const getState = () => state;

function persistSoon() {
  if (!hydrated) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveState(AsyncStorage, state).catch(() => {});
  }, 250);
}

export async function persistNow() {
  if (!hydrated) return;
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  try {
    await saveState(AsyncStorage, state);
  } catch {
    /* storage failures must never crash the game */
  }
}

function set(next: S.GameState) {
  if (next === state) return;
  state = next;
  notify();
  persistSoon();
}

export function useGame(): S.GameState {
  return useSyncExternalStore(subscribe, getState, getState);
}

let hydratedListeners = new Set<() => void>();
export function useHydrated(): boolean {
  return useSyncExternalStore(
    (l) => {
      hydratedListeners.add(l);
      return () => hydratedListeners.delete(l);
    },
    () => hydrated,
    () => hydrated,
  );
}

let started = false;
export async function hydrate() {
  if (started) return;
  started = true;
  state = await loadState(AsyncStorage);
  state = S.refreshMissions(state);
  hydrated = true;
  notify();
  hydratedListeners.forEach((l) => l());
  AppState.addEventListener("change", (s) => {
    if (s !== "active") void persistNow();
  });
}

export const actions = {
  setOnboarded: () => set({ ...state, onboarded: true }),
  setDifficulty: (d: Difficulty) => set(S.setDifficulty(state, d)),
  setMode: (m: S.Mode) => set(S.setMode(state, m)),
  updateSettings: (p: Partial<S.Settings>) => set(S.updateSettings(state, p)),

  applyResult(success: Success, opts: { missionId?: string | null; selection: { substrate: string; reagents: string[]; conditions: string[] } }): S.Reward {
    const { state: next, reward } = S.applyReaction(state, success, opts);
    set(next);
    return reward;
  },
  failure: () => set(S.recordFailure(state)),
  solve(reactionId: string, kind: keyof typeof S.CHALLENGE_XP): S.Reward {
    const { state: next, reward } = S.solveChallenge(state, reactionId, kind);
    set(next);
    return reward;
  },
  startMission: (m: Mission) => set(S.startMission(state, m)),
  resetPathway: (m: Mission) => set(S.resetPathway(state, m)),
  undoStep: (m: Mission) => set(S.undoLastStep(state, m)),
  hint(m: Mission): number | null {
    const res = S.takeHint(state, m);
    if (!res) return null;
    set(res.state);
    return res.index;
  },
  refreshMissions: () => set(S.refreshMissions(state)),
  /** development only: every compound, to test reactions directly */
  unlockAll: (ids: string[]) => set({ ...state, discoveredCompounds: ids }),
  spend(amount: number): boolean {
    const next = S.spendCredits(state, amount);
    if (!next) return false;
    set(next);
    return true;
  },
  recordRush(score: number, correct: string[]): number {
    const { state: next, xp } = S.recordRush(state, score, correct);
    set(next);
    return xp;
  },
  async resetProgress() {
    state = S.resetProgress();
    notify();
    await clearState(AsyncStorage);
    await persistNow();
  },
};
