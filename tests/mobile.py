"""Run after npm run build:static. This tests browser storage without Express."""
import os
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright


@contextmanager
def static_build():
    directory = Path(__file__).resolve().parents[1] / "dist" / "static"
    if not (directory / "index.html").is_file():
        raise FileNotFoundError("Run npm run build:static first.")
    handler = partial(SimpleHTTPRequestHandler, directory=str(directory))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}/"
        finally:
            server.shutdown()
            thread.join()


def check_mobile(browser, device, url):
    preview = browser.new_page(**device, java_script_enabled=False)
    preview.goto(url)
    expect(preview.locator("main")).to_contain_text("Safari")
    preview.close()

    page = browser.new_page(**device)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: requests.append(r.url) if "/api/" in r.url else None)
    page.route("https://**/*", lambda route: route.abort())
    page.goto(url)
    field = page.get_by_test_id
    field("input-name").fill("Mobilny")
    field("button-start").tap()
    field("button-lab").tap()
    field("input-code").fill("print(4 + 5)")
    field("button-run-code").tap()
    expect(field("python-stdout")).to_have_text("9", timeout=65_000)
    field("select-mission").select_option("def-functions")
    solution = "def ulecz(hp, moc, limit):\n    return min(hp + moc, limit)"
    field("input-code").fill(solution)
    field("button-check-code").tap()
    expect(field("python-score")).to_contain_text("5/5", timeout=65_000)
    page.reload()
    expect(field("mission-done")).to_be_visible()
    expect(field("input-code")).to_have_value(solution)
    assert not errors, errors
    assert not requests, requests


if __name__ == "__main__":
    with sync_playwright() as pw, static_build() as url:
        browser = pw.webkit.launch(executable_path=os.getenv("WEBKIT_PATH"))
        try:
            check_mobile(browser, pw.devices["iPhone 17 Pro"], url)
            print("WebKit", browser.version, "mobile static build passed.")
        finally:
            browser.close()
