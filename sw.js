/* AGI Engine Service Worker — DEL-032
 * 目标：让已访问过的应用在断网后仍可打开（兑现"本地优先"承诺）。
 * 策略：同源静态资源 cache-first；不缓存 /api/*（埋点与支付数据必须实时、不含隐私）。
 * 注意：不采集任何用户内容；cache 只存公开静态文件。
 */
const CACHE = 'agi-engine-v1';
const CORE = [
  './', './index.html', './app.html', './privacy.html', './terms.html',
  './refund.html', './faq.html', './manifest.webmanifest'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  // 只处理同源 GET；API、PayPal、模型商请求一律直连不缓存
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return;

  e.respondWith(
    caches.match(e.request).then(hit => {
      if (hit) return hit;
      return fetch(e.request).then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match('./app.html'));
    })
  );
});
