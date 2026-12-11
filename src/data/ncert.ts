// Where each reaction (or its general form) appears in the NCERT Chemistry
// textbooks for Classes XI and XII, Reprint 2026-27. Page numbers are the
// printed ones. Reactions not found in those books are simply left out.

export type NcertClass = "XI" | "XII";
export type NcertRef = { cls: NcertClass; chapter: string; page: number };

const refs = (cls: NcertClass, chapter: string, pages: Record<string, number>) =>
  Object.fromEntries(Object.entries(pages).map(([id, page]) => [`rx_${id}`, { cls, chapter, page }]));

export const NCERT: Record<string, NcertRef> = {
  ...refs("XI", "Redox Reactions", { methane_combustion: 236, ethene_h2: 236, mg_o2: 236, zn_cuso4: 242, caco3_decomp: 242, zn_hcl: 243, mg_hcl: 243, cl2_kbr: 243, h2o2_decomp: 244 }),
  ...refs("XI", "Hydrocarbons", {
    ethane_br2: 302, ethane_cl2: 303, ethane_combustion: 303, ethyne_lindlar: 309, bromoethane_elimination: 309, ethene_br2: 311, ethene_polymer: 314,
    dibromoethane_bromoethene: 316, bromoethene_ethyne: 316, ethyne_ni: 317, ozonolysis: 313, ethyne_hydration: 317, friedel_crafts: 322, benzene_nitration: 322, benzene_bromination: 322,
  }),
  ...refs("XII", "Coordination Compounds", { cuso4_nh3: 138 }),
  ...refs("XII", "Haloalkanes and Haloarenes", { ethene_hbr: 165, finkelstein: 165, swarts: 166, bromoethane_hydrolysis: 171, bromoethane_mg: 180, wurtz: 181 }),
  ...refs("XII", "Alcohols, Phenols and Ethers", {
    ethene_hydration: 199, propene_hydration: 199, ethanal_nabh4: 200, propanone_nabh4: 200, ethanoic_lialh4: 200, grignard_ethanal: 201,
    ethanol_ethene: 208, ethanol_ethanal: 210, ethanol_ethanoic: 210, propan2ol_oxidation: 210, lucas: 208, kolbe: 212, reimer_tiemann: 213, williamson: 215,
  }),
  ...refs("XII", "Aldehydes, Ketones and Carboxylic Acids", { clemmensen: 239, wolff_kishner: 239, fehling: 239, iodoform: 240, aldol: 241, aldol_condensation: 241, cannizzaro: 242, ethanal_tollens: 239, ethanal_ethanoic: 239, grignard_co2: 246, ester_hydrolysis: 247, esterification: 251 }),
  ...refs("XII", "Amines", { nitrobenzene_reduction: 262, bromoethane_nh3: 262, hoffmann: 264, diazotisation: 274, sandmeyer: 275 }),
};

export const ncertLabel = (ref: NcertRef) => `NCERT Class ${ref.cls} · ${ref.chapter} · p. ${ref.page}`;
