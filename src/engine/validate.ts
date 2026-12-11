// Data-integrity validation for the chemistry database.
// A reaction with any "error" issue is excluded from gameplay.

import { checkBalance, countsToString, formulaCounts, parseEquation, parseSpecies, sameCounts } from "../chem/formula";
import { STRUCTURES, structureFormula, implicitHydrogens } from "../data/structures";
import type { Compound, Condition, Mission, Reaction, Reagent, ValidationIssue } from "../data/types";

export type RawDatabase = {
  compounds: Compound[];
  reactions: Reaction[];
  reagents: Reagent[];
  conditions: Condition[];
  missions: Mission[];
};

const FAMILIES = ["hydrocarbons", "derivatives", "alcohols", "carbonyl", "acids", "esters", "aromatic", "inorganic"];
const DIFFS = ["beginner", "intermediate", "advanced"];
const GROUPS = ["setup", "energy", "medium", "ratio"];

export function compoundSpecies(c: Compound): string {
  return c.condensed ?? c.formula;
}

function sameSpecies(a: string, b: string): boolean {
  try {
    return a.replace(/\s/g, "") === b.replace(/\s/g, "");
  } catch {
    return false;
  }
}

/** Conditions tolerated as extras for a reaction option (see Reaction.optionalConditions). */
export function toleratedExtras(required: string[], optional: string[] | undefined, conditionGroup: (id: string) => string | undefined): Set<string> {
  const tolerated = new Set(optional ?? []);
  const hasSetup = required.some((c) => conditionGroup(c) === "setup");
  if (!hasSetup) tolerated.add("cond_rt");
  return tolerated;
}

export function validateDatabase(raw: RawDatabase): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (where: string, message: string) => issues.push({ level: "error", where, message });
  const warn = (where: string, message: string) => issues.push({ level: "warning", where, message });

  // ---- compounds ----------------------------------------------------------
  const compoundIds = new Map<string, Compound>();
  for (const c of raw.compounds) {
    if (compoundIds.has(c.id)) err(c.id, "Duplicate compound id");
    compoundIds.set(c.id, c);
    if (!c.id.startsWith("c_")) err(c.id, "Compound ids must start with c_");
    if (!FAMILIES.includes(c.family)) err(c.id, `Unknown family ${c.family}`);
    if (!DIFFS.includes(c.difficulty)) err(c.id, `Unknown difficulty ${c.difficulty}`);
    if (!c.functionalGroups?.length) err(c.id, "functionalGroups is empty");
    let fCounts;
    try {
      fCounts = formulaCounts(c.formula);
    } catch (e) {
      err(c.id, `Formula does not parse: ${(e as Error).message}`);
      continue;
    }
    if (c.condensed) {
      try {
        if (!sameCounts(fCounts, formulaCounts(c.condensed))) {
          err(c.id, `Condensed formula ${c.condensed} does not match molecular formula ${c.formula}`);
        }
      } catch (e) {
        err(c.id, `Condensed formula does not parse: ${(e as Error).message}`);
      }
    }
    const st = STRUCTURES[c.id];
    if (st) {
      try {
        const drawn = structureFormula(st);
        if (!sameCounts(drawn, fCounts)) {
          err(c.id, `Structure drawing gives ${countsToString(drawn)} but formula is ${countsToString(fCounts)}`);
        }
        st.atoms.forEach((a, i) => {
          if (!a.label) return;
          const hMatch = a.label.match(/H([₀-₉])?/);
          const labelH = a.label.includes("H") ? (hMatch && hMatch[1] ? "₀₁₂₃₄₅₆₇₈₉".indexOf(hMatch[1]) : 1) : 0;
          if (a.el !== "H" && labelH !== implicitHydrogens(st, i) && a.label.includes("H")) {
            err(c.id, `Atom ${i} label "${a.label}" disagrees with its valence`);
          }
        });
      } catch (e) {
        err(c.id, `Structure invalid: ${(e as Error).message}`);
      }
    } else if (c.category === "organic") {
      if (!c.polymer) warn(c.id, "Organic compound has no structure drawing");
    }
  }

  // ---- reagents & conditions ---------------------------------------------
  const reagentIds = new Map<string, Reagent>();
  for (const r of raw.reagents) {
    if (reagentIds.has(r.id)) err(r.id, "Duplicate reagent id");
    reagentIds.set(r.id, r);
    if (!r.id.startsWith("r_")) err(r.id, "Reagent ids must start with r_");
    if (compoundIds.has(r.id)) err(r.id, "Reagent id clashes with a compound id");
    if (r.equationSpecies) {
      try {
        parseSpecies(r.equationSpecies);
      } catch (e) {
        err(r.id, `equationSpecies does not parse: ${(e as Error).message}`);
      }
    }
  }
  const conditionMap = new Map<string, Condition>();
  for (const c of raw.conditions) {
    if (conditionMap.has(c.id)) err(c.id, "Duplicate condition id");
    conditionMap.set(c.id, c);
    if (!GROUPS.includes(c.group)) err(c.id, `Unknown condition group ${c.group}`);
  }
  const groupOf = (id: string) => conditionMap.get(id)?.group;

  // ---- reactions -----------------------------------------------------------
  const seenIds = new Set<string>();
  const signatures = new Map<string, string>();

  const checkConditionList = (where: string, list: string[]) => {
    const seenGroups = new Set<string>();
    for (const cid of list) {
      const c = conditionMap.get(cid);
      if (!c) {
        err(where, `Unknown condition ${cid}`);
        continue;
      }
      if (seenGroups.has(c.group)) err(where, `Two conditions from the same group (${c.group})`);
      seenGroups.add(c.group);
    }
  };

  for (const r of raw.reactions) {
    if (seenIds.has(r.id)) err(r.id, "Duplicate reaction id");
    seenIds.add(r.id);

    if (!DIFFS.includes(r.difficulty)) err(r.id, `Unknown difficulty ${r.difficulty}`);
    if (!r.source?.name || !r.source.verificationStatus || !r.source.suitability) err(r.id, "Source metadata incomplete");
    if (!r.reactants?.length) err(r.id, "No reactants");
    if (!r.products?.length) err(r.id, "No products");
    if (!r.explanation?.trim()) err(r.id, "Missing explanation");

    for (const id of [...r.reactants, ...r.products]) if (!compoundIds.has(id)) err(r.id, `Unknown compound ${id}`);
    for (const id of r.reagents) if (!reagentIds.has(id)) err(r.id, `Unknown reagent ${id}`);
    for (const id of r.substrates ?? []) if (!r.reactants.includes(id)) err(r.id, `Substrate ${id} is not a reactant`);
    checkConditionList(r.id, r.conditions);
    for (const id of r.optionalConditions ?? []) if (!conditionMap.has(id)) err(r.id, `Unknown optional condition ${id}`);
    for (const key of Object.keys(r.conditionNotes ?? {})) if (!r.conditions.includes(key)) warn(r.id, `conditionNotes key ${key} is not a required condition`);

    const withoutStates = (s: string) => s.replace(/\((s|l|g|aq|alc|ether)\)/g, "");
    if (!r.observation?.text?.trim()) err(r.id, "Missing observation");
    if (r.balancedEquation && withoutStates(r.stateEquation ?? "") !== r.balancedEquation) err(r.id, "stateEquation does not match balancedEquation");

    (r.acceptedAlternatives ?? []).forEach((alt, i) => {
      const w = `${r.id}#alt${i}`;
      if (alt.balancedEquation) {
        try {
          if (!checkBalance(parseEquation(alt.balancedEquation)).balanced) err(w, "Alternative equation is not balanced");
        } catch (e) {
          err(w, `Equation does not parse: ${(e as Error).message}`);
        }
        if (withoutStates(alt.stateEquation ?? "") !== alt.balancedEquation) err(w, "stateEquation does not match balancedEquation");
      }
      for (const id of alt.reagents) if (!reagentIds.has(id) && !compoundIds.has(id)) err(w, `Unknown reagent or compound ${id}`);
      for (const id of alt.products) if (!compoundIds.has(id)) err(w, `Unknown product ${id}`);
      checkConditionList(w, alt.conditions);
    });

    const sig = JSON.stringify([[...r.reactants].sort(), [...r.reagents].sort(), [...r.conditions].sort(), [...r.products].sort()]);
    if (signatures.has(sig)) err(r.id, `Duplicate of ${signatures.get(sig)}`);
    else signatures.set(sig, r.id);

    // equation checks ---------------------------------------------------------
    if (!r.balancedEquation) {
      err(r.id, "Missing balancedEquation (reaction excluded from play)");
    } else {
      try {
        const eq = parseEquation(r.balancedEquation);
        const rep = checkBalance(eq);
        if (!rep.balanced) {
          err(
            r.id,
            `Equation is not balanced: ${r.balancedEquation} (${rep.differences.map((d) => `${d.element} ${d.left}≠${d.right}`).join(", ") || "charge"})`,
          );
        }
        const lhsSpecies = eq.lhs.map((t) => t.raw);
        const rhsSpecies = eq.rhs.map((t) => t.raw);
        const reactantSpecies = r.reactants.map((id) => compoundIds.get(id)).filter((c): c is Compound => !!c).map(compoundSpecies);
        const reagentSpecies = r.reagents
          .map((id) => reagentIds.get(id)?.equationSpecies)
          .filter((s): s is string => !!s);
        for (const sp of reactantSpecies) {
          if (!lhsSpecies.some((x) => sameSpecies(x, sp))) err(r.id, `Reactant ${sp} does not appear on the left of the equation`);
        }
        for (const sp of lhsSpecies) {
          if (!reactantSpecies.some((x) => sameSpecies(x, sp)) && !reagentSpecies.some((x) => sameSpecies(x, sp))) {
            err(r.id, `Left-hand species ${sp} is neither a reactant nor a reagent species`);
          }
        }
        const productSpecies = r.products.map((id) => compoundIds.get(id)).filter((c): c is Compound => !!c).map(compoundSpecies);
        for (const sp of productSpecies) {
          if (!rhsSpecies.some((x) => sameSpecies(x, sp))) err(r.id, `Product ${sp} does not appear on the right of the equation`);
        }
        for (const sp of rhsSpecies) {
          if (!productSpecies.some((x) => sameSpecies(x, sp)) && !(r.byproducts ?? []).some((x) => sameSpecies(x, sp))) {
            err(r.id, `Right-hand species ${sp} is neither a listed product nor a declared byproduct`);
          }
        }
        for (const bp of r.byproducts ?? []) {
          if (!rhsSpecies.some((x) => sameSpecies(x, bp))) err(r.id, `Declared byproduct ${bp} is not in the equation`);
        }
      } catch (e) {
        err(r.id, `Equation does not parse: ${(e as Error).message}`);
      }
    }
    if (r.netIonicEquation) {
      try {
        const rep = checkBalance(parseEquation(r.netIonicEquation));
        if (!rep.balanced) err(r.id, `Net ionic equation is not balanced (atoms or charge): ${r.netIonicEquation}`);
      } catch (e) {
        err(r.id, `Net ionic equation does not parse: ${(e as Error).message}`);
      }
    }
    for (const k of Object.keys(r.states ?? {})) if (!r.products.includes(k)) err(r.id, `State given for ${k}, which is not a product`);
    for (const os of r.oxidationStates ?? []) {
      if (os.before === os.after) err(r.id, `Oxidation state of ${os.element} in ${os.species} does not change`);
    }
    if (r.source?.verificationStatus === "verified" && r.source.suitability !== "curated-educational") {
      warn(r.id, "Verified reaction is not classified as curated-educational");
    }
  }

  // ---- ambiguity: same substrate + same reagent set must be separable by conditions ----
  type Opt = { rid: string; substrate: string; reagents: string; req: string[]; tol: Set<string> };
  const opts: Opt[] = [];
  for (const r of raw.reactions) {
    const subs = r.substrates ?? r.reactants;
    for (const s of subs) {
      const primary = [...r.reactants.filter((x) => x !== s), ...r.reagents].sort();
      opts.push({ rid: r.id, substrate: s, reagents: primary.join("|"), req: r.conditions, tol: toleratedExtras(r.conditions, r.optionalConditions, groupOf) });
      (r.acceptedAlternatives ?? []).forEach((alt, i) => {
        opts.push({ rid: `${r.id}#alt${i}`, substrate: s, reagents: [...alt.reagents].sort().join("|"), req: alt.conditions, tol: toleratedExtras(alt.conditions, r.optionalConditions, groupOf) });
      });
    }
  }
  for (let i = 0; i < opts.length; i++) {
    for (let j = i + 1; j < opts.length; j++) {
      const a = opts[i];
      const b = opts[j];
      if (a.substrate !== b.substrate || a.reagents !== b.reagents) continue;
      if (a.rid.split("#")[0] === b.rid.split("#")[0]) continue; // alternatives of the same reaction
      const union = [...new Set([...a.req, ...b.req])];
      const byGroup = new Map<string, string>();
      let conflict = false;
      for (const c of union) {
        const g = groupOf(c) ?? c;
        if (byGroup.has(g) && byGroup.get(g) !== c) conflict = true;
        byGroup.set(g, c);
      }
      if (conflict) continue;
      const bExtra = b.req.filter((c) => !a.req.includes(c));
      const aExtra = a.req.filter((c) => !b.req.includes(c));
      if (bExtra.every((c) => a.tol.has(c)) && aExtra.every((c) => b.tol.has(c))) {
        err(`${a.rid} / ${b.rid}`, `Ambiguous: the same selection (${a.substrate}, ${a.reagents || "no reagents"}) can satisfy both reactions`);
      }
    }
  }

  // ---- missions ---------------------------------------------------------------
  const missionIds = new Set<string>();
  for (const m of raw.missions) {
    if (missionIds.has(m.id)) err(m.id, "Duplicate mission id");
    missionIds.add(m.id);
    for (const c of [...m.startingCompounds, ...m.targetCompounds]) if (!compoundIds.has(c)) err(m.id, `Unknown compound ${c}`);
    for (const rid of m.requiredReactions ?? []) if (!seenIds.has(rid)) err(m.id, `Unknown required reaction ${rid}`);
    for (const path of m.referencePaths ?? []) for (const rid of path) if (!seenIds.has(rid)) err(m.id, `Unknown reaction ${rid} in reference path`);
    if (m.hints.length < 1) err(m.id, "Mission has no hints");
    if (m.kind === "pathway" && (!m.targetCompounds.length || !m.startingCompounds.length)) err(m.id, "Pathway mission needs start and target");
    if ((m.kind === "discover" || m.kind === "balance" || m.kind === "redox") && !m.requiredReactions?.length) err(m.id, "Mission needs requiredReactions");
    if (!FAMILIES.includes(m.family)) err(m.id, `Unknown family ${m.family}`);
  }
  for (const m of raw.missions) for (const q of m.requires) if (!missionIds.has(q)) err(m.id, `Unknown prerequisite mission ${q}`);

  return issues;
}
