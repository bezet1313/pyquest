"""Run after npm run build:static, with Playwright WebKit and Node installed."""

import json
import os
import subprocess
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

from mobile import static_build

PYTHON_TIMEOUT = 65_000  # 60 s interpreter startup, 3 s program, plus UI updates.


def load_bosses():
    """Use course fixtures as keyboard input, never as a substitute for the interpreter."""
    script = """
        import { bosses } from './client/src/data/bosses.ts';
        console.log(JSON.stringify(bosses.map(({ id, phases }) => ({
            id, solutions: phases.map(phase => phase.exampleSolution),
        }))));
    """
    raw = subprocess.check_output(
        ["node", "--import", "tsx", "--input-type=module", "-e", script],
        cwd=Path(__file__).resolve().parents[1], encoding="utf-8", timeout=30,
    )
    bosses = json.loads(raw)
    assert len(bosses) == 6 and all(len(b["solutions"]) == 2 for b in bosses)
    return bosses


def check_arena(browser, device, url):
    bosses = load_bosses()
    page = browser.new_page(**device)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: requests.append(r.url) if "/api/" in r.url else None)
    page.route("https://**/*", lambda route: route.abort())
    page.goto(url)
    field = page.get_by_test_id
    editor = field("input-code")
    submit = field("button-check-code")
    hp = field("arena-hp")
    phase = field("arena-phase")

    field("input-name").fill("Mobilna arena")
    field("button-start").tap()
    field("button-arena").tap()
    expect(field("boss-basics")).to_be_enabled()
    expect(field("boss-control-flow")).to_be_disabled()
    field("boss-basics").tap()
    expect(hp).to_contain_text("3/3")

    # Experimenting is free. Submitting the same valid but wrong code costs one heart.
    draft = 'imie = "Mrok"\nprint(imie)'
    editor.fill(draft)
    field("button-run-code").tap()
    expect(field("python-stdout")).to_have_text("Mrok", timeout=PYTHON_TIMEOUT)
    expect(hp).to_contain_text("3/3")
    submit.tap()
    expect(hp).to_contain_text("2/3", timeout=PYTHON_TIMEOUT)
    page.reload()
    expect(editor).to_have_value(draft)
    expect(hp).to_contain_text("2/3")

    submit.tap()
    expect(hp).to_contain_text("1/3", timeout=PYTHON_TIMEOUT)
    submit.tap()
    expect(field("arena-loss")).to_be_visible(timeout=PYTHON_TIMEOUT)
    field("retry-boss").tap()
    expect(hp).to_contain_text("3/3")
    expect(editor).to_have_value(draft)

    for i, boss in enumerate(bosses):
        if i:
            field("next-boss").tap()
            expect(hp).to_contain_text("4/4")
        expect(phase).to_contain_text("1/2")
        first, second = boss["solutions"]
        if i == 2:
            editor.fill("print('próba')")
            submit.tap()
            expect(hp).to_contain_text("3/4", timeout=PYTHON_TIMEOUT)
            field("skill-heal").tap()
            expect(hp).to_contain_text("4/4")
            expect(field("skill-heal")).to_be_disabled()
        if i == 4:
            field("skill-shield").tap()
            expect(field("skill-shield")).to_be_disabled()
            editor.fill("print('próba')")
            submit.tap()
            expect(field("python-score")).to_be_visible(timeout=PYTHON_TIMEOUT)
            expect(hp).to_contain_text("4/4")
            expect(field("skill-shield")).to_be_disabled()
        editor.fill(first)
        submit.tap()
        expect(phase).to_contain_text("2/2", timeout=PYTHON_TIMEOUT)
        if i == 0:
            # Reload partway through a fight. Phase two must keep its own draft.
            editor.fill("# Drugi rój")
            page.reload()
            expect(phase).to_contain_text("2/2")
            expect(editor).to_have_value("# Drugi rój")
        editor.fill(second)
        submit.tap()
        expect(field("arena-win")).to_be_visible(timeout=PYTHON_TIMEOUT)
        if i == 0:
            field("equip-heart").tap()
        print("Won", boss["id"], flush=True)

    # Six separate wins must survive a fresh navigation with this player's ID.
    page.reload()
    expect(field("arena-win")).to_be_visible()
    saved = page.evaluate("""
        () => JSON.parse(localStorage.getItem('pyquest_arena_v1_' + localStorage.pyquest_player_id))
    """)
    assert saved["won"] == [boss["id"] for boss in bosses], saved["won"]
    assert saved["equipped"] == "heart"
    field("arena-back").tap()
    expect(field("arena-level")).to_contain_text("7")
    field("arena-back").tap()
    expect(field("text-xp")).to_contain_text("0 XP")
    field("button-profile").tap()
    field("button-reset-progress").tap()
    field("button-confirm-reset").tap()
    expect(page.locator(".reset-banner")).to_be_visible()
    field("button-arena").tap()
    expect(field("arena-level")).to_contain_text("1")
    expect(field("boss-control-flow")).to_be_disabled()
    assert not errors, errors
    assert not requests, requests


if __name__ == "__main__":
    with sync_playwright() as pw, static_build() as url:
        browser = pw.webkit.launch(executable_path=os.getenv("WEBKIT_PATH"))
        try:
            check_arena(browser, pw.devices["iPhone 17 Pro"], url)
            print("WebKit", browser.version, "arena passed all 12 phases.")
        finally:
            browser.close()
