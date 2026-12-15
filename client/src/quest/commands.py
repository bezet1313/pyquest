"""Plan one command sequence inside PyQuest's disposable Pyodide worker.

Only the game applies these actions. In particular, changing an attribute of
player or enemy inside a script cannot change the saved stats of either.
"""
import io
import json
import re
from contextlib import redirect_stderr, redirect_stdout
from types import SimpleNamespace


_STEPS = {"north": (0, -1), "south": (0, 1), "east": (1, 0), "west": (-1, 0)}
_MAX_ACTIONS = 40
_LIBRARY = "Biblioteka"
_CODE = "Program"


class _Log(io.TextIOBase):
    def __init__(self):
        self.text = ""

    def writable(self):
        return True

    def write(self, text):
        if not isinstance(text, str):
            raise TypeError("write() wymaga napisu")
        self.text += text[:1024 - len(self.text)]
        return len(text)


def _commands(data, actions):
    grid = data["grid"]
    player = SimpleNamespace(**data["hero"])
    player.x, player.y = data["x"], data["y"]
    player.max_hp = data["maxHp"]
    enemy = None
    if data["enemy"]:
        enemy = SimpleNamespace(**data["enemy"])
        enemy.attack_direction = enemy.direction

    def emit(op, *args):
        if len(actions) >= _MAX_ACTIONS:
            raise ValueError("W jednym programie możesz zaplanować do 40 akcji.")
        actions.append({"op": op, "args": list(args)})

    def path_clear(direction):
        if type(direction) is not str or direction not in _STEPS:
            raise ValueError('Wybierz kierunek "north", "south", "east" lub "west".')
        dx, dy = _STEPS[direction]
        x, y = player.x + dx, player.y + dy
        return 0 <= y < len(grid) and 0 <= x < len(grid[y]) and grid[y][x] != "#"

    def move(direction, steps=1):
        if type(steps) is not int or not 1 <= steps <= _MAX_ACTIONS:
            raise ValueError("Podaj liczbę całkowitą od 1 do 40 jako liczbę kroków.")
        for _ in range(steps):
            clear = path_clear(direction)
            # Include the attempted step so the game can explain the collision.
            emit("move", direction)
            if not clear:
                break
            dx, dy = _STEPS[direction]
            player.x += dx
            player.y += dy

    def dodge(direction):
        if type(direction) is not str or direction not in ("back", "left"):
            raise ValueError('Wybierz unik "back" lub "left".')
        emit("dodge", direction)

    def strike(op, value):
        # In Python bool is a subclass of int. Use the actual runtime type.
        if type(value) not in (int, float, str, bool):
            raise TypeError("Atak wymaga wartości typu int, float, str lub bool.")
        emit(op, type(value).__name__)

    def open_chest(value=None):
        if value is None:
            emit("open_chest")
        else:
            emit("open_chest", type(value).__name__, str(value)[:20])

    def by_id(op, identifier):
        if type(identifier) is not str or not re.fullmatch(r"[A-Za-z0-9_-]{1,40}", identifier):
            raise ValueError(f'Podaj identyfikator w cudzysłowie, np. {op}("nazwa").')
        emit(op, identifier)

    return {
        "__name__": "__main__",
        "player": player,
        "enemy": enemy,
        "move": move,
        "path_clear": path_clear,
        "scan": lambda: print(f"x={player.x}, y={player.y}"),
        "rest": lambda: emit("rest"),
        "enter": lambda: emit("enter"),
        "talk": lambda: emit("talk"),
        "buy": lambda id: by_id("buy", id),
        "craft": lambda id: by_id("craft", id),
        "equip": lambda id: by_id("equip", id),
        "learn": lambda id: by_id("learn", id),
        "use_potion": lambda: emit("use_potion"),
        "open_chest": open_chest,
        "collect": lambda: emit("collect"),
        "recover": lambda: emit("recover"),
        "flee": lambda: emit("flee"),
        "defend": lambda: emit("defend"),
        "attack": lambda value: strike("attack", value),
        "dodge": dodge,
        "counterattack": lambda value: strike("counterattack", value),
    }


def _diagnose(exc):
    location = ""
    trace = exc.__traceback__
    while trace:
        name = trace.tb_frame.f_code.co_filename
        if name in (_LIBRARY, _CODE):
            location = f"{name}, wiersz {trace.tb_lineno} · "
        trace = trace.tb_next
    if isinstance(exc, SyntaxError) and exc.filename in (_LIBRARY, _CODE):
        location = f"{exc.filename}, wiersz {exc.lineno} · "

    if isinstance(exc, IndentationError):
        hint = "Sprawdź wcięcia. Użyj czterech spacji wewnątrz bloku."
    elif isinstance(exc, SyntaxError):
        hint = "Sprawdź składnię, dwukropki i nawiasy."
    elif isinstance(exc, NameError):
        hint = "Sprawdź nazwę zmiennej lub funkcji i cudzysłowy wokół tekstu."
    elif isinstance(exc, ZeroDivisionError):
        hint = "Nie można dzielić przez zero."
    elif isinstance(exc, AttributeError):
        hint = "Sprawdź nazwę pola. Poza walką enemy ma wartość None."
    else:
        hint = "Sprawdź kod."
    try:
        detail = exc.msg if isinstance(exc, SyntaxError) else str(exc)
    except BaseException:
        detail = ""
    return f"{location}{type(exc).__name__} · {hint} {detail}".strip()[:300]


def _run(payload):
    data = json.loads(payload)
    result = {"actions": [], "out": ""}
    scope = _commands(data, result["actions"])
    log = _Log()
    with redirect_stdout(log), redirect_stderr(log):
        try:
            for filename, code in ((_LIBRARY, data.get("library", "")), (_CODE, data["code"])):
                exec(compile(code, filename, "exec", dont_inherit=True), scope)
        except BaseException as exc:
            result["actions"] = []
            result["error"] = _diagnose(exc)

    # evaluate.py caps stdout at 4096 characters including JSON escaping.
    # Preserve all actions and the diagnosis even when print() fills the log.
    text = log.text.rstrip("\n")
    result["out"] = text
    encoded = json.dumps(result, separators=(",", ":"))
    while len(encoded) >= 4096 and text:
        text = text[:len(text) // 2]
        result["out"] = text + "…"
        encoded = json.dumps(result, separators=(",", ":"))
    if len(encoded) >= 4096:
        encoded = json.dumps({
            "actions": [], "out": "",
            "error": "Za dużo danych. Skróć argumenty komend lub podziel program.",
        })
    print(encoded)
