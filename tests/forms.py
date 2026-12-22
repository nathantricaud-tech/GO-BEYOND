"""Open all 49 exercise forms in both languages on the narrowest mobile viewport."""

import os
import uuid
from playwright.sync_api import sync_playwright

assert os.environ.get("GB_TEST_DB") == "disposable"
base = "http://localhost:" + str(int(os.getenv("GB_PORT", "3200")))
timed = {"b4", "l8", "co1", "co5", "h3", "h5", "f1", "f2", "f3"} | {
    f"ca{i}" for i in range(1, 9)
}
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium")
    )
    ctx = browser.new_context(
        base_url=base,
        viewport={"width": 320, "height": 680},
        is_mobile=True,
        has_touch=True,
        reduced_motion="reduce",
    )
    p = ctx.new_page()
    p.set_default_timeout(6000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    assert ctx.request.post(
        "/api/auth/signup",
        data=dict(
            email=uuid.uuid4().hex + "@example.invalid", password=uuid.uuid4().hex
        ),
    ).ok
    assert ctx.request.post(
        "/api/profile",
        data=dict(
            name="Fixture",
            age=23,
            weight=70,
            height=170,
            gender="male",
            activityLevel="moderate",
            goal="maintain",
            avatar="sylve",
        ),
    ).ok
    p.goto("/")
    p.get_by_role("button", name="Activer mon robot", exact=True).click()
    p.get_by_role("button", name="Sport", exact=True).click()
    dlg = p.locator("dialog.gb-exercise")
    for lang in ("fr", "en"):
        if lang == "en":
            p.locator("header button").first.click()
            p.get_by_role("button", name="Training", exact=True).wait_for()
        rows = p.locator(".gb-list .gb-entry")
        rows.first.wait_for()
        assert rows.count() == 49
        seen = set()
        for i in range(49):
            row = rows.nth(i)
            ex = row.locator("canvas").get_attribute("data-exercise")
            assert ex not in seen
            seen.add(ex)
            row.click()
            dlg.locator("canvas[data-exercise=" + ex + "]").wait_for()
            assert dlg.locator("h2").inner_text() == row.locator("b").inner_text()
            assert not dlg.locator(".gb-session, [data-pose]").count()
            assert dlg.locator("li").count() > 0
            assert dlg.locator("#gb-count-minutes").count() == int(ex in timed), ex
            assert dlg.locator("#gb-count-reps, #gb-count-sets").count() == (
                0 if ex in timed else 2
            ), ex
            assert (
                dlg.locator(".gb-counters").bounding_box()["y"]
                < dlg.locator(".gb-guide").bounding_box()["y"]
            )
            assert dlg.evaluate("d=>d.scrollWidth<=d.clientWidth+1"), (lang, ex)
            assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"), (
                lang,
                ex,
            )
            if i == 0:
                demo = dlg.locator("canvas")
                img = demo.evaluate("el=>el.toDataURL()")
                p.wait_for_timeout(300)
                assert img == demo.evaluate("el=>el.toDataURL()")
            p.keyboard.press("Escape")
            dlg.wait_for(state="detached")
        assert timed <= seen
        print(
            lang,
            len(seen),
            "forms at 320px,",
            len(timed),
            "timed activities",
            flush=True,
        )
    assert not errors, errors
    browser.close()
