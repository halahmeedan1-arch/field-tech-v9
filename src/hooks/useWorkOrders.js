import { useState, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/dexie-config';
import { syncManager } from '../db/sync-manager';

export const useWorkOrders = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const workOrders = useLiveQuery(
    () => db.getAllWorkOrders(),
    []
  );

  const getWorkOrdersByStatus = useCallback(async (status) => {
    setLoading(true);
    try {
      return await db.getWorkOrdersByStatus(status);
    } catch (err) {
      setError(err);
      console.error('Error fetching work orders:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // كان هذا التحديث يكتب مباشرة في جدول workOrders دون إضافة العملية
  // إلى syncQueue، فالتغييرات المحلية كانت تُفقد ولا تُزامَن مع
  // الخادم أبدًا رغم أن التطبيق مبني بالكامل على فكرة offline-first.
  const updateWorkOrder = useCallback(async (id, updates) => {
    setLoading(true);
    try {
      await db.workOrders.update(id, {
        ...updates,
        updatedAt: new Date().toISOString()
      });
      await syncManager.addToQueue('UPDATE_WORK_ORDER', { id, ...updates });
      return true;
    } catch (err) {
      setError(err);
      console.error('Error updating work order:', err);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const getWorkOrderById = useCallback(async (id) => {
    setLoading(true);
    try {
      return await db.getWorkOrderById(id);
    } catch (err) {
      setError(err);
      console.error('Error fetching work order:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    workOrders,
    loading,
    error,
    getWorkOrdersByStatus,
    updateWorkOrder,
    getWorkOrderById
  };
};
