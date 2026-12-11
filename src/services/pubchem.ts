// Optional PubChem PUG-REST enrichment. PubChem is used ONLY to add compound
// properties (formula, molecular weight, InChIKey, IUPAC name) - never reaction
// rules. Results are cached locally, failures are reported (never papered
// over), and nothing is invented when a lookup fails.

import { formulaCounts, sameCounts } from "../chem/formula";
import type { Compound } from "../data/types";
import type { KeyValueStore } from "../storage/persist";

export const PUBCHEM_CACHE_KEY = "chemcraft/pubchem/v1";
const BASE = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name";
const PROPS = "MolecularFormula,MolecularWeight,InChIKey,IUPACName";

export type PubChemData = {
  cid?: number;
  formula: string;
  molecularWeight: number;
  inchiKey?: string;
  iupacName?: string;
  fetchedAt: number;
};

export type LookupFailure = "no-query" | "not-found" | "rate-limited" | "server-error" | "offline" | "bad-response";

export type LookupResult =
  | { ok: true; data: PubChemData; cached: boolean; formulaMatches: boolean }
  | { ok: false; reason: LookupFailure; message: string };

type FetchLike = (url: string, init?: { signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; json(): Promise<any> }>;

async function readCache(kv: KeyValueStore): Promise<Record<string, PubChemData>> {
  try {
    const text = await kv.getItem(PUBCHEM_CACHE_KEY);
    return text ? (JSON.parse(text) as Record<string, PubChemData>) : {};
  } catch {
    return {};
  }
}

function formulaMatchesLocal(compound: Compound, remote: string): boolean {
  try {
    return sameCounts(formulaCounts(compound.formula), formulaCounts(remote));
  } catch {
    return false;
  }
}

export async function getCached(compound: Compound, kv: KeyValueStore): Promise<PubChemData | null> {
  return (await readCache(kv))[compound.id] ?? null;
}

export async function lookupCompound(
  compound: Compound,
  deps: { fetch: FetchLike; kv: KeyValueStore; now?: () => number; timeoutMs?: number; forceRefresh?: boolean },
): Promise<LookupResult> {
  const query = compound.pubchemName;
  if (!query) return { ok: false, reason: "no-query", message: "No PubChem search name is stored for this compound." };

  if (!deps.forceRefresh) {
    const cached = await getCached(compound, deps.kv);
    if (cached) return { ok: true, data: cached, cached: true, formulaMatches: formulaMatchesLocal(compound, cached.formula) };
  }

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), deps.timeoutMs ?? 8000) : null;
  let res;
  try {
    res = await deps.fetch(`${BASE}/${encodeURIComponent(query)}/property/${PROPS}/JSON`, controller ? { signal: controller.signal } : undefined);
  } catch {
    return { ok: false, reason: "offline", message: "Could not reach PubChem. Check your connection; the game works fully offline without it." };
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (res.status === 404) return { ok: false, reason: "not-found", message: `PubChem has no compound matching "${query}".` };
  if (res.status === 429 || res.status === 503) return { ok: false, reason: "rate-limited", message: "PubChem is busy or rate-limiting requests. Try again in a minute." };
  if (!res.ok) return { ok: false, reason: "server-error", message: `PubChem returned an error (HTTP ${res.status}).` };

  let body: any;
  try {
    body = await res.json();
  } catch {
    return { ok: false, reason: "bad-response", message: "PubChem sent a response the game could not read." };
  }
  const p = body?.PropertyTable?.Properties?.[0];
  const weight = typeof p?.MolecularWeight === "string" ? parseFloat(p.MolecularWeight) : p?.MolecularWeight;
  if (!p || typeof p.MolecularFormula !== "string" || typeof weight !== "number" || !Number.isFinite(weight)) {
    return { ok: false, reason: "bad-response", message: "PubChem's answer did not contain the expected properties." };
  }
  const data: PubChemData = {
    cid: typeof p.CID === "number" ? p.CID : undefined,
    formula: p.MolecularFormula,
    molecularWeight: weight,
    inchiKey: typeof p.InChIKey === "string" ? p.InChIKey : undefined,
    iupacName: typeof p.IUPACName === "string" ? p.IUPACName : undefined,
    fetchedAt: (deps.now ?? Date.now)(),
  };
  try {
    const cache = await readCache(deps.kv);
    cache[compound.id] = data;
    await deps.kv.setItem(PUBCHEM_CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* caching is best-effort */
  }
  return { ok: true, data, cached: false, formulaMatches: formulaMatchesLocal(compound, data.formula) };
}
