import { db } from './dexie-config';

class SyncManager {
  constructor() {
    this.syncInProgress = false;
    this.onlineStatus = navigator.onLine;
    
    // مراقبة حالة الاتصال
    window.addEventListener('online', () => {
      this.onlineStatus = true;
      this.processSyncQueue();
    });
    
    window.addEventListener('offline', () => {
      this.onlineStatus = false;
    });

    // تسجيل Background Sync
    this.registerBackgroundSync();
  }

  async registerBackgroundSync() {
    if ('serviceWorker' in navigator && 'SyncManager' in window) {
      try {
        const registration = await navigator.serviceWorker.ready;
        await registration.sync.register('sync-work-orders');
        console.log('Background sync registered');
      } catch (error) {
        console.error('Background sync registration failed:', error);
      }
    }
  }

  async addToQueue(action, payload) {
    try {
      const id = await db.addToSyncQueue(action, payload);
      
      // محاولة المزامنة فوراً إذا كنا متصلين
      if (this.onlineStatus && !this.syncInProgress) {
        await this.processSyncQueue();
      }
      
      return id;
    } catch (error) {
      console.error('Failed to add to sync queue:', error);
      throw error;
    }
  }

  async processSyncQueue() {
    if (this.syncInProgress || !this.onlineStatus) return;
    
    this.syncInProgress = true;
    
    try {
      const queuedItems = await db.getQueuedSyncItems();

      for (const item of queuedItems) {
        try {
          // queued → syncing قبل محاولة الإرسال، حتى تعكس الحالة الفعلية أثناء المزامنة.
          await db.updateSyncItemStatus(item.id, 'syncing');
          await this.syncItem(item);
          // syncing → synced عند النجاح فقط.
          await db.updateSyncItemStatus(item.id, 'synced');
        } catch (error) {
          console.error(`Failed to sync item ${item.id}:`, error);
          // syncing → failed مع الاحتفاظ بمعلومات الخطأ — لا يُحذف العنصر من القائمة.
          await db.updateSyncItemStatus(item.id, 'failed', {
            error: error.message || String(error),
            failedAt: new Date().toISOString(),
          });
        }
      }
      
      // تنظيف العناصر المتزامنة فقط (لا تُحذف العناصر الفاشلة أبدًا هنا).
      await db.clearSyncedItems();

      // إعلام الواجهة أن المزامنة انتهت (حتى بدون Service Worker)
      window.dispatchEvent(new CustomEvent('sync-complete', {
        detail: { message: 'Sync completed successfully' }
      }));
      
    } catch (error) {
      console.error('Sync process failed:', error);
    } finally {
      this.syncInProgress = false;
    }
  }

  async syncItem(item) {
    // كان هذا يستخدم process.env وهو غير معرّف في متصفح Vite
    // (Vite يستبدل import.meta.env.VITE_* فقط أثناء البناء)
    const API_BASE_URL = import.meta.env.VITE_API_URL || 'https://api.isp.com/v1';
    
    const endpoints = {
      'CREATE_WORK_ORDER': `${API_BASE_URL}/work-orders`,
      'UPDATE_WORK_ORDER': `${API_BASE_URL}/work-orders/${item.payload.id}`,
      'ADD_HARDWARE_LOG': `${API_BASE_URL}/hardware-logs`,
      'ADD_SIGNATURE': `${API_BASE_URL}/work-orders/${item.payload.workOrderId}/signature`,
      'UPLOAD_IMAGE': `${API_BASE_URL}/work-orders/${item.payload.workOrderId}/images`,
      // Sprint 1: هذه الأفعال كانت تُوضع في queue لكنها غير موجودة هنا، فتفشل دائمًا
      // بخطأ "Unknown action". تمت إضافتها.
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
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(item.payload)
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  }

  async getSyncStatus() {
    const pendingCount = await db.syncQueue.where('status').anyOf(['queued', 'syncing']).count();
    const failedCount = await db.syncQueue.where('status').equals('failed').count();
    
    return {
      pending: pendingCount,
      failed: failedCount,
      total: pendingCount + failedCount,
      isOnline: this.onlineStatus
    };
  }
}

// إنشاء نسخة واحدة من مدير المزامنة
export const syncManager = new SyncManager();
