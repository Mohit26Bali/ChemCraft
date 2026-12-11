// Core data types for the ChemCraft chemistry database.
// Records live in JSON files (compounds.json, reactions.json, ...) so the
// database can grow without touching the engine.

export type Difficulty = "beginner" | "intermediate" | "advanced";

export type Family =
  | "hydrocarbons"
  | "derivatives"
  | "alcohols"
  | "carbonyl"
  | "acids"
  | "esters"
  | "aromatic"
  | "inorganic";

export type Compound = {
  id: string; // stable id, e.g. "c_ethanol" - never use display names as keys
  name: string;
  formula: string; // molecular formula, e.g. "C2H6O"
  condensed?: string; // condensed formula used in equations, e.g. "CH3CH2OH"
  smiles?: string;
  inchiKey?: string; // only filled from a real PubChem lookup, never invented
  functionalGroups: string[];
  difficulty: Difficulty;
  source?: string;

  // optional extras used by the game
  category: "organic" | "inorganic";
  family: Family;
  stock?: boolean; // always available in the stockroom (starting materials / common reagents)
  pubchemName?: string; // query string for the optional PubChem enrichment
  polymer?: boolean; // formula is one repeat unit
  ions?: string; // for ionic compounds, e.g. "Na+ + Cl-"
  note?: string;
};

export type VerificationStatus = "verified" | "imported" | "unverified";

export type ReactionType =
  | "combustion"
  | "addition"
  | "substitution"
  | "elimination"
  | "oxidation"
  | "reduction"
  | "neutralisation"
  | "precipitation"
  | "displacement"
  | "decomposition"
  | "condensation"
  | "hydrolysis"
  | "complexation"
  | "redox"
  | "organometallic";

export type Mechanism =
  | "electrophilic-addition"
  | "electrophilic-substitution"
  | "nucleophilic-substitution"
  | "nucleophilic-addition"
  | "nucleophilic-acyl-substitution"
  | "free-radical-substitution"
  | "elimination-e1"
  | "elimination-e2"
  | "hydride-reduction"
  | "disproportionation";

/** What a student would see at the bench; drives the animation. */
export type Observation = {
  text: string;
  /** liquid colour before and after */
  from: string;
  to: string;
  effects: ("flame" | "gas" | "solid" | "mirror")[];
  flame?: string;
  solid?: string;
  /** no liquid in the vessel: the reaction involves only gases or dry solids */
  vessel?: "gas";
};

export type Reaction = {
  id: string;

  /** Compound ids on the left-hand side (every compound that is consumed). */
  reactants: string[];
  products: string[];

  /**
   * Extra reagents that are NOT compounds in the compound database
   * (catalog reagents such as r_br2 or r_k2cr2o7). Co-reactant compounds are
   * listed in `reactants`, not here.
   */
  reagents: string[];
  /** Required condition ids (at most one per condition group). */
  conditions: string[];

  reactionType: ReactionType;
  difficulty: Difficulty;

  balancedEquation?: string;
  /** balancedEquation with state symbols, e.g. "Zn(s) + 2HCl(aq) -> ..." */
  stateEquation?: string;
  observation?: Observation;
  /** shown instead of the equation for polymers, which need an "n" */
  displayEquation?: string;

  explanation: string;

  source: {
    name: string;
    identifier?: string;
    verificationStatus: VerificationStatus;
    /** how the record is classified for classroom use */
    suitability: "curated-educational" | "research" | "candidate";
  };

  /**
   * Alternative complete setups that give the same outcome.
   * `reagents` is the COMPLETE set the player must select (compounds and
   * catalog reagents) when the starting compound is `reactants[0]`-like
   * substrate; it does not include the substrate itself.
   */
  acceptedAlternatives?: {
    reagents: string[];
    conditions: string[];
    products: string[];
    /** only where this route differs from the main one */
    balancedEquation?: string;
    stateEquation?: string;
    explanation?: string;
    observation?: Observation;
    /** a different reagent that follows the same mechanism */
    sameMechanism?: boolean;
  }[];

  tags: string[];

  // ---- optional extras -------------------------------------------------
  subtype?: string; // e.g. "Electrophilic addition"
  /** Which reactants may be chosen as the starting compound (default: all). */
  substrates?: string[];
  /**
   * Conditions that may be selected in addition to the required ones without
   * changing the outcome (e.g. the solvent for a NaBH4 reduction). Any other
   * extra condition is rejected. Room temperature is always tolerated when
   * the reaction requires no heating-type set-up.
   */
  optionalConditions?: string[];
  /** RHS species that are not compounds in the database (e.g. "HBr", "NaBr"). */
  byproducts?: string[];
  netIonicEquation?: string;
  states?: Record<string, "s" | "l" | "g" | "aq">;
  oxidationStates?: {
    species: string;
    element: string;
    before: number;
    after: number;
  }[];
  mechanism?: Mechanism;
  competing?: string[]; // notes about competing products / selectivity
  yieldPercent?: number; // typical isolated yield used by the advanced yield mechanic
  conditionNotes?: Record<string, string>; // why each condition is needed
  hints?: {
    missingReagent?: string;
    wrongCondition?: string;
  };
};

export type Reagent = {
  id: string; // r_*
  name: string;
  formula: string;
  /** species contributed to the balanced equation, or null for catalysts */
  equationSpecies: string | null;
  role: "reagent" | "catalyst" | "oxidant" | "reductant" | "acid" | "solvent";
  description: string;
  /** functional groups this reagent acts on (used for helpful error messages) */
  targets?: string[];
  limitation?: string;
};

export type ConditionGroup = "setup" | "energy" | "medium" | "ratio";

export type Condition = {
  id: string; // cond_*
  name: string;
  group: ConditionGroup;
  description: string;
};

export type MissionKind = "discover" | "pathway" | "balance" | "redox";

export type Mission = {
  id: string;
  number: number;
  title: string;
  brief: string;
  difficulty: Difficulty;
  family: Family;
  kind: MissionKind;
  startingCompounds: string[];
  targetCompounds: string[];
  /** reactions involved: all-of for discover/balance, any-of for redox */
  requiredReactions?: string[];
  /** example valid reaction sequences (the engine may accept others) */
  referencePaths?: string[][];
  hints: string[];
  reward: { xp: number; credits: number };
  requires: string[]; // mission ids that must be completed first
  unlocksFamilies: Family[];
  completion: string; // human-readable completion criteria
};

export type Structure = {
  atoms: { el: string; x: number; y: number; charge?: number; label?: string }[];
  bonds: [number, number, 1 | 2 | 3][];
  /** functional group name -> atom indices */
  groups: Record<string, number[]>;
};

export type ValidationIssue = {
  level: "error" | "warning";
  where: string;
  message: string;
};
