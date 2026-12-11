// Open Reaction Database (ORD) importer.
//
// WHAT THIS DOES
//   Reads a *simplified* JSON / JSONL export of ORD reactions and writes
//   CANDIDATE records to data-imported/ord-candidates.json.
//
// WHAT THIS DELIBERATELY DOES NOT DO
//   - It does not read ORD protobuf (.pb / .pb.gz) files. Convert those first
//     with the official `ord-schema` Python package (see README, "ORD import").
//   - It never marks anything "verified". Imported records carry
//     verificationStatus "imported" and suitability "candidate", so the game
//     engine and missions ignore them until a human reviews, balances and
//     promotes them into src/data/reactions.json.
//   - It maps SMILES to existing compounds only by exact string match.
//     Anything else stays unmapped; no structure is guessed.
//
// Expected input record (one per line for .jsonl, or an array for .json):
//   { "reaction_id": "ord-...", "dataset": "...", "reactants": [{"smiles": "..."}],
//     "reagents": [{"smiles": "..."}], "products": [{"smiles": "..."}],
//     "temperature_c": 25, "yield_percent": 80, "source_url": "..." }
//
// Usage: npm run import-ord -- <input.json|jsonl> [output.json]

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import compounds from "../src/data/compounds.json";
import type { Compound } from "../src/data/types";

export type OrdRecord = {
  reaction_id?: string;
  dataset?: string;
  reactants?: { smiles?: string; name?: string }[];
  reagents?: { smiles?: string; name?: string }[];
  products?: { smiles?: string; name?: string }[];
  temperature_c?: number;
  yield_percent?: number;
  source_url?: string;
};

export type Candidate = {
  id: string;
  reactants: string[];
  products: string[];
  unmapped: { role: "reactant" | "reagent" | "product"; smiles: string }[];
  temperatureC?: number;
  yieldPercent?: number;
  source: {
    name: "Open Reaction Database";
    identifier: string;
    url?: string;
    verificationStatus: "imported";
    suitability: "candidate";
  };
  /** Why this candidate cannot be played yet. */
  blockers: string[];
};

export function parseInput(text: string): OrdRecord[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) return JSON.parse(trimmed) as OrdRecord[];
  return trimmed
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map((l, i) => {
      try {
        return JSON.parse(l) as OrdRecord;
      } catch {
        throw new Error(`Line ${i + 1} is not valid JSON`);
      }
    });
}

export function buildSmilesIndex(list: Compound[] = compounds as Compound[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const c of list) if (c.smiles) map.set(c.smiles, c.id);
  return map;
}

export function toCandidates(records: OrdRecord[], index: Map<string, string> = buildSmilesIndex()): { candidates: Candidate[]; skipped: { index: number; reason: string }[] } {
  const candidates: Candidate[] = [];
  const skipped: { index: number; reason: string }[] = [];
  records.forEach((rec, i) => {
    if (!rec.reaction_id) return skipped.push({ index: i, reason: "missing reaction_id" });
    if (!rec.reactants?.length || !rec.products?.length) return skipped.push({ index: i, reason: "needs at least one reactant and one product" });
    const unmapped: Candidate["unmapped"] = [];
    const map = (items: { smiles?: string }[] | undefined, role: "reactant" | "reagent" | "product") => {
      const ids: string[] = [];
      for (const it of items ?? []) {
        const s = it.smiles?.trim();
        if (!s) continue;
        const id = index.get(s);
        if (id) ids.push(id);
        else unmapped.push({ role, smiles: s });
      }
      return ids;
    };
    const reactants = map(rec.reactants, "reactant");
    map(rec.reagents, "reagent");
    const products = map(rec.products, "product");
    const blockers = ["not reviewed by a human", "no balanced equation", "no educational explanation"];
    if (unmapped.length) blockers.push(`${unmapped.length} species not in the compound database`);
    candidates.push({
      id: `ord_${rec.reaction_id}`,
      reactants,
      products,
      unmapped,
      temperatureC: rec.temperature_c,
      yieldPercent: rec.yield_percent,
      source: { name: "Open Reaction Database", identifier: rec.reaction_id, url: rec.source_url, verificationStatus: "imported", suitability: "candidate" },
      blockers,
    });
  });
  return { candidates, skipped };
}

function main() {
  const [input, output] = process.argv.slice(2);
  if (!input) {
    console.error("Usage: npm run import-ord -- <input.json|jsonl> [output.json]");
    process.exit(1);
  }
  const out = output ?? path.join("data-imported", "ord-candidates.json");
  const { candidates, skipped } = toCandidates(parseInput(fs.readFileSync(input, "utf8")));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ generatedFrom: path.basename(input), note: "Candidates only. None are playable until reviewed and promoted into src/data/reactions.json.", candidates, skipped }, null, 2));
  const fullyMapped = candidates.filter((c) => c.unmapped.length === 0).length;
  console.log(`Imported ${candidates.length} candidate(s) (${fullyMapped} fully mapped), skipped ${skipped.length}. Wrote ${out}`);
  for (const s of skipped) console.log(`  skipped record ${s.index}: ${s.reason}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
