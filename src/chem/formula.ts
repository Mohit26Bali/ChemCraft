// Formula and equation parsing: element counting, charge handling,
// balance checking and molar masses. Pure TypeScript, no React Native imports.

export type ElementCounts = Record<string, number>;

export type Species = {
  raw: string;
  counts: ElementCounts;
  charge: number;
};

export type Term = Species & { coef: number };

export type Equation = { lhs: Term[]; rhs: Term[] };

export const ATOMIC_WEIGHTS: Record<string, number> = {
  H: 1.008,
  C: 12.011,
  N: 14.007,
  O: 15.999,
  F: 18.998,
  Na: 22.99,
  Mg: 24.305,
  Al: 26.982,
  S: 32.06,
  Cl: 35.45,
  K: 39.098,
  Ca: 40.078,
  Mn: 54.938,
  Fe: 55.845,
  Cu: 63.546,
  Zn: 65.38,
  Br: 79.904,
  I: 126.904,
  Pb: 207.2,
  Ag: 107.868,
  Ba: 137.327,
};

function add(into: ElementCounts, from: ElementCounts, times = 1) {
  for (const [el, n] of Object.entries(from)) {
    into[el] = (into[el] ?? 0) + n * times;
  }
}

/** Parses a formula body (no charge) such as "CH3CH(OH)CH3" or "[Cu(NH3)4]SO4". */
function parseBody(input: string): ElementCounts {
  const s = input.replace(/[=≡\-–·\s]/g, "");
  let i = 0;

  function parseGroup(close: string | null): ElementCounts {
    const counts: ElementCounts = {};
    while (i < s.length) {
      const ch = s[i];
      if (ch === ")" || ch === "]") {
        if (close === null || ch !== close) {
          throw new Error(`Unexpected '${ch}' in formula "${input}"`);
        }
        return counts;
      }
      if (ch === "(" || ch === "[") {
        i++;
        const inner = parseGroup(ch === "(" ? ")" : "]");
        if (i >= s.length) throw new Error(`Unclosed group in formula "${input}"`);
        i++; // consume closing bracket
        const mult = readNumber();
        add(counts, inner, mult);
      } else if (/[A-Z]/.test(ch)) {
        let el = ch;
        i++;
        if (i < s.length && /[a-z]/.test(s[i])) {
          el += s[i];
          i++;
        }
        const n = readNumber();
        if (!(el in ATOMIC_WEIGHTS)) throw new Error(`Unknown element "${el}" in formula "${input}"`);
        counts[el] = (counts[el] ?? 0) + n;
      } else {
        throw new Error(`Unexpected character '${ch}' in formula "${input}"`);
      }
    }
    if (close !== null) throw new Error(`Unclosed group in formula "${input}"`);
    return counts;
  }

  function readNumber(): number {
    let digits = "";
    while (i < s.length && /[0-9]/.test(s[i])) {
      digits += s[i];
      i++;
    }
    return digits ? parseInt(digits, 10) : 1;
  }

  return parseGroup(null);
}

/**
 * Parses a species. Charges are written like "Ag^+", "SO4^2-", "Fe^3+".
 * The tokens "[O]" and "[H]" (reaction shorthand for an oxidant/reductant
 * equivalent) count as one O / one H atom.
 */
export function parseSpecies(raw: string): Species {
  const text = raw.trim();
  if (text === "[O]") return { raw: text, counts: { O: 1 }, charge: 0 };
  if (text === "[H]") return { raw: text, counts: { H: 1 }, charge: 0 };

  let body = text;
  let charge = 0;
  const m = text.match(/\^(\d*)([+-])$/);
  if (m) {
    body = text.slice(0, m.index);
    const mag = m[1] ? parseInt(m[1], 10) : 1;
    charge = m[2] === "+" ? mag : -mag;
  }
  return { raw: text, counts: parseBody(body), charge };
}

export function parseEquation(equation: string): Equation {
  const parts = equation.split(/->|→/);
  if (parts.length !== 2) throw new Error(`Equation must contain exactly one arrow: "${equation}"`);
  const side = (str: string): Term[] =>
    str
      .split(" + ")
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => {
        const m = t.match(/^(\d+)?\s*(.+)$/);
        if (!m) throw new Error(`Cannot parse term "${t}"`);
        const coef = m[1] ? parseInt(m[1], 10) : 1;
        return { ...parseSpecies(m[2]), coef };
      });
  return { lhs: side(parts[0]), rhs: side(parts[1]) };
}

function totals(terms: Term[]): { counts: ElementCounts; charge: number } {
  const counts: ElementCounts = {};
  let charge = 0;
  for (const t of terms) {
    add(counts, t.counts, t.coef);
    charge += t.charge * t.coef;
  }
  return { counts, charge };
}

export type BalanceReport = {
  balanced: boolean;
  differences: { element: string; left: number; right: number }[];
  chargeLeft: number;
  chargeRight: number;
};

export function checkBalance(eq: Equation): BalanceReport {
  const l = totals(eq.lhs);
  const r = totals(eq.rhs);
  const elements = new Set([...Object.keys(l.counts), ...Object.keys(r.counts)]);
  const differences: BalanceReport["differences"] = [];
  for (const el of elements) {
    const left = l.counts[el] ?? 0;
    const right = r.counts[el] ?? 0;
    if (left !== right) differences.push({ element: el, left, right });
  }
  return {
    balanced: differences.length === 0 && l.charge === r.charge,
    differences,
    chargeLeft: l.charge,
    chargeRight: r.charge,
  };
}

export function isEquationBalanced(equation: string): boolean {
  return checkBalance(parseEquation(equation)).balanced;
}

export function formulaCounts(formula: string): ElementCounts {
  return parseSpecies(formula).counts;
}

export function sameCounts(a: ElementCounts, b: ElementCounts): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) if ((a[k] ?? 0) !== (b[k] ?? 0)) return false;
  return true;
}

export function molarMass(formula: string): number {
  const counts = formulaCounts(formula);
  let total = 0;
  for (const [el, n] of Object.entries(counts)) total += (ATOMIC_WEIGHTS[el] ?? 0) * n;
  return total;
}

/** Hill-system-independent canonical string used for comparisons in tests. */
export function countsToString(counts: ElementCounts): string {
  return Object.keys(counts)
    .sort()
    .map((el) => `${el}${counts[el]}`)
    .join("");
}

const SUB = "₀₁₂₃₄₅₆₇₈₉";
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "+": "⁺", "-": "⁻" };

/** "CH3CH2OH" -> "CH₃CH₂OH", "SO4^2-" -> "SO₄²⁻". Leading coefficients stay normal size. */
export function prettyFormula(f: string): string {
  const charge = f.match(/\^(\d*[+-])$/);
  let body = f;
  let sup = "";
  if (charge) {
    body = f.slice(0, charge.index);
    sup = charge[1].split("").map((c) => SUP[c] ?? c).join("");
  }
  const coef = body.match(/^\d+/);
  const lead = coef ? coef[0] : "";
  const rest = coef ? body.slice(lead.length) : body;
  const subbed = rest.replace(/([A-Za-z)\]])(\d+)/g, (_m, a: string, d: string) =>
    a + d.split("").map((x) => SUB[Number(x)]).join(""),
  );
  return lead + subbed + sup;
}

export function prettyEquation(eq: string): string {
  return eq
    .split(/(\s\+\s|->|→)/)
    .map((tok) => {
      if (tok === "->" || tok === "→") return " → ";
      if (/^\s\+\s$/.test(tok)) return " + ";
      return prettyFormula(tok.trim());
    })
    .join("")
    .replace(/\s{2,}/g, " ");
}
