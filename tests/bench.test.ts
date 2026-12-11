import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../src/engine/db";
import { engine } from "../src/engine/engine";
import { checklist, goalLabel, rowForFailure, type Lookup } from "../src/game/bench";

const everything = new Set(db.raw.compounds.map((c) => c.id));
const lookup: Lookup = { name: engine.nameOf, description: (id) => db.reagents.get(id)?.description ?? db.conditions.get(id)?.description };

test("doing everything on a checklist gives that reaction, for every reaction", () => {
  for (const reaction of db.playable) {
    const substrate = (reaction.substrates ?? reaction.reactants)[0];
    const items = checklist(reaction, substrate, { reagents: [], conditions: [] }, lookup);
    assert.ok(items.every((i) => !i.done && i.why), reaction.id);
    const chosen = { reagents: items.filter((i) => i.row === "reagents").map((i) => i.id), conditions: items.filter((i) => i.row === "conditions").map((i) => i.id) };
    assert.ok(checklist(reaction, substrate, chosen, lookup).every((i) => i.done), reaction.id);
    const result = engine.attempt({ substrate, ...chosen }, { available: everything, maxDifficulty: "advanced" });
    assert.ok(result.ok && result.reaction.id === reaction.id, reaction.id);
  }
});

test("wrong choices are listed to be taken out", () => {
  const items = checklist(db.reactionById.get("rx_ethene_br2")!, "c_ethene", { reagents: ["r_br2", "r_ni"], conditions: ["cond_uv"] }, lookup);
  assert.deepEqual(items.filter((i) => !i.done).map((i) => i.id), ["r_ni", "cond_uv"]);
});

test("the goals offered for one compound have different names", () => {
  for (const compound of db.raw.compounds) {
    const labels = engine.reactionsForSubstrate(compound.id, "advanced").map((r) => goalLabel(r, compound.id, lookup));
    assert.equal(new Set(labels).size, labels.length, `${compound.id}: ${labels.join(" | ")}`);
  }
});

test("failures point at the row that has to change", () => {
  assert.equal(rowForFailure("missing-reagent"), "reagents");
  assert.equal(rowForFailure("wrong-conditions"), "conditions");
  assert.equal(rowForFailure("above-level"), null);
});
