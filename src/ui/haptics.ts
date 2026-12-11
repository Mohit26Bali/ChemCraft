import * as Haptics from "expo-haptics";
import { getState } from "../game/store";

export function haptic(kind: "tap" | "success" | "error") {
  if (!getState().settings.haptics) return;
  try {
    if (kind === "tap") void Haptics.selectionAsync();
    else void Haptics.notificationAsync(kind === "success" ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error);
  } catch {
    /* not available on this platform */
  }
}
