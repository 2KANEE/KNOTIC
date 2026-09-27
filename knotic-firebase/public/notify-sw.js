// Knotic 브라우저 알림용 최소 서비스 워커
// 이 파일은 index.html과 같은 폴더에 두세요. 실제 알림 내용을 만들지는 않고,
// 앱이 열려있는 동안 시스템 알림을 띄우는 통로 역할만 합니다.

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow('./');
    })
  );
});
