import assert from "node:assert/strict";
import { test } from "node:test";
import { STRUCTURES, structureFormula } from "../src/data/structures";
import { formulaCounts, sameCounts } from "../src/chem/formula";
import { buildDatabase, db, RAW_DATABASE } from "../src/engine/db";
import type { RawDatabase } from "../src/engine/validate";

const clone = (): RawDatabase => JSON.parse(JSON.stringify(RAW_DATABASE));
const errorsOf = (raw: RawDatabase) => buildDatabase(raw).issues.filter((i) => i.level === "error");

test("shipped database has no validation errors and all reactions are playable", () => {
  assert.deepEqual(db.issues.filter((i) => i.level === "error"), []);
  assert.equal(db.playable.length, db.raw.reactions.length);
  assert.ok(db.playable.length >= 30 && db.playable.length <= 150);
  assert.ok(db.compounds.size >= 25 && db.compounds.size <= 150);
  assert.ok(db.missions.length >= 12);
});

test("every reaction carries source, verification status, difficulty and suitability", () => {
  for (const r of db.raw.reactions) {
    assert.ok(r.source.name && r.source.identifier, r.id);
    assert.equal(r.source.verificationStatus, "verified", r.id);
    assert.equal(r.source.suitability, "curated-educational", r.id);
    assert.ok(["beginner", "intermediate", "advanced"].includes(r.difficulty));
    assert.ok(r.balancedEquation, r.id);
  }
});

test("all three difficulty levels have meaningful content", () => {
  const n = (d: string) => db.playable.filter((r) => r.difficulty === d).length;
  assert.ok(n("beginner") >= 8 && n("intermediate") >= 12 && n("advanced") >= 8);
});

test("every organic compound has a structure that matches its formula", () => {
  for (const c of db.raw.compounds.filter((x) => x.category === "organic" && !x.polymer)) {
    const s = STRUCTURES[c.id];
    assert.ok(s, `${c.id} has no structure`);
    assert.ok(sameCounts(structureFormula(s), formulaCounts(c.formula)), c.id);
    for (const atoms of Object.values(s.groups)) for (const i of atoms) assert.ok(i >= 0 && i < s.atoms.length, `${c.id} group index`);
  }
});

test("every compound is reachable: produced by a reaction or in the stockroom", () => {
  for (const c of db.raw.compounds) {
    const produced = db.playable.some((r) => r.products.includes(c.id));
    assert.ok(c.stock || produced, `${c.id} can never be obtained`);
  }
});

test("validator catches an unbalanced equation and excludes the reaction", () => {
  const raw = clone();
  raw.reactions.find((r) => r.id === "rx_methane_combustion")!.balancedEquation = "CH4 + O2 -> CO2 + H2O";
  const built = buildDatabase(raw);
  assert.ok(built.issues.some((i) => i.level === "error" && i.where === "rx_methane_combustion" && /not balanced/.test(i.message)));
  assert.ok(!built.playable.some((r) => r.id === "rx_methane_combustion"));
});

test("validator catches missing equations, unknown references and wrong formulas", () => {
  let raw = clone();
  delete raw.reactions[0].balancedEquation;
  assert.ok(errorsOf(raw).some((e) => /Missing balancedEquation/.test(e.message)));

  raw = clone();
  raw.reactions[0].products = ["c_nope"];
  assert.ok(errorsOf(raw).some((e) => /Unknown compound c_nope/.test(e.message)));

  raw = clone();
  raw.compounds.find((c) => c.id === "c_ethanol")!.formula = "C2H5OH2";
  assert.ok(errorsOf(raw).length > 0);

  raw = clone();
  raw.reactions[1].reagents = ["r_missing"];
  assert.ok(errorsOf(raw).some((e) => /Unknown reagent r_missing/.test(e.message)));
});

test("validator detects duplicates and ambiguous reactions", () => {
  let raw = clone();
  raw.reactions.push({ ...JSON.parse(JSON.stringify(raw.reactions[0])), id: "rx_dup" });
  assert.ok(errorsOf(raw).some((e) => /Duplicate of/.test(e.message)));

  // make hydrolysis indistinguishable from elimination: same conditions
  raw = clone();
  raw.reactions.find((r) => r.id === "rx_bromoethane_elimination")!.conditions = ["cond_aq", "cond_reflux"];
  assert.ok(errorsOf(raw).some((e) => /Ambiguous/.test(e.message)));
});

test("unverified or imported reactions never become playable", () => {
  const raw = clone();
  raw.reactions[0].source.verificationStatus = "imported";
  const built = buildDatabase(raw);
  assert.ok(!built.playable.some((r) => r.id === raw.reactions[0].id));
  assert.ok(built.excluded.some((x) => x.id === raw.reactions[0].id && /imported/.test(x.reason)));
});

test("net ionic equations are balanced for atoms and charge", () => {
  const raw = clone();
  raw.reactions.find((r) => r.id === "rx_agno3_nacl")!.netIonicEquation = "Ag^+ + Cl^- -> AgCl^+";
  assert.ok(errorsOf(raw).some((e) => /Net ionic/.test(e.message)));
});
