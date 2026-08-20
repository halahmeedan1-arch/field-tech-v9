import Dexie from 'dexie';

export const INVENTORY_CATEGORIES = [
  'ONU/ONT',
  'Router',
  'Switch',
  'Fiber Cable',
  'Splice Sleeves',
  'Connectors',
  'Tools',
  'Other',
];

export const PROBLEM_CATEGORIES = [
  'Fiber Cut',
  'High Attenuation',
  'ONU Replacement',
  'Splice Box Repair',
  'Device Reboot',
  'Other',
];

class FieldTechDB extends Dexie {
  constructor() {
    super('FieldTechDB');

    this.version(1).stores({
      workOrders: 'id, status, subscriberName, serviceType, createdAt',
      hardwareLogs: '++id, workOrderId, deviceType, serialNumber, scannedAt',
      syncQueue: '++id, action, status, timestamp',
    });

    // v2: إضافة حقول التذكرة المتقدمة (الأولوية، الفني المسند) كفهارس،
    // وجدول جديد لتتبع مواقع الفنيين لصالح لوحة تحكم المدير.
    this.version(2).stores({
      workOrders: 'id, status, subscriberName, serviceType, createdAt, assignedTo, priority',
      hardwareLogs: '++id, workOrderId, deviceType, serialNumber, scannedAt',
      syncQueue: '++id, action, status, timestamp',
      technicianLocations: 'technicianId, updatedAt',
    });

    // v3: إضافة تعليقات على طلبات العمل (متابعة الحالة) + إشعارات تصل للمدير
    // فور إضافة أي تعليق على أي تذكرة.
    this.version(3).stores({
      workOrders: 'id, status, subscriberName, serviceType, createdAt, assignedTo, priority',
      hardwareLogs: '++id, workOrderId, deviceType, serialNumber, scannedAt',
      syncQueue: '++id, action, status, timestamp',
      technicianLocations: 'technicianId, updatedAt',
      comments: '++id, workOrderId, authorId, createdAt',
      notifications: '++id, userId, workOrderId, read, createdAt',
    });

    // v4: سجل نقل التذاكر بين الفنيين مع حفظ المالك الأساسي والمنقول إليه
    this.version(4).stores({
      workOrders: 'id, status, subscriberName, serviceType, createdAt, assignedTo, priority',
      hardwareLogs: '++id, workOrderId, deviceType, serialNumber, scannedAt',
      syncQueue: '++id, action, status, timestamp',
      technicianLocations: 'technicianId, updatedAt',
      comments: '++id, workOrderId, authorId, createdAt',
      notifications: '++id, userId, workOrderId, read, createdAt',
      transferLogs: '++id, workOrderId, originalTechnicianId, newTechnicianId, transferredAt',
    });

    // v5: جدولة تنفيذ الطلبات (تقويم المهام) + إدارة مخزون العتاد
    this.version(5).stores({
      workOrders: 'id, status, subscriberName, serviceType, createdAt, assignedTo, priority, scheduledDate',
      hardwareLogs: '++id, workOrderId, deviceType, serialNumber, scannedAt',
      syncQueue: '++id, action, status, timestamp',
      technicianLocations: 'technicianId, updatedAt',
      comments: '++id, workOrderId, authorId, createdAt',
      notifications: '++id, userId, workOrderId, read, createdAt',
      transferLogs: '++id, workOrderId, originalTechnicianId, newTechnicianId, transferredAt',
      inventoryItems: '++id, name, category',
      inventoryTransactions: '++id, itemId, type, workOrderId, createdAt',
    });

    this.workOrders = this.table('workOrders');
    this.hardwareLogs = this.table('hardwareLogs');
    this.syncQueue = this.table('syncQueue');
    this.technicianLocations = this.table('technicianLocations');
    this.comments = this.table('comments');
    this.notifications = this.table('notifications');
    this.transferLogs = this.table('transferLogs');
    this.inventoryItems = this.table('inventoryItems');
    this.inventoryTransactions = this.table('inventoryTransactions');
  }

  // دوال مساعدة لطلبات العمل
  async getAllWorkOrders() {
    return await this.workOrders.orderBy('createdAt').reverse().toArray();
  }

  async getWorkOrdersByStatus(status) {
    return await this.workOrders.where('status').equals(status).toArray();
  }

  async getWorkOrdersByTechnician(technicianId) {
    return await this.workOrders.where('assignedTo').equals(technicianId).toArray();
  }

  async getWorkOrderById(id) {
    return await this.workOrders.get(id);
  }

  async updateWorkOrderStatus(id, status, additionalData = {}) {
    return await this.workOrders.update(id, {
      status,
      ...additionalData,
      updatedAt: new Date().toISOString(),
    });
  }

  async transitionWorkOrderStatus(workOrderId, toStatus, user, additionalData = {}) {
    const order = await this.workOrders.get(workOrderId);
    if (!order) throw new Error('WORK_ORDER_NOT_FOUND');

    // Treat in-progress as in_progress for compatibility
    const fromStatus = order.status === 'in-progress' ? 'in_progress' : order.status;
    const normalizedToStatus = toStatus === 'in-progress' ? 'in_progress' : toStatus;

    if (fromStatus === normalizedToStatus) {
      // Just update fields, not status transition
      return await this.workOrders.update(workOrderId, {
        ...additionalData,
        updatedAt: new Date().toISOString(),
      });
    }

    // Role-check functions
    const isFieldTech = (u) => u && ['senior_technician', 'field_technician', 'network_technician', 'fiber_technician'].includes(u.roleId);
    const isAdminOrCoordinator = (u) => u && ['manager', 'supervisor', 'support_coordinator'].includes(u.roleId);

    const allowedNormal = {
      pending: ['assigned'],
      assigned: ['scheduled', 'in_progress'],
      scheduled: ['in_progress'],
      in_progress: ['blocked', 'completed'],
      blocked: ['scheduled', 'assigned'],
    };

    let isAllowed = false;
    let isReopen = false;

    // Cancellation check
    if (normalizedToStatus === 'cancelled') {
      if (isAdminOrCoordinator(user) && fromStatus !== 'completed' && fromStatus !== 'cancelled') {
        isAllowed = true;
      }
    } else if (fromStatus === 'completed' && normalizedToStatus === 'in_progress') {
      // Reopen transition - only allowed if user canEditCompletedOrders AND isReopen flag is true
      if (additionalData.isReopen && (user?.permissions?.canEditCompletedOrders || (user && ['manager', 'supervisor'].includes(user.roleId)))) {
        isAllowed = true;
        isReopen = true;
      }
    } else {
      // Check normal transitions
      if (allowedNormal[fromStatus]?.includes(normalizedToStatus)) {
        isAllowed = true;
      }
    }

    if (!isAllowed) {
      throw new Error(`Invalid status transition from ${fromStatus} to ${normalizedToStatus}`);
    }

    // Guard specific transitions
    if (['assigned', 'scheduled'].includes(normalizedToStatus) && ['pending', 'assigned', 'blocked'].includes(fromStatus)) {
      // Return to assigned/scheduled or initial assignment/scheduling
      if (fromStatus === 'blocked') {
        // Rescheduling allowed for: Support Coordinator, and Manager if they have permissions
        const isCoordinator = user?.roleId === 'support_coordinator';
        const isManagerWithPerm = user?.roleId === 'manager' && user?.permissions?.canAssignOrders;
        if (!isCoordinator && !isManagerWithPerm) {
          throw new Error('Permission denied: Only support coordinators or managers with assignment permissions can reschedule a blocked task');
        }
      } else {
        // Normal assignment/scheduling: Manager, Supervisor, Coordinator
        if (!isAdminOrCoordinator(user)) {
          throw new Error('Permission denied: Only administrators can assign or schedule tasks');
        }
      }
    }

    if (normalizedToStatus === 'in_progress' && !isReopen) {
      if (user?.id !== order.assignedTo || !isFieldTech(user)) {
        throw new Error('Permission denied: Only the assigned field technician can start this task');
      }
    }

    if (normalizedToStatus === 'blocked') {
      if (user?.id !== order.assignedTo || !isFieldTech(user)) {
        throw new Error('Permission denied: Only the assigned field technician can block this task');
      }
    }

    if (normalizedToStatus === 'completed') {
      if (user?.id !== order.assignedTo || !isFieldTech(user)) {
        throw new Error('Permission denied: Only the assigned field technician can complete this task');
      }
    }

    // Timestamps
    const timestampUpdates = {};
    if (normalizedToStatus === 'assigned') {
      timestampUpdates.assignedAt = new Date().toISOString();
    } else if (normalizedToStatus === 'in_progress') {
      timestampUpdates.startedAt = new Date().toISOString();
    } else if (normalizedToStatus === 'blocked') {
      timestampUpdates.blockedAt = new Date().toISOString();
      timestampUpdates.blockedBy = user?.id || '';
      timestampUpdates.blockedByName = user?.name || '';
    } else if (normalizedToStatus === 'completed') {
      timestampUpdates.completedAt = new Date().toISOString();
    } else if (normalizedToStatus === 'cancelled') {
      timestampUpdates.cancelledAt = new Date().toISOString();
      timestampUpdates.cancelledBy = user?.id || '';
      timestampUpdates.cancelledByName = user?.name || '';
    }

    // Rescheduling fields
    if (fromStatus === 'blocked' && (normalizedToStatus === 'scheduled' || normalizedToStatus === 'assigned')) {
      timestampUpdates.rescheduledDate = additionalData.rescheduledDate || order.scheduledDate || '';
      timestampUpdates.rescheduledBy = user?.id || '';
      timestampUpdates.rescheduledByName = user?.name || '';
      timestampUpdates.rescheduleReason = additionalData.rescheduleReason || '';
    }

    // History
    const historyEntry = {
      from: fromStatus,
      to: normalizedToStatus,
      changedBy: user?.id || 'system',
      changedByName: user?.name || 'System',
      changedAt: new Date().toISOString(),
      reason: additionalData.reason || additionalData.rescheduleReason || additionalData.blockedReason || '',
    };

    const updatedHistory = Array.isArray(order.statusHistory) ? [...order.statusHistory, historyEntry] : [historyEntry];

    // Clean additional data
    const cleanedData = { ...additionalData };
    delete cleanedData.isReopen;
    delete cleanedData.reason;

    return await this.workOrders.update(workOrderId, {
      status: normalizedToStatus,
      statusHistory: updatedHistory,
      updatedAt: new Date().toISOString(),
      ...timestampUpdates,
      ...cleanedData,
    });
  }

  async createWorkOrder(order) {
    const id = order.id || `WO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const record = {
      status: 'pending',
      images: [],
      signature: null,
      problemCategories: [],
      priority: 'normal',
      opticalPower: null,
      statusPower: null,
      ...order,
      id,
      createdAt: new Date().toISOString(),
    };
    await this.workOrders.add(record);
    return record;
  }

 
  async getTransferLogsByWorkOrder(workOrderId) {
    return await this.transferLogs.where('workOrderId').equals(workOrderId).sortBy('transferredAt');
  }

  async transferWorkOrder(workOrderId, newTechnician, manager, originalTechnician = null) {
    const order = await this.getWorkOrderById(workOrderId);
    if (!order) throw new Error('WORK_ORDER_NOT_FOUND');
    if (!manager?.permissions?.canTransferOrders) {
      throw new Error('MANAGER_APPROVAL_REQUIRED');
    }
    if (!newTechnician?.id || newTechnician.id === order.assignedTo) {
      throw new Error('INVALID_TECHNICIAN');
    }

    const originalId = order.assignedTo || null;
    const originalName = order.assignedToName || originalTechnician?.name || order.assignedTo || '';
    const now = new Date().toISOString();
    await this.workOrders.update(workOrderId, {
      assignedTo: newTechnician.id,
      assignedToName: newTechnician.name,
      assignedCity: newTechnician.city || '',
      updatedAt: now,
      lastTransferredAt: now,
      lastTransferredBy: manager.id,
    });
    const log = {
      workOrderId,
      ticketName: order.subscriberName,
      area: order.address || '',
      originalTechnicianId: originalId,
      originalTechnicianName: originalName || 'Unassigned',
      newTechnicianId: newTechnician.id,
      newTechnicianName: newTechnician.name,
      transferredById: manager.id,
      transferredByName: manager.name,
      transferredAt: now,
    };
    const id = await this.transferLogs.add(log);
    return { ...log, id };
  }

  // دوال سجلات الأجهزة
  async addHardwareLog(workOrderId, deviceType, serialNumber) {
    return await this.hardwareLogs.add({
      workOrderId,
      deviceType,
      serialNumber,
      scannedAt: new Date().toISOString(),
    });
  }

  async getHardwareLogsByWorkOrder(workOrderId) {
    return await this.hardwareLogs.where('workOrderId').equals(workOrderId).toArray();
  }

  // دوال مزامنة البيانات
  // دورة حياة كل Action في قائمة الانتظار: queued → syncing → synced، أو failed مع
  // الاحتفاظ بمعلومات الخطأ. لا يُحذف أي عنصر من القائمة قبل التأكد من نجاحه (synced).
  async addToSyncQueue(action, payload) {
    return await this.syncQueue.add({
      action,
      payload,
      status: 'queued',
      timestamp: new Date().toISOString(),
    });
  }

  async getQueuedSyncItems() {
    return await this.syncQueue.where('status').equals('queued').toArray();
  }

  async getRecentSyncItems(limit = 20) {
    return await this.syncQueue.orderBy('timestamp').reverse().limit(limit).toArray();
  }

  // extra: بيانات إضافية تُحفظ مع الحالة، مثل { error, failedAt } عند الفشل.
  async updateSyncItemStatus(id, status, extra = {}) {
    return await this.syncQueue.update(id, { status, ...extra });
  }

  async clearSyncedItems() {
    return await this.syncQueue.where('status').equals('synced').delete();
  }

  // تتبع مواقع الفنيين (لوحة المدير)
  async upsertTechnicianLocation(technicianId, data) {
    return await this.technicianLocations.put({
      technicianId,
      updatedAt: new Date().toISOString(),
      ...data,
    });
  }

  async getAllTechnicianLocations() {
    return await this.technicianLocations.toArray();
  }

  // دوال التعليقات على طلبات العمل — لتتبع الحالة أولًا بأول
  async addComment(workOrderId, { authorId, authorName, authorTitle, text }) {
    const record = {
      workOrderId,
      authorId,
      authorName,
      authorTitle: authorTitle || '',
      text,
      createdAt: new Date().toISOString(),
    };
    const id = await this.comments.add(record);
    return { id, ...record };
  }

  async getCommentsByWorkOrder(workOrderId) {
    return await this.comments.where('workOrderId').equals(workOrderId).sortBy('createdAt');
  }

  // دوال الإشعارات — تصل للمدير عند إضافة أي تعليق على أي تذكرة
  async createNotification({ userId, workOrderId, subscriberName, authorName, text }) {
    return await this.notifications.add({
      userId,
      workOrderId,
      subscriberName,
      authorName,
      text,
      read: 0,
      createdAt: new Date().toISOString(),
    });
  }

  async notifyUsersOfComment(userIds, { workOrderId, subscriberName, authorName, text }) {
    for (const userId of userIds) {
      await this.createNotification({ userId, workOrderId, subscriberName, authorName, text });
    }
  }

  async getNotificationsForUser(userId, limit = 30) {
    const list = await this.notifications.where('userId').equals(userId).toArray();
    return list
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async getUnreadNotificationCount(userId) {
    return await this.notifications
      .where('userId')
      .equals(userId)
      .and((n) => n.read === 0)
      .count();
  }

  async markNotificationRead(id) {
    return await this.notifications.update(id, { read: 1 });
  }

  async markAllNotificationsRead(userId) {
    const unread = await this.notifications
      .where('userId')
      .equals(userId)
      .and((n) => n.read === 0)
      .toArray();
    await Promise.all(unread.map((n) => this.notifications.update(n.id, { read: 1 })));
  }

  // دوال جدولة المهام (التقويم)
  async getWorkOrdersByScheduledDate(dateStr) {
    return await this.workOrders.where('scheduledDate').equals(dateStr).toArray();
  }

  async getScheduledWorkOrdersInRange(startDateStr, endDateStr) {
    return await this.workOrders
      .where('scheduledDate')
      .between(startDateStr, endDateStr, true, true)
      .toArray();
  }

  async getAllScheduledWorkOrders() {
    return await this.workOrders.where('scheduledDate').above('').toArray();
  }

  // دوال إدارة مخزون العتاد
  async getAllInventoryItems() {
    return await this.inventoryItems.orderBy('name').toArray();
  }

  async addInventoryItem({ name, category, quantity, unit, minThreshold }) {
    const record = {
      name: String(name || '').trim(),
      category: category || 'Other',
      quantity: Number(quantity) || 0,
      unit: unit || 'pcs',
      minThreshold: Number(minThreshold) || 0,
      createdAt: new Date().toISOString(),
    };
    const id = await this.inventoryItems.add(record);
    return { id, ...record };
  }

  async updateInventoryItem(id, updates) {
    return await this.inventoryItems.update(id, updates);
  }

  async deleteInventoryItem(id) {
    await this.inventoryTransactions.where('itemId').equals(id).delete();
    return await this.inventoryItems.delete(id);
  }

  // تعديل الكمية (إضافة/سحب) مع تسجيل الحركة في سجل المعاملات
  async adjustInventoryStock(itemId, delta, { type, workOrderId, performedById, performedByName, note } = {}) {
    const item = await this.inventoryItems.get(itemId);
    if (!item) throw new Error('ITEM_NOT_FOUND');
    const nextQuantity = Math.max(0, (item.quantity || 0) + delta);
    await this.inventoryItems.update(itemId, { quantity: nextQuantity });
    const record = {
      itemId,
      itemName: item.name,
      delta,
      resultingQuantity: nextQuantity,
      type: type || (delta >= 0 ? 'restock' : 'usage'),
      workOrderId: workOrderId || null,
      performedById: performedById || null,
      performedByName: performedByName || '',
      note: note || '',
      createdAt: new Date().toISOString(),
    };
    const id = await this.inventoryTransactions.add(record);
    return { id, ...record };
  }

  async getRecentInventoryTransactions(limit = 30) {
    return await this.inventoryTransactions.orderBy('createdAt').reverse().limit(limit).toArray();
  }

  // دالة تصدير للاستيراد الأولي للبيانات
  async seedInitialData(workOrdersData) {
    try {
      const count = await this.workOrders.count();
      if (count === 0) {
        await this.workOrders.bulkAdd(workOrdersData);
        console.log('Initial data seeded successfully');
      }
    } catch (error) {
      console.error('Error seeding initial data:', error);
    }
  }

  async seedTechnicianLocations(locationsData) {
    try {
      const count = await this.technicianLocations.count();
      if (count === 0) {
        await this.technicianLocations.bulkAdd(locationsData);
      }
    } catch (error) {
      console.error('Error seeding technician locations:', error);
    }
  }
}

// إنشاء نسخة واحدة من قاعدة البيانات
export const db = new FieldTechDB();

// بيانات أولية للتجربة
export const seedWorkOrders = [
  {
    id: 'WO-2024-001',
    subscriberName: 'Ahmed Mohammed',
    address: 'Riyadh - Al Narjis District - Prince Turki St.',
    phone: '0555123456',
    serviceType: 'Fiber ONT Installation',
    status: 'in_progress',
    priority: 'high',
    assignedTo: 'tech-1',
    problemCategories: ['ONU Replacement'],
    notes: '',
    lat: 24.7136,
    lng: 46.6753,
    opticalPower: null,
    statusPower: null,
    signature: null,
    images: [],
    createdAt: new Date().toISOString(),
  },
  {
    id: 'WO-2024-002',
    subscriberName: 'Sara Abdullah',
    address: 'Riyadh - Al Yasmin District - King Fahd Rd.',
    phone: '0555789012',
    serviceType: 'Router Maintenance',
    status: 'pending',
    priority: 'normal',
    assignedTo: 'tech-1',
    problemCategories: ['High Attenuation'],
    notes: '',
    lat: 24.7746,
    lng: 46.7386,
    opticalPower: null,
    statusPower: null,
    signature: null,
    images: [],
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'WO-2024-003',
    subscriberName: 'Mohammed Al-Omari',
    address: 'Riyadh - Al Sahafah District - Al Takhassusi St.',
    phone: '0555345678',
    serviceType: 'Switch Installation',
    status: 'completed',
    priority: 'normal',
    assignedTo: 'tech-2',
    problemCategories: [],
    notes: '',
    lat: 24.7887,
    lng: 46.7094,
    opticalPower: -20.5,
    statusPower: 'excellent',
    signature: null,
    images: [],
    createdAt: new Date(Date.now() - 172800000).toISOString(),
  },
];

export const seedTechnicianLocations = [
  { technicianId: 'tech-1', name: 'Khalid Al-Fanni', lat: 24.7136, lng: 46.6753, status: 'busy', activeTicket: 'WO-2024-001' },
  { technicianId: 'tech-2', name: 'Salman Al-Qahtani', lat: 24.7887, lng: 46.7094, status: 'available', activeTicket: null },
];

// دالة التهيئة
export const initializeDB = async () => {
  try {
    await db.seedInitialData(seedWorkOrders);
    await db.seedTechnicianLocations(seedTechnicianLocations);
    // Safe migration of existing in-progress status values
    await db.workOrders.toCollection().modify(wo => {
      if (wo.status === 'in-progress') {
        wo.status = 'in_progress';
      }
    });
    console.log('Database initialized successfully and migrated in-progress status values');
  } catch (error) {
    console.error('Database initialization failed:', error);
  }
};
