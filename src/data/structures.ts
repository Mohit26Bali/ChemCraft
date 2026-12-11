// Hand-authored 2D structures (y axis points up, 1.0 = one bond length).
// Every structure is verified by tests/structures.test.ts: the formula
// computed from atoms + bonds + implicit hydrogens must equal the compound's
// molecular formula, so a drawing can never silently disagree with the data.

import type { Structure } from "./types";

type Atom = Structure["atoms"][number];
type Bond = Structure["bonds"][number];

const H3 = 0.8660254; // cos(30°): horizontal step of a zig-zag chain

/** Zig-zag backbone: atom i sits at (i*H3, 0 or 0.5). */
function zig(els: string[], flip = false): Atom[] {
  return els.map((el, i) => ({ el, x: i * H3, y: ((i + (flip ? 1 : 0)) % 2) * 0.5 }));
}

/** Position of a substituent attached to a backbone atom, pointing away from the zig-zag. */
function away(a: Atom): { x: number; y: number } {
  return a.y > 0.25 ? { x: a.x, y: a.y + 1 } : { x: a.x, y: a.y - 1 };
}

function S(atoms: Atom[], bonds: Bond[], groups: Record<string, number[]> = {}): Structure {
  return { atoms, bonds, groups };
}

const benzeneRing = (): { atoms: Atom[]; bonds: Bond[] } => {
  const pts: [number, number][] = [
    [0, 1],
    [H3, 0.5],
    [H3, -0.5],
    [0, -1],
    [-H3, -0.5],
    [-H3, 0.5],
  ];
  return {
    atoms: pts.map(([x, y]) => ({ el: "C", x, y })),
    bonds: [
      [0, 1, 2],
      [1, 2, 1],
      [2, 3, 2],
      [3, 4, 1],
      [4, 5, 2],
      [5, 0, 1],
    ],
  };
};

function chain(els: string[], flip = false) {
  const atoms = zig(els, flip);
  const bonds: Bond[] = [];
  for (let i = 0; i < atoms.length - 1; i++) bonds.push([i, i + 1, 1]);
  return { atoms, bonds };
}

function withSub(base: { atoms: Atom[]; bonds: Bond[] }, parent: number, el: string, order: 1 | 2 | 3 = 1, label?: string, charge?: number) {
  const p = away(base.atoms[parent]);
  base.atoms.push({ el, x: p.x, y: p.y, label, charge });
  base.bonds.push([parent, base.atoms.length - 1, order]);
  return base.atoms.length - 1;
}

const structures: Record<string, Structure> = {};

// ---- Hydrocarbons -------------------------------------------------------
structures.c_methane = S(
  [
    { el: "C", x: 0, y: 0, label: "C" },
    { el: "H", x: 1, y: 0 },
    { el: "H", x: -1, y: 0 },
    { el: "H", x: 0, y: 1 },
    { el: "H", x: 0, y: -1 },
  ],
  [
    [0, 1, 1],
    [0, 2, 1],
    [0, 3, 1],
    [0, 4, 1],
  ],
  { alkane: [0, 1, 2, 3, 4] },
);

structures.c_ethane = S(
  [
    { el: "C", x: 0, y: 0, label: "CH₃" },
    { el: "C", x: 1, y: 0, label: "CH₃" },
  ],
  [[0, 1, 1]],
  { alkane: [0, 1] },
);

structures.c_ethene = S(
  [
    { el: "C", x: 0, y: 0, label: "CH₂" },
    { el: "C", x: 1, y: 0, label: "CH₂" },
  ],
  [[0, 1, 2]],
  { alkene: [0, 1] },
);

structures.c_ethyne = S(
  [
    { el: "C", x: 0, y: 0, label: "CH" },
    { el: "C", x: 1, y: 0, label: "CH" },
  ],
  [[0, 1, 3]],
  { alkyne: [0, 1] },
);

{
  const b = chain(["C", "C", "C"]);
  b.bonds[1][2] = 2;
  b.atoms[0].label = "CH₃";
  structures.c_propene = S(b.atoms, b.bonds, { alkene: [1, 2] });
}

// ---- Aromatics ------------------------------------------------------------
{
  const r = benzeneRing();
  structures.c_benzene = S(r.atoms, r.bonds, { arene: [0, 1, 2, 3, 4, 5] });
}
{
  const r = benzeneRing();
  r.atoms.push({ el: "N", x: 0, y: 2, charge: 1, label: "N⁺" });
  r.atoms.push({ el: "O", x: H3, y: 2.5 });
  r.atoms.push({ el: "O", x: -H3, y: 2.5, charge: -1, label: "O⁻" });
  r.bonds.push([0, 6, 1], [6, 7, 2], [6, 8, 1]);
  structures.c_nitrobenzene = S(r.atoms, r.bonds, { arene: [0, 1, 2, 3, 4, 5], nitro: [6, 7, 8] });
}
{
  const r = benzeneRing();
  r.atoms.push({ el: "Br", x: 0, y: 2 });
  r.bonds.push([0, 6, 1]);
  structures.c_bromobenzene = S(r.atoms, r.bonds, { arene: [0, 1, 2, 3, 4, 5], "aryl halide": [0, 6] });
}
{
  const r = benzeneRing();
  r.atoms.push({ el: "N", x: 0, y: 2, label: "NH₂" });
  r.bonds.push([0, 6, 1]);
  structures.c_phenylamine = S(r.atoms, r.bonds, { arene: [0, 1, 2, 3, 4, 5], amine: [0, 6] });
}

// ---- Alcohols ----------------------------------------------------------------
{
  const b = chain(["C", "C", "O"]);
  b.atoms[0].label = "CH₃";
  b.atoms[2].label = "OH";
  structures.c_ethanol = S(b.atoms, b.bonds, { alcohol: [1, 2] });
}
{
  const b = chain(["C", "C", "C"]);
  b.atoms[0].label = "CH₃";
  b.atoms[2].label = "CH₃";
  const o = withSub(b, 1, "O", 1, "OH");
  structures.c_propan2ol = S(b.atoms, b.bonds, { alcohol: [1, o] });
}
{
  const b = chain(["C", "C", "C", "C"]);
  b.atoms[0].label = "CH₃";
  b.atoms[3].label = "CH₃";
  const o = withSub(b, 1, "O", 1, "OH");
  structures.c_butan2ol = S(b.atoms, b.bonds, { alcohol: [1, o] });
}

// ---- Carbonyl compounds ---------------------------------------------------------
{
  const b = chain(["C", "C"]);
  b.atoms[0].label = "CH₃";
  const o = withSub(b, 1, "O", 2);
  structures.c_ethanal = S(b.atoms, b.bonds, { aldehyde: [1, o] });
}
{
  const b = chain(["C", "C", "C"]);
  b.atoms[0].label = "CH₃";
  b.atoms[2].label = "CH₃";
  const o = withSub(b, 1, "O", 2);
  structures.c_propanone = S(b.atoms, b.bonds, { ketone: [1, o] });
}

// ---- Carboxylic acids and esters --------------------------------------------------
{
  const b = chain(["C", "C", "O"]);
  b.atoms[0].label = "CH₃";
  b.atoms[2].label = "OH";
  const o = withSub(b, 1, "O", 2);
  structures.c_ethanoic_acid = S(b.atoms, b.bonds, { "carboxylic acid": [1, 2, o] });
}
{
  const b = chain(["C", "C", "C", "O"], false);
  // CH3-CH2-C(=O)-OH : carbonyl carbon is atom 2, hydroxyl O is atom 3
  b.atoms[0].label = "CH₃";
  b.atoms[3].label = "OH";
  const o = withSub(b, 2, "O", 2);
  structures.c_propanoic_acid = S(b.atoms, b.bonds, { "carboxylic acid": [2, 3, o] });
}
{
  // CH3-C(=O)-O-CH2-CH3
  const b = chain(["C", "C", "O", "C", "C"]);
  b.atoms[0].label = "CH₃";
  b.atoms[4].label = "CH₃";
  const o = withSub(b, 1, "O", 2);
  structures.c_ethyl_ethanoate = S(b.atoms, b.bonds, { ester: [1, o, 2] });
}

// ---- Haloalkanes, amines, organometallics ------------------------------------------------
{
  const b = chain(["C", "C", "Br"]);
  b.atoms[0].label = "CH₃";
  structures.c_bromoethane = S(b.atoms, b.bonds, { haloalkane: [1, 2] });
}
{
  const b = chain(["Br", "C", "C", "Br"]);
  structures.c_dibromoethane = S(b.atoms, b.bonds, { haloalkane: [0, 1, 2, 3] });
}
{
  const b = chain(["C", "C", "N"]);
  b.atoms[0].label = "CH₃";
  b.atoms[2].label = "NH₂";
  structures.c_ethylamine = S(b.atoms, b.bonds, { amine: [1, 2] });
}
{
  const b = chain(["C", "C", "Mg", "Br"]);
  b.atoms[0].label = "CH₃";
  structures.c_ethylmgbr = S(b.atoms, b.bonds, { organometallic: [1, 2, 3] });
}

{
  const b = chain(["C", "C", "Br"]);
  b.bonds[0][2] = 2;
  b.atoms[0].label = "CH₂";
  structures.c_bromoethene = S(b.atoms, b.bonds, { alkene: [0, 1], "vinyl halide": [1, 2] });
}

{
  const b = chain(["C", "C", "Cl"]);
  b.atoms[0].label = "CH₃";
  structures.c_chloroethane = S(b.atoms, b.bonds, { haloalkane: [1, 2] });
}

// ---- Small inorganic molecules (covalent) ----------------------------------------------
structures.c_o2 = S(
  [
    { el: "O", x: 0, y: 0 },
    { el: "O", x: 1, y: 0 },
  ],
  [[0, 1, 2]],
  { gas: [0, 1] },
);
structures.c_co2 = S(
  [
    { el: "O", x: -1.2, y: 0 },
    { el: "C", x: 0, y: 0, label: "C" },
    { el: "O", x: 1.2, y: 0 },
  ],
  [
    [0, 1, 2],
    [1, 2, 2],
  ],
  { gas: [0, 1, 2], oxide: [0, 1, 2] },
);
structures.c_h2o = S(
  [
    { el: "O", x: 0, y: 0 },
    { el: "H", x: -0.79, y: -0.61 },
    { el: "H", x: 0.79, y: -0.61 },
  ],
  [
    [0, 1, 1],
    [0, 2, 1],
  ],
  {},
);
structures.c_h2 = S(
  [
    { el: "H", x: 0, y: 0 },
    { el: "H", x: 0.8, y: 0 },
  ],
  [[0, 1, 1]],
  { gas: [0, 1] },
);
structures.c_nh3 = S(
  [
    { el: "N", x: 0, y: 0 },
    { el: "H", x: -0.87, y: -0.5 },
    { el: "H", x: 0.87, y: -0.5 },
    { el: "H", x: 0, y: 1 },
  ],
  [
    [0, 1, 1],
    [0, 2, 1],
    [0, 3, 1],
  ],
  { base: [0, 1, 2, 3] },
);
structures.c_h2o2 = S(
  [
    { el: "H", x: 0, y: 0 },
    { el: "O", x: H3, y: 0.5 },
    { el: "O", x: 2 * H3, y: 0 },
    { el: "H", x: 3 * H3, y: 0.5 },
  ],
  [
    [0, 1, 1],
    [1, 2, 1],
    [2, 3, 1],
  ],
  { peroxide: [1, 2] },
);
structures.c_hcl = S(
  [
    { el: "H", x: 0, y: 0 },
    { el: "Cl", x: 1, y: 0 },
  ],
  [[0, 1, 1]],
  { acid: [0, 1] },
);

export const STRUCTURES: Readonly<Record<string, Structure>> = structures;

// ---- formula from structure (used for verification) ---------------------------------
const VALENCE: Record<string, number> = { H: 1, C: 4, N: 3, O: 2, Br: 1, Cl: 1, Mg: 2 };

export function structureFormula(s: Structure): Record<string, number> {
  const bondSum = s.atoms.map(() => 0);
  for (const [a, b, order] of s.bonds) {
    bondSum[a] += order;
    bondSum[b] += order;
  }
  const counts: Record<string, number> = {};
  s.atoms.forEach((atom, i) => {
    counts[atom.el] = (counts[atom.el] ?? 0) + 1;
    const base = VALENCE[atom.el];
    if (base === undefined) throw new Error(`No valence for ${atom.el}`);
    const valence = atom.el === "N" || atom.el === "O" ? base + (atom.charge ?? 0) : base;
    const implicitH = valence - bondSum[i];
    if (implicitH < 0) throw new Error(`Over-valent ${atom.el} at atom ${i}`);
    if (implicitH > 0) counts.H = (counts.H ?? 0) + implicitH;
  });
  return counts;
}

/** Number of implicit hydrogens on atom i (used to check display labels). */
export function implicitHydrogens(s: Structure, i: number): number {
  let sum = 0;
  for (const [a, b, order] of s.bonds) if (a === i || b === i) sum += order;
  const atom = s.atoms[i];
  const base = VALENCE[atom.el];
  const valence = atom.el === "N" || atom.el === "O" ? base + (atom.charge ?? 0) : base;
  return valence - sum;
}
