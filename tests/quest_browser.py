"""Run after npm run build:static. Play the first region using real Python in WebKit."""
import os

from playwright.sync_api import expect, sync_playwright

from mobile import static_build

PYTHON_TIMEOUT = 65_000
VALUES = {"int": "7", "float": "2.5", "str": "'moc'", "bool": "True"}
COUNTER = """if enemy.attack_direction == 'up':
    dodge('back')
else:
    dodge('left')
counterattack({value})"""


def check_quest(browser, device, url):
    page = browser.new_page(**device)
    errors, requests = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda r: requests.append(r.url) if "/api/" in r.url else None)
    page.route("https://**/*", lambda route: route.abort())
    page.goto(url)
    field = page.get_by_test_id
    world = field("quest-map")
    battle = field("quest-battle")
    hp = field("quest-hp")
    log = field("quest-log")
    submit = field("quest-run")
    warning = field("quest-warning")
    insight = field("quest-cd-insight")

    def fit_screen():
        width, viewport = page.evaluate(
            "() => [document.documentElement.scrollWidth, window.innerWidth]"
        )
        assert width <= viewport + 1, (width, viewport)

    def run(code):
        field("quest-code").fill(code)
        submit.tap()
        expect(submit).to_have_attribute("aria-busy", "false", timeout=PYTHON_TIMEOUT)

    def position(zone, x, y):
        expect(world).to_have_attribute("data-zone", zone)
        expect(world).to_have_attribute("data-x", str(x))
        expect(world).to_have_attribute("data-y", str(y))

    def win_fight():
        weaknesses = set()
        for _ in range(12):
            if not battle.is_visible():
                break
            weak = battle.get_attribute("data-weak")
            weaknesses.add(weak)
            turn = battle.get_attribute("data-turn")
            run(COUNTER.format(value=VALUES[weak]))
            expect(warning).to_be_hidden()
            if battle.is_visible():
                expect(battle).not_to_have_attribute("data-turn", turn)
        expect(battle).to_be_hidden()
        return weaknesses

    field("input-name").fill("Wędrowiec")
    field("button-start").tap()
    field("button-quest").tap()
    position("valley", 8, 8)
    fit_screen()
    run("learn('insight')")
    run("equip('robe')")
    expect(log).to_contain_text("Płaszcz adepta")

    # A bad program must neither move the player nor take any HP.
    before = hp.inner_text()
    run("move('north', 5)\nif :")
    expect(log).to_contain_text("SyntaxError")
    position("valley", 8, 8)
    expect(hp).to_have_text(before)

    run("move('north', 5)")
    position("valley", 8, 3)
    run("enter()")
    position("keep", 8, 9)
    run("move('north', 4)")
    expect(battle).to_have_attribute("data-enemy", "golem")
    expect(battle).to_have_attribute("data-weak", "str")
    fit_screen()

    # Insight is optional. Reject its warning and verify no turn has passed.
    turn = battle.get_attribute("data-turn")
    before = hp.inner_text()
    resist = battle.get_attribute("data-resist")
    run(f"attack({VALUES[resist]})")
    expect(warning).to_be_visible()
    expect(field("quest-force")).to_be_enabled()
    fit_screen()
    field("quest-cancel").tap()
    expect(warning).to_be_hidden()
    expect(insight).to_contain_text("2")
    expect(battle).to_have_attribute("data-turn", turn)
    expect(hp).to_have_text(before)

    # Interpreter errors do not spend a turn or shorten the skill cooldown.
    run("if :")
    expect(log).to_contain_text("SyntaxError")
    expect(insight).to_contain_text("2")
    expect(battle).to_have_attribute("data-turn", turn)
    expect(hp).to_have_text(before)

    run(COUNTER.format(value="'moc'"))
    expect(battle).not_to_have_attribute("data-turn", turn)
    expect(insight).to_contain_text("1")
    current_turn = battle.get_attribute("data-turn")
    page.reload()
    expect(battle).to_have_attribute("data-enemy", "golem")
    expect(battle).to_have_attribute("data-turn", current_turn)
    expect(insight).to_contain_text("1")
    win_fight()
    position("keep", 8, 5)

    run("move('north', 3)")
    expect(battle).to_have_attribute("data-enemy", "guardian")
    weaknesses = win_fight()
    assert len(weaknesses) > 1, weaknesses
    expect(field("quest-complete")).to_be_hidden()
    expect(field("quest-portal")).to_be_visible()
    position("keep", 8, 2)
    run("enter()")
    expect(battle).to_have_attribute("data-enemy", "camchee")
    fit_screen()
    weaknesses = win_fight()
    assert weaknesses == {"str", "bool", "float"}, weaknesses
    expect(field("quest-complete")).to_be_visible()
    fit_screen()
    assert not errors, errors
    assert not requests, requests


if __name__ == "__main__":
    with sync_playwright() as pw, static_build() as url:
        browser = pw.webkit.launch(executable_path=os.getenv("WEBKIT_PATH", pw.webkit.executable_path))
        try:
            check_quest(browser, pw.devices["iPhone 17 Pro"], url)
            print("WebKit", browser.version, "PyQuest 2.0 first dungeon passed.")
        finally:
            browser.close()
