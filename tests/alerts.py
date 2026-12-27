"""Only synthetic local users and the app icon. No real photos, recipients or push service."""
import os
import uuid
from pathlib import Path
from playwright.sync_api import sync_playwright
assert os.environ.get("GB_TEST_DB")=="disposable"
base="http://localhost:"+str(int(os.getenv("GB_PORT","3200")))
out=Path(os.environ["GB_SHOTS"])
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path="/usr/bin/chromium")
    def player(alias,bot):
        ctx=browser.new_context(base_url=base,viewport={"width":360,"height":850},device_scale_factor=1,is_mobile=True,has_touch=True,locale="en-US")
        def post(path,**values):
            res=ctx.request.post("/api/"+path,data=values)
            assert res.ok,(path,res.status)
            return res.json()
        post("auth/signup",email=uuid.uuid4().hex+"@example.invalid",password=uuid.uuid4().hex)
        uid=post("profile",name=alias,age=21,gender="female",weight=70,height=170,activityLevel="moderate",goal="maintain",avatar=bot.lower())["profile"]["id"]
        def connected(op,**data):
            return post("connected",profileId=uid,op=op,requestId=str(uuid.uuid4()),**data)
        def crew(op,**data):
            return post("crew",profileId=uid,op=op,**data)
        state=connected("sync")
        connected("save",version=state["version"],robot=bot,name=bot,motion="on",gear=dict(head="cap") if bot=="Nova" else {})
        crew("enable",alias=alias)
        return ctx,uid,crew,connected
    ctx,me,send,connect=player("Orbit","Nova")
    _,rid,rivet,_=player("Rivet","Titan")
    p=ctx.new_page()
    p.set_default_timeout(12000)
    p.add_init_script("localStorage.setItem('gb_lang','en')")
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    def btn(txt):return p.get_by_role('button',name=txt,exact=True).first
    def press(txt):btn(txt).click()
    def shot(key):
        p.wait_for_timeout(240)
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
        p.screenshot(path=str(out/("test-"+key+".png")))
        print("ok",key)
    def notify(text,refresh=True):
        if refresh:p.evaluate('window.dispatchEvent(new Event("online"))')
        pop=p.locator('.gb-crew-toast')
        pop.get_by_text(text,exact=True).wait_for(timeout=17000)
        pop.locator('button').first.click()
    p.goto("/")
    p.locator(".gb-home-bot").wait_for()
    rivet("invite",code=send("network")["code"])
    notify("You have a new friend request.")
    press("Accept")
    p.locator(".gb-crew button.gb-peer").first.wait_for()
    press("Home")
    rivet("sendDirect",other=me,body="Start a crew?",nonce=str(uuid.uuid4()))
    notify("You have a new private message.",False)
    p.get_by_text("Start a crew?",exact=True).wait_for()
    shot("direct")
    press("Home")
    group=rivet("create",title="Orbital",friends=[me],emblem="✦")["openGroup"]
    notify("You have a new group invite.")
    press("Join")
    p.locator(".gb-lounge").wait_for()
    press("Home")
    rivet("publish",group=group,kind="chat",body="Welcome!")
    notify("New message in a group.")
    p.get_by_text("Welcome!",exact=True).wait_for()
    shot("group")
    press("Home")
    rivet("publish",group=group,kind="challenge",mode="looks")
    p.goto("/?crew=1")
    p.locator(".gb-crew .gb-tabs button[aria-pressed=true]").filter(has_text="Challenges").wait_for()
    shot("worker-target")
    press("Back")
    press("Crew notifications")
    p.get_by_label("In-app alerts").uncheck()
    shot("settings")
    press("Home")
    rivet("publish",group=group,kind="chat",body="Hello!")
    p.evaluate('window.dispatchEvent(new Event("online"))')
    p.locator("nav .gb-unread").wait_for()
    p.wait_for_timeout(300)
    assert not p.locator(".gb-crew-toast").count()
    connect("memory",version=connect("sync")["version"])
    press("Progress")
    press("Gallery")
    press("Photos")
    p.locator(".gb-photos input[type=file]").set_input_files("public/icons/arcade-192.png")
    p.locator("dialog[open]").get_by_role("button",name="Confirm",exact=True).click()
    p.locator(".gb-photos .grid img").first.wait_for()
    shot("photos")
    for filter in ["Robots","Cards","All"]:
        press(filter)
        if filter=="All":p.locator(".gb-photos .grid img").first.wait_for()
        else:assert not p.locator(".gb-photos").count()
        if filter=="Cards":p.get_by_text("No Wrapped cards yet.",exact=True).wait_for()
        else:p.locator(".gb-collection .gb-card").first.wait_for()
        shot(filter)
    press("Photos")
    p.locator(".gb-photos .grid img").first.click()
    dlg=p.locator("dialog[open]")
    dlg.get_by_role("button",name="Delete photo",exact=True).click()
    dlg.get_by_role("button",name="Cancel",exact=True).click()
    dlg.get_by_role("button",name="Close",exact=True).click()
    press("Delete photo")
    shot("confirm")
    dlg.get_by_role("button",name="Confirm deletion",exact=True).click()
    p.get_by_text("Photo deleted",exact=True).wait_for()
    assert not ctx.request.get("/api/gallery?profileId="+str(me)).json()["photos"]
    press("Robots")
    p.locator(".gb-collection .gb-card").first.wait_for()
    for width in [320,390,768]:
        p.set_viewport_size(dict(width=width,height=805))
        shot("filters-"+str(width))
        assert p.locator(".gb-filters button").evaluate_all("""bs=>bs.every(b=>{
          const box=b.getBoundingClientRect()
          return b.scrollWidth<=b.clientWidth+1 && b.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))
        })""")
    assert not errors,errors
    browser.close()
