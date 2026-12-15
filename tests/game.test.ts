import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { curriculum, type Question } from "../client/src/data/curriculum";
import { evaluateAttempt, levelFor, isCorrect, type Answer } from "../shared/game";

const lessons = curriculum.flatMap(c => c.lessons);
const grade = (lessonId: string, answers: Answer[]) =>
  evaluateAttempt({ playerId: 1, attemptId: randomUUID(), lessonId, answers });

function key(q: Question): Answer {
  switch (q.type) {
    case "quiz": return q.options!.find(o => o.correct)!.id;
    case "code": return `print('${q.expectedOutput}')`;
    case "fill": return q.correctFill![0];
    case "order": return q.correctOrder!;
  }
}

test("the introductory exercise checks a single literal, not a substring", () => {
  const [_, fill, code] = lessons[0].questions;
  assert.equal(isCorrect(fill, "PRINT"), false);
  for (const invalid of ["# print(", "print(", "PRINT('Ala')", "print('ala')",
    "print('Ala')\nprint(42)", "print('Ala') + 1", "print('Ala\")"]) {
    assert.equal(isCorrect(code, invalid), false, invalid);
    assert.equal(grade("hello-world", ["b", "print", invalid]).completed, false);
  }
  for (const valid of ["print('Ala')", 'print ("Ala")', "# komentarz\nprint( 'Ala' ) # ok"]) {
    assert.equal(isCorrect(code, valid), true, valid);
  }
});

test("the former 16/46 route cannot clear any lesson", () => {
  let total = 0;
  for (const lesson of lessons) {
    let remaining = lesson.questions.length - 2;
    const answers = lesson.questions.map(q => {
      if (q.type === "quiz" && remaining > 0) {
        remaining--;
        total++;
        return key(q);
      }
      if (q.type === "quiz") return q.options!.find(o => !o.correct)!.id;
      if (q.type === "order") return [...q.correctOrder!].reverse();
      return "x";
    });
    const result = grade(lesson.id, answers);
    assert.equal(result.completed, false, lesson.id);
    assert.equal(result.xp, 0);
  }
  assert.equal(total, 16);
});

test("a perfect campaign reaches the last title and awards the displayed XP", () => {
  let total = 0;
  for (const lesson of lessons) {
    const result = grade(lesson.id, lesson.questions.map(key));
    assert.equal(result.completed, true);
    assert.equal(result.score, 100);
    const base = lesson.questions.reduce((sum, q) => sum + q.xp, 0);
    assert.equal(result.xp, base + Math.round(base / 4));
    total += result.xp;
  }
  assert.equal(total, 713);
  assert.equal(levelFor(total), 10);
  assert.equal(levelFor(74), 1);
  assert.equal(levelFor(75), 2);
});

test("three mistakes end a four-question lesson and invalid continuations are rejected", () => {
  const lesson = lessons.find(l => l.id === "for-loops")!;
  const wrong = lesson.questions.slice(0, 3).map(q =>
    q.type === "quiz" ? q.options!.find(o => !o.correct)!.id : "wrong");
  assert.equal(grade(lesson.id, wrong).completed, false);
  assert.throws(() => grade(lesson.id, [...wrong, key(lesson.questions[3])]));
  assert.throws(() => grade(lesson.id, [...lesson.questions.slice(0, 3).map(key), [1, 1]]));
});
