import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { measure } from "./measure.ts";

const measured = measure(1, 10_000);
const share = (part: number, whole: number) => `${((100 * part) / whole).toFixed(1)}%`;

console.log(`${measured.cases} cases: ${measured.shouldBlock} should be blocked, ${measured.fine} are fine.`);
console.table(
  measured.results.map(({ policy, missed, falseAlarms }) => ({
    policy,
    missed: share(missed, measured.shouldBlock),
    "false alarms": share(falseAlarms, measured.fine),
  })),
);
const file = join(import.meta.dirname, "../results/results.json");
writeFileSync(file, `${JSON.stringify(measured, null, 2)}\n`);
