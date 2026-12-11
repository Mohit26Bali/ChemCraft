import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../src/engine/db";
import { engine } from "../src/engine/engine";
import { closestReaction, coachStep, rowForFailure } from "../src/game/bench";

const everything = new Set(db.raw.compounds.map((c) => c.id));

test("following the coach from an empty bench ends in a successful run, for every reaction", () => {
  for (const reaction of db.playable) {
    const substrate = (reaction.substrates ?? reaction.reactants)[0];
    const reagents = [...reaction.reactants.filter((x) => x !== substrate), ...reaction.reagents];
    const chosen = { reagents: [] as string[], conditions: [] as string[] };
    if (reagents.length) {
      assert.equal(coachStep(reaction, substrate, chosen, engine.nameOf).row, "reagents", reaction.id);
      chosen.reagents = reagents;
    }
    if (reaction.conditions.some((c) => c !== "cond_rt")) {
      assert.equal(coachStep(reaction, substrate, chosen, engine.nameOf).row, "conditions", reaction.id);
      chosen.conditions = reaction.conditions;
    }
    assert.equal(coachStep(reaction, substrate, chosen, engine.nameOf).row, "run", reaction.id);
    const result = engine.attempt({ substrate, ...chosen }, { available: everything, maxDifficulty: "advanced" });
    assert.ok(result.ok, reaction.id);
  }
});

test("the coach asks for wrong choices to be removed, and for a new compound when nothing reacts", () => {
  const reaction = db.reactionById.get("rx_ethene_br2")!;
  const extra = coachStep(reaction, "c_ethene", { reagents: ["r_br2", "r_ni"], conditions: [] }, engine.nameOf);
  assert.equal(extra.row, "reagents");
  assert.match(extra.text, /Take out/);
  assert.equal(coachStep(undefined, "c_nacl", { reagents: [], conditions: [] }, engine.nameOf).row, "start");
});

test("failures point at the row that has to change", () => {
  assert.equal(rowForFailure("missing-reagent"), "reagents");
  assert.equal(rowForFailure("wrong-conditions"), "conditions");
  assert.equal(rowForFailure("above-level"), null);
});

test("the coach follows the reaction the player has started building", () => {
  const options = engine.reactionsForSubstrate("c_ethene", "beginner");
  const pick = (reagents: string[]) => closestReaction(options, "c_ethene", { reagents, conditions: [] })?.id;
  assert.equal(pick(["r_br2"]), "rx_ethene_br2");
  assert.equal(pick(["c_o2"]), "rx_ethene_combustion");
  assert.equal(pick([]), options[0].id);
});
