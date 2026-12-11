import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { db } from "../src/engine/db";
import { parseInput, toCandidates } from "../scripts/import-ord";

// The fixture is synthetic (not real ORD data); it only exercises the mapping logic.
const records = parseInput(fs.readFileSync("scripts/fixtures/ord-sample.jsonl", "utf8"));

test("parses JSONL and JSON arrays", () => {
  assert.equal(records.length, 3);
  assert.equal(parseInput('[{"reaction_id":"a"}]').length, 1);
  assert.equal(parseInput("").length, 0);
  assert.throws(() => parseInput("{bad"), /not valid JSON/);
});

test("maps known SMILES, keeps unknown ones unmapped, skips broken records", () => {
  const { candidates, skipped } = toCandidates(records);
  assert.equal(candidates.length, 2);
  assert.equal(skipped.length, 1);
  const first = candidates[0];
  assert.deepEqual(first.reactants, ["c_ethene"]);
  assert.ok(first.products.includes("c_ethanol"));
  const second = candidates[1];
  assert.ok(second.unmapped.length >= 1, "SMILES not in the database must stay unmapped");
});

test("imported candidates are never verified or playable", () => {
  const { candidates } = toCandidates(records);
  for (const c of candidates) {
    assert.equal(c.source.verificationStatus, "imported");
    assert.equal(c.source.suitability, "candidate");
    assert.ok(c.blockers.length > 0);
    assert.ok(!db.playable.some((r) => r.id === c.id));
  }
});
