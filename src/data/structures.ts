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

// ---- compounds of the named reactions -----------------------------------
/** A zig-zag chain with optional substituents: [parent atom, element, bond order, label]. */
function sketch(id: string, els: string[], labels: Record<number, string>, subs: [number, string, (1 | 2 | 3)?, string?][], groups: Record<string, number[]>) {
  const b = chain(els);
  for (const [i, label] of Object.entries(labels)) b.atoms[Number(i)].label = label;
  for (const [parent, el, order, label] of subs) withSub(b, parent, el, order ?? 1, label);
  structures[id] = S(b.atoms, b.bonds, groups);
}
/** A benzene ring with groups at the top (atom 0) and upper right (atom 1). */
function arene(id: string, top: string[], side: string[], groups: Record<string, number[]>, orders: (1 | 2 | 3)[] = []) {
  const r = benzeneRing();
  const grow = (from: number, els: string[], dx: number, dy: number) => {
    let parent = from;
    els.forEach((el, i) => {
      const [name, label] = el.split(":");
      r.atoms.push({ el: name, x: r.atoms[from].x + dx * (i + 1), y: r.atoms[from].y + dy * (i + 1), label });
      r.bonds.push([parent, r.atoms.length - 1, i === 0 ? 1 : (orders[i - 1] ?? 1)]);
      parent = r.atoms.length - 1;
    });
  };
  grow(0, top, 0, 1);
  grow(1, side, H3, 0.5);
  structures[id] = S(r.atoms, r.bonds, { arene: [0, 1, 2, 3, 4, 5], ...groups });
}

sketch("c_methanal", ["C", "O"], { 0: "CH₂" }, [], { aldehyde: [0, 1] });
structures.c_methanal.bonds[0] = [0, 1, 2];
sketch("c_chloromethane", ["C", "Cl"], { 0: "CH₃" }, [], { haloalkane: [0, 1] });
sketch("c_butane", ["C", "C", "C", "C"], { 0: "CH₃", 3: "CH₃" }, [], { alkane: [0, 1, 2, 3] });
sketch("c_propane", ["C", "C", "C"], { 0: "CH₃", 2: "CH₃" }, [], { alkane: [0, 1, 2] });
sketch("c_iodoethane", ["C", "C", "I"], { 0: "CH₃" }, [], { haloalkane: [1, 2] });
sketch("c_fluoroethane", ["C", "C", "F"], { 0: "CH₃" }, [], { haloalkane: [1, 2] });
sketch("c_ethoxyethane", ["C", "C", "O", "C", "C"], { 0: "CH₃", 4: "CH₃" }, [], { ether: [1, 2, 3] });
sketch("c_methanol", ["C", "O"], { 0: "CH₃", 1: "OH" }, [], { alcohol: [0, 1] });
sketch("c_methylamine", ["C", "N"], { 0: "CH₃", 1: "NH₂" }, [], { amine: [0, 1] });
sketch("c_ethanamide", ["C", "C", "N"], { 0: "CH₃", 2: "NH₂" }, [[1, "O", 2]], { amide: [1, 2, 3] });
sketch("c_aldol", ["C", "C", "C", "C", "O"], { 0: "CH₃" }, [[1, "O", 1, "OH"]], { alcohol: [1, 5], aldehyde: [3, 4] });
structures.c_aldol.bonds[3] = [3, 4, 2];
sketch("c_butenal", ["C", "C", "C", "C", "O"], { 0: "CH₃" }, [], { alkene: [1, 2], aldehyde: [3, 4] });
structures.c_butenal.bonds[1] = [1, 2, 2];
structures.c_butenal.bonds[3] = [3, 4, 2];
sketch("c_chloroform", ["Cl", "C", "Cl"], {}, [[1, "Cl"]], { haloalkane: [0, 1, 2, 3] });
sketch("c_iodoform", ["I", "C", "I"], {}, [[1, "I"]], { haloalkane: [0, 1, 2, 3] });
sketch("c_tert_butanol", ["C", "C", "C"], { 0: "CH₃", 2: "CH₃" }, [[1, "C", 1, "CH₃"]], { alcohol: [1, 4] });
structures.c_tert_butanol.atoms.push({ el: "O", x: H3, y: -0.5, label: "OH" });
structures.c_tert_butanol.bonds.push([1, 4, 1]);
sketch("c_tert_butyl_chloride", ["C", "C", "C"], { 0: "CH₃", 2: "CH₃" }, [[1, "C", 1, "CH₃"]], { haloalkane: [1, 4] });
structures.c_tert_butyl_chloride.atoms.push({ el: "Cl", x: H3, y: -0.5 });
structures.c_tert_butyl_chloride.bonds.push([1, 4, 1]);
structures.c_sodium_ethoxide = S(
  [{ el: "C", x: 0, y: 0, label: "CH₃" }, { el: "C", x: H3, y: 0.5 }, { el: "O", x: 2 * H3, y: 0, charge: -1, label: "O⁻" }, { el: "Na", x: 3 * H3, y: 0, charge: 1, label: "Na⁺" }],
  [[0, 1, 1], [1, 2, 1]],
  { alkoxide: [2, 3] },
);
structures.c_potassium_formate = S(
  [{ el: "C", x: 0, y: 0 }, { el: "O", x: 0, y: 1 }, { el: "O", x: H3, y: -0.5, charge: -1, label: "O⁻" }, { el: "K", x: 2 * H3, y: -0.5, charge: 1, label: "K⁺" }],
  [[0, 1, 2], [0, 2, 1]],
  { carboxylate: [0, 1, 2] },
);
arene("c_toluene", ["C:CH₃"], [], {});
arene("c_phenol", ["O:OH"], [], { phenol: [0, 6] });
arene("c_chlorobenzene", ["Cl"], [], { "aryl halide": [0, 6] });
// the side group of these two sits next to the OH
arene("c_salicylic_acid", ["O:OH"], ["C", "O:OH"], { phenol: [0, 6], "carboxylic acid": [7, 8, 9] });
structures.c_salicylic_acid.atoms.push({ el: "O", x: 2 * H3, y: 0 });
structures.c_salicylic_acid.bonds.push([7, 9, 2]);
arene("c_salicylaldehyde", ["O:OH"], ["C", "O"], { phenol: [0, 6], aldehyde: [7, 8] }, [2]);
structures.c_diazonium = (() => {
  const r = benzeneRing();
  r.atoms.push({ el: "N", x: 0, y: 2, charge: 1, label: "N⁺" }, { el: "N", x: 0, y: 3, label: "N" }, { el: "Cl", x: 1.4, y: 2, charge: -1, label: "Cl⁻" });
  r.bonds.push([0, 6, 1], [6, 7, 3]);
  return S(r.atoms, r.bonds, { arene: [0, 1, 2, 3, 4, 5], diazonium: [6, 7] });
})();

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
const VALENCE: Record<string, number> = { H: 1, C: 4, N: 3, O: 2, F: 1, Br: 1, Cl: 1, I: 1, Mg: 2, Na: 0, K: 0 };
/** elements whose bond count changes with their charge */
const CHARGE_SHIFTS = new Set(["N", "O", "Cl"]);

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
    const valence = CHARGE_SHIFTS.has(atom.el) ? base + (atom.charge ?? 0) : base;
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
  const valence = CHARGE_SHIFTS.has(atom.el) ? base + (atom.charge ?? 0) : base;
  return valence - sum;
}
