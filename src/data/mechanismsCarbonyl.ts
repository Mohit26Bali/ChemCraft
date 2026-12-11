// Aromatic substitution, ester formation and hydrolysis, and Grignard
// additions. Drawing area is 300 x 220.

import type { Mechanism } from "../chem/mechanism";

type Pos = Record<string, [number, number]>;
type Bonds = Mechanism["frames"][number]["bonds"];

const RING_ATOMS = { c1: "C", c2: "CH", c3: "CH", c4: "CH", c5: "CH", c6: "CH", hx: "H" } as const;
const RING_POS: Pos = { c1: [128, 115], c2: [106, 77], c3: [62, 77], c4: [40, 115], c5: [62, 153], c6: [106, 153] };
const ring = (c12: 1 | 2): Bonds => [["c1", "c2", c12], ["c2", "c3", 1], ["c3", "c4", 2], ["c4", "c5", 1], ["c5", "c6", 2], ["c6", "c1", 1]];

export const nitration: Mechanism = {
  title: "Electrophilic substitution: nitration",
  atoms: { ...RING_ATOMS, n: "N", oa: "O", ob: "O", os: "O", s: "SO3H" },
  frames: [
    {
      caption: "The two acids first make the electrophile NO₂⁺. A pair of ring π electrons attacks its nitrogen.",
      pos: { ...RING_POS, hx: [163, 128], n: [215, 80], oa: [215, 32], ob: [215, 128], os: [222, 188], s: [268, 188] },
      bonds: [...ring(2), ["c1", "hx", 1], ["n", "oa", 2], ["n", "ob", 2], ["os", "s", 1]],
      lone: { oa: 4, ob: 4, os: 6 },
      arrows: [
        { from: { bond: ["c1", "c2"] }, to: { bond: ["c1", "n"] }, bend: -30 },
        { from: { bond: ["n", "ob"] }, to: { atom: "ob" }, bend: 28 },
      ],
    },
    {
      caption: "The ring has lost its full delocalisation and carries a positive charge, spread over the ring. A hydrogensulfate ion removes the hydrogen.",
      pos: { ...RING_POS, hx: [158, 150], n: [178, 82], oa: [178, 36], ob: [224, 96], os: [208, 182], s: [258, 192] },
      bonds: [...ring(1), ["c1", "hx", 1], ["c1", "n", 1], ["n", "oa", 2], ["n", "ob", 1], ["os", "s", 1]],
      lone: { oa: 4, ob: 6, os: 6 },
      arrows: [
        { from: { lone: "os" }, to: { bond: ["os", "hx"] }, bend: 22 },
        { from: { bond: ["c1", "hx"] }, to: { bond: ["c1", "c2"] }, bend: 34 },
      ],
    },
    {
      caption: "Nitrobenzene. The ring is fully delocalised again and sulfuric acid is reformed, so it is a catalyst.",
      pos: { ...RING_POS, hx: [195, 165], n: [178, 115], oa: [200, 75], ob: [224, 128], os: [215, 192], s: [262, 195] },
      bonds: [...ring(2), ["c1", "n", 1], ["n", "oa", 2], ["n", "ob", 1], ["os", "s", 1], ["os", "hx", 1]],
      lone: { oa: 4, ob: 6, os: 4 },
    },
  ],
};

export const aromaticBromination: Mechanism = {
  title: "Electrophilic substitution: bromination",
  atoms: { ...RING_ATOMS, br1: "Br", br2: "Br", fe: "FeBr3" },
  frames: [
    {
      caption: "FeBr₃ accepts a lone pair from one end of Br₂, which pulls electrons away from the other bromine.",
      pos: { ...RING_POS, hx: [160, 140], br1: [178, 60], br2: [222, 60], fe: [264, 115] },
      bonds: [...ring(2), ["c1", "hx", 1], ["br1", "br2", 1]],
      lone: { br1: 6, br2: 6 },
      arrows: [{ from: { lone: "br2" }, to: { bond: ["br2", "fe"] }, bend: -24 }],
    },
    {
      caption: "The other bromine is now strongly δ+. Ring π electrons attack it and the Br–Br bond breaks.",
      pos: { ...RING_POS, hx: [160, 140], br1: [185, 70], br2: [232, 82], fe: [262, 138] },
      bonds: [...ring(2), ["c1", "hx", 1], ["br1", "br2", 1], ["br2", "fe", 1]],
      lone: { br1: 6, br2: 4 },
      partialCharge: { br1: "δ+" },
      arrows: [
        { from: { bond: ["c1", "c2"] }, to: { bond: ["c1", "br1"] }, bend: -30 },
        { from: { bond: ["br1", "br2"] }, to: { atom: "br2" }, bend: -28 },
      ],
    },
    {
      caption: "A positive ring intermediate and [FeBr₄]⁻. A bromine from [FeBr₄]⁻ removes the hydrogen.",
      pos: { ...RING_POS, hx: [160, 148], br1: [170, 82], br2: [215, 162], fe: [262, 185] },
      bonds: [...ring(1), ["c1", "hx", 1], ["c1", "br1", 1], ["br2", "fe", 1]],
      lone: { br1: 6, br2: 6 },
      arrows: [
        { from: { bond: ["br2", "fe"] }, to: { bond: ["br2", "hx"] }, bend: 26 },
        { from: { bond: ["c1", "hx"] }, to: { bond: ["c1", "c2"] }, bend: 34 },
      ],
    },
    {
      caption: "Bromobenzene and HBr. FeBr₃ is released unchanged.",
      pos: { ...RING_POS, hx: [175, 178], br1: [175, 115], br2: [222, 178], fe: [262, 80] },
      bonds: [...ring(2), ["c1", "br1", 1], ["br2", "hx", 1]],
      lone: { br1: 6, br2: 6 },
    },
  ],
};

const ESTER_ATOMS = { me: "Me", c: "C", o1: "O", o2: "O", h2: "H", hp: "H", o3: "O", h3: "H", et: "Et" } as const;
const CORE: Pos = { me: [60, 110], c: [120, 110], o1: [120, 55] };
const PROTON_NOTE = "A proton moves between oxygens through the surrounding molecules; it is drawn as one step.";

export const esterification: Mechanism = {
  title: "Acid-catalysed esterification",
  atoms: ESTER_ATOMS,
  frames: [
    {
      caption: "The acid catalyst protonates the C=O oxygen, making the carbon more positive.",
      pos: { ...CORE, o2: [170, 135], h2: [170, 175], hp: [195, 40], o3: [235, 120], h3: [235, 165], et: [262, 75] },
      bonds: [["me", "c", 1], ["c", "o1", 2], ["c", "o2", 1], ["o2", "h2", 1], ["o3", "h3", 1], ["o3", "et", 1]],
      lone: { o1: 4, o2: 4, o3: 4 },
      arrows: [{ from: { lone: "o1" }, to: { bond: ["o1", "hp"] }, bend: -24 }],
    },
    {
      caption: "The oxygen of ethanol attacks the carbon, and a pair from the double bond moves onto oxygen.",
      pos: { ...CORE, o2: [130, 165], h2: [130, 202], hp: [165, 35], o3: [210, 120], h3: [210, 165], et: [258, 90] },
      bonds: [["me", "c", 1], ["c", "o1", 2], ["c", "o2", 1], ["o2", "h2", 1], ["o1", "hp", 1], ["o3", "h3", 1], ["o3", "et", 1]],
      lone: { o1: 2, o2: 4, o3: 4 },
      arrows: [
        { from: { lone: "o3" }, to: { bond: ["o3", "c"] }, bend: -26 },
        { from: { bond: ["c", "o1"] }, to: { atom: "o1" }, bend: -28 },
      ],
    },
    {
      caption: "A proton moves from the attacking oxygen to the OH group.",
      pos: { ...CORE, o2: [120, 165], h2: [80, 185], hp: [165, 40], o3: [180, 120], h3: [185, 165], et: [240, 100] },
      bonds: [["me", "c", 1], ["c", "o1", 1], ["c", "o2", 1], ["o2", "h2", 1], ["o1", "hp", 1], ["c", "o3", 1], ["o3", "h3", 1], ["o3", "et", 1]],
      lone: { o1: 4, o2: 4, o3: 2 },
      arrows: [
        { from: { lone: "o2" }, to: { bond: ["o2", "h3"] }, bend: 26 },
        { from: { bond: ["o3", "h3"] }, to: { atom: "o3" }, bend: -26 },
      ],
    },
    {
      caption: "The OH group has become a water molecule, a good leaving group. It leaves as the C=O bond reforms.",
      pos: { ...CORE, o2: [120, 170], h2: [80, 185], hp: [165, 40], o3: [180, 120], h3: [160, 195], et: [240, 100] },
      bonds: [["me", "c", 1], ["c", "o1", 1], ["c", "o2", 1], ["o2", "h2", 1], ["o2", "h3", 1], ["o1", "hp", 1], ["c", "o3", 1], ["o3", "et", 1]],
      lone: { o1: 4, o2: 2, o3: 4 },
      arrows: [
        { from: { lone: "o1" }, to: { bond: ["o1", "c"] }, bend: -30 },
        { from: { bond: ["c", "o2"] }, to: { atom: "o2" }, bend: 28 },
      ],
    },
    {
      caption: "The protonated ester loses H⁺.",
      pos: { ...CORE, o2: [90, 185], h2: [55, 195], hp: [170, 40], o3: [180, 120], h3: [128, 200], et: [240, 100] },
      bonds: [["me", "c", 1], ["c", "o1", 2], ["o2", "h2", 1], ["o2", "h3", 1], ["o1", "hp", 1], ["c", "o3", 1], ["o3", "et", 1]],
      lone: { o1: 2, o2: 4, o3: 4 },
      arrows: [{ from: { bond: ["o1", "hp"] }, to: { atom: "o1" }, bend: -26 }],
    },
    {
      caption: "Ethyl ethanoate and water. H⁺ is returned, so the acid is a catalyst. Every step can also run backwards.",
      pos: { ...CORE, o2: [90, 185], h2: [55, 195], hp: [215, 35], o3: [180, 120], h3: [128, 200], et: [240, 100] },
      bonds: [["me", "c", 1], ["c", "o1", 2], ["o2", "h2", 1], ["o2", "h3", 1], ["c", "o3", 1], ["o3", "et", 1]],
      lone: { o1: 4, o2: 4, o3: 4 },
    },
  ],
  note: PROTON_NOTE,
};

export const esterHydrolysis: Mechanism = {
  title: "Acid-catalysed ester hydrolysis",
  atoms: ESTER_ATOMS,
  frames: [
    {
      caption: "The acid protonates the C=O oxygen of the ester.",
      pos: { ...CORE, o3: [180, 120], et: [240, 100], hp: [195, 40], o2: [100, 185], h2: [65, 195], h3: [135, 200] },
      bonds: [["me", "c", 1], ["c", "o1", 2], ["c", "o3", 1], ["o3", "et", 1], ["o2", "h2", 1], ["o2", "h3", 1]],
      lone: { o1: 4, o2: 4, o3: 4 },
      arrows: [{ from: { lone: "o1" }, to: { bond: ["o1", "hp"] }, bend: -24 }],
    },
    {
      caption: "A water molecule attacks the carbon.",
      pos: { ...CORE, o3: [180, 110], et: [245, 90], hp: [165, 35], o2: [140, 180], h2: [100, 195], h3: [185, 192] },
      bonds: [["me", "c", 1], ["c", "o1", 2], ["o1", "hp", 1], ["c", "o3", 1], ["o3", "et", 1], ["o2", "h2", 1], ["o2", "h3", 1]],
      lone: { o1: 2, o2: 4, o3: 4 },
      arrows: [
        { from: { lone: "o2" }, to: { bond: ["o2", "c"] }, bend: 26 },
        { from: { bond: ["c", "o1"] }, to: { atom: "o1" }, bend: -28 },
      ],
    },
    {
      caption: "A proton moves from the water oxygen to the oxygen carrying the ethyl group.",
      pos: { ...CORE, o3: [180, 120], et: [240, 100], hp: [165, 40], o2: [120, 170], h2: [80, 190], h3: [165, 185] },
      bonds: [["me", "c", 1], ["c", "o1", 1], ["o1", "hp", 1], ["c", "o3", 1], ["o3", "et", 1], ["c", "o2", 1], ["o2", "h2", 1], ["o2", "h3", 1]],
      lone: { o1: 4, o2: 2, o3: 4 },
      arrows: [
        { from: { lone: "o3" }, to: { bond: ["o3", "h3"] }, bend: -26 },
        { from: { bond: ["o2", "h3"] }, to: { atom: "o2" }, bend: 26 },
      ],
    },
    {
      caption: "Ethanol is now a good leaving group. It leaves as the C=O bond reforms.",
      pos: { ...CORE, o3: [185, 125], et: [245, 105], hp: [165, 40], o2: [120, 170], h2: [80, 190], h3: [190, 172] },
      bonds: [["me", "c", 1], ["c", "o1", 1], ["o1", "hp", 1], ["c", "o3", 1], ["o3", "et", 1], ["o3", "h3", 1], ["c", "o2", 1], ["o2", "h2", 1]],
      lone: { o1: 4, o2: 4, o3: 2 },
      arrows: [
        { from: { lone: "o1" }, to: { bond: ["o1", "c"] }, bend: -30 },
        { from: { bond: ["c", "o3"] }, to: { atom: "o3" }, bend: 28 },
      ],
    },
    {
      caption: "The protonated acid loses H⁺.",
      pos: { ...CORE, o3: [225, 150], et: [250, 100], hp: [170, 40], o2: [130, 165], h2: [100, 195], h3: [225, 192] },
      bonds: [["me", "c", 1], ["c", "o1", 2], ["o1", "hp", 1], ["o3", "et", 1], ["o3", "h3", 1], ["c", "o2", 1], ["o2", "h2", 1]],
      lone: { o1: 2, o2: 4, o3: 4 },
      arrows: [{ from: { bond: ["o1", "hp"] }, to: { atom: "o1" }, bend: -26 }],
    },
    {
      caption: "Ethanoic acid and ethanol, with the H⁺ catalyst returned.",
      pos: { ...CORE, o3: [225, 150], et: [250, 100], hp: [215, 35], o2: [130, 165], h2: [100, 195], h3: [225, 192] },
      bonds: [["me", "c", 1], ["c", "o1", 2], ["o3", "et", 1], ["o3", "h3", 1], ["c", "o2", 1], ["o2", "h2", 1]],
      lone: { o1: 4, o2: 4, o3: 4 },
    },
  ],
  note: PROTON_NOTE,
};

export const grignardEthanal: Mechanism = {
  title: "Nucleophilic addition of a Grignard reagent",
  atoms: { et: "Et", mg: "Mg", br: "Br", c: "C", me: "Me", h: "H", o: "O", hp: "H" },
  frames: [
    {
      caption: "The carbon bonded to magnesium is δ−. The electrons of the C–Mg bond attack the carbonyl carbon.",
      pos: { et: [65, 80], mg: [65, 150], br: [65, 198], c: [180, 100], me: [185, 160], h: [175, 45], o: [245, 100] },
      bonds: [["et", "mg", 1], ["mg", "br", 1], ["c", "me", 1], ["c", "h", 1], ["c", "o", 2]],
      lone: { br: 6, o: 4 },
      partialCharge: { c: "δ+", o: "δ−" },
      arrows: [
        { from: { bond: ["et", "mg"] }, to: { bond: ["et", "c"] }, bend: -34 },
        { from: { bond: ["c", "o"] }, to: { atom: "o" }, bend: -28 },
      ],
    },
    {
      caption: "A magnesium alkoxide forms, still in dry ether.",
      pos: { et: [85, 100], mg: [215, 185], br: [265, 185], c: [165, 100], me: [165, 160], h: [165, 45], o: [225, 100] },
      bonds: [["et", "c", 1], ["mg", "br", 1], ["c", "me", 1], ["c", "h", 1], ["c", "o", 1]],
      lone: { br: 6, o: 6 },
    },
    {
      caption: "Only now is dilute acid added. A lone pair on the oxygen takes a proton.",
      pos: { et: [85, 100], mg: [215, 190], br: [265, 190], c: [165, 100], me: [165, 160], h: [165, 45], o: [215, 100], hp: [262, 55] },
      bonds: [["et", "c", 1], ["mg", "br", 1], ["c", "me", 1], ["c", "h", 1], ["c", "o", 1]],
      lone: { br: 6, o: 6 },
      arrows: [{ from: { lone: "o" }, to: { bond: ["o", "hp"] }, bend: -26 }],
    },
    {
      caption: "Butan-2-ol. The magnesium stays in the water as its salt.",
      pos: { et: [85, 100], mg: [215, 190], br: [265, 190], c: [165, 100], me: [165, 160], h: [165, 45], o: [215, 100], hp: [250, 75] },
      bonds: [["et", "c", 1], ["mg", "br", 1], ["c", "me", 1], ["c", "h", 1], ["c", "o", 1], ["o", "hp", 1]],
      lone: { br: 6, o: 4 },
    },
  ],
};

export const grignardCo2: Mechanism = {
  title: "Grignard reagent with carbon dioxide",
  atoms: { et: "Et", mg: "Mg", br: "Br", c: "C", oa: "O", ob: "O", hp: "H" },
  frames: [
    {
      caption: "The electrons of the C–Mg bond attack the carbon of carbon dioxide.",
      pos: { et: [65, 80], mg: [65, 150], br: [65, 198], c: [180, 100], oa: [180, 40], ob: [245, 100] },
      bonds: [["et", "mg", 1], ["mg", "br", 1], ["c", "oa", 2], ["c", "ob", 2]],
      lone: { br: 6, oa: 4, ob: 4 },
      partialCharge: { c: "δ+" },
      arrows: [
        { from: { bond: ["et", "mg"] }, to: { bond: ["et", "c"] }, bend: -34 },
        { from: { bond: ["c", "ob"] }, to: { atom: "ob" }, bend: -28 },
      ],
    },
    {
      caption: "A magnesium carboxylate forms: the chain is one carbon longer.",
      pos: { et: [95, 110], mg: [215, 190], br: [265, 190], c: [170, 110], oa: [170, 50], ob: [225, 130] },
      bonds: [["et", "c", 1], ["mg", "br", 1], ["c", "oa", 2], ["c", "ob", 1]],
      lone: { br: 6, oa: 4, ob: 6 },
    },
    {
      caption: "Only now is dilute acid added. The negative oxygen takes a proton.",
      pos: { et: [95, 110], mg: [215, 195], br: [265, 195], c: [170, 110], oa: [170, 50], ob: [220, 130], hp: [265, 85] },
      bonds: [["et", "c", 1], ["mg", "br", 1], ["c", "oa", 2], ["c", "ob", 1]],
      lone: { br: 6, oa: 4, ob: 6 },
      arrows: [{ from: { lone: "ob" }, to: { bond: ["ob", "hp"] }, bend: -26 }],
    },
    {
      caption: "Propanoic acid.",
      pos: { et: [95, 110], mg: [215, 195], br: [265, 195], c: [170, 110], oa: [170, 50], ob: [220, 130], hp: [258, 108] },
      bonds: [["et", "c", 1], ["mg", "br", 1], ["c", "oa", 2], ["c", "ob", 1], ["ob", "hp", 1]],
      lone: { br: 6, oa: 4, ob: 4 },
    },
  ],
};
