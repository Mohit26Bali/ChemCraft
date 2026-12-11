// Step-by-step mechanisms, keyed by reaction id. Drawing area is 300 x 220.

import type { Mechanism } from "../chem/mechanism";
import { ammonia, dehydration, hydration, radical, reduction, toBromoethene, toEthyne } from "./mechanismsAddition";
import { aromaticBromination, esterHydrolysis, esterification, grignardCo2, grignardEthanal, nitration } from "./mechanismsCarbonyl";

const ethene = {
  atoms: { c1: "C", c2: "C", h1: "H", h2: "H", h3: "H", h4: "H" } as const,
  pos: { c1: [110, 75], c2: [110, 145], h1: [68, 55], h2: [122, 30], h3: [62, 138], h4: [138, 188] } satisfies Record<string, [number, number]>,
  ch: [["c1", "h1", 1], ["c1", "h2", 1], ["c2", "h3", 1], ["c2", "h4", 1]] as [string, string, 1][],
};

const bromine: Mechanism = {
  title: "Electrophilic addition of bromine",
  atoms: { ...ethene.atoms, br1: "Br", br2: "Br" },
  frames: [
    {
      caption: "The electron-rich double bond pushes electrons in Br₂ away, making the near bromine δ+. The π electrons attack it and the Br–Br bond breaks.",
      pos: { ...ethene.pos, br1: [195, 110], br2: [255, 110] },
      bonds: [["c1", "c2", 2], ...ethene.ch, ["br1", "br2", 1]],
      lone: { br1: 6, br2: 6 },
      partialCharge: { br1: "δ+", br2: "δ−" },
      arrows: [
        { from: { bond: ["c1", "c2"] }, to: { bond: ["c1", "br1"] }, bend: -30 },
        { from: { lone: "br1" }, to: { bond: ["br1", "c2"] }, bend: 30 },
        { from: { bond: ["br1", "br2"] }, to: { atom: "br2" }, bend: -28 },
      ],
    },
    {
      caption: "A bromonium ion forms: bromine bridges both carbons and carries the positive charge. The bromide ion attacks a carbon from the opposite side.",
      pos: { ...ethene.pos, br1: [178, 110], br2: [48, 192] },
      bonds: [["c1", "c2", 1], ...ethene.ch, ["c1", "br1", 1], ["c2", "br1", 1]],
      lone: { br1: 4, br2: 8 },
      arrows: [
        { from: { lone: "br2" }, to: { bond: ["br2", "c2"] }, bend: -24 },
        { from: { bond: ["c2", "br1"] }, to: { atom: "br1" }, bend: 28 },
      ],
    },
    {
      caption: "1,2-Dibromoethane. The two bromine atoms were added from opposite sides (anti addition).",
      pos: { c1: [135, 85], c2: [135, 140], h1: [85, 70], h2: [120, 38], h3: [182, 155], h4: [150, 190], br1: [195, 55], br2: [72, 172] },
      bonds: [["c1", "c2", 1], ...ethene.ch, ["c1", "br1", 1], ["c2", "br2", 1]],
      lone: { br1: 6, br2: 6 },
    },
  ],
  note: "Many school courses draw an open carbocation instead of the bromonium ion. The bromonium ion explains why the bromines end up on opposite sides.",
};

const hydrogenBromide: Mechanism = {
  title: "Electrophilic addition of hydrogen bromide",
  atoms: { ...ethene.atoms, h5: "H", br: "Br" },
  frames: [
    {
      caption: "H–Br is polar, with δ+ on hydrogen. The π electrons attack the hydrogen and the H–Br bond breaks.",
      pos: { ...ethene.pos, h5: [188, 88], br: [245, 95] },
      bonds: [["c1", "c2", 2], ...ethene.ch, ["h5", "br", 1]],
      lone: { br: 6 },
      partialCharge: { h5: "δ+", br: "δ−" },
      arrows: [
        { from: { bond: ["c1", "c2"] }, to: { bond: ["c1", "h5"] }, bend: -26 },
        { from: { bond: ["h5", "br"] }, to: { atom: "br" }, bend: -28 },
      ],
    },
    {
      caption: "A carbocation forms: one carbon has only three bonds and a positive charge. A lone pair on the bromide ion attacks it.",
      pos: { ...ethene.pos, h5: [166, 62], br: [215, 170] },
      bonds: [["c1", "c2", 1], ...ethene.ch, ["c1", "h5", 1]],
      lone: { br: 8 },
      arrows: [{ from: { lone: "br" }, to: { bond: ["br", "c2"] }, bend: 30 }],
    },
    {
      caption: "Bromoethane.",
      pos: { ...ethene.pos, h5: [166, 62], br: [178, 155] },
      bonds: [["c1", "c2", 1], ...ethene.ch, ["c1", "h5", 1], ["c2", "br", 1]],
      lone: { br: 6 },
    },
  ],
};

const substitution: Mechanism = {
  title: "Nucleophilic substitution (SN2)",
  atoms: { o: "O", ho: "H", c1: "C", c2: "C", br: "Br", h1: "H", h2: "H", h3: "H", h4: "H", h5: "H" },
  frames: [
    {
      caption: "The carbon bonded to bromine is δ+. Hydroxide attacks it from the side opposite the bromine, as the C–Br bond breaks.",
      pos: { o: [62, 118], ho: [30, 98], c1: [175, 118], c2: [175, 62], br: [245, 118], h1: [157, 162], h2: [196, 162], h3: [138, 45], h4: [175, 22], h5: [212, 45] },
      bonds: [["o", "ho", 1], ["c1", "c2", 1], ["c1", "br", 1], ["c1", "h1", 1], ["c1", "h2", 1], ["c2", "h3", 1], ["c2", "h4", 1], ["c2", "h5", 1]],
      lone: { o: 6, br: 6 },
      partialCharge: { c1: "δ+", br: "δ−" },
      arrows: [
        { from: { lone: "o" }, to: { bond: ["o", "c1"] }, bend: -28 },
        { from: { bond: ["c1", "br"] }, to: { atom: "br" }, bend: -26 },
      ],
    },
    {
      caption: "Transition state: the new C–O bond is half formed while the C–Br bond is half broken. Everything happens in one step.",
      transition: true,
      pos: { o: [108, 118], ho: [80, 94], c1: [175, 118], c2: [175, 62], br: [258, 118], h1: [165, 165], h2: [188, 165], h3: [138, 45], h4: [175, 22], h5: [212, 45] },
      bonds: [["o", "ho", 1], ["c1", "c2", 1], ["o", "c1", "partial"], ["c1", "br", "partial"], ["c1", "h1", 1], ["c1", "h2", 1], ["c2", "h3", 1], ["c2", "h4", 1], ["c2", "h5", 1]],
      lone: { o: 6, br: 6 },
      partialCharge: { o: "δ−", br: "δ−" },
    },
    {
      caption: "Ethanol and a bromide ion. The other groups on the carbon have flipped over, like an umbrella in the wind.",
      pos: { o: [118, 118], ho: [88, 96], c1: [175, 118], c2: [175, 62], br: [272, 150], h1: [180, 168], h2: [220, 130], h3: [138, 45], h4: [175, 22], h5: [212, 45] },
      bonds: [["o", "ho", 1], ["c1", "c2", 1], ["o", "c1", 1], ["c1", "h1", 1], ["c1", "h2", 1], ["c2", "h3", 1], ["c2", "h4", 1], ["c2", "h5", 1]],
      lone: { o: 4, br: 8 },
    },
  ],
};

const elimination: Mechanism = {
  title: "Elimination (E2)",
  atoms: { o: "O", ho: "H", c1: "C", c2: "C", br: "Br", ha: "H", h1: "H", h2: "H", h3: "H", h4: "H" },
  frames: [
    {
      caption: "Here hydroxide acts as a base. It takes a hydrogen from the carbon next to C–Br, on the side opposite the bromine. Three electron pairs move at once.",
      pos: { o: [52, 40], ho: [20, 58], ha: [85, 76], c2: [108, 125], c1: [175, 125], br: [220, 175], h1: [185, 76], h2: [225, 112], h3: [60, 140], h4: [105, 178] },
      bonds: [["o", "ho", 1], ["c2", "ha", 1], ["c1", "c2", 1], ["c1", "br", 1], ["c1", "h1", 1], ["c1", "h2", 1], ["c2", "h3", 1], ["c2", "h4", 1]],
      lone: { o: 6, br: 6 },
      arrows: [
        { from: { lone: "o" }, to: { bond: ["o", "ha"] }, bend: -22 },
        { from: { bond: ["c2", "ha"] }, to: { bond: ["c1", "c2"] }, bend: -26 },
        { from: { bond: ["c1", "br"] }, to: { atom: "br" }, bend: 28 },
      ],
    },
    {
      caption: "Ethene, water and a bromide ion.",
      pos: { o: [52, 40], ho: [22, 62], ha: [88, 52], c2: [112, 130], c1: [175, 130], br: [262, 188], h1: [208, 92], h2: [208, 168], h3: [78, 94], h4: [78, 168] },
      bonds: [["o", "ho", 1], ["o", "ha", 1], ["c1", "c2", 2], ["c1", "h1", 1], ["c1", "h2", 1], ["c2", "h3", 1], ["c2", "h4", 1]],
      lone: { o: 4, br: 8 },
    },
  ],
};

export const MECHANISMS: Record<string, Mechanism> = {
  rx_ethene_br2: bromine,
  rx_ethene_hbr: hydrogenBromide,
  rx_bromoethane_hydrolysis: substitution,
  rx_bromoethane_elimination: elimination,
  rx_ethene_hydration: hydration(false),
  rx_propene_hydration: hydration(true),
  rx_bromoethane_nh3: ammonia,
  rx_dibromoethane_bromoethene: toBromoethene,
  rx_bromoethene_ethyne: toEthyne,
  rx_ethanal_nabh4: reduction(false),
  rx_propanone_nabh4: reduction(true),
  rx_ethane_br2: radical("Br"),
  rx_ethane_cl2: radical("Cl"),
  rx_ethanol_ethene: dehydration,
  rx_benzene_nitration: nitration,
  rx_benzene_bromination: aromaticBromination,
  rx_esterification: esterification,
  rx_ester_hydrolysis: esterHydrolysis,
  rx_grignard_ethanal: grignardEthanal,
  rx_grignard_co2: grignardCo2,
};
