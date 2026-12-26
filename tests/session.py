"""Exercise gating and the exact clocks users see. Synthetic local profiles only."""

import os
import uuid
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

assert os.environ.get("GB_TEST_DB") == "disposable"
base = "http://localhost:" + str(int(os.getenv("GB_PORT", "3200")))
out = Path(os.environ.get("GB_SHOTS", "../scratch"))
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    ctx = browser.new_context(
        base_url=base,
        viewport={"width": 320, "height": 800},
        is_mobile=True,
        has_touch=True,
        timezone_id="UTC",
        reduced_motion="reduce",
    )
    p = ctx.new_page()
    p.set_default_timeout(10000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))

    def press(name, area=p):
        area.get_by_role("button", name=name, exact=True).first.click()

    def shot(name):
        p.screenshot(path=str(out / ("session-" + name + ".png")))
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        print("ok", name, flush=True)

    def home():
        press("Accueil")
        p.locator(".bit-calendar .opacity-100").wait_for()
        assert p.locator(".bit-stats .glass").evaluate_all(
            "els => els.every(el => el.scrollWidth <= el.clientWidth + 1)"
        )

    assert ctx.request.post(
        "/api/auth/signup",
        data={"email": uuid.uuid4().hex + "@example.invalid", "password": uuid.uuid4().hex},
    ).ok
    profile = ctx.request.post(
        "/api/profile",
        data=dict(name="Lou", age=22, weight=70, height=170, gender="male",
                  activityLevel="moderate", goal="maintain", avatar="titan"),
    )
    assert profile.ok
    p.goto("/")
    press("Activer mon robot")
    press("Progrès")
    press("Rang")
    press("Marquer comme fait")
    p.get_by_text("✓ Quête accomplie aujourd'hui", exact=True).wait_for()
    home()
    color = p.locator(".bit-day.ring-1")
    time = p.locator(".bit-stats .text-blue-400")
    kcal = p.locator(".bit-stats .text-red-400")
    expect(time).to_have_text("00:00")
    assert "bg-red" not in color.get_attribute("class") and "bg-amber" not in color.get_attribute("class")
    quest_kcal = int(kcal.inner_text())
    shot("quest")
    press("Sport")
    p.locator(".gb-search input").fill("danse")
    p.locator(".gb-entry").first.click()
    dlg = p.locator("dialog.gb-exercise")
    dlg.locator("#gb-count-minutes").fill("2,5")
    assert dlg.get_by_role("button", name="Enregistrer cet exercice", exact=False).count() == 0
    shot("gate")
    press("Démarrer une séance", dlg)
    submit = dlg.get_by_role("button", name="Enregistrer cet exercice", exact=False)
    submit.wait_for()
    assert dlg.locator("#gb-count-minutes").input_value() == "2,5"
    submit.click()
    p.get_by_text("Exercices enregistrés · 1", exact=True).wait_for()
    p.wait_for_timeout(2250)
    press("Pause")
    p.get_by_role("button", name="Reprendre", exact=True).wait_for()
    paused = p.locator(".gb-time strong").inner_text()
    assert paused != "00:00"
    p.locator(".gb-entry").first.click()
    assert dlg.get_by_role("button", name="Enregistrer cet exercice", exact=False).count() == 0
    expect(dlg.get_by_role("button", name="Reprendre", exact=True)).to_be_visible()
    press("Fermer", dlg)
    home()
    expect(time).to_have_text(paused)
    p.wait_for_timeout(1200)
    expect(time).to_have_text(paused)
    expect(kcal).to_have_text(str(quest_kcal + 14))
    shot("paused")
    press("Sport")
    press("Terminer")
    p.get_by_text("Séance enregistrée", exact=True).wait_for()
    home()
    expect(time).to_have_text(paused)
    expect(kcal).to_have_text(str(quest_kcal + 14))
    assert "bg-red-500" in color.get_attribute("class")
    shot("completed")
    press("RoboLab")
    press("Souvenirs")
    p.get_by_text("Exercices enregistrés · 1 · " + paused + " · ≈ 14 kcal").wait_for()
    home()
    press("Supprimer cet exercice")
    expect(time).to_have_text("00:00")
    expect(kcal).to_have_text(str(quest_kcal))
    expect(p.locator(".bit-day.ring-1.bg-red-500")).to_have_count(0)
    p.reload()
    p.locator(".bit-calendar .opacity-100").wait_for()
    expect(time).to_have_text("00:00")
    expect(kcal).to_have_text(str(quest_kcal))
    assert "bg-red" not in color.get_attribute("class")
    shot("reloaded")
    date = color.get_attribute("title")
    assert ctx.request.post(
        "/api/food-log",
        data=dict(profileId=profile.json()["profile"]["id"], foodName="Sample",
                  calories=15, mealType="lunch", logDate=date),
    ).ok
    p.reload()
    p.locator(".bit-day.ring-1.bg-green-500").wait_for()
    expect(time).to_have_text("00:00")
    expect(kcal).to_have_text(str(quest_kcal))
    shot("meal-and-quest")
    assert not errors, errors
    browser.close()
