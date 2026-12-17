// Minimal service worker: makes the app installable and shows push notifications.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  const body = event.data ? event.data.text() : "";
  event.waitUntil(self.registration.showNotification("MapGeox", { body, icon: "/logo.svg" }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/"));
});
