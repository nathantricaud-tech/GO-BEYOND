"""Measure cold sign-in without a service worker, on a loopback production build."""

import os
from statistics import median
from playwright.sync_api import sync_playwright

ports = [int(port) for port in os.getenv("GB_PORTS", "3200").split(",")]
metrics = {port: [] for port in ports}
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.getenv("CHROMIUM", "/usr/bin/chromium")
    )
    for sample in range(int(os.getenv("GB_RUNS","3"))):
        for port in (ports if sample % 2 == 0 else reversed(ports)):
            ctx = browser.new_context(
                viewport={"width": 360, "height": 800},
                is_mobile=True,
                has_touch=True,
                service_workers="block",
            )
            page = ctx.new_page()
            session = ctx.new_cdp_session(page)
            session.send("Emulation.setCPUThrottlingRate", {"rate": 4})
            page.goto(f"http://localhost:{port}/")
            page.wait_for_selector("input")
            page.wait_for_timeout(600)
            data = page.evaluate("""() => [
                performance.getEntriesByType("resource").reduce((n,r)=>n+r.transferSize,0),
                performance.getEntriesByName("first-contentful-paint")[0].startTime
            ]""")
            metrics[port].append(data)
            print(port, sample + 1, data, flush=True)
            ctx.close()
    browser.close()
for port, rows in metrics.items():
    print(port, "median bytes, FCP (ms)", [median(column) for column in zip(*rows)])
