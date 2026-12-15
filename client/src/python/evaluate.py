"""Run inside the disposable Pyodide worker. The worker enforces the time limit."""
import io
import json
import sys
from contextlib import redirect_stderr, redirect_stdout

_LIMIT = 4096
_FILENAME = "program.py"


class _Console(io.TextIOBase):
    def __init__(self):
        self.text = ""
        self.truncated = False

    def writable(self):
        return True

    def write(self, text):
        if not isinstance(text, str):
            raise TypeError("write() wymaga napisu")
        available = _LIMIT - len(self.text)
        self.text += text[:available]
        if len(text) > available:
            self.truncated = True
        return len(text)


def _error(exc):
    name = type(exc).__name__
    if isinstance(exc, EOFError):
        message = "Brakuje danych dla input(). Dodaj kolejny wiersz danych wejściowych."
    elif isinstance(exc, SyntaxError):
        message = exc.msg
    else:
        try:
            message = str(exc) or name
        except BaseException:
            message = name
    result = {"name": name, "message": message[:512]}

    # Prefer the deepest frame in the submitted code, omitting harness frames.
    frame = exc.__traceback__
    while frame:
        if frame.tb_frame.f_code.co_filename == _FILENAME:
            result["line"] = frame.tb_lineno
        frame = frame.tb_next
    if isinstance(exc, SyntaxError) and exc.filename == _FILENAME and exc.lineno:
        result["line"] = exc.lineno
    return result


def _evaluate(request):
    result = {"stdout": "", "stderr": "", "checks": [], "truncated": False}
    try:
        program = compile(request["code"], _FILENAME, "exec", dont_inherit=True)
    except BaseException as exc:
        result["error"] = _error(exc)
        return result

    # A plain run has no checks. In test mode every case starts from the same
    # program and input, so an earlier case cannot consume the next one's state.
    for index, check in enumerate(request.get("checks") or [None]):
        expression = check.get("expression") if check else None
        stdout, stderr = _Console(), _Console()
        scope = {"__name__": "__main__", "__file__": _FILENAME}
        previous_stdin = sys.stdin
        try:
            sys.stdin = io.StringIO(request.get("stdin", ""), newline=None)
            with redirect_stdout(stdout), redirect_stderr(stderr):
                exec(program, scope)
                if check:
                    if expression:
                        try:
                            actual = repr(eval(expression, scope))
                        except BaseException as exc:
                            error = _error(exc)
                            where = f' (wiersz {error["line"]})' if "line" in error else ""
                            result["checks"].append({
                                "passed": False, "actual": "",
                                "error": f'{error["name"]}{where}: {error["message"]}',
                            })
                            continue
                    else:
                        actual = stdout.text.removesuffix("\n")
                    clipped = len(actual) > _LIMIT or stdout.truncated or stderr.truncated
                    result["truncated"] |= clipped
                    result["checks"].append({
                        "passed": not clipped and actual == check["expected"],
                        "actual": actual[:_LIMIT],
                    })
        except BaseException as exc:
            result["error"] = _error(exc)
            break
        finally:
            sys.stdin = previous_stdin
            result["truncated"] |= stdout.truncated or stderr.truncated
            if index == 0:
                result.update(stdout=stdout.text, stderr=stderr.text)
    return result


# runPython returns the last expression. No source interpolation into this script.
json.dumps(_evaluate(json.loads(request_json)))
