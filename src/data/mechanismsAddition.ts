// Hydration, substitution by ammonia, the eliminations to ethyne, hydride
// reduction and radical bromination. Drawing area is 300 x 220.

import type { Mechanism } from "../chem/mechanism";

type Pos = Record<string, [number, number]>;
type Bonds = Mechanism["frames"][number]["bonds"];

export function hydration(propene: boolean): Mechanism {
  const g = propene ? "me" : "h4";
  const base: Bonds = [["c1", "c2", 1], ["c1", "h1", 1], ["c1", "h2", 1], ["c2", "h3", 1], ["c2", g, 1]];
  const at: Pos = { c1: [100, 75], c2: [100, 140], h1: [55, 62], h2: [90, 30], h3: [52, 148], [g]: [105, 190] };
  const water: Bonds = [["o", "ha", 1], ["o", "hb", 1]];
  return {
    title: "Acid-catalysed hydration",
    atoms: { c1: "C", c2: "C", h1: "H", h2: "H", h3: "H", [g]: propene ? "Me" : "H", hp: "H", o: "O", ha: "H", hb: "H" },
    frames: [
      {
        caption: "The acid catalyst supplies H⁺. The π electrons of the double bond take it.",
        pos: { ...at, hp: [180, 70], o: [235, 140], ha: [268, 125], hb: [240, 175] },
        bonds: [["c1", "c2", 2], ...base.slice(1), ...water],
        lone: { o: 4 },
        arrows: [{ from: { bond: ["c1", "c2"] }, to: { bond: ["c1", "hp"] }, bend: -28 }],
      },
      {
        caption: propene
          ? "The H⁺ joins the end carbon, leaving the positive charge on the middle carbon. This secondary carbocation is more stable than a primary one (Markovnikov). Water attacks it."
          : "A carbocation forms. A lone pair on a water molecule attacks it.",
        pos: { ...at, hp: [148, 58], o: [205, 140], ha: [235, 112], hb: [240, 165] },
        bonds: [...base, ["c1", "hp", 1], ...water],
        lone: { o: 4 },
        arrows: [{ from: { lone: "o" }, to: { bond: ["o", "c2"] }, bend: 28 }],
      },
      {
        caption: "The oxygen now has three bonds and a positive charge. It releases a proton.",
        pos: { ...at, hp: [148, 58], o: [170, 140], ha: [190, 105], hb: [220, 160] },
        bonds: [...base, ["c1", "hp", 1], ["c2", "o", 1], ...water],
        lone: { o: 2 },
        arrows: [{ from: { bond: ["o", "hb"] }, to: { atom: "o" }, bend: -26 }],
      },
      {
        caption: `${propene ? "Propan-2-ol" : "Ethanol"} forms and H⁺ is released again, so the acid is a catalyst.`,
        pos: { ...at, hp: [148, 58], o: [170, 140], ha: [190, 105], hb: [250, 175] },
        bonds: [...base, ["c1", "hp", 1], ["c2", "o", 1], ["o", "ha", 1]],
        lone: { o: 4 },
      },
    ],
  };
}

export const ammonia: Mechanism = {
  title: "Nucleophilic substitution by ammonia",
  atoms: { n: "N", a: "H", b: "H", c: "H", c1: "C", me: "Me", h1: "H", h2: "H", br: "Br", n2: "N", d: "H", e: "H", f: "H" },
  frames: [
    {
      caption: "The lone pair on ammonia attacks the δ+ carbon, and the C–Br bond breaks.",
      pos: { n: [75, 100], a: [45, 80], b: [45, 120], c: [90, 135], c1: [170, 100], me: [170, 45], h1: [155, 142], h2: [190, 142], br: [245, 100], n2: [80, 188], d: [48, 195], e: [112, 198], f: [80, 213] },
      bonds: [["n", "a", 1], ["n", "b", 1], ["n", "c", 1], ["c1", "me", 1], ["c1", "h1", 1], ["c1", "h2", 1], ["c1", "br", 1], ["n2", "d", 1], ["n2", "e", 1], ["n2", "f", 1]],
      lone: { n: 2, br: 6, n2: 2 },
      partialCharge: { c1: "δ+", br: "δ−" },
      arrows: [
        { from: { lone: "n" }, to: { bond: ["n", "c1"] }, bend: -28 },
        { from: { bond: ["c1", "br"] }, to: { atom: "br" }, bend: -26 },
      ],
    },
    {
      caption: "An ethylammonium ion forms. A second ammonia molecule removes one of its protons.",
      pos: { n: [115, 100], a: [90, 70], b: [75, 105], c: [100, 135], c1: [170, 100], me: [170, 45], h1: [155, 142], h2: [190, 142], br: [262, 100], n2: [75, 188], d: [43, 195], e: [107, 200], f: [75, 213] },
      bonds: [["n", "a", 1], ["n", "b", 1], ["n", "c", 1], ["n", "c1", 1], ["c1", "me", 1], ["c1", "h1", 1], ["c1", "h2", 1], ["n2", "d", 1], ["n2", "e", 1], ["n2", "f", 1]],
      lone: { br: 8, n2: 2 },
      arrows: [
        { from: { lone: "n2" }, to: { bond: ["n2", "c"] }, bend: -22 },
        { from: { bond: ["n", "c"] }, to: { atom: "n" }, bend: 26 },
      ],
    },
    {
      caption: "Ethylamine, plus an ammonium ion and a bromide ion (together, ammonium bromide).",
      pos: { n: [115, 100], a: [90, 70], b: [75, 105], c: [92, 158], c1: [170, 100], me: [170, 45], h1: [155, 142], h2: [190, 142], br: [262, 150], n2: [70, 185], d: [38, 192], e: [102, 198], f: [70, 213] },
      bonds: [["n", "a", 1], ["n", "b", 1], ["n", "c1", 1], ["c1", "me", 1], ["c1", "h1", 1], ["c1", "h2", 1], ["n2", "c", 1], ["n2", "d", 1], ["n2", "e", 1], ["n2", "f", 1]],
      lone: { n: 2, br: 8 },
    },
  ],
};

export const toBromoethene: Mechanism = {
  title: "Elimination (E2)",
  atoms: { o: "O", ho: "H", ha: "H", c1: "C", c2: "C", br1: "Br", h1: "H", h2: "H", h3: "H", br2: "Br" },
  frames: [
    {
      caption: "Hydroxide takes a hydrogen from one carbon while a bromide ion leaves from the other.",
      pos: { o: [52, 40], ho: [20, 58], ha: [85, 76], c1: [108, 125], c2: [175, 125], br2: [220, 175], h2: [185, 76], h3: [225, 112], h1: [60, 140], br1: [100, 185] },
      bonds: [["o", "ho", 1], ["c1", "ha", 1], ["c1", "c2", 1], ["c2", "br2", 1], ["c2", "h2", 1], ["c2", "h3", 1], ["c1", "h1", 1], ["c1", "br1", 1]],
      lone: { o: 6, br1: 6, br2: 6 },
      arrows: [
        { from: { lone: "o" }, to: { bond: ["o", "ha"] }, bend: -22 },
        { from: { bond: ["c1", "ha"] }, to: { bond: ["c1", "c2"] }, bend: -26 },
        { from: { bond: ["c2", "br2"] }, to: { atom: "br2" }, bend: 28 },
      ],
    },
    {
      caption: "Bromoethene, water and a bromide ion.",
      pos: { o: [52, 40], ho: [22, 62], ha: [88, 52], c1: [112, 130], c2: [175, 130], br2: [262, 188], h2: [208, 92], h3: [208, 168], h1: [78, 94], br1: [78, 175] },
      bonds: [["o", "ho", 1], ["o", "ha", 1], ["c1", "c2", 2], ["c2", "h2", 1], ["c2", "h3", 1], ["c1", "h1", 1], ["c1", "br1", 1]],
      lone: { o: 4, br1: 6, br2: 8 },
    },
  ],
};

export const toEthyne: Mechanism = {
  title: "Elimination with amide ions, then water",
  atoms: { n: "N", na: "H", nb: "H", ha: "H", c1: "C", c2: "C", br: "Br", h1: "H", h2: "H", m: "N", ma: "H", mb: "H", o: "O", hw: "H", ho: "H" },
  frames: [
    {
      caption: "An amide ion, NH₂⁻, is a strong enough base to remove a hydrogen from the double bond, and bromide leaves.",
      pos: { n: [55, 45], na: [22, 32], nb: [30, 75], ha: [90, 78], c1: [112, 125], c2: [180, 125], br: [225, 175], h1: [70, 160], h2: [220, 88], m: [50, 192], ma: [22, 200], mb: [75, 208] },
      bonds: [["n", "na", 1], ["n", "nb", 1], ["c1", "ha", 1], ["c1", "c2", 2], ["c2", "br", 1], ["c1", "h1", 1], ["c2", "h2", 1], ["m", "ma", 1], ["m", "mb", 1]],
      lone: { n: 4, br: 6, m: 4 },
      arrows: [
        { from: { lone: "n" }, to: { bond: ["n", "ha"] }, bend: -22 },
        { from: { bond: ["c1", "ha"] }, to: { bond: ["c1", "c2"] }, bend: -26 },
        { from: { bond: ["c2", "br"] }, to: { atom: "br" }, bend: 28 },
      ],
    },
    {
      caption: "Ethyne forms, but its hydrogens are weakly acidic. A second amide ion takes one.",
      pos: { n: [55, 45], na: [22, 32], nb: [30, 75], ha: [88, 40], c1: [140, 125], c2: [200, 125], br: [265, 190], h1: [95, 125], h2: [245, 125], m: [50, 180], ma: [22, 195], mb: [75, 205] },
      bonds: [["n", "na", 1], ["n", "nb", 1], ["n", "ha", 1], ["c1", "c2", 3], ["c1", "h1", 1], ["c2", "h2", 1], ["m", "ma", 1], ["m", "mb", 1]],
      lone: { n: 2, br: 8, m: 4 },
      arrows: [
        { from: { lone: "m" }, to: { bond: ["m", "h1"] }, bend: 22 },
        { from: { bond: ["c1", "h1"] }, to: { atom: "c1" }, bend: -28 },
      ],
    },
    {
      caption: "This leaves an acetylide ion (as sodium acetylide). No ethyne is given off yet.",
      pos: { n: [55, 45], na: [22, 32], nb: [30, 75], ha: [88, 40], c1: [140, 125], c2: [200, 125], br: [265, 190], h1: [75, 165], h2: [245, 125], m: [50, 188], ma: [22, 200], mb: [75, 208] },
      bonds: [["n", "na", 1], ["n", "nb", 1], ["n", "ha", 1], ["c1", "c2", 3], ["c2", "h2", 1], ["m", "h1", 1], ["m", "ma", 1], ["m", "mb", 1]],
      lone: { n: 2, br: 8, m: 2, c1: 2 },
    },
    {
      caption: "Only now is water added. The acetylide ion takes a proton from it.",
      pos: { n: [55, 45], na: [22, 32], nb: [30, 75], ha: [88, 40], c1: [140, 125], c2: [200, 125], br: [265, 190], h1: [75, 165], h2: [245, 125], m: [50, 188], ma: [22, 200], mb: [75, 208], o: [45, 120], hw: [85, 118], ho: [18, 140] },
      bonds: [["n", "na", 1], ["n", "nb", 1], ["n", "ha", 1], ["c1", "c2", 3], ["c2", "h2", 1], ["m", "h1", 1], ["m", "ma", 1], ["m", "mb", 1], ["o", "hw", 1], ["o", "ho", 1]],
      lone: { n: 2, br: 8, m: 2, c1: 2, o: 4 },
      arrows: [
        { from: { lone: "c1" }, to: { bond: ["c1", "hw"] }, bend: 28 },
        { from: { bond: ["o", "hw"] }, to: { atom: "o" }, bend: 26 },
      ],
    },
    {
      caption: "Ethyne is released, leaving a hydroxide ion.",
      pos: { n: [55, 45], na: [22, 32], nb: [30, 75], ha: [88, 40], c1: [140, 125], c2: [200, 125], br: [265, 190], h1: [75, 165], h2: [245, 125], m: [50, 188], ma: [22, 200], mb: [75, 208], o: [40, 120], hw: [95, 125], ho: [18, 140] },
      bonds: [["n", "na", 1], ["n", "nb", 1], ["n", "ha", 1], ["c1", "c2", 3], ["c1", "hw", 1], ["c2", "h2", 1], ["m", "h1", 1], ["m", "ma", 1], ["m", "mb", 1], ["o", "ho", 1]],
      lone: { n: 2, br: 8, m: 2, o: 6 },
    },
  ],
};

export function reduction(ketone: boolean): Mechanism {
  const g = ketone ? "me2" : "h";
  return {
    title: "Nucleophilic addition of hydride",
    atoms: { hm: "H", c: "C", me: "Me", [g]: ketone ? "Me" : "H", o: "O", ow: "O", hw: "H", hx: "H" },
    frames: [
      {
        caption: "NaBH₄ delivers a hydride ion (H⁻) to the δ+ carbon of the C=O group, and one pair of the double bond moves onto oxygen.",
        pos: { hm: [60, 110], c: [145, 110], me: [135, 165], [g]: [135, 55], o: [200, 110], ow: [250, 185], hw: [250, 150], hx: [278, 200] },
        bonds: [["c", "me", 1], ["c", g, 1], ["c", "o", 2], ["ow", "hw", 1], ["ow", "hx", 1]],
        lone: { hm: 2, o: 4, ow: 4 },
        partialCharge: { c: "δ+", o: "δ−" },
        arrows: [
          { from: { lone: "hm" }, to: { bond: ["hm", "c"] }, bend: -26 },
          { from: { bond: ["c", "o"] }, to: { atom: "o" }, bend: -28 },
        ],
      },
      {
        caption: "An alkoxide ion forms. It takes a proton from the solvent (water or ethanol).",
        pos: { hm: [90, 110], c: [140, 110], me: [135, 165], [g]: [135, 55], o: [190, 110], hw: [225, 140], ow: [255, 170], hx: [280, 198] },
        bonds: [["hm", "c", 1], ["c", "me", 1], ["c", g, 1], ["c", "o", 1], ["ow", "hw", 1], ["ow", "hx", 1]],
        lone: { o: 6, ow: 4 },
        arrows: [
          { from: { lone: "o" }, to: { bond: ["o", "hw"] }, bend: -24 },
          { from: { bond: ["ow", "hw"] }, to: { atom: "ow" }, bend: -24 },
        ],
      },
      {
        caption: ketone ? "Propan-2-ol, a secondary alcohol, and a hydroxide ion." : "Ethanol, a primary alcohol, and a hydroxide ion.",
        pos: { hm: [90, 110], c: [140, 110], me: [135, 165], [g]: [135, 55], o: [190, 110], hw: [228, 90], ow: [255, 175], hx: [280, 200] },
        bonds: [["hm", "c", 1], ["c", "me", 1], ["c", g, 1], ["c", "o", 1], ["o", "hw", 1], ["ow", "hx", 1]],
        lone: { o: 4, ow: 6 },
      },
    ],
    note: "The hydride really comes from the BH₄⁻ ion. It is drawn on its own to keep the picture clear.",
  };
}

export const dehydration: Mechanism = {
  title: "Acid-catalysed dehydration (E1)",
  atoms: { c2: "C", c1: "C", ha: "H", h1: "H", h2: "H", h3: "H", h4: "H", o: "O", ho: "H", hp: "H" },
  frames: [
    {
      caption: "Step 1, fast: a lone pair on the oxygen takes a proton from the acid.",
      pos: { c2: [80, 115], c1: [145, 115], ha: [80, 60], h1: [35, 115], h2: [80, 170], h3: [145, 60], h4: [145, 170], o: [200, 115], ho: [225, 160], hp: [255, 65] },
      bonds: [["c1", "c2", 1], ["c2", "ha", 1], ["c2", "h1", 1], ["c2", "h2", 1], ["c1", "h3", 1], ["c1", "h4", 1], ["c1", "o", 1], ["o", "ho", 1]],
      lone: { o: 4 },
      arrows: [{ from: { lone: "o" }, to: { bond: ["o", "hp"] }, bend: -26 }],
    },
    {
      caption: "Step 2, slow: water leaves, taking both electrons of the C–O bond. This step sets the rate.",
      pos: { c2: [80, 115], c1: [145, 115], ha: [80, 60], h1: [35, 115], h2: [80, 170], h3: [145, 60], h4: [145, 170], o: [208, 115], ho: [230, 160], hp: [235, 72] },
      bonds: [["c1", "c2", 1], ["c2", "ha", 1], ["c2", "h1", 1], ["c2", "h2", 1], ["c1", "h3", 1], ["c1", "h4", 1], ["c1", "o", 1], ["o", "ho", 1], ["o", "hp", 1]],
      lone: { o: 2 },
      arrows: [{ from: { bond: ["c1", "o"] }, to: { atom: "o" }, bend: -30 }],
    },
    {
      caption: "Step 3: the carbocation loses a proton from the next carbon, and that pair of electrons makes the double bond.",
      pos: { c2: [80, 115], c1: [145, 115], ha: [80, 60], h1: [35, 115], h2: [80, 170], h3: [145, 60], h4: [145, 170], o: [245, 125], ho: [268, 168], hp: [268, 85] },
      bonds: [["c1", "c2", 1], ["c2", "ha", 1], ["c2", "h1", 1], ["c2", "h2", 1], ["c1", "h3", 1], ["c1", "h4", 1], ["o", "ho", 1], ["o", "hp", 1]],
      lone: { o: 4 },
      arrows: [{ from: { bond: ["c2", "ha"] }, to: { bond: ["c1", "c2"] }, bend: 34 }],
    },
    {
      caption: "Ethene, water and H⁺. The acid is returned, and removing ethene as it forms pushes the reaction forward.",
      pos: { c2: [90, 115], c1: [150, 115], ha: [45, 35], h1: [50, 90], h2: [50, 145], h3: [190, 90], h4: [190, 145], o: [245, 125], ho: [268, 168], hp: [268, 85] },
      bonds: [["c1", "c2", 2], ["c2", "h1", 1], ["c2", "h2", 1], ["c1", "h3", 1], ["c1", "h4", 1], ["o", "ho", 1], ["o", "hp", 1]],
      lone: { o: 4 },
    },
  ],
};

export function radical(x: "Br" | "Cl"): Mechanism {
  const name = x === "Br" ? "bromine" : "chlorine";
  const alkyl = x === "Br" ? "Bromoethane" : "Chloroethane";
  return {
  title: "Free-radical substitution",
  atoms: { br1: x, br2: x, c: "C", me: "Me", h1: "H", h2: "H", hx: "H", br3: x, br4: x },
  frames: [
    {
      caption: `Initiation: UV light splits the ${x}–${x} bond evenly. Each ${name} keeps one electron.`,
      pos: { br1: [150, 50], br2: [220, 50], c: [95, 140], me: [40, 140], h1: [95, 95], h2: [95, 185], hx: [135, 140] },
      bonds: [["br1", "br2", 1], ["c", "me", 1], ["c", "h1", 1], ["c", "h2", 1], ["c", "hx", 1]],
      lone: { br1: 6, br2: 6 },
      arrows: [
        { from: { bond: ["br1", "br2"] }, to: { atom: "br1" }, bend: 28, single: true },
        { from: { bond: ["br1", "br2"] }, to: { atom: "br2" }, bend: -28, single: true },
      ],
    },
    {
      caption: `Propagation, step 1: a ${name} radical pulls a hydrogen atom off ethane.`,
      pos: { br1: [258, 140], br2: [262, 40], c: [95, 140], me: [40, 140], h1: [95, 95], h2: [95, 185], hx: [140, 140] },
      bonds: [["c", "me", 1], ["c", "h1", 1], ["c", "h2", 1], ["c", "hx", 1]],
      lone: { br1: 7, br2: 7 },
      arrows: [
        { from: { lone: "br1" }, to: { bond: ["br1", "hx"] }, bend: 22, single: true },
        { from: { bond: ["c", "hx"] }, to: { bond: ["br1", "hx"] }, bend: -24, single: true },
        { from: { bond: ["c", "hx"] }, to: { atom: "c" }, bend: 26, single: true },
      ],
    },
    {
      caption: `H${x} and an ethyl radical are left. A second ${x}₂ molecule arrives.`,
      pos: { br1: [215, 195], br2: [262, 40], c: [95, 140], me: [40, 140], h1: [95, 95], h2: [95, 185], hx: [170, 195] },
      bonds: [["c", "me", 1], ["c", "h1", 1], ["c", "h2", 1], ["br1", "hx", 1]],
      lone: { c: 1, br1: 6, br2: 7 },
    },
    {
      caption: `Propagation, step 2: the ethyl radical takes one ${name} atom from ${x}₂.`,
      pos: { br1: [215, 195], br2: [262, 40], c: [95, 140], me: [40, 140], h1: [95, 95], h2: [95, 185], hx: [170, 195], br3: [208, 140], br4: [270, 140] },
      bonds: [["c", "me", 1], ["c", "h1", 1], ["c", "h2", 1], ["br1", "hx", 1], ["br3", "br4", 1]],
      lone: { c: 1, br1: 6, br2: 7, br3: 6, br4: 6 },
      arrows: [
        { from: { lone: "c" }, to: { bond: ["c", "br3"] }, bend: -26, single: true },
        { from: { bond: ["br3", "br4"] }, to: { bond: ["c", "br3"] }, bend: 28, single: true },
        { from: { bond: ["br3", "br4"] }, to: { atom: "br4" }, bend: -28, single: true },
      ],
    },
    {
      caption: `${alkyl}, and a new ${name} radical that carries the chain on.`,
      pos: { br1: [215, 195], br2: [262, 40], c: [95, 140], me: [40, 140], h1: [95, 95], h2: [95, 185], hx: [170, 195], br3: [150, 140], br4: [270, 115] },
      bonds: [["c", "me", 1], ["c", "h1", 1], ["c", "h2", 1], ["br1", "hx", 1], ["c", "br3", 1]],
      lone: { br1: 6, br2: 7, br3: 6, br4: 7 },
    },
  ],
  note: `Termination: the chain stops when two radicals meet, for example ${x}• + ${x}• or two ethyl radicals (giving butane).`,
};
}
