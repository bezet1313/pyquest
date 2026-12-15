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
    field("input-code").fill(code)
    field("button-check-code").click()
    field("button-continue-question").click()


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
    answer_first_lesson(page, "print ('Ala')")
    expect(field("button-retry-save")).to_be_visible()
    expect(page.locator(".complete-card")).to_have_count(0)
    field("button-retry-save").click()
    expect(page.locator(".complete-card")).to_contain_text(re.compile(r"\+56\s*XP"))
    assert len(submissions) == 2 and submissions[0] == submissions[1]
    assert submissions[0]["attemptId"]
    player = page.request.get(profile_url).json()
    assert player["totalXp"] == 56 and player["dailyCount"] == 1
    assert json.loads(player["completedLessons"]) == ["hello-world"]
    field("button-next").click()
    expect(page).to_have_url(f"{url}/#/lesson/variables")
    expect(field("button-start-questions")).to_be_visible()
    expect(page.locator(".complete-card")).to_have_count(0)
    assert not errors, errors


if __name__ == "__main__":
    with local_server() as base_url, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
        try:
            smoke(browser.new_page(viewport={"width": 390, "height": 844}), base_url)
        finally:
            browser.close()
    print("PyQuest browser smoke tests passed.")
