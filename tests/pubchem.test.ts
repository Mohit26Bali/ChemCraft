import assert from "node:assert/strict";
import { test } from "node:test";
import { db } from "../src/engine/db";
import { getCached, lookupCompound } from "../src/services/pubchem";
import { memoryStore } from "../src/storage/persist";

// NOTE: these tests use a mocked fetch. The real PubChem API was NOT reachable
// from the build sandbox, so live behaviour is untested.
const ethanol = db.compounds.get("c_ethanol")!;
const ok = (body: unknown) => async () => ({ ok: true, status: 200, json: async () => body });
const status = (code: number) => async () => ({ ok: code < 400, status: code, json: async () => ({}) });
const goodBody = { PropertyTable: { Properties: [{ CID: 702, MolecularFormula: "C2H6O", MolecularWeight: "46.07", InChIKey: "TEST-KEY", IUPACName: "ethanol" }] } };

test("successful lookup parses data, checks the formula and caches it", async () => {
  const kv = memoryStore();
  let calls = 0;
  const f = async (url: string) => {
    calls++;
    assert.match(url, /name\/ethanol\/property\/.*\/JSON$/);
    return ok(goodBody)();
  };
  const r = await lookupCompound(ethanol, { fetch: f as any, kv, now: () => 123 });
  assert.ok(r.ok && !r.cached && r.formulaMatches && r.data.molecularWeight === 46.07 && r.data.fetchedAt === 123);
  const again = await lookupCompound(ethanol, { fetch: f as any, kv });
  assert.ok(again.ok && again.cached);
  assert.equal(calls, 1);
  assert.equal((await getCached(ethanol, kv))?.cid, 702);
});

test("a formula mismatch is reported instead of trusted", async () => {
  const body = { PropertyTable: { Properties: [{ CID: 1, MolecularFormula: "C3H8O", MolecularWeight: "60.1" }] } };
  const r = await lookupCompound(ethanol, { fetch: ok(body) as any, kv: memoryStore() });
  assert.ok(r.ok && !r.formulaMatches);
});

test("HTTP errors, throttling, missing compounds and bad data are all handled", async () => {
  const kv = memoryStore();
  const reasons: Record<number, string> = { 404: "not-found", 503: "rate-limited", 429: "rate-limited", 500: "server-error" };
  for (const [code, reason] of Object.entries(reasons)) {
    const r = await lookupCompound(ethanol, { fetch: status(Number(code)) as any, kv });
    assert.ok(!r.ok && r.reason === reason, `${code}`);
  }
  const bad = await lookupCompound(ethanol, { fetch: ok({ nonsense: true }) as any, kv });
  assert.ok(!bad.ok && bad.reason === "bad-response");
  const broken = await lookupCompound(ethanol, { fetch: (async () => ({ ok: true, status: 200, json: async () => { throw new Error("x"); } })) as any, kv });
  assert.ok(!broken.ok && broken.reason === "bad-response");
  assert.equal(await getCached(ethanol, kv), null); // failures are never cached
});

test("connectivity failures are reported as offline and nothing is invented", async () => {
  const r = await lookupCompound(ethanol, { fetch: (async () => { throw new Error("network down"); }) as any, kv: memoryStore() });
  assert.ok(!r.ok && r.reason === "offline");
});

test("compounds without a search name do not trigger a request", async () => {
  const noName = db.compounds.get("c_ethylmgbr")!;
  let called = false;
  const r = await lookupCompound(noName, { fetch: (async () => { called = true; return ok(goodBody)(); }) as any, kv: memoryStore() });
  assert.ok(!r.ok && r.reason === "no-query" && !called);
});
