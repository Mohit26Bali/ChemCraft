// Answers taken from the NCERT books must be accepted.
import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../src/engine/db";
import { engine, resolveRoute } from "../src/engine/engine";
import { closestChecklist, type Lookup } from "../src/game/bench";

const everything = new Set(db.raw.compounds.map((c) => c.id));
const run = (substrate: string, reagents: string[], conditions: string[] = []) =>
  engine.attempt({ substrate, reagents, conditions }, { available: everything, maxDifficulty: "advanced" });
const made = (substrate: string, reagents: string[], conditions: string[] = []) => {
  const res = run(substrate, reagents, conditions);
  assert.ok(res.ok, `${substrate} + ${reagents.join(",")}`);
  return res;
};

test("alkenes hydrate with water and an acid catalyst, keeping the mechanism", () => {
  for (const acid of ["r_h2so4_dil", "r_h2so4_conc"]) {
    const res = made("c_ethene", ["c_h2o", acid]);
    assert.equal(res.carry, "c_ethanol");
    assert.equal(resolveRoute(res.reaction, res.optionIndex).mechanism, "electrophilic-addition");
    assert.equal(made("c_propene", ["c_h2o", acid]).carry, "c_propan2ol");
  }
});

test("the book's oxidants give the book's products", () => {
  for (const oxidant of ["r_pcc", "r_cro3"]) assert.equal(made("c_ethanol", [oxidant]).carry, "c_ethanal");
  assert.equal(made("c_ethanol", ["r_kmno4"], ["cond_reflux"]).carry, "c_ethanoic_acid");
  assert.equal(made("c_ethanol", ["r_kmno4"], ["cond_reflux", "cond_excess_reagent"]).carry, "c_ethanoic_acid");
  assert.equal(made("c_ethanal", ["r_kmno4"], ["cond_reflux"]).carry, "c_ethanoic_acid");
  assert.equal(made("c_propan2ol", ["r_cro3"]).carry, "c_propanone");
});

test("poly(ethene) under high pressure, and ethane with chlorine", () => {
  assert.equal(made("c_ethene", ["r_peroxide"], ["cond_170", "cond_very_high_pressure"]).carry, "c_polyethene");
  const cl = made("c_ethane", ["c_cl2"], ["cond_uv", "cond_excess_substrate"]);
  assert.equal(cl.carry, "c_chloroethane");
  assert.deepEqual(cl.byproducts, ["HCl"]);
});

test("the alumina route does not borrow the acid mechanism", () => {
  const res = made("c_ethanol", ["r_al2o3"], ["cond_300"]);
  assert.equal(resolveRoute(res.reaction, res.optionIndex).mechanism, undefined);
});

test("the checklist follows the correct reagent the player chose", () => {
  const lookup: Lookup = { name: engine.nameOf, description: () => undefined };
  const items = closestChecklist(db.reactionById.get("rx_ethanol_ethanal")!, "c_ethanol", { reagents: ["r_pcc"], conditions: [] }, lookup);
  assert.deepEqual(items.map((i) => [i.id, i.done]), [["r_pcc", true]]);
});
