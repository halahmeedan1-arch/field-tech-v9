import { precacheAndRoute } from 'workbox-precaching';

// كانت STATIC_ASSETS تحتوي على مسارات بأسلوب CRA
// ('/static/js/main.js', '/static/css/main.css') وهذه المسارات غير
// موجودة إطلاقًا في مخرجات Vite (التي تنتج ملفات بأسماء hashed تحت
// /assets/). caches.addAll() كان يفشل بالكامل عند أول ملف مفقود،
// مما يمنع الـ Service Worker من التثبيت نهائيًا (event.waitUntil
// يرفض الـ Promise كاملة). الآن نستخدم self.__WB_MANIFEST الذي
// تحقنه vite-plugin-pwa (استراتيجية injectManifest) تلقائيًا بقائمة
// الملفات الصحيحة مع أسمائها الفعلية عند البناء.
precacheAndRoute(self.__WB_MANIFEST || []);

const CACHE_NAMES = {
  images: 'field-tech-images-v1',
  api: 'field-tech-api-v1'
};

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// استراتيجية Stale-While-Revalidate للطلبات
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // تجاهل طلبات الـ API للمزامنة (نستخدم Background Sync بدلاً منها)
  if (url.pathname.startsWith('/api/sync')) {
    return;
  }

  // التعامل مع طلبات الصور
  if (request.destination === 'image') {
    event.respondWith(handleImageRequest(request));
  }
  // التعامل مع طلبات API
  else if (url.pathname.startsWith('/api/')) {
    event.respondWith(handleAPIRequest(request));
  }
  // باقي الطلبات (HTML/JS/CSS) تتم معالجتها عبر precacheAndRoute أعلاه
});

// معالجة طلبات الصور
async function handleImageRequest(request) {
  const cache = await caches.open(CACHE_NAMES.images);

  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    return new Response(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect fill="#f0f0f0" width="400" height="300"/><text fill="#999" font-size="20" x="50%" y="50%" text-anchor="middle">Offline</text></svg>',
      { headers: { 'Content-Type': 'image/svg+xml' } }
    );
  }
}

// معالجة طلبات API
async function handleAPIRequest(request) {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const cache = await caches.open(CACHE_NAMES.api);
      cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch (error) {
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    return new Response(
      JSON.stringify({
        error: 'You are offline. Data will sync automatically when the connection returns.',
        offline: true
      }),
      {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
}

// معالجة Background Sync
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-work-orders') {
    event.waitUntil(processSyncQueue());
  }
});

async function processSyncQueue() {
  try {
    const db = await openSyncDB();
    const queuedItems = await getAllQueuedItems(db);

    for (const item of queuedItems) {
      try {
        await updateItemStatus(db, item.id, 'syncing');
        await syncItemToServer(item);
        await updateItemStatus(db, item.id, 'synced');
      } catch (error) {
        console.error('Failed to sync item:', item.id, error);
        await updateItemStatus(db, item.id, 'failed', error.message || String(error));
      }
    }

    await notifyClients('Data synced successfully');
  } catch (error) {
    console.error('Background sync failed:', error);
  }
}

function openSyncDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('FieldTechDB', 1);
    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror = (event) => reject(event.target.error);
  });
}

function getAllQueuedItems(db) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['syncQueue'], 'readonly');
    const store = transaction.objectStore('syncQueue');
    const index = store.index('status');
    const request = index.getAll('queued');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function syncItemToServer(item) {
  // ملاحظة: نفس عنوان الـ API المستخدم في src/db/sync-manager.js.
  // إن غُيّر VITE_API_URL هناك، حدّثه هنا يدويًا أيضًا لأن Service
  // Worker لا يملك وصولاً لـ import.meta.env وقت التشغيل.
  const API_BASE_URL = 'https://api.isp.com/v1';

  const endpoints = {
    'CREATE_WORK_ORDER': `${API_BASE_URL}/work-orders`,
    'UPDATE_WORK_ORDER': `${API_BASE_URL}/work-orders/${item.payload.id}`,
    'ADD_HARDWARE_LOG': `${API_BASE_URL}/hardware-logs`,
    'ADD_SIGNATURE': `${API_BASE_URL}/work-orders/${item.payload.workOrderId}/signature`,
    'UPLOAD_IMAGE': `${API_BASE_URL}/work-orders/${item.payload.workOrderId}/images`,
    // Sprint 1: نفس الإصلاح المطبّق في src/db/sync-manager.js.
    'TRANSFER_WORK_ORDER': `${API_BASE_URL}/work-orders/${item.payload.workOrderId}/transfer`,
    'REOPEN_WORK_ORDER': `${API_BASE_URL}/work-orders/${item.payload.id}/reopen`,
    'ADD_COMMENT': `${API_BASE_URL}/work-orders/${item.payload.workOrderId}/comments`,
    'START_WORK_ORDER': `${API_BASE_URL}/work-orders/${item.payload.id}/start`,
    'BLOCK_WORK_ORDER': `${API_BASE_URL}/work-orders/${item.payload.id}/block`,
    'RESCHEDULE_WORK_ORDER': `${API_BASE_URL}/work-orders/${item.payload.id}/reschedule`,
  };

  const url = endpoints[item.action];
  if (!url) throw new Error(`Unknown action: ${item.action}`);

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item.payload)
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
}

function updateItemStatus(db, id, status, error) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(['syncQueue'], 'readwrite');
    const store = transaction.objectStore('syncQueue');
    const request = store.get(id);

    request.onsuccess = () => {
      const item = request.result;
      item.status = status;
      if (status === 'failed') {
        item.error = error || 'Unknown error';
        item.failedAt = new Date().toISOString();
      }
      store.put(item);
      resolve();
    };
    request.onerror = () => reject(request.error);
  });
}

async function notifyClients(message) {
  const clients = await self.clients.matchAll();
  clients.forEach(client => {
    client.postMessage({ type: 'SYNC_COMPLETE', message });
  });
}

// إشعارات Push (اختياري)
self.addEventListener('push', (event) => {
  const options = {
    body: event.data ? event.data.text() : 'New update',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [200, 100, 200],
    tag: 'field-tech-notification',
    actions: [
      { action: 'open', title: 'Open App' },
      { action: 'close', title: 'Close' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification('Field Tech', options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  if (event.action === 'open') {
    event.waitUntil(clients.openWindow('/'));
  }
});
