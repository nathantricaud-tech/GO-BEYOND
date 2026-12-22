"""Check the real 2D renderer, its language switch, and every single-item combination."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(os.environ.get("GB_SHOTS", "../scratch")).resolve()
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium")
    )
    page = browser.new_page(
        viewport={"width": 1160, "height": 1080}, reduced_motion="reduce"
    )
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_content((out / "Robots.html").read_text())
    page.wait_for_selector("figure canvas", timeout=3500)
    page.evaluate("document.fonts.ready")
    page.screenshot(full_page=True, path=str(out / "Robots.png"))
    assert (
        page.evaluate("new Set(faces.map(f=>f.context.canvas.toDataURL())).size") == 24
    )
    page.click("#locale")
    assert page.locator("html").get_attribute("lang") == "en"
    page.select_option("#pose", "pull")
    page.select_option("#season", "1")
    page.select_option("#item", "visor")
    page.set_viewport_size({"width": 320, "height": 760})
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    result = page.evaluate("""() => {
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=72;
      const c=canvas.getContext("2d",{willReadFrequently:true});
      c.translate(36,38);
      let count=0;
      for(const robot of robots)for(let stage=1;stage<=4;stage++)
       for(const item of items)for(const pose of Object.keys(poses)){
        const look={robot,stage,gear:equip({},item)};
        c.clearRect(-36,-38,72,72);
        paint(c,look,7,pose,count%4);
        const pixels=new Uint32Array(c.getImageData(0,0,72,72).data.buffer);
        if (pixels.filter(px=>px).length<300 || new Set(pixels).size<8)
          throw Error(JSON.stringify({look,pose}));
        count++;
       }
      return count
    }""")
    assert result == 6 * 4 * 21 * 21
    print(result, "sprite renders passed")
    assert not errors, errors
    browser.close()
