#!/usr/bin/env node
// Writes seed.sql: upserts every question in questions/*.yaml into D1 (used for grading) and drops ones no
// longer in YAML, along with users' progress and bookmarks on them.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { loadQuestions } from "../src/lib/load-questions.js";

/** @param {string} s */
const sql = (s) => `'${s.replaceAll("'", "''")}'`;

const questions = loadQuestions();

const ids = questions.map((q) => q.id);
if (new Set(ids).size !== ids.length) throw new Error("duplicate question id in questions/*.yaml");
// exam.ts sits in the exam repo, outside node_modules, so Node can strip its types.
const exam = (await import(pathToFileURL(resolve("exam.ts")).href)).default;
for (const q of questions) {
  if (!(q.domain in exam.weights)) throw new Error(`question ${q.id}: domain ${JSON.stringify(q.domain)} is not in exam.ts weights`);
  // Answers are option indexes, so a translation must keep the same options in the same order.
  if (q.ja && q.ja.options.length !== q.options.length) throw new Error(`question ${q.id}: ja.options does not match options`);
}

// A question whose revision went up was rewritten (answer or tested fact changed), so its old stats no longer mean
// anything: reset them before the upsert stores the new revision. Bookmarks stay; rows left empty are removed below.
// A question without a revision counts as revision 1, so adding `revision: 1` later resets nothing.
const revisions = questions.map((q) => `(${Number(q.id)}, ${Number(q.revision ?? 1)})`).join(", ");
const reset = [
  `UPDATE progress SET attempts = 0, corrects = 0, last_correct = 0, last_at = 0, streak = 0, last_attempt = NULL ` +
    `WHERE question_id IN (SELECT q.id FROM questions AS q JOIN (VALUES ${revisions}) AS v ON v.column1 = q.id ` +
    `WHERE IFNULL(json_extract(q.data, '$.revision'), 1) IS NOT v.column2);`,
];

const lines = reset.concat(questions.map(
  (q) =>
    `INSERT INTO questions (id, domain, data) VALUES (${Number(q.id)}, ${sql(q.domain)}, ${sql(JSON.stringify(q))}) ` +
    // Unchanged questions are skipped, so a deploy writes only the rows that actually changed.
    `ON CONFLICT (id) DO UPDATE SET domain = excluded.domain, data = excluded.data WHERE questions.data IS NOT excluded.data;`,
));
lines.push(`DELETE FROM questions WHERE id NOT IN (${ids.map(Number).join(", ")});`);
// Runs on every deploy, so it also covers questions removed earlier and stats reset above; with nothing to remove it
// writes 0 rows.
lines.push(`DELETE FROM progress WHERE question_id NOT IN (SELECT id FROM questions) OR (attempts = 0 AND bookmarked = 0);`);

writeFileSync("seed.sql", lines.join("\n") + "\n");
console.log(`seed.sql: ${questions.length} questions`);
