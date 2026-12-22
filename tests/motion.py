"""Sample every exercise cycle and all training scenes in the browser renderer."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(os.environ.get("GB_SHOTS", "../scratch")).resolve()
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium"))
    p = b.new_page(viewport={"width": 1140, "height": 1350}, reduced_motion="reduce")
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.set_content((out / "Mouvements.html").read_text())
    p.evaluate("document.fonts.ready")
    assert not errors, errors
    assert p.locator("#moves canvas").count() == 49
    p.screenshot(path=str(out / "Mouvements.png"), full_page=True)
    stats = p.evaluate("""()=>{
      const c=document.createElement("canvas"); c.width=c.height=64;
      const ctx=c.getContext("2d",{willReadFrequently:true});
      const samples = new Set(), clipped=[];
      for(const ex of exercises){
        const frames=[];
        for(let i=0;i<60;i++){
          if(!drawExercise(ctx,ex.id,i/12))throw Error(ex.id);
          const pixels=new Uint32Array(ctx.getImageData(0,0,64,64).data.buffer);
          if(pixels.filter(px=>px).length<160)throw Error('empty '+ex.id);
          if(pixels.some((px,j)=>px && (j<64 || j%64===0 || j%64===63 || j>=4032)))clipped.push(ex.id);
          frames.push(c.toDataURL());
        }
        if(new Set(frames).size<3)throw Error('static '+ex.id);
        samples.add(frames.join(''));
      }
      const renders=new Set();
      for(const robot of robots){
        bot.value=robot;
        for(const t of [0,6,13,22]){
          frame=t;draw(true);
          for(const {ctx} of tiles.slice(0,4))renders.add(ctx.canvas.toDataURL());
        }
      }
      return [samples.size, renders.size,[...new Set(clipped)]]
    }""")
    print(
        "Distinct exercise sequences, robot frames and border contacts",
        stats,
        flush=True,
    )
    assert stats == [49, 96, []]
    p.click("#language")
    assert p.locator("html").get_attribute("lang") == "en"
    p.set_viewport_size({"width": 320, "height": 780})
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
    assert not errors, errors
    b.close()
