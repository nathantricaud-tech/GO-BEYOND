const CACHE = "go-beyond-connected-v9";
const CORE = ["/", "/manifest.json", "/manifest-en.json", "/icons/arcade-192.png", "/icons/arcade.svg"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE))));
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("go-beyond-") && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request,
    u = new URL(r.url);
  if (
    r.method !== "GET" ||
    u.origin !== location.origin ||
    u.pathname.startsWith("/api/") ||
    r.headers.has("rsc")
  )
    return;
  const nav = r.mode === "navigate" && u.pathname === "/";
  const asset =
    u.pathname.startsWith("/_next/static/") ||
    CORE.slice(1).includes(u.pathname) ||
    u.pathname === "/arcade-ridge.svg";
  if (!asset && !nav) return;
  e.respondWith(
    (async () => {
      const c = await caches.open(CACHE),
        key = nav ? "/" : r;
      const cached = await c.match(key);
      if (!nav && cached && u.pathname.startsWith("/_next/static/")) return cached;
      try {
        const response = await fetch(r);
        if (
          response.ok &&
          !response.redirected &&
          !u.search &&
          !response.headers.get("cache-control")?.includes("private")
        )
          await c.put(key, response.clone()).catch(() => {});
        return response;
      } catch {
        return cached || Response.error();
      }
    })(),
  );
});
self.addEventListener("push", (event) => {
  const { id, body, type, period, alert } = event.data.json();
  if (type === "gb-crew" && Number.isSafeInteger(alert)) {
    event.waitUntil(
      (async () => {
        await self.registration.showNotification("GO BEYOND · Crew", {
          body,
          icon: "/icons/arcade-192.png",
          tag: "gb-crew",
          data: { type, alert },
        });
        const clients = await self.clients.matchAll({ type: "window" });
        for (const client of clients)
          if (client.visibilityState === "visible") client.postMessage({ type, alert });
      })(),
    );
    return;
  }
  const monthly = type === "gb-wrapped" && /^20\d\d-(0[1-9]|1[0-2])$/.test(period);
  event.waitUntil(
    (async () => {
      await self.registration.showNotification("GO BEYOND", {
        body,
        icon: "/icons/arcade-192.png",
        tag: monthly ? "gb-wrapped-" + period : "gb-robot",
        data: monthly ? { type, period } : { id, body },
      });
      for (const client of await self.clients.matchAll({ type: "window" })) {
        if (client.visibilityState === "visible")
          client.postMessage(monthly ? { type } : { type: "gb-reminder", body });
      }
    })(),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { id, body, type, alert } = event.notification.data;
  event.waitUntil(
    (async () => {
      const pages = await self.clients.matchAll({ type: "window" });
      const page = pages.find((c) => new URL(c.url).pathname === "/");
      if (type === "gb-crew") {
        if (page) {
          await page.focus();
          page.postMessage({ type: "gb-crew-open", alert });
        } else await self.clients.openWindow("/?crew=1");
        return;
      }
      if (page) {
        await page.focus();
        page.postMessage(type === "gb-wrapped" ? { type } : { type: "gb-reminder", body });
        return;
      }
      await self.clients.openWindow(type === "gb-wrapped" ? "/" : "/?robot=" + id);
    })(),
  );
});
