// Runs the browser's prediction code over cases supplied on stdin and prints
// the results as JSON. Driven by scripts/verify_parity.py, which compares the
// output against scikit-learn.
//
// Imports Frontend/src/lib/predict.ts directly — Node strips the types — so
// this exercises the exact code the site ships rather than a copy of it.
import { predictNovember } from "../Frontend/src/lib/predict.ts";

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const cases = JSON.parse(Buffer.concat(chunks).toString("utf8"));

process.stdout.write(
  JSON.stringify(cases.map((c) => predictNovember(c)))
);
