// Validates the chemistry database and prints a report.
// Usage: npm run validate-data   (exit code 1 when any error is found)
import { db } from "../src/engine/db";

const errors = db.issues.filter((i) => i.level === "error");
const warnings = db.issues.filter((i) => i.level === "warning");

console.log(`Compounds: ${db.compounds.size}`);
console.log(`Reagents:  ${db.reagents.size}`);
console.log(`Reactions: ${db.raw.reactions.length} total, ${db.playable.length} playable (verified and error-free)`);
console.log(`Missions:  ${db.missions.length}`);

for (const w of warnings) console.log(`  warning  ${w.where}: ${w.message}`);
for (const e of errors) console.log(`  ERROR    ${e.where}: ${e.message}`);
for (const x of db.excluded) console.log(`  excluded ${x.id}: ${x.reason}`);

if (errors.length) {
  console.error(`\n${errors.length} data error(s) found.`);
  process.exit(1);
}
console.log("\nDatabase is valid.");
