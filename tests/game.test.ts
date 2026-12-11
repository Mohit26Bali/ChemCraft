import assert from "node:assert/strict";
import { test } from "node:test";
import { stoichiometry } from "../src/chem/stoich";
import { db } from "../src/engine/db";
import { engine } from "../src/engine/engine";
import { balanceTerms, checkCoefficients, classifyQuestion, mechanismQuestion, redoxQuestion } from "../src/game/challenges";
import { buildQuestion, createDeck, rushPool, scoreAnswer } from "../src/game/rush";
import {
  DEFAULT_STATE,
  applyReaction,
  inventory,
  levelFromXp,
  missionAvailable,
  recordFailure,
  recordRush,
  resetPathway,
  resetProgress,
  solveChallenge,
  startMission,
  takeHint,
  undoLastStep,
  type GameState,
} from "../src/game/state";
import { STATE_KEY, loadState, memoryStore, sanitizeState, saveState } from "../src/storage/persist";
import { recipe } from "./helpers";

const fresh = (patch: Partial<GameState> = {}): GameState => ({ ...DEFAULT_STATE, settings: { ...DEFAULT_STATE.settings }, ...patch });
const mission = (id: string) => db.missions.find((m) => m.id === id)!;

/** Runs a reaction through the real engine against the given available set and applies it. */
function run(state: GameState, id: string, substrate?: string, missionId?: string) {
  const r = db.reactionById.get(id)!;
  const sub = substrate ?? (r.substrates ?? r.reactants)[0];
  const available = missionId ? missionAvailable(state, missionId) : inventory(state);
  const sel = recipe(r, sub);
  const res = engine.attempt(sel, { available, maxDifficulty: "advanced" });
  assert.ok(res.ok, `${id}: ${res.ok ? "" : res.message}`);
  return applyReaction(state, res as any, { missionId, selection: sel });
}

test("first discovery awards XP and credits; repeating it awards nothing", () => {
  const first = run(fresh(), "rx_methane_combustion");
  assert.ok(first.reward.newReaction && first.reward.xp >= 20);
  const second = run(first.state, "rx_methane_combustion");
  assert.equal(second.reward.xp, 0);
  assert.equal(second.reward.credits, 0);
  assert.equal(second.state.xp, first.state.xp);
  assert.equal(second.state.credits, first.state.credits);
  assert.equal(second.state.stats.successes, 2); // still counted as an experiment
});

test("new compounds earn XP once; stockroom compounds do not", () => {
  const a = run(fresh(), "rx_ethene_hydration");
  assert.deepEqual(a.reward.newCompounds, ["c_ethanol"]);
  assert.ok(a.state.discoveredCompounds.includes("c_ethanol"));
  const b = run(a.state, "rx_ethene_hydration");
  assert.deepEqual(b.reward.newCompounds, []);
  assert.ok(!a.state.discoveredCompounds.includes("c_h2o"));
});

test("levels rise with XP", () => {
  assert.equal(levelFromXp(0), 1);
  assert.equal(levelFromXp(50), 2);
  assert.equal(levelFromXp(200), 3);
  assert.ok(levelFromXp(5000) > levelFromXp(500));
});

test("failed attempts are counted but give no progress", () => {
  const s = recordFailure(fresh());
  assert.equal(s.xp, 0);
  assert.equal(s.stats.failures, 1);
});

test("discover mission completes when the reaction is discovered and pays out once", () => {
  const { state, reward } = run(fresh(), "rx_methane_combustion");
  assert.deepEqual(reward.completedMissions.map((m) => m.id), ["m01_methane"]);
  assert.ok(state.completedMissions.includes("m01_methane"));
  const again = run(state, "rx_methane_combustion");
  assert.deepEqual(again.reward.completedMissions, []);
  assert.ok(state.unlockedFamilies.includes("hydrocarbons"));
});

test("missions stay locked until prerequisites are done (no accidental completion)", () => {
  // m03 requires m01; running neutralisation first must not complete it
  const s = run(fresh(), "rx_hcl_naoh").state;
  assert.ok(!s.completedMissions.includes("m03_neutralisation"));
  // once m01 is done, the earlier discovery counts
  const s2 = run(s, "rx_methane_combustion").state;
  assert.ok(s2.completedMissions.includes("m03_neutralisation"));
});

test("balance mission needs both the reaction and a correct balance", () => {
  let s = run(fresh({ completedMissions: ["m01_methane", "m03_neutralisation"] }), "rx_bacl2_na2so4").state;
  assert.ok(!s.completedMissions.includes("m04_balance_precipitate"));
  s = solveChallenge(s, "rx_bacl2_na2so4", "balance").state;
  assert.ok(s.completedMissions.includes("m04_balance_precipitate"));
});

test("redox mission needs the redox question answered", () => {
  let s = run(fresh({ completedMissions: ["m01_methane", "m03_neutralisation"] }), "rx_zn_hcl").state;
  assert.ok(!s.completedMissions.includes("m05_redox"));
  s = solveChallenge(s, "rx_zn_hcl", "redox").state;
  assert.ok(s.completedMissions.includes("m05_redox"));
});

test("challenge XP is awarded only once per reaction and challenge", () => {
  const a = solveChallenge(fresh(), "rx_hcl_naoh", "classify");
  assert.ok(a.reward.xp > 0);
  const b = solveChallenge(a.state, "rx_hcl_naoh", "classify");
  assert.equal(b.reward.xp, 0);
  assert.equal(b.state.xp, a.state.xp);
});

test("synthesis mission: ethene -> ethanol -> ethanal -> ethanoic acid completes the whole pathway", () => {
  const base = fresh({ difficulty: "advanced", completedMissions: ["m01_methane", "m02_ethene_ethanol", "m06_ethanol_ethene", "m07_ethanol_ethanal", "m08_ethanal_acid"] });
  const m = mission("m12_ethene_to_acid");
  let s = startMission(base, m);
  assert.deepEqual(s.pathways[m.id].pool, ["c_ethene"]);
  let out = run(s, "rx_ethene_hydration", "c_ethene", m.id);
  assert.deepEqual(out.reward.completedMissions, []);
  out = run(out.state, "rx_ethanol_ethanal", "c_ethanol", m.id);
  assert.deepEqual(out.reward.completedMissions, []);
  out = run(out.state, "rx_ethanal_ethanoic", "c_ethanal", m.id);
  assert.deepEqual(out.reward.completedMissions.map((x) => x.id), [m.id]);
  assert.equal(out.state.pathways[m.id].steps.length, 3);
});

test("synthesis mission: the verified direct alternative also completes it", () => {
  const base = fresh({ difficulty: "advanced", completedMissions: ["m08_ethanal_acid"] });
  const m = mission("m12_ethene_to_acid");
  let s = startMission(base, m);
  s = run(s, "rx_ethene_hydration", "c_ethene", m.id).state;
  const out = run(s, "rx_ethanol_ethanoic", "c_ethanol", m.id);
  assert.ok(out.state.completedMissions.includes(m.id));
});

test("no skipping: an intermediate that is not in the pathway pool cannot be used", () => {
  const m = mission("m12_ethene_to_acid");
  const s = startMission(fresh({ difficulty: "advanced" }), m);
  const available = missionAvailable(s, m.id);
  assert.ok(!available.has("c_ethanol"));
  const res = engine.attempt(
    { substrate: "c_ethanol", reagents: ["r_k2cr2o7"], conditions: ["cond_reflux", "cond_excess_reagent"] },
    { available, maxDifficulty: "advanced" },
  );
  assert.ok(!res.ok && res.kind === "not-available");
});

test("a pathway can be undone and reset", () => {
  const m = mission("m12_ethene_to_acid");
  let s = startMission(fresh({ difficulty: "advanced" }), m);
  s = run(s, "rx_ethene_hydration", "c_ethene", m.id).state;
  assert.ok(s.pathways[m.id].pool.includes("c_ethanol"));
  s = undoLastStep(s, m);
  assert.equal(s.pathways[m.id].steps.length, 0);
  assert.deepEqual(s.pathways[m.id].pool, ["c_ethene"]);
  s = run(s, "rx_ethene_hydration", "c_ethene", m.id).state;
  s = resetPathway(s, m);
  assert.deepEqual(s.pathways[m.id].pool, ["c_ethene"]);
});

test("missions that supply starting compounds add them to the inventory", () => {
  const s = startMission(fresh(), mission("m09_ester"));
  assert.ok(inventory(s).has("c_ethanoic_acid") && inventory(s).has("c_ethanol"));
  assert.ok(!inventory(fresh()).has("c_ethanoic_acid"));
});

test("hints cost credits and cannot be taken without them", () => {
  const m = mission("m02_ethene_ethanol");
  let s = fresh({ credits: 7 });
  let h = takeHint(s, m)!;
  assert.equal(h.index, 0);
  assert.equal(h.state.credits, 7);
  h = takeHint(h.state, m)!;
  assert.equal(h.state.credits, 2);
  assert.equal(takeHint(h.state, m), null); // third hint costs 10
  s = h.state;
});

test("persistence: state survives a close and reopen", async () => {
  const kv = memoryStore();
  let s = run(fresh({ difficulty: "intermediate" }), "rx_methane_combustion").state;
  s = startMission(s, mission("m02_ethene_ethanol"));
  await saveState(kv, s);
  const loaded = await loadState(kv);
  assert.deepEqual(loaded, s);
  assert.equal(loaded.difficulty, "intermediate");
  assert.ok(loaded.completedMissions.includes("m01_methane"));
  assert.equal(loaded.activeMissionId, "m02_ethene_ethanol");
});

test("persistence: corrupted or outdated data never crashes and unknown ids are dropped", async () => {
  const bad = memoryStore({ [STATE_KEY]: "{not json" });
  assert.deepEqual(await loadState(bad), sanitizeState(null));
  const stale = sanitizeState({ xp: 120, discoveredReactions: ["rx_methane_combustion", "rx_removed"], completedMissions: ["gone"], difficulty: "godmode", credits: -5 });
  assert.deepEqual(stale.discoveredReactions, ["rx_methane_combustion"]);
  assert.deepEqual(stale.completedMissions, []);
  assert.equal(stale.difficulty, "beginner");
  assert.equal(stale.credits, 30);
  assert.equal(stale.level, levelFromXp(120));
});

test("reset progress returns a clean state", () => {
  const s = run(fresh({ difficulty: "advanced" }), "rx_methane_combustion").state;
  const r = resetProgress();
  assert.equal(r.xp, 0);
  assert.deepEqual(r.discoveredReactions, []);
  assert.notDeepEqual(s, r);
});

test("balance challenge accepts only correct, simplest coefficients", () => {
  const r = db.reactionById.get("rx_bacl2_na2so4")!;
  const terms = balanceTerms(r)!;
  assert.deepEqual(terms.map((t) => t.target), [1, 1, 1, 2]);
  assert.ok(checkCoefficients(r, [1, 1, 1, 2]).ok);
  const wrong = checkCoefficients(r, [1, 1, 1, 1]);
  assert.ok(!wrong.ok && !wrong.balanced);
  const eth = db.reactionById.get("rx_ethane_combustion")!;
  assert.ok(checkCoefficients(eth, [2, 7, 4, 6]).ok);
  const multiple = checkCoefficients(eth, [4, 14, 8, 12]);
  assert.ok(!multiple.ok && multiple.balanced && !multiple.simplest);
  assert.ok(!checkCoefficients(eth, [0, 7, 4, 6]).ok);
});

test("classification, redox and mechanism questions always contain the right answer once", () => {
  for (const r of db.playable) {
    const q = classifyQuestion(r);
    assert.equal(q.options.length, 4, r.id);
    assert.equal(q.options.filter((o) => o.id === q.answerId).length, 1, r.id);
    assert.equal(new Set(q.options.map((o) => o.id)).size, 4, r.id);
    const rq = redoxQuestion(r);
    if (rq) assert.ok(rq.options.some((o) => o.id === rq.answerId));
    const mq = mechanismQuestion(r);
    if (mq) assert.equal(mq.options.filter((o) => o.id === mq.answerId).length, 1, r.id);
  }
  assert.ok(redoxQuestion(db.reactionById.get("rx_zn_hcl")!));
  assert.equal(redoxQuestion(db.reactionById.get("rx_ethene_br2")!), null);
});

test("Reaction Rush: no repeats until the pool is exhausted, answers are always valid", () => {
  const pool = rushPool("intermediate");
  assert.ok(pool.length > 10);
  assert.ok(pool.every((r) => r.difficulty !== "advanced"));
  const deck = createDeck(pool, 42);
  const first = Array.from({ length: pool.length }, () => deck.next().id);
  assert.equal(new Set(first).size, pool.length);
  const next = deck.next().id;
  assert.notEqual(next, first[first.length - 1]);
  for (const r of pool) {
    const q = buildQuestion(r, 7);
    assert.equal(q.options.length, 4, r.id);
    assert.equal(new Set(q.options).size, 4, r.id);
    assert.ok(q.options.includes(q.answer));
    assert.ok(r.products.includes(q.answer));
    // distractors are never other products of the same reaction
    assert.equal(q.options.filter((o) => r.products.includes(o)).length, 1, r.id);
  }
});

test("Reaction Rush scoring rewards speed and penalises mistakes", () => {
  assert.equal(scoreAnswer(false, 1000), -5);
  assert.ok(scoreAnswer(true, 1000) > scoreAnswer(true, 9000));
  assert.equal(scoreAnswer(true, 9000), 10);
});

test("Rush XP is awarded once per reaction and the high score is kept", () => {
  const a = recordRush(fresh(), 80, ["rx_hcl_naoh", "rx_hcl_naoh", "rx_zn_hcl"]);
  assert.equal(a.xp, 10);
  const b = recordRush(a.state, 40, ["rx_hcl_naoh"]);
  assert.equal(b.xp, 0);
  assert.equal(b.state.rushHighScore, 80);
  assert.equal(b.state.stats.rushPlayed, 2);
});

test("stoichiometry: limiting reagent and theoretical yield for Zn + 2HCl", () => {
  const r = db.reactionById.get("rx_zn_hcl")!;
  // 6.538 g Zn = 0.1 mol, 3.646 g HCl = 0.1 mol -> HCl limiting (needs 2 per Zn)
  const res = stoichiometry(r, db.compounds, { c_zn: 6.538, c_hcl: 3.646 })!;
  assert.equal(res.limitingId, "c_hcl");
  const h2 = res.products.find((p) => p.id === "c_h2")!;
  assert.ok(Math.abs(h2.theoreticalMoles - 0.05) < 0.002);
  const zncl2 = res.products.find((p) => p.id === "c_zncl2")!;
  assert.ok(Math.abs(zncl2.theoreticalGrams - 6.82) < 0.15);
  const zn = res.rows.find((x) => x.id === "c_zn")!;
  assert.ok(zn.leftoverGrams > 3);
});

test("stoichiometry uses equation coefficients (ethane combustion 2:7)", () => {
  const r = db.reactionById.get("rx_ethane_combustion")!;
  const res = stoichiometry(r, db.compounds, { c_ethane: 30.07, c_o2: 1000 })!; // 1 mol ethane, huge O2
  assert.equal(res.limitingId, "c_ethane");
  const co2 = res.products.find((p) => p.id === "c_co2")!;
  assert.ok(Math.abs(co2.theoreticalMoles - 2) < 0.01);
});
