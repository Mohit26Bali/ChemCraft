import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../src/engine/db";
import { engine, NOT_IN_DATABASE } from "../src/engine/engine";
import { ALL, attempt, recipe } from "./helpers";

test("every reaction succeeds with its own recipe, from every allowed substrate", () => {
  for (const r of db.playable) {
    for (const s of r.substrates ?? r.reactants) {
      const res = engine.attempt(recipe(r, s), ALL);
      assert.ok(res.ok, `${r.id} from ${s}: ${res.ok ? "" : res.message}`);
      if (res.ok) {
        assert.equal(res.reaction.id, r.id);
        assert.deepEqual(res.products, r.products);
      }
    }
    for (const [i, alt] of (r.acceptedAlternatives ?? []).entries()) {
      const s = (r.substrates ?? r.reactants)[0];
      const res = engine.attempt({ substrate: s, reagents: alt.reagents, conditions: alt.conditions }, ALL);
      assert.ok(res.ok && res.reaction.id === r.id && res.optionIndex === i, `${r.id} alt ${i}`);
    }
  }
});

test("name matching alone is not enough: reagents and conditions are checked", () => {
  // nothing chosen means room temperature, which suits bromine addition but not hydrogenation
  assert.ok(attempt("c_ethene", ["r_br2"], []).ok);
  const noCond = attempt("c_ethene", ["c_h2", "r_ni"], []);
  assert.ok(!noCond.ok && noCond.kind === "wrong-conditions");
  // wrong reagent entirely
  const wrongReagent = attempt("c_ethene", ["r_k2cr2o7"], ["cond_rt"]);
  assert.ok(!wrongReagent.ok && wrongReagent.kind === "incompatible");
});

test("controlled oxidation: ethanol gives ethanal, or ethanoic acid, depending on conditions", () => {
  const stop = attempt("c_ethanol", ["r_k2cr2o7"], ["cond_gentle_distil", "cond_excess_substrate"]);
  assert.ok(stop.ok && stop.carry === "c_ethanal");
  const full = attempt("c_ethanol", ["r_k2cr2o7"], ["cond_reflux", "cond_excess_reagent"]);
  assert.ok(full.ok && full.carry === "c_ethanoic_acid");
  // reflux alone, or distillation without excess substrate, is not accepted
  const mixed = attempt("c_ethanol", ["r_k2cr2o7"], ["cond_reflux", "cond_excess_substrate"]);
  assert.ok(!mixed.ok && mixed.kind === "wrong-conditions");
  const cold = attempt("c_ethanol", ["r_k2cr2o7"], ["cond_rt"]);
  assert.ok(!cold.ok && cold.kind === "wrong-conditions");
  // the failure explains the chemistry and does not just say "wrong"
  assert.ok(!mixed.ok && mixed.message.length > 80 && mixed.details.length > 0);
});

test("substitution versus elimination: same reagents, solvent decides", () => {
  const sub = attempt("c_bromoethane", ["c_naoh"], ["cond_aq", "cond_reflux"]);
  assert.ok(sub.ok && sub.carry === "c_ethanol" && sub.reaction.reactionType === "substitution");
  const elim = attempt("c_bromoethane", ["c_naoh"], ["cond_ethanolic", "cond_reflux"]);
  assert.ok(elim.ok && elim.carry === "c_ethene" && elim.reaction.reactionType === "elimination");
  const neither = attempt("c_bromoethane", ["c_naoh"], ["cond_aq", "cond_rt"]);
  assert.ok(!neither.ok && neither.kind === "wrong-conditions");
});

test("extra, unneeded conditions are rejected, but room temperature is tolerated", () => {
  assert.ok(!attempt("c_ethene", ["r_br2"], ["cond_rt", "cond_uv"]).ok);
  assert.ok(attempt("c_hcl", ["c_naoh"], ["cond_aq", "cond_rt"]).ok);
  assert.ok(!attempt("c_hcl", ["c_naoh"], ["cond_aq", "cond_reflux"]).ok);
  // optional solvent for NaBH4 reductions
  assert.ok(attempt("c_ethanal", ["r_nabh4"], ["cond_rt", "cond_ethanolic"]).ok);
  assert.ok(!attempt("c_ethanal", ["r_nabh4"], ["cond_rt", "cond_dry_ether"]).ok);
});

test("missing catalyst is diagnosed (benzene + bromine alone)", () => {
  const res = attempt("c_benzene", ["r_br2"], ["cond_rt"]);
  assert.ok(!res.ok && res.kind === "missing-reagent");
  assert.match(res.ok ? "" : res.message, /halogen-carrier|electrophile/i);
  assert.ok(attempt("c_benzene", ["r_br2", "r_febr3"], ["cond_rt"]).ok);
});

test("reagent chemistry limits are explained (NaBH4 cannot reduce an acid)", () => {
  const res = attempt("c_ethanoic_acid", ["r_nabh4"], ["cond_rt"]);
  assert.ok(!res.ok && res.kind === "incompatible");
  assert.match(res.ok ? "" : res.message, /aldehydes and ketones but not carboxylic acids/);
  assert.ok(attempt("c_ethanoic_acid", ["r_lialh4"], ["cond_dry_ether"]).ok);
  // Grignard formation fails in water
  assert.ok(!attempt("c_bromoethane", ["c_mg"], ["cond_aq"]).ok);
});

test("unknown combinations say the reaction is not in the database and invent nothing", () => {
  const res = attempt("c_methane", ["c_nacl"], ["cond_rt"]);
  assert.ok(!res.ok);
  assert.equal(res.ok ? "" : res.message, NOT_IN_DATABASE);
  const noRecord = attempt("c_cu", ["c_h2"], []);
  assert.ok(!noRecord.ok && noRecord.message === NOT_IN_DATABASE);
});

test("compounds you do not own cannot be used", () => {
  const ctx = { available: new Set(["c_ethanol"]), maxDifficulty: "advanced" as const };
  const res = attempt("c_ethanol", ["c_ethanoic_acid", "r_h2so4_conc"], ["cond_reflux"], ctx);
  assert.ok(!res.ok && res.kind === "not-available");
  const res2 = attempt("c_ethene", ["r_br2"], ["cond_rt"], ctx);
  assert.ok(!res2.ok && res2.kind === "not-available");
});

test("difficulty gating: a level-2 reaction is refused at beginner level", () => {
  const ctx = { available: ALL.available, maxDifficulty: "beginner" as const };
  const res = attempt("c_ethanol", ["r_k2cr2o7"], ["cond_gentle_distil", "cond_excess_substrate"], ctx);
  assert.ok(!res.ok && res.kind === "above-level");
  assert.ok(attempt("c_ethene", ["c_h2o", "r_h3po4"], ["cond_300", "cond_pressure"], ctx).ok);
});

test("precipitation and ionic reactions carry state and net ionic data", () => {
  const r = db.reactionById.get("rx_agno3_nacl")!;
  assert.equal(r.states?.c_agcl, "s");
  assert.equal(r.netIonicEquation, "Ag^+ + Cl^- -> AgCl");
});

test("either reactant can start a two-compound reaction (acid or base first)", () => {
  assert.ok(attempt("c_hcl", ["c_naoh"], ["cond_aq"]).ok);
  assert.ok(attempt("c_naoh", ["c_hcl"], ["cond_aq"]).ok);
  assert.ok(attempt("c_zn", ["c_hcl"], ["cond_aq"]).ok);
  // esterification works from the acid or the alcohol
  assert.ok(attempt("c_ethanoic_acid", ["c_ethanol", "r_h2so4_conc"], ["cond_reflux"]).ok);
  assert.ok(attempt("c_ethanol", ["c_ethanoic_acid", "r_h2so4_conc"], ["cond_reflux"]).ok);
});

test("reactant roles are enforced: water is not a valid starting compound for hydration", () => {
  const res = attempt("c_h2o", ["c_ethene", "r_h3po4"], ["cond_300", "cond_pressure"]);
  assert.ok(!res.ok);
});

test("reactions in the database are deterministic", () => {
  const a = attempt("c_propene", ["c_h2o", "r_h3po4"], ["cond_300", "cond_pressure"]);
  const b = attempt("c_propene", ["c_h2o", "r_h3po4"], ["cond_300", "cond_pressure"]);
  assert.deepEqual(a, b);
  assert.ok(a.ok && a.carry === "c_propan2ol");
});
