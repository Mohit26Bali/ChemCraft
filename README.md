# ChemCraft: The Reaction Lab

A mobile-first chemistry game. Pick a compound, choose reagents and conditions, and watch the reaction run.
Valid reactions reveal the product; invalid ones tell you why they fail. Built with Expo, React Native and TypeScript.
Fully offline: no backend, no accounts, no paid or AI APIs.

## 1. Run it

Requirements: Node.js 20 or newer, npm, and a phone with Expo Go (or an Android emulator).

```bash
npm install
npx expo start
```

Checks (type-check, database validation, 93 tests):

```bash
npm run check
```

Other commands:

| Command | What it does |
|---|---|
| `npm run typecheck` | TypeScript check |
| `npm run validate-data` | Validates the chemistry database (atom/charge balance, references, duplicates) |
| `npm test` | Runs the unit tests |
| `npm run android` | Starts Metro and opens an Android emulator/device |
| `npm run web` | Runs in the browser (useful for quick looks) |
| `npm run import-ord -- <file>` | Converts a simplified ORD export into reviewable candidate records |

## 2. Expo Go on Android

1. Install **Expo Go** from the Google Play Store.
2. Put your phone and computer on the **same Wi-Fi network**.
3. Run `npx expo start` in the project folder. A QR code appears in the terminal.
4. Open Expo Go, tap **Scan QR code**, and scan it. The app builds and opens.
5. If the phone cannot reach your computer (guest Wi-Fi, VPN, firewall), use `npx expo start --tunnel`
   (Expo may ask to install `@expo/ngrok`; accept).
6. If Expo Go says the project uses an incompatible SDK, update Expo Go from the Play Store.
   This project targets Expo SDK 58. If your Expo Go is older, run `npx expo install --check` on your machine
   (it needs internet access to Expo's servers) to realign package versions.

Progress is saved on the device (AsyncStorage). Settings has a reset button with a confirmation dialog.

**Testing shortcut:** under `npx expo start`, Settings has "Unlock every compound" so any reaction can be tried directly. It is not in release builds.

The textbooks are not part of this repository.

## 3. What is implemented

**Modes**: Free Lab, Synthesis Challenge (missions with multiple valid pathways), Reaction Rush (60 s, no repeats until the whole deck has been seen), Chemistry Atlas (search by name, formula, functional group, reaction type).

**Mechanisms**: the result screen steps through curly-arrow mechanisms for 20 reactions (addition, substitution, elimination, radical, aromatic, carbonyl, ester and Grignard chemistry). A test checks that the arrows of each step produce the next one. LiAlH4 reduction and hydrogen peroxide decomposition are left out because a simple drawing would be misleading.

**Checklist**: pick what you want to do with a compound, then tick off what it needs, with a "why?" for each line and "Fill it in for me". Free for beginners, 5 credits at intermediate, not offered at advanced.

**NCERT**: 62 of the 70 reactions show their Class XI or XII chapter and page (Reprint 2026-27), and the Reactions tab can be filtered by class.

**Difficulty** (changeable any time, progress is kept):
- Beginner: free goal checklist and hints, fundamentals.
- Intermediate: you choose reagents and conditions; oxidation states shown; controlled vs. full oxidation depends on conditions.
- Advanced: no checklist; mechanism identification, limiting reagent and yield, selectivity notes.

**Screens (16)**: splash, menu, difficulty, lab, reaction network, atlas, missions, compound picker, experiment, result, compound detail (structure viewer with functional-group highlight), mission detail, Reaction Rush, progress, settings. Bottom nav: Lab / Reactions / Atlas / Missions.

**Reaction families (70 verified reactions, 90 compounds, 37 reagents, 17 missions)**
- Hydrocarbons: combustion (methane, ethane, ethene), radical bromination of ethane, addition to ethene (Br2, HBr, H2, H2O), alkyne hydrogenation (Lindlar and Ni catalysts), Markovnikov hydration of propene
- Alcohols: ethanol combustion, dehydration to ethene, oxidation to ethanal or ethanoic acid (conditions decide), oxidation of propan-2-ol to propanone
- Carbonyl compounds and acids: NaBH4 reduction of ethanal and propanone, LiAlH4 reduction of ethanoic acid, esterification and ester hydrolysis
- Haloalkanes and amines: bromoethane substitution (hydrolysis, ammonia) vs. elimination (decided by solvent), dibromoethane to ethyne in two steps
- Aromatic: nitration, bromination, reduction of nitrobenzene to aniline
- Inorganic: neutralisation, precipitation, displacement, decomposition, redox, hydrogen peroxide disproportionation, copper-ammonia complex
- Organometallic: Grignard formation and reactions with ethanal and CO2
- Named reactions: ozonolysis, Friedel-Crafts, Wurtz, Finkelstein, Swarts, Williamson, Lucas test, Kolbe, Reimer-Tiemann, aldol, Cannizzaro, Fehling, iodoform, Clemmensen, Wolff-Kishner, Hoffmann, diazotisation, Sandmeyer
- Textbook alternatives are accepted where there are several correct reagents (for example PCC or dichromate)

Mission 12, "From Ethene to Ethanoic Acid", works as the spec example: ethene → ethanol → ethanal → ethanoic acid, or via the direct ethanol → ethanoic acid route. After completing it, all valid routes are listed.

**Rules enforced by the engine**
- Matching is deterministic: (starting compound, reagent set, condition set). Extra or wrong reagents/conditions are rejected with a specific reason.
- Unknown combinations show exactly: "Reaction not available in the current laboratory database."
- Repeating a reaction gives no XP or credits. XP is only for first discoveries and one-time challenges.
- Only reactions with `verified` status and no validation errors are playable or used in missions.

## 4. Data sources

- **Curated local database** (`src/data/*.json`): all gameplay reactions. Written for this project from standard textbook chemistry, partly compared with the NCERT Class XI and XII books, and checked by the validator (balanced atoms and charge, formulas match structures, valid references). **They were written by an AI and checked by software, not by a chemist or textbook proofreader. Have a teacher review them before classroom use.**
- **PubChem** (optional, compound detail screen): looks up formula, weight, IUPAC name and InChIKey by name, caches locally, and warns if its formula disagrees with ours. Never used for reaction rules.
- **Open Reaction Database**: importer script only (below). No ORD data ships with the game.

## 5. ORD import

`scripts/import-ord.ts` reads a **simplified JSON/JSONL** export (format at the top of the script; synthetic example in `scripts/fixtures/ord-sample.jsonl`) and writes `data-imported/ord-candidates.json`.
- Records get `verificationStatus: "imported"` and `suitability: "candidate"`. The game ignores them until a human balances, explains and promotes them into `src/data/reactions.json` as `verified`.
- SMILES are matched to existing compounds by **exact string only**; anything else stays listed as unmapped.
- Raw ORD protobuf files (`.pb`, `.pb.gz`) are **not** read directly. Convert them first with the official `ord-schema` Python package.

## 6. Incomplete, untested or missing (read this)

- **Live PubChem has not been tested.** The build sandbox could not reach it. The client is tested against mocked responses only (success, cache, 404, rate limit, offline, formula mismatch). Try the button once on your device.
- **Not tested on a physical phone or in Expo Go.** What was verified: TypeScript is clean; all 93 tests pass; the Android bundle builds offline with Metro; and the web build was driven headlessly through menu → difficulty → lab → experiment → result → mission completion with no console errors. Touch feel, haptics, safe-area insets and performance on real devices are unverified.
- **Package versions were pinned offline** from Expo's bundled version list because Expo's servers were unreachable. `npx expo install --check` on your machine is a good first step.
- **Chemistry not fully verified:** colours, observations and state symbols have not been checked against a textbook, and the newest 20 reactions have no mechanisms or missions.
- **Known simplifications:** the sodium hydroxide step after reducing nitrobenzene and the acid work-up after LiAlH4 are explained but not selected; the copper-ammonia equation leaves out two water ligands.
- **No Rhea or KEGG integration** (listed as optional/future).
- **No condition-optimisation mechanic.** Advanced mechanics implemented: limiting reagent/yield, mechanism identification, competing-pathway notes, strict condition selection. "Yield" is a typical textbook value per reaction, not a simulation.
- This is not all of NCERT. Scale is well above the original targets but is still a small, teaching-sized database, not a research tool. Several real-world subtleties (e.g. mixtures of products in radical halogenation) are noted in text rather than simulated.
- Structure diagrams exist for organic compounds and small inorganics; compounds without a drawing show their formula instead of an invented picture.
- No sound effects. No accessibility audit beyond labels and 48 px touch targets.
- Missions unlock families in a fixed order; there is no save-slot or cloud sync.

## Project layout

```
src/app/        screens (Expo Router)
src/data/       JSON chemistry database + types + structure drawings
src/chem/       formula parsing, balance check, stoichiometry
src/engine/     database build, validation, reaction matching, pathway search
src/game/       state, progression, missions, challenges, Rush, store
src/storage/    persistence (AsyncStorage-compatible, tested in memory)
src/services/   optional PubChem client
src/ui/         shared components, animation, structure viewer
scripts/        validate-data, import-ord
Books/          local textbooks for reference (not committed)
tests/          93 tests (node:test via tsx)
```
