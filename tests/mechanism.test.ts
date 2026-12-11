import assert from "node:assert/strict";
import { test } from "node:test";
import { applyArrows, bondOrders, formalCharge } from "../src/chem/mechanism";
import { MECHANISMS } from "../src/data/mechanisms";
import { db } from "../src/engine/db";

const entries = Object.entries(MECHANISMS);

test("the curly arrows of each step produce exactly the next stable frame", () => {
  for (const [id, m] of entries) {
    const stable = m.frames.filter((f) => !f.transition);
    stable.slice(0, -1).forEach((frame, i) => {
      assert.ok(frame.arrows?.length, `${id} step ${i + 1} has no arrows`);
      const result = applyArrows(frame);
      assert.deepEqual(result.orders, bondOrders(stable[i + 1].bonds), `${id} bonds after step ${i + 1}`);
      assert.deepEqual(result.lone, stable[i + 1].lone, `${id} lone pairs after step ${i + 1}`);
    });
  }
});

test("charge is conserved, shells are not overfilled and every atom is placed", () => {
  for (const [id, m] of entries) {
    const total = (i: number) => Object.keys(m.atoms).reduce((n, a) => n + formalCharge(m, m.frames[i], a), 0);
    m.frames.forEach((f, i) => {
      assert.deepEqual(Object.keys(f.pos).sort(), Object.keys(m.atoms).sort(), `${id} frame ${i + 1}`);
      if (f.transition) return;
      assert.equal(total(i), total(0), `${id} frame ${i + 1} total charge`);
      for (const [atom, el] of Object.entries(m.atoms)) {
        const bonded = f.bonds.reduce((n, [a, b, o]) => (a === atom || b === atom ? n + Number(o) : n), 0);
        const shell = (f.lone[atom] ?? 0) + 2 * bonded;
        assert.ok(shell <= (el === "H" ? 2 : 8), `${id} frame ${i + 1}: ${atom} has ${shell} electrons`);
      }
    });
  }
});

test("each mechanism starts from the atoms of its own reaction", () => {
  for (const [id, m] of entries) {
    const r = db.reactionById.get(id);
    assert.ok(r, id);
    const count = (el: string) => Object.values(m.atoms).filter((x) => x === el).length;
    const carbons = r.reactants.map((c) => db.compounds.get(c)!.formula).join(" ").match(/C(?![a-z])\d*/g) ?? [];
    assert.equal(count("C"), carbons.reduce((n, x) => n + Number(x.slice(1) || 1), 0), id);
  }
});
