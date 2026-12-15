import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { curriculum } from "../client/src/data/curriculum";
import { missions, type Mission } from "../client/src/data/practice";

test("each lesson has a practice mission with a starter, hint and named checks", () => {
  const ids = curriculum.flatMap(c => c.lessons.map(l => l.id));
  assert.deepEqual(Object.keys(missions).sort(), ids.sort());
  for (const [id, mission] of Object.entries(missions)) {
    const { title, prompt, starter, hint, exampleSolution, checks } = mission;
    assert.ok([title, prompt, starter, hint, exampleSolution].every(s => s.trim()), id);
    assert.ok(checks.length > 0 && checks.every(c => c.label.trim() && c.expected.length > 0), id);
    assert.equal(new Set(checks.map(c => c.label)).size, checks.length, id);
    if (checks.some(c => c.expression)) {
      assert.ok(checks.length >= 2 && checks.every(c => c.expression === undefined || c.expression.trim()), id);
      assert.ok(checks.filter(c => c.expression === undefined).length <= 1, id);
      assert.ok(new Set(checks.map(c => c.expected)).size > 1, id);
    } else {
      assert.equal(checks.length, 1, id);
    }
  }
});

// Only repository fixtures enter this offline test. The app never sends learner code here.
function runMission(mission: Mission): { solution: string[]; starter: string[] } {
  const script = `
import contextlib, io, json, sys

mission = json.load(sys.stdin)

def check_case(source, check):
    scope = {}
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        exec(source, scope)
        if "expression" not in check:
            return out.getvalue().removesuffix("\\n")
        return repr(eval(check["expression"], scope))

def run(source, checks):
    results = []
    for check in checks:
        try:
            results.append(check_case(source, check))
        except (TypeError, IndexError) as error:
            # The incomplete class and empty-list examples intentionally raise.
            results.append(type(error).__name__)
    return results

print(json.dumps({
    "solution": run(mission["exampleSolution"], mission["checks"]),
    "starter": run(mission["starter"], mission["checks"]),
}))
`;
  const binary = process.env.PYTHON || (process.platform === "win32" ? "python" : "python3");
  return JSON.parse(execFileSync(binary, ["-I", "-X", "utf8", "-c", script], {
    input: JSON.stringify(mission), encoding: "utf8", timeout: 3000, maxBuffer: 65536,
  }));
}

test("all practice solutions satisfy every Python check and no starter passes unchanged", () => {
  for (const [id, mission] of Object.entries(missions)) {
    const { solution, starter } = runMission(mission);
    const expected = mission.checks.map(c => c.expected);
    assert.deepEqual(solution, expected, id);
    assert.notDeepEqual(starter, expected, id);
  }
});
