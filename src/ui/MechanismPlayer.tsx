// Steps through a mechanism: curly arrows on each frame, then the atoms move
// to the next one.
import React, { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";
import { bondKey, formalCharge, type Arrow, type AtomEl, type Frame, type Mechanism } from "../chem/mechanism";
import { Body, Button, Muted } from "./components";
import { colors } from "./theme";

type Point = [number, number];

const ATOM_COLOR: Record<AtomEl, string> = { C: colors.text, H: colors.muted, O: colors.red, N: colors.blue, Br: colors.orange, Cl: colors.green, Mg: colors.green, CH: colors.text, Me: colors.text, Et: colors.text, SO3H: colors.amber, FeBr3: colors.violet };
const RADIUS: Record<AtomEl, number> = { C: 12, H: 9, O: 12, N: 12, Br: 15, Cl: 15, Mg: 15, CH: 13, Me: 16, Et: 27, SO3H: 21, FeBr3: 24 };
const TEXT: Partial<Record<AtomEl, string>> = { Me: "CH₃", Et: "CH₃CH₂", SO3H: "SO₃H", FeBr3: "FeBr₃" };
const DURATION = 900;

const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const angle = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const polar = (p: Point, a: number, r: number): Point => [p[0] + Math.cos(a) * r, p[1] + Math.sin(a) * r];
const apart = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Where an atom's lone pairs sit: away from its bonds, one facing any arrow that starts there. */
function lonePairAngles(m: Mechanism, f: Frame, atom: string, pairs: number): number[] {
  const taken = f.bonds.filter(([a, b]) => a === atom || b === atom).map(([a, b]) => angle(f.pos[atom], f.pos[a === atom ? b : a]));
  const out: number[] = [];
  const arrow = f.arrows?.find((x) => "lone" in x.from && x.from.lone === atom);
  if (arrow && "bond" in arrow.to) {
    const other = arrow.to.bond.find((x) => x !== atom)!;
    // a pair folding into an existing bond starts beside it, so the arrow can be seen
    const folding = f.bonds.some(([x, y]) => bondKey(x, y) === bondKey(atom, other));
    out.push(angle(f.pos[atom], f.pos[other]) - (folding ? Math.sign(arrow.bend ?? 26) * 1.5 : 0));
  }
  const slots = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6 - Math.PI / 2);
  while (out.length < pairs) {
    const room = (s: number) => Math.min(Math.PI, ...[...taken, ...out].map((x) => apart(s, x)));
    out.push(slots.reduce((best, s) => (room(s) > room(best) ? s : best)));
  }
  return out;
}

function arrowPath(m: Mechanism, f: Frame, { from, to, bend = 26, single }: Arrow) {
  let start: Point;
  let end: Point;
  const middle = (b: [string, string]) => mix(f.pos[b[0]], f.pos[b[1]], 0.5);
  if ("lone" in from) {
    const pairs = Math.ceil((f.lone[from.lone] ?? 0) / 2);
    start = polar(f.pos[from.lone], lonePairAngles(m, f, from.lone, pairs)[0], RADIUS[m.atoms[from.lone]] + 6);
  } else start = middle(from.bond);
  if ("atom" in to) {
    // swing out from the bond and land on the side of the atom
    const centre = f.pos[to.atom];
    const out = polar(mix(start, centre, 0.5), angle(start, centre) - Math.PI / 2, bend * 1.3);
    end = polar(centre, angle(centre, out), RADIUS[m.atoms[to.atom]] + 5);
  } else {
    // a bond being formed: aim between the two atoms, or at the far atom
    const exists = f.bonds.some(([a, b]) => bondKey(a, b) === bondKey(...to.bond));
    const far = to.bond.find((x) => ("lone" in from ? x !== from.lone : !from.bond.includes(x)));
    if (!exists && single) {
      // the two half arrows of a new bond meet midway between the atoms
      const mid = middle(to.bond);
      end = polar(mid, angle(mid, start), 4);
    } else end = !exists && far ? polar(f.pos[far], angle(f.pos[far], start), RADIUS[m.atoms[far]] + 4) : middle(to.bond);
  }
  const a = angle(start, end);
  const control = polar(mix(start, end, 0.5), a - Math.PI / 2, "atom" in to ? bend * 1.3 : bend);
  const back = angle(end, control);
  const head = [polar(end, back + 0.45, 9), polar(end, back - 0.45, 9)];
  // a half head marks a single electron
  const half = `M ${end} L ${polar(end, back + (bend > 0 ? 0.6 : -0.6), 11)}`;
  return { line: `M ${start} Q ${control} ${end}`, head: single ? half : `M ${end} L ${head[0]} L ${head[1]} Z`, single: !!single };
}

export function MechanismPlayer({ mechanism: m }: { mechanism: Mechanism }) {
  const [index, setIndex] = useState(0);
  const [move, setMove] = useState<{ from: number; t: number } | null>(null);
  const raf = useRef<number | null>(null);
  useEffect(() => () => {
    if (raf.current !== null) cancelAnimationFrame(raf.current);
  }, []);

  const go = (next: number) => {
    if (move) return;
    if (next < index) return setIndex(next);
    const from = index;
    let started: number | null = null;
    const tick = (now: number) => {
      started ??= now;
      const t = Math.min(1, (now - started) / DURATION);
      if (t < 1) {
        setMove({ from, t });
        raf.current = requestAnimationFrame(tick);
      } else {
        setMove(null);
        setIndex(next);
      }
    };
    raf.current = requestAnimationFrame(tick);
  };

  const f = m.frames[index];
  const target = move ? m.frames[move.from + 1] : f;
  const t = move ? move.t * move.t * (3 - 2 * move.t) : 0;
  // atoms not placed in a frame have not arrived yet
  const ids = Object.keys(m.atoms).filter((id) => f.pos[id] || target.pos[id]);
  const pos: Record<string, Point> = Object.fromEntries(ids.map((id) => [id, mix(f.pos[id] ?? target.pos[id], target.pos[id] ?? f.pos[id], t)]));
  const shown = (id: string) => (f.pos[id] ? (target.pos[id] ? 1 : 1 - t) : t);

  const bonds = new Map<string, { a: string; b: string; order: number | string; opacity: number }>();
  for (const [a, b, order] of f.bonds) bonds.set(bondKey(a, b), { a, b, order, opacity: 1 - t });
  for (const [a, b, order] of target.bonds) {
    const had = bonds.get(bondKey(a, b));
    bonds.set(bondKey(a, b), { a, b, order: had && t < 0.5 ? had.order : order, opacity: had ? 1 : t });
  }

  return (
    <View style={{ gap: 8 }}>
      <Svg width="100%" height={230} viewBox="0 0 300 220" accessibilityLabel={f.caption}>
        {[...bonds.values()].map(({ a, b, order, opacity }) => {
          const p = pos[a];
          const q = pos[b];
          const n = angle(p, q) + Math.PI / 2;
          const offsets = order === 3 ? [-5, 0, 5] : order === 2 ? [-3.5, 3.5] : [0];
          return offsets.map((o) => {
            const s = polar(p, n, o);
            const e = polar(q, n, o);
            return <Line key={`${a}${b}${o}`} x1={s[0]} y1={s[1]} x2={e[0]} y2={e[1]} stroke={colors.text} strokeWidth={2.5} strokeDasharray={order === "partial" ? "5 5" : undefined} opacity={opacity} />;
          });
        })}
        {ids.map((id) => {
          const el = m.atoms[id];
          const charge = f.pos[id] ? formalCharge(m, f, id) : 0;
          const partial = f.partialCharge?.[id];
          // a transition state has no whole charges of its own
          const label = f.transition ? partial : charge > 0 ? "+" : charge < 0 ? "−" : partial;
          return (
            <React.Fragment key={id}>
              <Circle cx={pos[id][0]} cy={pos[id][1]} r={RADIUS[el]} fill={colors.bg2} opacity={shown(id)} />
              <SvgText x={pos[id][0]} y={pos[id][1] + 5} fill={ATOM_COLOR[el]} fontSize={el === "H" || TEXT[el] ? 13 : 15} fontWeight="800" textAnchor="middle" opacity={shown(id)}>
                {TEXT[el] ?? el}
              </SvgText>
              {label && !move ? (
                <SvgText x={pos[id][0] + RADIUS[el] + 3} y={pos[id][1] - RADIUS[el] + 2} fill={colors.cyan} fontSize={label.length > 1 ? 12 : 17} fontWeight="800" textAnchor="middle">
                  {label}
                </SvgText>
              ) : null}
            </React.Fragment>
          );
        })}
        {!move
          ? Object.entries(f.lone).flatMap(([id, electrons]) =>
              lonePairAngles(m, f, id, Math.ceil(electrons / 2)).flatMap((a, i) =>
                // the last place holds the unpaired electron of a radical
                (i === Math.ceil(electrons / 2) - 1 && electrons % 2 ? [0] : [-2.8, 2.8]).map((side) => {
                  const c = polar(polar(f.pos[id], a, RADIUS[m.atoms[id]] + 1), a + Math.PI / 2, side);
                  return <Circle key={`${id}${i}${side}`} cx={c[0]} cy={c[1]} r={1.7} fill={colors.text} />;
                }),
              ),
            )
          : null}
        {!move
          ? f.arrows?.map((arrow, i) => {
              const d = arrowPath(m, f, arrow);
              return (
                <React.Fragment key={i}>
                  <Path d={d.line} stroke={colors.amber} strokeWidth={2} fill="none" />
                  <Path d={d.head} fill={d.single ? "none" : colors.amber} stroke={colors.amber} strokeWidth={d.single ? 2 : 0} />
                </React.Fragment>
              );
            })
          : null}
      </Svg>
      <Muted style={{ fontSize: 12 }}>
        Step {index + 1} of {m.frames.length}
        {f.arrows ? (f.arrows.some((a) => a.single) ? " · each half-headed arrow is one electron moving" : " · each curly arrow is a pair of electrons moving") : ""}
      </Muted>
      <Body style={{ fontSize: 14 }}>{f.caption}</Body>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <Button label="Back" kind="secondary" style={{ flex: 1 }} disabled={index === 0 || !!move} onPress={() => go(index - 1)} />
        {index < m.frames.length - 1 ? (
          <Button label="Next step" style={{ flex: 2 }} disabled={!!move} onPress={() => go(index + 1)} />
        ) : (
          <Button label="Start again" kind="secondary" style={{ flex: 2 }} onPress={() => setIndex(0)} />
        )}
      </View>
      {m.note && index === m.frames.length - 1 ? <Muted style={{ fontSize: 13 }}>{m.note}</Muted> : null}
    </View>
  );
}
