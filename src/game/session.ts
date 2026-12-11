// Short-lived hand-off between the experiment screen and the result screen.
import type { Success } from "../engine/engine";
import type { Reward } from "./state";

export type LastResult = {
  success: Success;
  substrate: string;
  reagents: string[];
  conditions: string[];
  reward: Reward;
  missionId: string | null;
  at: number;
};

let last: LastResult | null = null;
export const setLastResult = (r: LastResult) => {
  last = r;
};
export const getLastResult = () => last;
