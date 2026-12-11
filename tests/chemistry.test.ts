import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../src/engine/db";
import { engine, resolveRoute } from "../src/engine/engine";
import { redoxQuestion } from "../src/game/challenges";

const everything = new Set(db.raw.compounds.map((c) => c.id));
const ctx = { available: everything, maxDifficulty: "advanced" as const };
const run = (substrate: string, reagents: string[], conditions: string[]) => engine.attempt({ substrate, reagents, conditions }, ctx);

test("ethyne is made from dibromoethane in two steps, the second needing sodium amide", () => {
  const first = run("c_dibromoethane", ["c_naoh"], ["cond_ethanolic", "cond_reflux"]);
  assert.ok(first.ok && first.carry === "c_bromoethene");
  assert.ok(!run("c_bromoethene", ["c_naoh"], ["cond_ethanolic", "cond_reflux"]).ok);
  // sodium amide alone leaves the acetylide: water has to follow
  assert.ok(!run("c_bromoethene", ["r_nanh2"], ["cond_liquid_nh3"]).ok);
  const second = run("c_bromoethene", ["r_nanh2", "r_water_workup"], ["cond_liquid_nh3"]);
  assert.ok(second.ok && second.carry === "c_ethyne");
});

test("eliminations use potassium hydroxide, with sodium hydroxide also accepted", () => {
  for (const base of ["c_koh", "c_naoh"]) {
    const res = run("c_bromoethane", [base], ["cond_ethanolic", "cond_reflux"]);
    assert.ok(res.ok && res.carry === "c_ethene", base);
    const route = resolveRoute(res.reaction, res.optionIndex);
    assert.match(route.balancedEquation!, base === "c_koh" ? /KBr/ : /NaBr/);
    assert.equal(route.mechanism, "elimination-e2");
  }
});

test("an alternative route shows its own equation, explanation and no borrowed mechanism", () => {
  const res = run("c_ethanal", ["c_h2", "r_ni"], ["cond_150"]);
  assert.ok(res.ok);
  const route = resolveRoute(res.reaction, res.optionIndex);
  assert.equal(route.balancedEquation, "CH3CHO + H2 -> CH3CH2OH");
  assert.match(route.explanation, /catalytic hydrogenation/);
  assert.equal(route.mechanism, undefined);
  const al = run("c_ethanol", ["r_al2o3"], ["cond_300"]);
  assert.ok(al.ok);
  assert.doesNotMatch(resolveRoute(al.reaction, al.optionIndex).explanation, /sulfuric/i);
});

test("every reaction says what you would see and gives state symbols", () => {
  for (const r of db.playable) {
    assert.ok(r.observation?.text, r.id);
    assert.match(r.stateEquation ?? "", /\((s|l|g|aq|alc|ether)\)/, r.id);
  }
});

test("the oxidation is not always the first choice in redox questions", () => {
  const positions = db.playable.map((r) => {
    const q = redoxQuestion(r);
    return q ? q.options.findIndex((o) => o.id === q.answerId) : null;
  }).filter((p) => p !== null);
  assert.ok(new Set(positions).size > 1);
});
