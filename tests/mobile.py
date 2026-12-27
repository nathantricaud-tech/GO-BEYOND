"""Playwright + Chromium. Run against a disposable local Go Beyond only."""

import os
import subprocess
import uuid
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

assert os.environ.get("GB_TEST_DB") == "disposable"
base = "http://localhost:" + str(int(os.getenv("GB_PORT", "3200")))
out = Path(os.environ.get("GB_SHOTS", "../scratch"))
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    c = b.new_context(
        viewport={"width": 360, "height": 800},
        is_mobile=True,
        has_touch=True,
        base_url=base,
    )
    p = c.new_page()
    p.set_default_timeout(6500)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on(
        "response",
        lambda r: print("HTTP", r.status, r.url) if r.status >= 400 else None,
    )

    def button(text):
        return p.get_by_role("button", name=text, exact=True)

    def press(text):
        button(text).first.click()

    def shot(name):
        p.wait_for_timeout(450)
        p.screenshot(path=str(out / (name + ".png")))
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
        assert p.evaluate(
            'Array.from(document.querySelectorAll("dialog[open]")).every(d=>d.scrollWidth<=d.clientWidth+1)'
        ), name
        print("ok", name, flush=True)

    p.goto("/")
    p.wait_for_selector("input")
    shot("welcome")
    email = uuid.uuid4().hex + "@example.invalid"
    assert c.request.post(
        "/api/auth/signup", data={"email": email, "password": uuid.uuid4().hex}
    ).ok
    r = c.request.post(
        "/api/profile",
        data=dict(
            name="Lou",
            age=22,
            weight=70,
            height=170,
            gender="male",
            activityLevel="moderate",
            goal="maintain",
            avatar="sylve",
        ),
    )
    assert r.ok
    account = r.json()["profile"]["id"]
    p.reload()
    p.wait_for_selector(".gb-tile")
    shot("choose")
    assert p.locator(".gb-tile[aria-pressed=true]").inner_text() == "Gaia"
    p.locator(".gb-tile").filter(has_text="Nova").click()
    p.locator("dialog input").fill("Orb")
    press("Activer mon robot")
    press("RoboLab")
    p.locator(".gb-page .gb-machine").wait_for()
    assert p.locator(".gb-page").evaluate(
        "el=>getComputedStyle(el).boxShadow==='none' && el.clientWidth===el.parentElement.clientWidth-32"
    )
    shot("studio")
    p.locator(".gb-tile").filter(has_text="Casquette").click()
    press("Enregistrer")
    p.get_by_text("✓ Enregistré").wait_for()
    assert p.locator(".gb-page .gb-tile").count() == 1
    assert not button("Ville").count()
    p.get_by_role("button", name=re.compile("À débloquer")).click()
    p.locator(".gb-tile").filter(has_text="Couronne").click()
    assert not p.locator(".gb-page .gb-foot .gb-action").count()
    assert "Déblocage" in p.locator(".gb-page .gb-fit").inner_text()
    shot("crown")
    p.get_by_role("button", name=re.compile("Essayage")).click()
    p.locator(".gb-tile").filter(has_text="Ailes").click()
    shot("wings")
    press("Équipe")
    p.get_by_text("Activer Beyond Crew", exact=True).wait_for()
    p.locator(".gb-page input").first.fill("Orbit")
    press("Activer Beyond Crew")
    press("+ Ajouter un ami")
    p.get_by_text("Mon code ami").wait_for()
    shot("crew")
    guest = b.new_context(base_url=base)
    guest_email = uuid.uuid4().hex + "@example.invalid"
    assert guest.request.post(
        "/api/auth/signup", data={"email": guest_email, "password": uuid.uuid4().hex}
    ).ok
    guest_id = guest.request.post(
        "/api/profile",
        data=dict(
            name="Kai",
            age=24,
            weight=70,
            height=170,
            gender="male",
            activityLevel="moderate",
            goal="maintain",
            avatar="titan",
        ),
    ).json()["profile"]["id"]

    def guest_crew(op, **data):
        res = guest.request.post(
            "/api/crew", data=dict(profileId=guest_id, op=op, **data)
        )
        assert res.ok, res.status
        return res.json()

    assert guest.request.post(
        "/api/connected", data=dict(profileId=guest_id, op="sync")
    ).ok
    code = guest_crew("enable", alias="Rivet")["code"]
    p.get_by_label("Code de ton ami", exact=True).fill(code)
    press("Envoyer une invitation")
    p.get_by_text("En attente", exact=True).wait_for()
    guest_crew("accept", other=account)

    press("Actualiser mes amis et groupes")
    p.locator("button.gb-peer").filter(has_text="Rivet").click()
    press("Message")
    p.get_by_label("Message privé", exact=True).fill("Salut Rivet")
    press("Envoyer")
    p.get_by_text("Salut Rivet",exact=True).wait_for()
    assert guest_crew("direct",other=account)["items"][0]["body"]=="Salut Rivet"
    guest_crew("sendDirect",other=account,body="On forme une équipe ?",nonce=str(uuid.uuid4()))
    p.get_by_text("On forme une équipe ?",exact=True).wait_for(timeout=12000)
    shot("direct")
    press("Retour")
    press("Retour")
    press("+ Nouveau groupe")
    p.get_by_label("Nom du groupe", exact=True).fill("Orbital")
    p.locator("label.gb-peer").filter(has_text="Rivet").click()
    shot("create")
    press("Créer un groupe · 1")
    p.locator(".gb-lounge").wait_for()
    group = guest_crew("network")["invitations"][0]["id"]
    guest_crew("acceptGroup",group=group)
    guest_crew("publish", group=group, kind="chat", body="Salut Orb")
    press("Actualiser mes amis et groupes")
    p.get_by_text("Salut Orb", exact=True).wait_for()
    assert p.locator(".gb-lounge canvas").count() == 2
    p.get_by_label("Message privé au groupe", exact=True).fill("Bonjour Rivet")
    press("Envoyer")
    p.get_by_text("Bonjour Rivet", exact=True).wait_for()
    assert guest_crew("room", group=group)["posts"][0]["body"] == "Bonjour Rivet"
    p.locator(".gb-lounge").scroll_into_view_if_needed()
    shot("lounge")
    press("Défis")
    press("+ Défi coopératif")
    button("Ajouter mon robot").wait_for()
    shot("challenge")
    press("Séances")
    press("+ Organiser une séance")
    from datetime import datetime, timedelta
    p.locator("input[type=datetime-local]").fill((datetime.now()+timedelta(days=2)).strftime("%Y-%m-%dT%H:%M"))
    p.locator(".gb-crew select").first.select_option("c1")
    press("Inviter le groupe")
    button("Rejoindre la séance").wait_for()
    assert guest_crew("room",group=group)["posts"][0]["kind"]=="plan"
    shot("plan")
    press("Accueil")
    shot("home")
    p.reload()
    p.locator(".gb-home-bot").wait_for()
    assert "Orb" in p.locator(".gb-home-bot").get_attribute("aria-label")
    assert not p.locator(".gb-banner").count()
    assert p.locator(".bit-calendar").bounding_box()["y"] < 340
    assert p.locator(".bit-calendar button").last.evaluate("""el=>{
      const r=el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
    }""")
    p.locator(".gb-home-bot").click()
    p.locator(".gb-home-bubble").wait_for()
    p.locator(".gb-home-bubble").click()
    press("Sport")
    press("Démarrer une séance")
    p.locator(".gb-gym").first.wait_for()
    p.locator(".gb-gym [data-pose=run]").wait_for()
    shot("training")
    p.locator(".gb-gym [data-pose=curl]").wait_for(timeout=9500)
    shot("curl")
    p.locator(".gb-gym [data-pose=breathe]").wait_for(timeout=9500)
    shot("breath")
    press("Réduire")
    assert not p.locator(".gb-gym").count()
    press("Agrandir")
    p.locator(".gb-gym").wait_for()
    press("Pause")
    p.locator(".gb-gym [data-pose=breathe]").wait_for()
    p.reload()
    press("Sport")
    press("Reprendre")
    p.locator(".gb-entry").first.wait_for()
    assert p.locator(".gb-entry").count() == 49
    p.locator(".gb-entry").first.click()
    dlg = p.locator("dialog.gb-exercise")
    dlg.locator("canvas[data-exercise=c1]").wait_for()
    assert not dlg.locator(".gb-session, [data-pose], #gb-count-minutes").count()
    assert (
        dlg.locator(".gb-counters").bounding_box()["y"]
        < dlg.locator(".gb-guide").bounding_box()["y"]
    )
    dlg.locator("#gb-count-sets").fill("2")
    dlg.locator("#gb-count-reps").fill("7")
    press("Ajouter une répétition")
    assert dlg.locator("#gb-count-reps").input_value() == "8"
    press("Arrêter la démonstration")
    p.wait_for_timeout(150)
    frame = dlg.locator("canvas").evaluate("c=>c.toDataURL()")
    p.wait_for_timeout(250)
    assert frame == dlg.locator("canvas").evaluate("c=>c.toDataURL()")
    press("Animer la démonstration")
    shot("exercise")
    p.wait_for_timeout(150)
    assert frame != dlg.locator("canvas").evaluate("c=>c.toDataURL()")
    p.get_by_text(re.compile("Enregistrer cet exercice")).click()
    p.get_by_text("Exercices enregistrés · 1", exact=True).wait_for()
    press("Terminer")
    p.get_by_text("Séance enregistrée", exact=True).wait_for()
    p.locator(".gb-gym [data-pose=joy]").wait_for()
    shot("sport")
    press("Partager cette séance")
    p.locator(".gb-share-session select").select_option(str(group))
    press("Partager au groupe")
    p.get_by_text("Séance partagée",exact=True).wait_for()
    assert any(msg["kind"]=="session" and msg["body"]=="" for msg in guest_crew("room",group=group)["posts"])
    p.locator(".gb-search input").fill("velo")
    p.locator(".gb-entry canvas[data-exercise=ca2]").wait_for()
    assert (
        p.locator(".gb-list .gb-entry")
        .first.locator("canvas")
        .get_attribute("data-exercise")
        == "ca2"
    )
    p.locator(".gb-entry").first.click()
    dlg.locator("#gb-count-minutes").wait_for()
    assert not dlg.locator("#gb-count-reps,#gb-count-sets").count()
    shot("cycling")
    press("Fermer")
    p.locator(".gb-search input").fill("danse")
    p.locator(".gb-entry").first.click()
    dlg.locator("#gb-count-minutes").fill("2,5")
    shot("dance")
    press("Fermer")
    p.get_by_text(re.compile("📋 Programmes")).click()
    p.locator(".gb-program button").first.click()
    p.locator(".gb-days button").nth(1).click()
    p.locator(".gb-entry").first.click()
    assert dlg.locator("#gb-count-sets").input_value() == "3"
    assert dlg.locator("#gb-count-reps").input_value() == "10"
    press("Fermer")
    shot("program")
    press("‹ Tous les programmes")
    p.locator(".gb-program").first.wait_for()
    press("Accueil")
    press("RoboLab")
    press("Souvenirs")
    button("Capturer mon robot").wait_for()
    assert not p.get_by_text(re.compile("Lancer le Wrapped|Mensuel|Annuel")).count()
    assert not p.locator(".gb-page select").count()
    assert not button("Wrapped").count()
    press("Capturer mon robot")
    p.locator(".gb-collection .gb-card").first.wait_for()
    shot("gallery")
    p.locator(".gb-page").get_by_role(
        "button", name="Envoyer à un ami", exact=True
    ).first.click()
    p.get_by_label("Choisir un ami").select_option(str(guest_id))
    p.locator(".gb-page").get_by_role(
        "button", name="Envoyer à un ami", exact=True
    ).first.click()
    p.get_by_text("Carte envoyée", exact=True).wait_for()
    assert guest_crew("network")["links"][0]["received"]["lines"] == []
    press("Équipe")
    p.locator("button.gb-peer").filter(has_text="Rivet").click()
    p.locator("summary").filter(has_text="Carte envoyée").click()
    press("Retirer ma carte")
    p.get_by_text("Carte envoyée", exact=True).wait_for(state="detached")
    assert guest_crew("network")["links"][0]["received"] is None
    guest.close()
    press("Souvenirs")
    press("Supprimer la capture")
    press("Annuler")
    assert p.locator(".gb-collection .gb-card").count()==1
    press("Progrès")
    press("Galerie")
    press("Supprimer la capture")
    press("Supprimer la capture")
    p.get_by_text("Capture supprimée", exact=True).wait_for()
    press("RoboLab")
    press("Souvenirs")
    button("Capturer mon robot").wait_for()
    p.get_by_text("Capture supprimée", exact=True).wait_for(state="detached")
    assert not p.locator(".gb-collection .gb-card").count()
    press("Capturer mon robot")
    press("Supprimer la capture")
    press("Supprimer la capture")
    p.get_by_text("Capture supprimée", exact=True).wait_for()
    shot("capture-removed")
    press("Accueil")
    p.locator("header button").first.click()
    press("RoboLab")
    for size in [320, 390, 768, 1280]:
        p.set_viewport_size({"width": size, "height": 800})
        shot("lab-en-" + str(size))
        assert p.evaluate(
            'Array.from(document.querySelectorAll(".gb-top .gb-tabs button")).every(b => b.scrollWidth<=b.clientWidth && b.clientHeight<50)'
        )
        assert (
            p.locator('link[rel="manifest"]').get_attribute("href")
            == "/manifest-en.json"
        )
    press("Edit robot")
    p.locator(".gb-page select").first.select_option("off")
    press("Save")
    p.wait_for_selector("html[data-quiet=off]")
    p.reload()
    press("RoboLab")
    p.wait_for_selector("html[data-quiet=off]")
    press("Edit robot")
    p.locator(".gb-page select").first.select_option("on")
    press("Save")
    p.wait_for_selector("html:not([data-quiet])")
    press("RoboLab")
    p.set_viewport_size({"width": 390, "height": 844})
    press("Open games")
    p.get_by_text("Hit the Target", exact=True).first.click()
    p.locator(".bit-arcade .btn-primary").first.click()
    for i in range(12):
        press("Hit the target")
    p.get_by_text(re.compile("Results")).first.wait_for()
    shot("game")
    press("‹ Choose another game")
    p.get_by_text("Flash Reflex", exact=True).first.click()
    p.locator(".bit-arcade .btn-primary").first.click()
    for i in range(12):
        orb = p.locator(".bit-orb")
        press(orb.get_attribute("aria-label"))
    p.get_by_text(re.compile("Results")).first.wait_for()
    shot("colors")
    press("‹ Choose another game")
    p.get_by_text("Circuit", exact=True).first.click()
    p.locator(".bit-arcade .btn-primary").first.click()
    p.locator(".gb-board").wait_for()
    p.evaluate("""() => {
      const board=document.querySelector('.gb-board')
      window.pulses=[];
      const watch=()=>{ const el=board.querySelector('[data-lit=true]'); if(el)window.pulses.push(el.textContent) };
      watch();
      new MutationObserver(watch).observe(board,{attributes:true,subtree:true,attributeFilter:['data-lit']});
    }""")
    for n in range(3, 6):
        p.locator(".gb-board button[aria-disabled=false]").first.wait_for(timeout=9000)
        route = p.evaluate("window.pulses.splice(0)")
        assert len(route) == n, route
        if n == 3:
            shot("circuit")
        for arrow in route:
            p.locator(".gb-board button").filter(has_text=arrow).click()
    p.get_by_text(re.compile("Results")).first.wait_for()
    p.reload()
    p.locator(".gb-home-bot").wait_for()
    p.evaluate("navigator.serviceWorker.ready")
    c.set_offline(True)
    p.reload(wait_until="domcontentloaded")
    p.locator(".gb-panel").first.wait_for()
    shot("offline")
    c.set_offline(False)
    p.locator(".gb-action").first.click()
    p.locator(".gb-home-bot").wait_for()
    subprocess.run(
        ["node", "tests/fixtures/workouts.mjs", str(account), "Fixture", "0",
         *[f"2024-07-{day:02d}" for day in range(1, 7)]],
        check=True,
    )
    p.reload()
    p.locator("dialog.gb-movie").wait_for()
    shot("cinema")
    p.get_by_text("Rank bonus", exact=True).wait_for()
    p.get_by_text("Pilot helmet", exact=True).wait_for()
    shot("bonus")
    press("Next")
    press("Training")
    press("Start a session")
    press("Pause")
    press("Progress")
    press("Rank")
    p.get_by_text("Daily Quest", exact=False).first.wait_for()
    if button("Mark as done").count():
        press("Mark as done")
        p.get_by_text("✓ Quest done today", exact=True).wait_for()
    press("Training")
    p.get_by_text("Exercises logged · 0", exact=True).wait_for()
    press("Finish")
    p.get_by_text("Session saved", exact=True).wait_for()
    press("Nutrition")
    press("Recipes")
    p.locator("canvas[data-pose=cook]").first.wait_for()
    shot("recipes")
    press("Meal planner")
    p.get_by_text("Meal Planner", exact=False).first.wait_for()
    shot("nutrition")
    press("Generate Plan")
    button("Delete meal plan").first.wait_for()
    shot("meal-plan")
    p.locator("button").filter(has_text=re.compile(r"\d+ kcal")).last.click()
    p.get_by_text("See quantities used", exact=True).click()
    p.get_by_text("USDA FoodData Central", exact=False).wait_for()
    shot("recipe-facts")
    p.locator(".fixed .sticky [role=button]").first.click()
    press("Delete meal plan")
    press("Cancel")
    press("Delete meal plan")
    press("Confirm deletion")
    p.get_by_text("No Meal Plans Yet", exact=True).wait_for()
    press("Progress")
    press("Gallery")
    p.get_by_text("Go Beyond Gallery", exact=True).first.wait_for()
    shot("gallery-en")
    assert not errors, errors
    b.close()
