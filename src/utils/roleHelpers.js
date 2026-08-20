// Helpers مركزية لتصنيف الأدوار والتحقق من ملكية طلبات العمل — Sprint 1.
// الهدف: عدم تكرار `user.role === 'technician'` أو ما شابه في كل ملف (وهذا بالتحديد
// ما كان يسبب معاملة منسق الدعم الفني (support_coordinator) كأنه فني ميداني في عدة
// أماكن). كل تحقق من نوع الدور يجب أن يمر من هنا.

import { PERMISSIONS, hasPermission } from '../config/permissions';

const FIELD_TECHNICIAN_ROLE_IDS = [
  'senior_technician',
  'field_technician',
  'network_technician',
  'fiber_technician',
];

// فني ميداني حقيقي فقط — يُستثنى support_coordinator صراحةً حتى لو تغيّرت
// تفاصيل الأدوار الأخرى مستقبلًا.
export const isFieldTechnician = (user) =>
  !!user && FIELD_TECHNICIAN_ROLE_IDS.includes(user.roleId) && user.roleId !== 'support_coordinator';

export const isSupportCoordinator = (user) => !!user && user.roleId === 'support_coordinator';

export const isManager = (user) => !!user && user.roleId === 'manager';

export const isSupervisor = (user) => !!user && user.roleId === 'supervisor';

// يُستخدم في كل قائمة هدفها "الفنيون الميدانيون" فقط: UserManagement، PerformanceView،
// TechnicianMap، NewTicket، WorkOrderDetail... بدل تكرار users.filter(u => u.role === 'technician').
export const getFieldTechnicians = (users = []) => users.filter(isFieldTechnician);

// هل يستطيع المستخدم رؤية طلب العمل هذا على الإطلاق؟
// - من يملك VIEW_ALL_WORK_ORDERS (مدير/مشرف/منسق دعم) يرى أي طلب.
// - الفني الميداني يرى فقط الطلب المسند إليه تحديدًا.
export const canViewWorkOrder = (user, workOrder) => {
  if (!user || !workOrder) return false;
  if (hasPermission(user, PERMISSIONS.VIEW_ALL_WORK_ORDERS)) return true;
  return canAccessAssignedWorkOrder(user, workOrder);
};

// الحارس الأهم في Sprint 1: هل هذا المستخدم هو الفني المسند إليه طلب العمل تحديدًا؟
// يُستخدم في كل إجراء حصري للفني (توقيع، مسح عتاد، بدء مهمة، إكمال).
export const canAccessAssignedWorkOrder = (user, workOrder) => {
  if (!user || !workOrder) return false;
  if (!isFieldTechnician(user)) return false;
  return user.id === workOrder.assignedTo;
};

// حارس بدء المهمة — فني ميداني مسند إليه الطلب فقط، ولم تُغلق التذكرة بعد.
export const canStartWorkOrder = (user, workOrder) => {
  if (!workOrder) return false;
  if (!hasPermission(user, PERMISSIONS.START_WORK_ORDER)) return false;
  if (!canAccessAssignedWorkOrder(user, workOrder)) return false;
  return workOrder.status !== 'completed';
};

// حارس إضافة/مسح العتاد — نفس شرط بدء المهمة.
export const canManageHardware = (user, workOrder) => {
  if (!workOrder) return false;
  if (!hasPermission(user, PERMISSIONS.ADD_HARDWARE)) return false;
  if (!canAccessAssignedWorkOrder(user, workOrder)) return false;
  return workOrder.status !== 'completed';
};

// حارس التوقيع — الحالة المسموحة الوحيدة:
// currentUser فني ميداني AND currentUser.id === workOrder.assignedTo AND workOrder.status !== 'completed'
export const canSignWorkOrder = (user, workOrder) => {
  if (!workOrder) return false;
  if (!hasPermission(user, PERMISSIONS.SIGN_WORK_ORDER)) return false;
  if (!canAccessAssignedWorkOrder(user, workOrder)) return false;
  return workOrder.status !== 'completed';
};

// حارس إكمال التذكرة — فني ميداني + مسند إليه + غير مكتملة + بيانات مطلوبة موجودة + توقيع موجود.
export const canCompleteWorkOrder = (user, workOrder, { hasSignature = false } = {}) => {
  if (!workOrder) return false;
  if (!hasPermission(user, PERMISSIONS.COMPLETE_WORK_ORDER)) return false;
  if (!canAccessAssignedWorkOrder(user, workOrder)) return false;
  if (workOrder.status === 'completed') return false;
  if (!workOrder.subscriberName || !workOrder.serviceType) return false; // البيانات المطلوبة
  if (!hasSignature) return false;
  return true;
};
