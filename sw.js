/* Service worker: รับ push แล้วดึงข้อความล่าสุดจาก Apps Script มาแสดงเป็นการแจ้งเตือน */
const API_URL = 'https://script.google.com/macros/s/AKfycbwJ3Bi34_4hKXK1a8yPTLRZbn97PRsD47sck04riUetwmAjcgO4q6XCZqVDV_sVJG-b/exec';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function peek() {
  try {
    const sub = await self.registration.pushManager.getSubscription();
    if (!sub) return null;
    const r = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn: 'pushPeek', args: [sub.endpoint] })
    });
    const j = await r.json();
    return j.ok ? j.data : null;
  } catch (e) { return null; }
}

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    const d = await peek();
    const items = (d && d.items) || [], more = (d && d.more) || 0;
    const base = { icon: 'icon-192.png', badge: 'icon-192.png', lang: 'th', data: { url: self.registration.scope } };
    if (!items.length) {                       // ต้องแสดงการแจ้งเตือนทุกครั้งที่ได้รับพุช
      await self.registration.showNotification('ติดตามงานวิจัยนักเรียน',
        Object.assign({}, base, { body: 'มีการอัปเดตใหม่ในระบบ กดเพื่อเปิดดู', tag: 'rt-generic' }));
      return;
    }
    if (items.length > 3) {                    // เยอะ: รวมเป็นรายการเดียว
      await self.registration.showNotification('มีการแจ้งเตือนใหม่ ' + (items.length + more) + ' รายการ',
        Object.assign({}, base, { body: items.slice(-3).map(i => i.title).join('\n'), tag: 'rt-summary' }));
      return;
    }
    for (const i of items) {
      await self.registration.showNotification(i.title,
        Object.assign({}, base, { body: i.body || '', tag: 'rt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) }));
    }
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of list) { if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) return c.focus(); }
    return self.clients.openWindow(self.registration.scope);
  })());
});
