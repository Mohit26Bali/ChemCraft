import React from "react";
import { Text, View } from "react-native";
import { prettyEquation, prettyFormula } from "../chem/formula";
import { STRUCTURES } from "../data/structures";
import type { Compound } from "../data/types";
import { StructureView } from "./StructureView";
import { colors, mono } from "./theme";

export function Formula({ compound, size = 20, color = colors.cyan }: { compound: Compound; size?: number; color?: string }) {
  return <Text style={{ color, fontFamily: mono, fontSize: size, fontWeight: "700" }}>{prettyFormula(compound.condensed ?? compound.formula)}</Text>;
}

/** Structure diagram when we have a verified drawing, otherwise a clear formula (never an invented picture). */
export function CompoundVisual({
  compound,
  width = 280,
  height = 170,
  highlight,
  dim,
}: {
  compound: Compound;
  width?: number;
  height?: number;
  highlight?: string | null;
  dim?: boolean;
}) {
  const s = STRUCTURES[compound.id];
  if (compound.polymer) {
    return (
      <View style={{ width, height, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: dim ? colors.faint : colors.cyan, fontFamily: mono, fontSize: Math.min(26, width / 9), fontWeight: "800" }}>–(CH₂CH₂)ₙ–</Text>
      </View>
    );
  }
  if (s) return <StructureView structure={s} width={width} height={height} highlight={highlight} dim={dim} />;
  return (
    <View style={{ width, height, alignItems: "center", justifyContent: "center", gap: 6 }}>
      <Text style={{ color: dim ? colors.faint : colors.cyan, fontFamily: mono, fontSize: Math.min(34, width / Math.max(6, prettyFormula(compound.formula).length) * 1.6), fontWeight: "800" }}>
        {prettyFormula(compound.formula)}
      </Text>
      {compound.ions ? (
        <Text style={{ color: colors.muted, fontFamily: mono, fontSize: 13 }}>{prettyEquation(compound.ions).replace(/ \+ /g, "  ·  ")}</Text>
      ) : (
        <Text style={{ color: colors.faint, fontSize: 12 }}>No structure diagram stored</Text>
      )}
    </View>
  );
}
