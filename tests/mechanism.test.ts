import assert from "node:assert/strict";
import { test } from "node:test";
import { applyArrows, bondOrders, formalCharge, SHELL, type Frame, type Mechanism } from "../src/chem/mechanism";
import { MECHANISMS } from "../src/data/mechanisms";
import { db } from "../src/engine/db";

const entries = Object.entries(MECHANISMS);
const stableFrames = (m: Mechanism) => m.frames.filter((f) => !f.transition);

/** The part of `frame` that concerns the atoms already present in `before`. */
function restrict(frame: Frame, before: Frame) {
  const old = (a: string) => a in before.pos;
  for (const [a, b] of frame.bonds) assert.equal(old(a), old(b), `new atom already bonded to an old one: ${a}-${b}`);
  return {
    orders: bondOrders(frame.bonds.filter(([a]) => old(a))),
    lone: Object.fromEntries(Object.entries(frame.lone).filter(([a]) => old(a))),
  };
}

test("each step follows from the one before: arrows move exactly the electrons that change", () => {
  for (const [id, m] of entries) {
    const stable = stableFrames(m);
    stable.slice(0, -1).forEach((frame, i) => {
      // a step without arrows may only bring in a new reagent
      assert.deepEqual(applyArrows(frame), restrict(stable[i + 1], frame), `${id} after step ${i + 1}`);
      if (!frame.arrows) assert.ok(Object.keys(stable[i + 1].pos).length > Object.keys(frame.pos).length, `${id} step ${i + 1} does nothing`);
    });
  }
});

test("shells are not overfilled and every atom is drawn on the canvas", () => {
  for (const [id, m] of entries) {
    m.frames.forEach((f, i) => {
      const where = `${id} step ${i + 1}`;
      for (const a of Object.keys(f.pos)) assert.ok(a in m.atoms, `${where}: unknown atom ${a}`);
      for (const [a, b] of f.bonds) assert.ok(a in f.pos && b in f.pos, `${where}: bond to a hidden atom ${a}-${b}`);
      for (const [x, y] of Object.values(f.pos)) assert.ok(x >= 8 && x <= 292 && y >= 8 && y <= 214, `${where}: off the canvas`);
      if (f.transition) return;
      for (const atom of Object.keys(f.pos)) {
        const bonded = f.bonds.reduce((n, [a, b, o]) => (a === atom || b === atom ? n + Number(o) : n), 0);
        const shell = (f.lone[atom] ?? 0) + 2 * bonded;
        assert.ok(shell <= SHELL[m.atoms[atom]], `${where}: ${atom} has ${shell} electrons`);
      }
    });
  }
});

test("charge is only changed by what is added", () => {
  const total = (m: Mechanism, f: Frame, atoms: string[]) => atoms.reduce((n, a) => n + formalCharge(m, f, a), 0);
  for (const [id, m] of entries) {
    const stable = stableFrames(m);
    stable.slice(0, -1).forEach((f, i) => {
      const atoms = Object.keys(f.pos);
      assert.equal(total(m, stable[i + 1], atoms), total(m, f, atoms), `${id} after step ${i + 1}`);
    });
  }
});

test("each mechanism has the carbon atoms of its own reaction", () => {
  const carbonsIn: Record<string, number> = { C: 1, CH: 1, Me: 1, Et: 2 };
  for (const [id, m] of entries) {
    const r = db.reactionById.get(id);
    assert.ok(r, id);
    const expected = r.reactants.reduce((n, c) => {
      const match = db.compounds.get(c)!.formula.match(/^C(?![a-z])(\d*)/);
      return n + (match ? Number(match[1] || 1) : 0);
    }, 0);
    assert.equal(Object.values(m.atoms).reduce((n, el) => n + (carbonsIn[el] ?? 0), 0), expected, id);
  }
});

test("every reaction with a named mechanism is drawn, apart from two left out on purpose", () => {
  // LiAlH4 reduction needs the aluminium species; H2O2 breaks down on a solid surface
  const missing = db.playable.filter((r) => r.mechanism && !MECHANISMS[r.id]).map((r) => r.id);
  assert.deepEqual(missing.sort(), ["rx_ethanoic_lialh4", "rx_h2o2_decomp"]);
});
