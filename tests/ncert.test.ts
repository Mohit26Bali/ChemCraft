import assert from "node:assert/strict";
import { test } from "node:test";
import { NCERT, ncertLabel } from "../src/data/ncert";
import { db } from "../src/engine/db";

test("every textbook reference points at a real reaction", () => {
  for (const id of Object.keys(NCERT)) assert.ok(db.reactionById.has(id), id);
});

test("only these reactions are without a Class XI or XII reference", () => {
  const missing = db.playable.filter((r) => !NCERT[r.id]).map((r) => r.id.slice(3)).sort();
  assert.deepEqual(missing, ["agno3_nacl", "bacl2_na2so4", "caco3_hcl", "co2_limewater", "ethanol_combustion", "ethene_combustion", "hcl_naoh", "pbno3_ki"]);
});

test("a reference reads as class, chapter and page", () => {
  assert.equal(ncertLabel(NCERT.rx_ethene_br2), "NCERT Class XI · Hydrocarbons · p. 311");
});
