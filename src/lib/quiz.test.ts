import { test } from "node:test";
import assert from "node:assert/strict";
import { isCorrect, isDue, newAttemptId, pickExam, shuffle, status, toStats, type Question } from "./quiz.ts";

const q = { correct_answers: [0, 2] } as Question;
const DAY = 24 * 60 * 60 * 1000;

test("isCorrect needs exactly the correct set, in any order", () => {
  assert.equal(isCorrect(q, [2, 0]), true);
  assert.equal(isCorrect(q, [0]), false);
  assert.equal(isCorrect(q, [0, 1, 2]), false);
  assert.equal(isCorrect(q, [0, 1]), false);
});

test("shuffle keeps every item and leaves the input alone", () => {
  const input = [1, 2, 3, 4, 5];
  assert.deepEqual([...shuffle(input)].sort(), input);
  assert.deepEqual(input, [1, 2, 3, 4, 5]);
});

test("toStats reads progress rows from the API", () => {
  const s = toStats([
    [1, 4, 3, 1, 1000, 2],
    [2, 1, 0, 0, 2000, 0],
  ]);
  assert.deepEqual(s.get(1), { attempts: 4, corrects: 3, lastCorrect: true, lastAt: 1000, streak: 2 });
  assert.equal(s.get(2)!.lastCorrect, false);
});

test("isDue: wrong is due now, right comes back after 1, 3, 7... days", () => {
  const at = Date.parse("2026-11-10T00:00:00Z");
  assert.equal(isDue(undefined, at), false);
  assert.equal(isDue({ attempts: 1, corrects: 0, lastCorrect: false, lastAt: at, streak: 0 }, at), true);
  const once = { attempts: 1, corrects: 1, lastCorrect: true, lastAt: at, streak: 1 };
  assert.equal(isDue(once, at + DAY - 1), false);
  assert.equal(isDue(once, at + DAY), true);
  const twice = { ...once, streak: 2 };
  assert.equal(isDue(twice, at + 2 * DAY), false);
  assert.equal(isDue(twice, at + 3 * DAY), true);
  const many = { ...once, streak: 99 };
  assert.equal(isDue(many, at + 59 * DAY), false);
  assert.equal(isDue(many, at + 60 * DAY), true);
});

test("pickExam follows the domain weights and always fills the exam", () => {
  const weights = { A: 44, B: 28, C: 16, D: 12 };
  const items = Object.keys(weights).flatMap((domain) => Array.from({ length: 30 }, (_, i) => ({ domain, i })));
  const exam = pickExam(items, weights, 60);
  assert.equal(exam.length, 60);
  assert.equal(new Set(exam).size, 60);
  assert.equal(exam.filter((x) => x.domain === "A").length, 26);
  assert.equal(exam.filter((x) => x.domain === "D").length, 7);
  // Too few in one domain: the rest of the exam is filled from other domains.
  const thin = items.filter((x) => x.domain !== "D" || x.i < 2);
  assert.equal(pickExam(thin, weights, 60).length, 60);
});

test("newAttemptId is a non-negative 31-bit integer", () => {
  for (let i = 0; i < 1000; i++) {
    const id = newAttemptId();
    assert.ok(Number.isInteger(id) && id >= 0 && id <= 0x7fffffff);
  }
});

test("status sorts each question into exactly one of new, wrong, due, ok", () => {
  const at = Date.parse("2026-11-10T00:00:00Z");
  assert.equal(status(undefined, at), "new");
  assert.equal(status({ attempts: 2, corrects: 1, lastCorrect: false, lastAt: at, streak: 0 }, at), "wrong");
  const right = { attempts: 1, corrects: 1, lastCorrect: true, lastAt: at, streak: 1 };
  assert.equal(status(right, at), "ok");
  assert.equal(status(right, at + DAY), "due");
});
