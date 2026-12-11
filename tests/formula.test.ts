import assert from "node:assert/strict";
import { test } from "node:test";
import { checkBalance, formulaCounts, isEquationBalanced, molarMass, parseEquation, prettyEquation, prettyFormula } from "../src/chem/formula";

test("formula parser handles condensed formulas, groups and complexes", () => {
  assert.deepEqual(formulaCounts("CH3CH2OH"), { C: 2, H: 6, O: 1 });
  assert.deepEqual(formulaCounts("CH3CH(OH)CH3"), { C: 3, H: 8, O: 1 });
  assert.deepEqual(formulaCounts("CH≡CH"), { C: 2, H: 2 });
  assert.deepEqual(formulaCounts("[Cu(NH3)4]SO4"), { Cu: 1, N: 4, H: 12, S: 1, O: 4 });
  assert.deepEqual(formulaCounts("Mg(OH)Br"), { Mg: 1, O: 1, H: 1, Br: 1 });
});

test("charges are tracked in net ionic equations", () => {
  assert.ok(isEquationBalanced("Ag^+ + Cl^- -> AgCl"));
  assert.ok(isEquationBalanced("Ba^2+ + SO4^2- -> BaSO4"));
  assert.ok(!isEquationBalanced("Ag^+ + Cl^- -> AgCl^-")); // charge mismatch
  assert.ok(!isEquationBalanced("Zn + H^+ -> Zn^2+ + H2")); // atoms and charge
});

test("balance checker detects unbalanced equations", () => {
  assert.ok(isEquationBalanced("CH4 + 2O2 -> CO2 + 2H2O"));
  assert.ok(!isEquationBalanced("CH4 + O2 -> CO2 + H2O"));
  const rep = checkBalance(parseEquation("Zn + HCl -> ZnCl2 + H2"));
  assert.equal(rep.balanced, false);
  assert.ok(rep.differences.some((d) => d.element === "Cl"));
});

test("[O] and [H] shorthand count as atoms", () => {
  assert.ok(isEquationBalanced("CH3CH2OH + [O] -> CH3CHO + H2O"));
  assert.ok(isEquationBalanced("C6H5NO2 + 6[H] -> C6H5NH2 + 2H2O"));
});

test("molar masses are right", () => {
  assert.ok(Math.abs(molarMass("H2O") - 18.015) < 0.01);
  assert.ok(Math.abs(molarMass("CH3CH2OH") - 46.069) < 0.02);
  assert.ok(Math.abs(molarMass("NaCl") - 58.44) < 0.01);
});

test("pretty printing uses subscripts and arrows", () => {
  assert.equal(prettyFormula("CH3CH2OH"), "CH₃CH₂OH");
  assert.equal(prettyFormula("SO4^2-"), "SO₄²⁻");
  assert.equal(prettyEquation("CH4 + 2O2 -> CO2 + 2H2O"), "CH₄ + 2O₂ → CO₂ + 2H₂O");
});

test("bad formulas throw instead of being silently accepted", () => {
  assert.throws(() => formulaCounts("Xx2"));
  assert.throws(() => formulaCounts("CH3(OH"));
  assert.throws(() => parseEquation("A B C"));
});
