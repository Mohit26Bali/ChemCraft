import React from "react";
import Svg, { Circle, G, Line, Text as SvgText } from "react-native-svg";
import type { Structure } from "../data/types";
import { colors } from "./theme";

const ELEMENT_COLOR: Record<string, string> = {
  O: "#F87171",
  N: "#60A5FA",
  Br: "#FB923C",
  Cl: "#4ADE80",
  Mg: "#C4B5FD",
  F: "#4ADE80",
  I: "#A78BFA",
  Na: "#A78BFA",
  K: "#A78BFA",
  H: "#E8F1FF",
  C: "#E8F1FF",
};

/**
 * Draws a structure from its atom/bond list. Carbon atoms without a label are
 * plain vertices (skeletal formula); labelled atoms (heteroatoms, CH₃ …) break
 * the bonds around them. A functional group can be highlighted.
 */
export function StructureView({
  structure,
  width = 280,
  height = 170,
  highlight,
  maxBond = 46,
  dim = false,
}: {
  structure: Structure;
  width?: number;
  height?: number;
  highlight?: string | null;
  maxBond?: number;
  dim?: boolean;
}) {
  const { atoms, bonds } = structure;
  const xs = atoms.map((a) => a.x);
  const ys = atoms.map((a) => a.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const pad = Math.min(26, Math.min(width, height) * 0.14);
  const spanX = Math.max(maxX - minX, 0.001);
  const spanY = Math.max(maxY - minY, 0.001);
  // leave room for half of the longest end label, so "CH₃" is not cut off
  const longest = Math.max(0, ...atoms.map((a) => (a.label ?? (a.el === "C" ? "" : a.el)).length));
  const padX = Math.max(pad, longest * 5 + 4);
  const scale = Math.min((width - 2 * padX) / spanX, (height - 2 * pad) / spanY, maxBond);
  const fs = Math.max(8, Math.min(16, scale * 0.4));
  const ox = (width - spanX * scale) / 2;
  const oy = (height - spanY * scale) / 2;
  const px = (x: number) => ox + (x - minX) * scale;
  const py = (y: number) => oy + (maxY - y) * scale; // y axis flipped for the screen

  const showLabel = (i: number) => !!atoms[i].label || atoms[i].el !== "C";
  const labelText = (i: number) => atoms[i].label ?? atoms[i].el;
  const radiusOf = (i: number) => (showLabel(i) ? Math.max(fs * 0.55, labelText(i).length * fs * 0.33 + fs * 0.2) : 0);
  const group = highlight ? new Set(highlight && structure.groups[highlight] ? structure.groups[highlight] : []) : new Set<number>();
  const base = dim ? colors.faint : colors.text;

  const lines: React.ReactElement[] = [];
  bonds.forEach(([a, b, order], bi) => {
    let x1 = px(atoms[a].x);
    let y1 = py(atoms[a].y);
    let x2 = px(atoms[b].x);
    let y2 = py(atoms[b].y);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const ra = radiusOf(a);
    const rb = radiusOf(b);
    x1 += ux * ra;
    y1 += uy * ra;
    x2 -= ux * rb;
    y2 -= uy * rb;
    const nx = -uy;
    const ny = ux;
    const lit = group.has(a) && group.has(b);
    const stroke = lit ? colors.amber : base;
    const sw = lit ? 3.2 : 2.4;
    const offsets = order === 1 ? [0] : order === 2 ? [-3.2, 3.2] : [-4.5, 0, 4.5];
    offsets.forEach((o, k) => {
      lines.push(<Line key={`b${bi}-${k}`} x1={x1 + nx * o} y1={y1 + ny * o} x2={x2 + nx * o} y2={y2 + ny * o} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />);
    });
  });

  return (
    <Svg width={width} height={height} accessibilityLabel="Molecular structure diagram">
      {group.size > 0 &&
        [...group].map((i) => <Circle key={`g${i}`} cx={px(atoms[i].x)} cy={py(atoms[i].y)} r={showLabel(i) ? fs : fs * 0.7} fill={colors.amber} opacity={0.16} />)}
      <G>{lines}</G>
      {atoms.map((a, i) =>
        showLabel(i) ? (
          <SvgText
            key={`t${i}`}
            x={px(a.x)}
            y={py(a.y) + fs * 0.34}
            fontSize={fs}
            fontWeight="700"
            textAnchor="middle"
            fill={group.has(i) ? colors.amber : dim ? colors.faint : ELEMENT_COLOR[a.el] ?? colors.text}
          >
            {labelText(i)}
          </SvgText>
        ) : null,
      )}
    </Svg>
  );
}
