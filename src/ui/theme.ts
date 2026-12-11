import { Platform } from "react-native";
import type { Difficulty } from "../data/types";

export const colors = {
  bg: "#070B16",
  bg2: "#0C1630",
  surface: "rgba(255,255,255,0.06)",
  surfaceStrong: "rgba(255,255,255,0.11)",
  border: "rgba(150,200,255,0.18)",
  text: "#E8F1FF",
  muted: "#93A7C4",
  faint: "#5F7391",
  cyan: "#22D3EE",
  teal: "#2DD4BF",
  amber: "#FBBF24",
  green: "#34D399",
  red: "#F87171",
  violet: "#A78BFA",
  blue: "#60A5FA",
  orange: "#FB923C",
};

export const difficultyColor: Record<Difficulty, string> = {
  beginner: "#2DD4BF",
  intermediate: "#60A5FA",
  advanced: "#C084FC",
};

export const difficultyLabel: Record<Difficulty, string> = {
  beginner: "Level 1 · Beginner",
  intermediate: "Level 2 · Intermediate",
  advanced: "Level 3 · Advanced",
};

export const familyColor: Record<string, string> = {
  hydrocarbons: "#34D399",
  derivatives: "#FB923C",
  alcohols: "#60A5FA",
  carbonyl: "#F472B6",
  acids: "#F87171",
  esters: "#FBBF24",
  aromatic: "#A78BFA",
  inorganic: "#22D3EE",
};

export const radius = { sm: 10, md: 16, lg: 22, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const mono = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }) as string;
export const MIN_TOUCH = 48;
