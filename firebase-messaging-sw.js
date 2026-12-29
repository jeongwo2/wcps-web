/* 웹 루트 범위를 유지하는 푸시 워커다. 이 파일 자체는 구독·알림 권한 요청·워커 등록을 수행하지 않는다. */
self.addEventListener('push', (event) => {
  let payload
  try { payload = event.data?.json() } catch { return }
  const notification = payload?.notification || payload?.data
  if (!notification) return
  const title = String(notification.title || 'WCPS 알림').slice(0, 100)
  const body = String(notification.body || '').slice(0, 500)
  const base = new URL('./', self.location.href)
  let target = base.href
  try {
    const candidate = new URL(payload?.fcmOptions?.link || payload?.data?.url || './', base)
    if (candidate.origin === base.origin && candidate.pathname.startsWith(base.pathname)) target = candidate.href
  } catch { /* 해석할 수 없는 링크는 홈으로 제한한다. */ }
  event.waitUntil(self.registration.showNotification(title, { body, icon: new URL('static/images/logo/favicon.svg', base).href, data: { url: target } }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil((async () => {
    const target = event.notification.data?.url || new URL('./', self.location.href).href
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const existing = windows.find((client) => client.url === target)
    if (existing) await existing.focus()
    else await self.clients.openWindow(target)
  })())
})
