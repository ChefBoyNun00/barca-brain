// Casa Barça service worker. It does one thing: show a match alert and open the match when tapped.
// There is deliberately NO fetch handler and no caching, so it can never serve a stale or broken page.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    return;
  }
  if (!data.title) return;
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body || "",
      tag: data.tag,
      icon: "/icons/casa-192.png",
      badge: "/icons/casa-192.png",
      data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (windows) => {
      for (const client of windows) {
        try {
          // navigate() only works on a page this worker controls, and gives back null for others.
          // Wait for it, so the tap opens the match instead of just bringing the old page forward.
          const navigated = await client.navigate(url);
          if (navigated) return navigated.focus();
        } catch {
          // This page cannot be navigated: try the next one, then fall back to a new window.
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
