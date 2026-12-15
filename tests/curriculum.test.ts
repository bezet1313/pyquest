import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { curriculum } from "../client/src/data/curriculum";

const lessons = curriculum.flatMap(c => c.lessons);
const questions = lessons.flatMap(l => l.questions);

test("chapter, lesson and question IDs are unique and nonempty", () => {
  for (const items of [curriculum, lessons, questions]) {
    const ids = new Set<string>();
    for (const { id } of items) {
      assert.ok(id.trim() && !ids.has(id), `Invalid or duplicated ID: ${id}`);
      ids.add(id);
    }
  }
});

test("questions have consistent answer keys", () => {
  for (const q of questions) {
    assert.ok(q.prompt.trim() && q.explanation.trim() && q.xp > 0, q.id);
    switch (q.type) {
      case "quiz":
        assert.ok(q.options && q.options.length >= 2, q.id);
        assert.equal(q.options.filter(o => o.correct).length, 1, q.id);
        assert.equal(new Set(q.options.map(o => o.id)).size, q.options.length, q.id);
        assert.equal(new Set(q.options.map(o => o.text.trim())).size, q.options.length, q.id);
        break;
      case "fill":
        assert.equal(q.fillTemplate?.split("_____").length, 2, q.id);
        assert.ok(q.correctFill?.length && q.correctFill.every(s => s.trim()), q.id);
        break;
      case "order":
        assert.ok(q.orderLines && q.orderLines.length > 1 && q.correctOrder, q.id);
        assert.deepEqual([...q.correctOrder].sort((a, b) => a - b), q.orderLines.map((_, i) => i), q.id);
        break;
      case "code":
        assert.ok(q.expectedOutput?.trim(), q.id);
        break;
    }
  }
});

// Only run the versioned examples and solutions here, never a player's submission.
function python(code: string) {
  const binary = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
  return execFileSync(binary, ["-I", "-X", "utf8", "-c", code], {
    encoding: "utf8",
    timeout: 3000,
    maxBuffer: 64 * 1024,
  }).replace(/\r\n/g, "\n").replace(/\n$/, "");
}

test("lesson examples produce the intended output and theory snippets run", () => {
  const expected: Record<string, string> = {
    "hello-world": "Witaj, świecie!\nPython jest super!\n4",
    variables: "Anna\nMam 25 lat\nWzrost: 1.68 m",
    "data-types": "<class 'int'>\n<class 'float'>",
    "if-else": "Jesteś pełnoletni!",
    loops: "Krok 1\nKrok 2\nKrok 3\njabłko\ngruszka\nśliwka",
    "def-functions": "Cześć, Anna!\n8",
    scope: "100\nJestem lokalna\n100",
    lists: "1\n5\n5\n[1, 2, 3, 4, 5, 6]\n2\n4\n6\n8\n10\n12",
    dicts: "PyMaster\n5\nnick: PyMaster\npoziom: 5\nxp: 1300\nklasa: Mag",
    classes: "PyHero 3 50",
    inheritance: "Aragorn: 100 HP\nAragorn atakuje za 25!",
    "for-loops": "0\n1\n2\njabłko\nbanan\nwiśnia",
    "while-loops": "0\n1\n2",
    "functions-basic": "Witaj, Pythonisto!\nNone\n8",
    "strings-methods": "  PYTHON  \nPython\n10\n  python  ",
  };
  for (const lesson of lessons) {
    assert.ok(lesson.codeExample, lesson.id);
    assert.equal(python(lesson.codeExample), expected[lesson.id], lesson.id);
    for (const block of lesson.theory.matchAll(/```\n([\s\S]+?)\n```/g)) {
      python(block[1]);
    }
  }
});

test("every supported fill yields a valid Python snippet", () => {
  for (const q of questions.filter(q => q.type === "fill")) {
    for (const answer of q.correctFill!) {
      const code = q.fillTemplate!.replace("_____", answer);
      python(code);
    }
  }
});

test("ordering keys produce the requested output, including the temperature boundary", () => {
  const expected: Record<string, string> = {
    "if-q2": "Za zimno!",
    "for-q4": "1\n2\n3",
    "wh-q4": "1\n2\n3",
    "fn-q4": "10",
  };
  for (const q of questions.filter(q => q.type === "order")) {
    const code = q.correctOrder!.map(i => q.orderLines![i]).join("\n");
    assert.equal(python(code), expected[q.id], q.id);
    if (q.id === "if-q2") {
      assert.equal(python(code.replace("temperatura = 5", "temperatura = 10")), "W sam raz!");
    }
  }
});
