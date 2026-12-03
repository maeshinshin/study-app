import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";

// Plain JS so the seed script can run it from node_modules. Build-time only: reads every questions/*.yaml
// (run from the exam repo root).
/** @returns {import("./quiz").Question[]} */
export function loadQuestions() {
  return readdirSync("questions")
    .filter((f) => f.endsWith(".yaml"))
    .sort()
    .flatMap((f) => parse(readFileSync(`questions/${f}`, "utf8")));
}

// What the page may see before answering: no answers, explanations or sources.
/**
 * @param {import("./quiz").Question} q
 * @returns {import("./quiz").Item}
 */
export function toItem(q) {
  const { correct_answers, explanation, sources, ja, revision, revision_date, ...rest } = /** @type {any} */ (q);
  return { ...rest, ja: ja && { question: ja.question, options: ja.options }, answer_count: correct_answers.length };
}
