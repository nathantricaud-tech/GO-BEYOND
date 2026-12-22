"""Monthly launch and cross-device read state on a disposable loopback installation."""

import os, uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path
from playwright.sync_api import sync_playwright

assert os.environ.get("GB_TEST_DB") == "disposable"
base = "http://localhost:" + str(int(os.getenv("GB_PORT", "3200")))
out = Path(os.environ.get("GB_SHOTS", "../scratch"))
out.mkdir(exist_ok=True, parents=True)
now = datetime.now(timezone.utc)
first = now.replace(day=1, hour=8, minute=0, second=0)
previous = (first - timedelta(days=1)).date()
errors = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    for lang, width in (("fr", 360), ("en", 320)):
        ctx = b.new_context(
            base_url=base,
            viewport={"width": width, "height": 800},
            is_mobile=True,
            has_touch=True,
            timezone_id="UTC",
        )
        if lang == "fr":
            ctx.grant_permissions(["notifications"], origin=base)
        p = ctx.new_page()
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.set_default_timeout(10000)

        def api(path, **body):
            r = ctx.request.post("/api/" + path, data=body)
            assert r.ok, (path, r.status)
            return r.json()

        api(
            "auth/signup",
            email=uuid.uuid4().hex + "@example.invalid",
            password=uuid.uuid4().hex,
        )
        uid = api(
            "profile",
            name="Lou",
            age=22,
            weight=70,
            height=170,
            gender="male",
            activityLevel="moderate",
            goal="maintain",
            avatar="sylve",
        )["profile"]["id"]

        def connected(op, **args):
            return api(
                "connected", profileId=uid, op=op, requestId=str(uuid.uuid4()), **args
            )

        snap = connected("sync")
        connected(
            "save",
            version=snap["version"],
            robot="Nova" if lang == "fr" else "Gaia",
            gear={"head": "cap"},
            name="Pixel",
            motion="on",
        )
        p.add_init_script("localStorage.setItem('gb_lang','" + lang + "')")
        p.clock.set_fixed_time(first)

        def response(op):
            return (
                lambda r: r.url.endswith("/api/connected")
                and r.request.post_data_json["op"] == op
            )

        if lang == "fr":
            with p.expect_response(response("monthly")) as res:
                p.goto("/")
            assert res.value.json() is None
            assert p.locator("dialog.gb-monthly").count() == 0
            heading = p.get_by_role("heading", name="Alertes Wrapped", exact=True)
            heading.wait_for()
            opts = heading.locator("../..")
            p.evaluate("navigator.serviceWorker.ready")
            assert p.evaluate("Notification.permission") == "granted"
            opts.get_by_role("button", name="Activer", exact=True).click()
            opts.get_by_role("button", name="Désactiver", exact=True).wait_for()
        api(
            "workout-log",
            profileId=uid,
            category="strength",
            exerciseName="Pompes",
            caloriesBurned=12,
            duration=3,
            logDate=str(previous),
        )
        if lang == "en":
            p.clock.set_fixed_time(first + timedelta(days=2))
        with p.expect_response(response("wrappedOpened")) as ack:
            p.goto("/")
        assert ack.value.ok
        dlg = p.locator("dialog.gb-monthly")
        dlg.locator(".gb-metrics").first.wait_for()
        assert "Wrapped" in dlg.locator("[role=status]").inner_text()
        assert str(previous.year) in dlg.locator("h2").inner_text()
        assert "12 kcal" in dlg.inner_text()
        assert ("Pompes" if lang == "fr" else "Push-Ups") in dlg.inner_text()
        assert dlg.evaluate("d=>d.scrollWidth<=d.clientWidth+1")
        assert not dlg.locator("input:checked").count()
        p.wait_for_timeout(750)
        p.screenshot(path=str(out / ("monthly-" + lang + ".png")))
        if lang == "fr":
            p.wait_for_function(
                "async ()=>(await (await navigator.serviceWorker.ready).getNotifications()).length===1"
            )
            note = p.evaluate(
                """async ()=>{const [n]=await(await navigator.serviceWorker.ready).getNotifications();return [n.title,n.tag,n.body]}"""
            )
            assert (
                note[0] == "GO BEYOND" and note[1] == "gb-wrapped-" + str(previous)[:7]
            )
            assert "Wrapped" in note[2] and "kcal" not in note[2]
            print("Opt-in system notification seen in the service worker", flush=True)
            dlg.locator(".gb-export summary").first.click()
            with p.expect_download() as download:
                dlg.get_by_role(
                    "button", name="Exporter en PNG", exact=True
                ).first.click()
            download.value.save_as(str(out / "card.png"))
            video = dlg.get_by_role(
                "button", name="Exporter la vidéo · WebM", exact=True
            )
            if video.count():
                with p.expect_download(timeout=20000) as clip:
                    video.first.click()
                clip.value.save_as(str(out / "clip.webm"))
            dlg.get_by_role(
                "button", name="Garder dans la galerie", exact=True
            ).first.click()
            dlg.get_by_text("Enregistré", exact=True).first.wait_for()
            dlg.locator(".gb-close").click()
            opts.get_by_role("button", name="Désactiver", exact=True).click()
            opts.get_by_role("button", name="Activer", exact=True).wait_for()
        else:
            p.keyboard.press("Escape")
        dlg.wait_for(state="detached")
        second = b.new_context(
            base_url=base,
            storage_state={"cookies": ctx.cookies(), "origins": []},
            timezone_id="UTC",
        )
        for page in [p, second.new_page()]:
            with page.expect_response(response("monthly")) as res:
                page.goto("/")
            assert res.value.json() is None
            assert not page.locator("dialog.gb-monthly").count()
        stored = connected("memories")
        if lang == "fr":
            assert (
                len(stored) == 1
                and stored[0]["kind"] == "wrapped"
                and stored[0]["card"]["lines"] == []
            )
        else:
            assert stored == []
        print(
            lang,
            width,
            "automatic launch, close, reload, second device and private stats OK",
            flush=True,
        )
        second.close()
        ctx.close()
    assert not errors, errors
    b.close()
