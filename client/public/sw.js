// Service Worker لـ ArabiSmart News PWA
const CACHE_NAME = 'arabismart-news-v2';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192x192.png',
  '/icon-512x512.png',
];

// تثبيت Service Worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Opened cache');
        return cache.addAll(urlsToCache);
      })
  );
  self.skipWaiting();
});

// تفعيل Service Worker
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// استراتيجية Cache First مع Network Fallback
self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);

  // لا نتدخل في طلبات الـ API (بيانات الجلسة والمفضلة يجب أن تكون طازجة)
  // ولا في الطلبات غير GET أو الطلبات الخارجية
  if (
    event.request.method !== 'GET' ||
    requestUrl.origin !== self.location.origin ||
    requestUrl.pathname.startsWith('/api/')
  ) {
    return;
  }

  event.respondWith(
    caches.match(event.request)
      .then((response) => {
        // إذا وجد في الكاش، أرجعه
        if (response) {
          return response;
        }

        // إذا لم يوجد، جلبه من الشبكة
        return fetch(event.request).then((response) => {
          // تحقق من صحة الاستجابة
          if (!response || response.status !== 200 || response.type !== 'basic') {
            return response;
          }

          // استنسخ الاستجابة
          const responseToCache = response.clone();

          // احفظها في الكاش للمرة القادمة
          caches.open(CACHE_NAME)
            .then((cache) => {
              cache.put(event.request, responseToCache);
            });

          return response;
        });
      })
      .catch(() => {
        // إذا فشل كل شيء، أرجع صفحة offline
        return caches.match('/');
      })
  );
});

// معالجة رسائل من الصفحة الرئيسية
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
