import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { readFileSync } from "node:fs";
import { loadPyodide } from "pyodide";
import { missions } from "../client/src/data/practice";

// Mirror Pyodide's last-expression return for trusted fixtures only.
const driver = `
import ast, json, pathlib, sys
source = pathlib.Path('client/src/python/evaluate.py').read_text(encoding='utf-8')
tree = ast.parse(source)
last = tree.body.pop()
scope = {"request_json": sys.stdin.read()}
exec(compile(tree, "harness.py", "exec"), scope)
print(eval(compile(ast.Expression(last.value), "harness.py", "eval"), scope))
`;
type Check = { expression?: string; expected: string };
function run(code: string, checks: Check[] = [], stdin = "") {
  const python = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
  const raw = execFileSync(python, ["-I", "-X", "utf8", "-c", driver], {
    input: JSON.stringify({ code, checks, stdin }), encoding: "utf8", timeout: 5000,
  });
  return JSON.parse(raw);
}

test("console preserves prompts, UTF-8, stderr and the final newline", () => {
  const result = run("import sys\nprint(input('Imię? '), input())\nprint('uwaga', file=sys.stderr)",
    [{ expected: "Imię? Łucja Żuk" }], "Łucja\r\nŻuk");
  assert.deepEqual(result, {
    stdout: "Imię? Łucja Żuk\n", stderr: "uwaga\n", truncated: false,
    checks: [{ passed: true, actual: "Imię? Łucja Żuk" }],
  });
  assert.equal(run("print('Ala')\nprint()", [{ expected: "Ala" }]).checks[0].passed, false);
  assert.equal(run("print('Ala ')", [{ expected: "Ala" }]).checks[0].passed, false);
  assert.equal(run("# print('Ala')", [{ expected: "Ala" }]).checks[0].passed, false);
});

test("function checks compare repr, isolate state, and distinguish print from return", () => {
  const result = run("a = [input()]\ndef take():\n    return a.pop()", [
    { expression: "take()", expected: "'Ala'" },
    { expression: "take()", expected: "'Ala'" },
    { expression: "print(take())", expected: "'Ala'" },
  ], "Ala");
  assert.deepEqual(result.checks, [
    { passed: true, actual: "'Ala'" }, { passed: true, actual: "'Ala'" },
    { passed: false, actual: "None" },
  ]);
  assert.equal(result.stdout, "");
});

test("console errors refer to the learner's source, never the evaluator", () => {
  for (const [source, name, line] of [
    ["n = 0\nif n > 1\n    pass", "SyntaxError", 2],
    ["print(1)\nprint(n)", "NameError", 2],
    ["def f():\n    return 3 / 0\nf()", "ZeroDivisionError", 2],
    ["raise SystemExit(1)", "SystemExit", 1],
    ["input()", "EOFError", 1],
  ] as const) {
    const result = run(source, [{ expected: "" }]);
    assert.equal(result.error.name, name);
    assert.equal(result.error.line, line);
    assert.doesNotMatch(result.error.message, /Traceback|harness\.py/);
    assert.deepEqual(result.checks, []);
    if (name === "EOFError") assert.match(result.error.message, /Brakuje danych/);
    if (name === "NameError") assert.equal(result.stdout, "1\n");
  }
});

test("one failed function check does not abort later cases", () => {
  const result = run("def f(x):\n    return 4 // x", [
    { expression: "f(0)", expected: "0" },
    { expression: "f(2)", expected: "2" },
  ]);
  assert.equal(result.checks[0].passed, false);
  assert.match(result.checks[0].error, /ZeroDivisionError.*wiersz 2/);
  assert.deepEqual(result.checks[1], { actual: "2", passed: true });
});

test("truncated output cannot pass an exact comparison on the remaining prefix", () => {
  const result = run("import sys\nprint('x'*5000)\nprint('y'*5000, file=sys.stderr)",
    [{ expected: "x".repeat(4096) }]);
  assert.equal(result.truncated, true);
  assert.equal(result.stdout.length, 4096);
  assert.equal(result.stderr.length, 4096);
  assert.equal(result.checks[0].passed, false);
  const largeValue = run("s = 'z'*5000", [{ expression: "s", expected: "" }]);
  assert.equal(largeValue.checks[0].actual.length, 4096);
  assert.equal(largeValue.truncated, true);
});

test("Pyodide accepts each mission solution and detects an unfinished starter", async () => {
  const py = await loadPyodide();
  const harness = readFileSync("client/src/python/evaluate.py", "utf8");
  for (const [id, mission] of Object.entries(missions)) {
    // All fixtures are authored in the course repository.
    for (const [code, shouldPass] of [[mission.exampleSolution, true], [mission.starter, false]] as const) {
      py.globals.set("request_json", JSON.stringify({ code, checks: mission.checks }));
      const result = JSON.parse(py.runPython(harness));
      const passed = !result.error && !result.truncated &&
        result.checks.length === mission.checks.length &&
        result.checks.every((item: { passed: boolean }) => item.passed);
      assert.equal(passed, shouldPass, id);
    }
  }
  for (const [id, code] of [
    ["data-types", "runy = 0\naktywna = False\nprint(type(runy))\nprint(type(aktywna))"],
    ["classes", "class Latarnia:\n def __init__(self, x): self.energia = x\n def doladuj(self, moc): return self.energia + moc"],
  ]) {
    py.globals.set("request_json", JSON.stringify({ code, checks: missions[id].checks }));
    const { checks } = JSON.parse(py.runPython(harness));
    assert.equal(checks[0].passed, true);
    assert.equal(checks.at(-1).passed, false);
  }
});
