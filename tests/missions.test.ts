import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../src/engine/db";
import { engine } from "../src/engine/engine";
import { recipe } from "./helpers";

/** Replays a list of reaction ids through the engine, tracking the pool exactly as the game does. */
function replay(start: string[], ids: string[]) {
  const stock = new Set(db.raw.compounds.filter((c) => c.stock).map((c) => c.id));
  const pool = new Set([...start]);
  for (const id of ids) {
    const r = db.reactionById.get(id);
    assert.ok(r, `unknown reaction ${id}`);
    const available = new Set([...stock, ...pool]);
    const substrate = (r.substrates ?? r.reactants).find((s) => available.has(s) && r.reactants.every((x) => available.has(x)));
    assert.ok(substrate, `${id}: not runnable from pool ${[...pool].join(",")}`);
    const res = engine.attempt(recipe(r, substrate), { available, maxDifficulty: "advanced" });
    assert.ok(res.ok, `${id}: ${res.ok ? "" : res.message}`);
    if (res.ok) for (const p of res.products) pool.add(p);
  }
  return pool;
}

test("there are at least 12 missions, each with hints, reward, difficulty and completion text", () => {
  assert.ok(db.missions.length >= 12);
  for (const m of db.missions) {
    assert.ok(m.hints.length >= 3, m.id);
    assert.ok(m.reward.xp > 0 && m.reward.credits > 0, m.id);
    assert.ok(m.completion.length > 10, m.id);
    assert.ok(["beginner", "intermediate", "advanced"].includes(m.difficulty));
  }
});

test("every pathway mission can actually be solved with verified reactions", () => {
  for (const m of db.missions.filter((x) => x.kind === "pathway")) {
    for (const target of m.targetCompounds) {
      const paths = engine.findPathways(m.startingCompounds, target);
      assert.ok(paths.length > 0, `${m.id}: no route to ${target}`);
    }
    for (const path of m.referencePaths ?? []) {
      const pool = replay(m.startingCompounds, path);
      for (const t of m.targetCompounds) assert.ok(pool.has(t), `${m.id}: reference path misses ${t}`);
    }
  }
});

test("mission difficulty never exceeds the difficulty of its reference reactions", () => {
  const rank = { beginner: 1, intermediate: 2, advanced: 3 } as const;
  for (const m of db.missions.filter((x) => x.referencePaths?.length)) {
    const shortest = [...m.referencePaths!].sort((a, b) => a.length - b.length)[0];
    const needed = Math.max(...shortest.map((id) => rank[db.reactionById.get(id)!.difficulty]));
    assert.ok(rank[m.difficulty] >= needed, `${m.id} is easier than its reactions`);
  }
});

test("ethene to ethanoic acid: the three-step route and the direct alternative both work, no skipping", () => {
  const m = db.missions.find((x) => x.id === "m12_ethene_to_acid")!;
  const paths = engine.findPathways(m.startingCompounds, "c_ethanoic_acid", { maxDifficulty: "intermediate" });
  const keys = paths.map((p) => p.join(">"));
  assert.ok(keys.includes("rx_ethene_hydration>rx_ethanol_ethanal>rx_ethanal_ethanoic"));
  assert.ok(keys.includes("rx_ethene_hydration>rx_ethanol_ethanoic"));
  // there is no one-step shortcut
  assert.ok(paths.every((p) => p.length >= 2));
  // oxidising ethene directly with dichromate is rejected
  const direct = engine.attempt(
    { substrate: "c_ethene", reagents: ["r_k2cr2o7"], conditions: ["cond_reflux", "cond_excess_reagent"] },
    { available: new Set(["c_ethene"]), maxDifficulty: "advanced" },
  );
  assert.ok(!direct.ok);
});

test("competing pathways: bromoethane to ethene has a direct and a two-step route", () => {
  const paths = engine.findPathways(["c_bromoethane"], "c_ethene").map((p) => p.join(">"));
  assert.ok(paths.includes("rx_bromoethane_elimination"));
  assert.ok(paths.includes("rx_bromoethane_hydrolysis>rx_ethanol_ethene"));
});

test("multistep advanced syntheses are found", () => {
  assert.ok(engine.findPathways(["c_benzene"], "c_phenylamine").some((p) => p.join(">") === "rx_benzene_nitration>rx_nitrobenzene_reduction"));
  assert.ok(engine.findPathways(["c_bromoethane"], "c_propanoic_acid").some((p) => p.join(">") === "rx_bromoethane_mg>rx_grignard_co2"));
});

test("required reactions for non-pathway missions exist and are at the right level", () => {
  for (const m of db.missions.filter((x) => x.kind !== "pathway")) {
    for (const id of m.requiredReactions ?? []) {
      const r = db.reactionById.get(id);
      assert.ok(r, id);
      const rank = { beginner: 1, intermediate: 2, advanced: 3 } as const;
      assert.ok(rank[r.difficulty] <= rank[m.difficulty], `${m.id} needs ${id} above its level`);
    }
  }
});
