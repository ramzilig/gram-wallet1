self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate")
    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response(
            '<meta charset=utf-8><meta name="viewport" content="width=device-width"><body style="font:18px system-ui;text-align:center;padding-top:25vh;background:#eff5ff"><img width=72 src=/icon-192.png><h1>Gram Demo</h1><p>Нет сети · Offline</p><a href="/">Повторить · Retry</a>',
            { headers: { "content-type": "text/html;charset=utf-8" } },
          ),
      ),
    );
});
self.addEventListener("push", (event) => {
  let p = {};
  try {
    p = event.data.json();
  } catch {}
  event.waitUntil(
    self.registration.showNotification(p.title || "Gram Demo", {
      body: p.body || "Новое уведомление",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      data: { route: p.route || "inbox" },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(
    "/#" + event.notification.data.route,
    self.location.origin,
  ).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const w of windows)
        if (new URL(w.url).origin === self.location.origin) {
          await w.navigate(url);
          return w.focus();
        }
      return self.clients.openWindow(url);
    })(),
  );
});
