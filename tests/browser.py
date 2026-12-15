"""After npm run build, run with python tests/browser.py (requires Playwright + Chromium)."""

import json
import os
import re
import socket
import subprocess
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import Page, Route, expect, sync_playwright

# Each run boots a fresh interpreter (60 seconds) before the 3-second execution limit.
PYTHON_TIMEOUT = 65_000


@contextmanager
def local_server():
    bundle = Path(__file__).resolve().parents[1] / "dist" / "index.cjs"
    if not bundle.is_file():
        raise FileNotFoundError("Run npm run build before the browser tests.")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = f"http://127.0.0.1:{port}"
    with tempfile.TemporaryDirectory() as workdir:
        env = dict(os.environ, NODE_ENV="production", PORT=str(port),
                   PYQUEST_DB_PATH=str(Path(workdir) / "smoke.db"))
        with subprocess.Popen(["node", str(bundle)], cwd=workdir, env=env) as server:
            try:
                deadline = time.monotonic() + 15
                while server.poll() is None and time.monotonic() < deadline:
                    try:
                        with urlopen(url, timeout=1):
                            break
                    except OSError:
                        time.sleep(0.1)
                else:
                    raise RuntimeError("The test server did not start.")
                yield url
            finally:
                server.terminate()


def answer_first_lesson(page: Page, code: str):
    field = page.get_by_test_id
    field("option-b").click()  # Option ID remains stable when displayed letters change.
    field("button-continue-question").click()
    field("input-fill").fill("print")
    field("button-check").click()
    field("button-continue-question").click()
    if code.startswith("imie"):
        field("input-code").fill("print('Ola')")
        field("button-run-code").click()
        expect(field("python-stdout")).to_have_text("Ola", timeout=PYTHON_TIMEOUT)
        expect(field("button-continue-question")).not_to_be_visible()
    field("input-code").fill(code)
    field("button-check-code").click()
    field("button-continue-question").click(timeout=PYTHON_TIMEOUT)


def practice_lab(page: Page, url: str):
    field = page.get_by_test_id
    page.goto(f"{url}/#/")
    field("button-lab").click()
    expect(page).to_have_url(f"{url}/#/lab")
    editor = field("input-code")
    run = field("button-run-code")
    console = field("python-console")

    page.locator("summary", has_text="Dane do input()").click()
    field("python-stdin").fill("Łucja\n7")
    editor.fill("imie = input()\nprint(imie, int(input()) + 1)")
    run.click()
    expect(field("python-stdout")).to_have_text("Łucja 8", timeout=PYTHON_TIMEOUT)

    editor.fill("x = 1\nif x")
    run.click()
    expect(field("python-error")).to_contain_text("SyntaxError · wiersz 2", timeout=PYTHON_TIMEOUT)

    # Stop an actively running loop, then let the same program hit the time limit.
    editor.fill("while True:\n    pass")
    run.click()
    expect(console).to_contain_text("Program działa…", timeout=PYTHON_TIMEOUT)
    field("button-stop-code").click()
    expect(console).to_contain_text("Wykonanie zatrzymane")
    run.click()
    expect(console).to_contain_text("Program działa…", timeout=PYTHON_TIMEOUT)
    expect(console).to_contain_text("Przekroczono limit 3 sekund", timeout=7_000)
    editor.fill("print(6 * 7)")
    run.click()
    expect(field("python-stdout")).to_have_text("42", timeout=PYTHON_TIMEOUT)

    page.goto(f"{url}/#/lab/def-functions")
    expect(editor).to_have_value(re.compile(r"^def ulecz\("))
    draft = "def ulecz(hp, moc, limit):\n    return hp"
    editor.fill(draft)
    field("button-check-code").click()
    expect(field("python-score")).to_have_text("Zaliczone testy · 1/5", timeout=PYTHON_TIMEOUT)
    expect(field("mission-done")).not_to_be_visible()
    page.reload()
    expect(editor).to_have_value(draft)
    expect(field("mission-done")).not_to_be_visible()

    solution = "def ulecz(hp, moc, limit):\n    return min(hp + moc, limit)"
    editor.fill(solution)
    field("button-check-code").click()
    expect(field("python-score")).to_have_text("Zaliczone testy · 5/5", timeout=PYTHON_TIMEOUT)
    expect(field("mission-done")).to_be_visible()
    page.reload()
    expect(editor).to_have_value(solution)
    expect(field("mission-done")).to_be_visible()


def smoke(page: Page, url: str):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**/*", lambda route: route.abort())  # Skip remote fonts.
    field = page.get_by_test_id
    page.goto(url)
    field("input-name").fill("PyQuest QA")
    field("button-start").click()
    expect(field("card-chapter-basics")).to_be_visible()
    player_id = page.evaluate("localStorage.getItem('pyquest_player_id')")
    assert player_id
    profile_url = f"{url}/api/players/{player_id}"

    # A transient profile error must not discard the saved identity.
    page.route(profile_url, lambda route: route.fulfill(status=500), times=1)
    page.reload()
    expect(field("button-retry-player")).to_be_visible()
    assert page.evaluate("localStorage.getItem('pyquest_player_id')") == player_id
    field("button-retry-player").click()
    field("card-chapter-basics").click()
    expect(field("card-lesson-variables")).to_be_disabled()
    field("card-lesson-hello-world").click()
    field("button-edit-example").click()
    assert not page.evaluate("performance.getEntriesByType('resource').some(r => r.name.endsWith('.wasm'))")
    # A missing interpreter asset must leave the example editable and allow retry.
    page.route("**/*.wasm", lambda route: route.fulfill(status=503), times=1)
    field("button-run-code").click()
    expect(field("python-console")).to_contain_text("Nie udało się uruchomić Pythona", timeout=PYTHON_TIMEOUT)
    field("input-example").fill("print(2 + 5)")
    field("input-example").press("Control+Enter")
    expect(field("python-stdout")).to_have_text("7", timeout=PYTHON_TIMEOUT)
    field("button-start-questions").click()
    answer_first_lesson(page, "# print(")
    expect(page.locator(".fail-card")).to_be_visible()
    player = page.request.get(profile_url).json()
    assert player["totalXp"] == 0 and not json.loads(player["completedLessons"])

    # Simulate a lost acknowledgement after a real commit. Retrying must reuse
    # the complete original attempt, including its idempotency key.
    submissions = []

    def lose_first_receipt(route: Route):
        submissions.append(route.request.post_data_json)
        if len(submissions) == 1:
            assert route.fetch().ok
            route.abort()
        else:
            route.continue_()

    page.route(f"{url}/api/progress", lose_first_receipt)
    field("button-retry").click()
    answer_first_lesson(page, "imie = 'Ala'\nprint(imie)")
    expect(field("button-retry-save")).to_be_visible()
    expect(page.locator(".complete-card")).to_have_count(0)
    field("button-retry-save").click()
    expect(page.locator(".complete-card")).to_contain_text(re.compile(r"\+56\s*XP"))
    assert len(submissions) == 2 and submissions[0] == submissions[1]
    assert submissions[0]["attemptId"]
    assert submissions[0]["answers"][-1] == {"stdout": "Ala\n", "failed": False}
    assert "imie" not in json.dumps(submissions[0])
    player = page.request.get(profile_url).json()
    assert player["totalXp"] == 56 and player["dailyCount"] == 1
    assert json.loads(player["completedLessons"]) == ["hello-world"]
    field("button-next").click()
    expect(page).to_have_url(f"{url}/#/lesson/variables")
    expect(field("button-start-questions")).to_be_visible()
    expect(page.locator(".complete-card")).to_have_count(0)

    practice_lab(page, url)
    after_lab = page.request.get(profile_url).json()
    assert after_lab["totalXp"] == player["totalXp"]
    assert after_lab["dailyCount"] == player["dailyCount"]
    assert after_lab["completedLessons"] == player["completedLessons"]
    assert len(submissions) == 2
    assert not errors, errors


def offline_smoke(page: Page, bundle: Path):
    requests, errors = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: requests.append(r.url[:100]) if r.url.startswith("http") else None)
    field = page.get_by_test_id
    page.goto(bundle.as_uri())
    field("input-name").fill("Offline")
    field("button-start").click()
    field("button-lab").click()
    field("select-mission").select_option("hello-world")
    field("input-code").fill("print('Sezamie!')\nprint(7 + 5)")
    field("button-check-code").click()
    expect(field("mission-done")).to_be_visible(timeout=PYTHON_TIMEOUT)
    page.reload()
    expect(field("mission-done")).to_be_visible()
    assert not requests, requests
    assert not errors, errors


if __name__ == "__main__":
    with local_server() as base_url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            smoke(browser.new_page(viewport={"width": 390, "height": 844}), base_url)
            bundle = Path(__file__).resolve().parents[1] / "dist" / "PyQuest_1.3_beta_offline.html"
            if bundle.exists():
                offline_smoke(browser.new_page(offline=True, viewport={"width": 320, "height": 700}), bundle)
        finally:
            browser.close()
    print("PyQuest browser smoke tests passed.")
