// Recibe las notificaciones aunque el sistema esté cerrado. No guarda páginas en caché.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

/** Ventanas del sistema (la tienda, la presentación y el super admin no cuentan) */
async function systemWindows() {
  const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  return all.filter((c) => !/^\/(tienda|presentacion|superadmin)/.test(new URL(c.url).pathname));
}

self.addEventListener('push', (event) => {
  let notice = {};
  try {
    notice = event.data.json();
  } catch {
    notice = { title: 'Mi Fábrica', body: event.data ? event.data.text() : '' };
  }

  event.waitUntil(
    (async () => {
      const windows = await systemWindows();
      // Con el sistema a la vista suena nuestro timbre; si no, el sonido del celular
      const visible = windows.some((c) => c.visibilityState === 'visible');
      windows.forEach((c) => c.postMessage({ type: 'notice', notice }));
      await self.registration.showNotification(notice.title || 'Mi Fábrica', {
        body: notice.body || '',
        tag: notice.tag,
        renotify: Boolean(notice.tag),
        icon: '/icons/icon-192.png',
        badge: '/icons/badge-96.png',
        silent: visible,
        ...(visible ? {} : { vibrate: [200, 100, 200, 100, 300] }),
        data: { module: notice.module || 'dashboard' },
      });
    })()
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const module = event.notification.data?.module || 'dashboard';
  event.waitUntil(
    (async () => {
      const [open] = await systemWindows();
      if (open) {
        open.postMessage({ type: 'open', module });
        return open.focus();
      }
      return self.clients.openWindow(`/?ir=${module}`);
    })()
  );
});
