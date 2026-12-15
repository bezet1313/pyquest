import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadPyodide } from "pyodide";
import { bosses, type BossPhase } from "../client/src/data/bosses";
import { curriculum } from "../client/src/data/curriculum";
import type { PythonResult } from "../client/src/python/runtime";

test("each chapter has a unique guardian and two playable phases in campaign order", () => {
  assert.deepEqual(bosses.map(b => b.id), curriculum.map(c => c.id));
  assert.equal(new Set(bosses.map(b => b.name)).size, bosses.length);
  for (const boss of bosses) {
    assert.ok(boss.name.trim() && boss.icon.trim() && boss.story.trim(), boss.id);
    assert.equal(boss.phases.length, 2, boss.id);
    assert.notEqual(boss.phases[0].title, boss.phases[1].title);
    for (const phase of boss.phases) {
      const { title, prompt, starter, hint, exampleSolution, checks } = phase;
      assert.ok([title, prompt, starter, hint, exampleSolution].every(s => s.trim()), boss.id);
      assert.ok(checks.length > 0, title);
      assert.equal(new Set(checks.map(c => c.label)).size, checks.length, title);
      for (const check of checks) {
        assert.ok(check.label.trim() && check.expected.length > 0, title);
        assert.ok(check.expression === undefined || check.expression.trim(), title);
      }
    }
  }
});

test("Pyodide accepts every guardian solution and rejects every unchanged starter", async () => {
  const py = await loadPyodide();
  const harness = readFileSync("client/src/python/evaluate.py", "utf8");
  function run(phase: BossPhase, code: string): PythonResult {
    py.globals.set("request_json", JSON.stringify({ code, checks: phase.checks }));
    const result: PythonResult = JSON.parse(py.runPython(harness));
    assert.equal(result.error, undefined, phase.title);
    assert.equal(result.truncated, false, phase.title);
    assert.equal(result.checks.length, phase.checks.length, phase.title);
    return result;
  }

  for (const phase of bosses.flatMap(b => b.phases)) {
    const solved = run(phase, phase.exampleSolution);
    for (const [i, row] of solved.checks.entries()) {
      const check = phase.checks[i];
      assert.equal(row.passed, true, `${phase.title} · ${check.label}`);
      assert.equal(row.actual, check.expected, phase.title);
    }
    const starter = run(phase, phase.starter);
    assert.ok(starter.checks.some(c => !c.passed), phase.title);
  }

  // A correct print alone must not mask a type error.
  const swarm = run(bosses[0].phases[1], 'lewy = "3"\nprawy = "5"\nrazem = 8\nprint(razem)');
  assert.ok(swarm.checks.some(c => !c.passed));

  // Key order must not affect the dictionary task.
  const list = run(bosses[3].phases[1], `def spis(owoce):
    wynik = {}
    for nazwa in reversed(owoce):
        wynik[nazwa] = wynik.get(nazwa, 0) + 1
    return wynik`);
  assert.ok(list.checks.every(c => c.passed));

  // Returning the next page without advancing the bookmark fails on a second call.
  const book = run(bosses[4].phases[0], `class Tom:
    def __init__(self, nr):
        self.nr = nr

    def dalej(self):
        return self.nr + 1`);
  assert.ok(book.checks.some(c => !c.passed));
});
