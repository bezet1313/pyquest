"""Quest command fixtures run through the same bounded evaluator as Pyodide."""
import ast
import json
from pathlib import Path
import unittest


_SRC = Path(__file__).resolve().parents[1] / "client" / "src"
_COMMANDS = (_SRC / "quest" / "commands.py").read_text(encoding="utf-8")
_HARNESS = ast.parse((_SRC / "python" / "evaluate.py").read_text(encoding="utf-8"))
_RESULT = compile(ast.Expression(_HARNESS.body.pop().value), "evaluate.py", "eval")
_EVALUATE = compile(_HARNESS, "evaluate.py", "exec")


class Commands(unittest.TestCase):
    def plan(self, code, library="", enemy=None):
        data = {
            "code": code, "library": library, "enemy": enemy,
            "hero": {"hp": 18, "level": 1, "gold": 6, "potions": 1, "herbs": 2},
            "maxHp": 36, "x": 1, "y": 2, "grid": ["###", "...", "..."],
        }
        source = _COMMANDS + "\n_run(" + json.dumps(json.dumps(data)) + ")"
        scope = {"request_json": json.dumps({"code": source, "checks": []})}
        exec(_EVALUATE, scope)
        run = json.loads(eval(_RESULT, scope))
        self.assertNotIn("error", run)
        self.assertFalse(run["truncated"])
        self.assertEqual(run["stderr"], "")
        return json.loads(run["stdout"])

    def test_move_preview_handles_walls_and_world_boundary(self):
        plan = self.plan("""\
while path_clear("north"):
    move("north")
move("east", 4)
scan()
print(path_clear("east"), player.hp, player.max_hp)
""")
        self.assertEqual(plan["actions"], [
            {"op": "move", "args": ["north"]},
            {"op": "move", "args": ["east"]},
            {"op": "move", "args": ["east"]},  # attempted collision
        ])
        self.assertEqual(plan["out"], "x=2, y=1\nFalse 18 36")

    def test_saved_functions_react_to_the_current_enemy(self):
        library = """\
def respond():
    if enemy.attack_direction == "up":
        dodge("back")
    else:
        dodge("left")
    try:
        value = int("x")
    except ValueError:
        value = False
    counterattack(value)
"""
        for direction, dodge in (("up", "back"), ("side", "left")):
            plan = self.plan("respond()\nprint(enemy.weak, enemy.resist)", library,
                             {"direction": direction, "weak": "bool", "resist": "int"})
            self.assertEqual(plan, {
                "actions": [{"op": "dodge", "args": [dodge]},
                            {"op": "counterattack", "args": ["bool"]}],
                "out": "bool int",
            })

    def test_attack_uses_python_expression_type(self):
        plan = self.plan("for v in [True, 1 + 1, 'łuk', 4 / 2]:\n    attack(v)")
        self.assertEqual(plan["actions"], [
            {"op": "attack", "args": [dtype]} for dtype in ("bool", "int", "str", "float")
        ])

    def test_vault_keeps_the_type_and_value_of_a_converted_key(self):
        plan = self.plan('key = "07"\nopen_chest(key)\nopen_chest(int(key))\nprint(player.herbs)')
        self.assertEqual(plan, {
            "actions": [{"op": "open_chest", "args": ["str", "07"]},
                        {"op": "open_chest", "args": ["int", "7"]}],
            "out": "2",
        })

    def test_exploration_commands(self):
        no_args = ["rest", "enter", "talk", "use_potion", "open_chest",
                   "collect", "recover", "flee", "defend"]
        by_id = {"buy": "mail", "craft": "potion", "equip": "robe", "learn": "insight"}
        lines = [f"{op}()" for op in no_args] + [f"{op}('{arg}')" for op, arg in by_id.items()]
        plan = self.plan("\n".join(lines))
        self.assertEqual(plan["actions"], [{"op": op, "args": []} for op in no_args] +
                         [{"op": op, "args": [arg]} for op, arg in by_id.items()])

    def test_errors_cancel_all_actions_and_keep_learner_line_numbers(self):
        for code, library, location in [
            ("if True\n    defend()", "", "Program, wiersz 1 · SyntaxError"),
            ("rest()\nunknown()", "", "Program, wiersz 2 · NameError"),
            ("rest()\nf()", "def f():\n    return 1/0", "Biblioteka, wiersz 2 · ZeroDivisionError"),
            ("attack(1)", "rest()\nif False", "Biblioteka, wiersz 2 · SyntaxError"),
            ("rest()\nraise SystemExit", "", "Program, wiersz 2 · SystemExit"),
        ]:
            with self.subTest(code=code):
                plan = self.plan(code, library)
                self.assertEqual(plan["actions"], [])
                self.assertIn(location, plan["error"])

    def test_invalid_args_and_overflow_do_not_commit_partial_steps(self):
        for line in ['move("north", True)', 'move("up")', 'dodge("west")',
                     'attack([1])', 'learn(1)', 'equip("")', 'for _ in range(40): defend()']:
            with self.subTest(line=line):
                plan = self.plan("talk()\n" + line)
                self.assertEqual(plan["actions"], [])
                self.assertIn("wiersz 2", plan["error"])

    def test_long_logs_cannot_break_the_json_envelope(self):
        plan = self.plan('print("🔥" * 10000)\nfor _ in range(40): equip("a" * 40)')
        self.assertEqual(len(plan["actions"]), 40)
        self.assertTrue(plan["out"].startswith("🔥"))
        self.assertIn("ValueError", self.plan('print("🔥" * 1000)\nraise ValueError("🔥"*500)')["error"])
        oversized = self.plan('for _ in range(40): open_chest("🔥"*20)')
        self.assertIn("error", oversized)
        self.assertEqual(oversized["actions"], [])


if __name__ == "__main__":
    unittest.main()
