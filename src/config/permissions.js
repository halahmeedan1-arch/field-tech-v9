// مصدر مركزي واحد للصلاحيات (Permissions Matrix) — Sprint 1.
// هذا الملف لا يستبدل حقل `permissions` الموجود في src/config/roles.js (الذي يقود
// أجزاء أخرى من الواجهة مثل canManageUsers/canAssignOrders/canCreateTickets وغيرها)،
// بل يضيف طبقة صلاحيات محددة على مستوى "الإجراء" (Action-level) تُستخدم في الحراسات
// (Guards) الجديدة المطلوبة في Sprint 1: التوقيع، إضافة العتاد، بدء المهمة، الإكمال...
//
// أربع مجموعات صلاحيات فقط، تطابق الأدوار الرسمية الأربعة:
// manager | supervisor | support_coordinator | technician
// ملاحظة: كل رتب الفنيين الميدانيين (senior_technician, field_technician,
// network_technician, fiber_technician) تنتمي جميعها لمجموعة "technician" هنا —
// فهي جميعًا فنيون ميدانيون حقيقيون بنفس الصلاحيات. أما support_coordinator فله
// مجموعته الخاصة المستقلة تمامًا، ولا يُعامل كفني ميداني في أي مكان.

export const PERMISSIONS = {
  VIEW_ALL_WORK_ORDERS: 'VIEW_ALL_WORK_ORDERS',
  VIEW_ASSIGNED_WORK_ORDERS: 'VIEW_ASSIGNED_WORK_ORDERS',
  CREATE_WORK_ORDER: 'CREATE_WORK_ORDER',
  ASSIGN_WORK_ORDER: 'ASSIGN_WORK_ORDER',
  TRANSFER_WORK_ORDER: 'TRANSFER_WORK_ORDER',
  EDIT_WORK_ORDER_ADMIN: 'EDIT_WORK_ORDER_ADMIN',
  EDIT_WORK_ORDER_NOTES: 'EDIT_WORK_ORDER_NOTES',
  CHANGE_PRIORITY: 'CHANGE_PRIORITY',
  CHANGE_WORK_ORDER_STATUS: 'CHANGE_WORK_ORDER_STATUS',
  START_WORK_ORDER: 'START_WORK_ORDER',
  ADD_HARDWARE: 'ADD_HARDWARE',
  SCAN_HARDWARE: 'SCAN_HARDWARE',
  RUN_SIGNAL_TEST: 'RUN_SIGNAL_TEST',
  ADD_COMMENT: 'ADD_COMMENT',
  SIGN_WORK_ORDER: 'SIGN_WORK_ORDER',
  COMPLETE_WORK_ORDER: 'COMPLETE_WORK_ORDER',
  DOWNLOAD_WORK_ORDER_PDF: 'DOWNLOAD_WORK_ORDER_PDF',
  VIEW_REPORTS: 'VIEW_REPORTS',
  VIEW_PERFORMANCE: 'VIEW_PERFORMANCE',
  VIEW_TECHNICIAN_MAP: 'VIEW_TECHNICIAN_MAP',
};

const P = PERMISSIONS;

// المصفوفة الرسمية — لا تُعطَ صلاحية لأي دور لمجرد أن الواجهة قد تحتاجها.
const ROLE_GROUP_PERMISSIONS = {
  manager: [
    P.VIEW_ALL_WORK_ORDERS,
    P.TRANSFER_WORK_ORDER,
    P.ADD_COMMENT,
    P.EDIT_WORK_ORDER_ADMIN,
    P.VIEW_REPORTS,
    P.VIEW_PERFORMANCE,
    P.VIEW_TECHNICIAN_MAP,
    P.DOWNLOAD_WORK_ORDER_PDF,
    // ملاحظة: CHANGE_PRIORITY غير ممنوحة للمدير في هذه المرحلة عن قصد —
    // Priority غير قابلة للتغيير من أي طرف في Sprint 1.
  ],
  supervisor: [
    P.VIEW_ALL_WORK_ORDERS,
    P.ADD_COMMENT,
    P.DOWNLOAD_WORK_ORDER_PDF,
    P.VIEW_REPORTS,
    P.VIEW_PERFORMANCE,
    P.VIEW_TECHNICIAN_MAP,
  ],
  support_coordinator: [
    P.CREATE_WORK_ORDER,
    P.ASSIGN_WORK_ORDER,
    P.ADD_COMMENT,
    P.DOWNLOAD_WORK_ORDER_PDF,
    P.VIEW_ALL_WORK_ORDERS,
  ],
  technician: [
    P.VIEW_ASSIGNED_WORK_ORDERS,
    P.EDIT_WORK_ORDER_NOTES,
    P.START_WORK_ORDER,
    P.ADD_HARDWARE,
    P.SCAN_HARDWARE,
    P.RUN_SIGNAL_TEST,
    P.ADD_COMMENT,
    P.SIGN_WORK_ORDER,
    P.COMPLETE_WORK_ORDER,
  ],
};

const FIELD_TECHNICIAN_ROLE_IDS = [
  'senior_technician',
  'field_technician',
  'network_technician',
  'fiber_technician',
];

// يحدد "مجموعة الصلاحيات" الرسمية لمستخدم بناءً على roleId (وليس على baseRole/role
// النصي العام الذي يُستخدم فقط للتوجيه بين واجهة المدير وواجهة الفني).
export const getPermissionGroup = (user) => {
  if (!user) return null;
  if (user.roleId === 'manager') return 'manager';
  if (user.roleId === 'supervisor') return 'supervisor';
  if (user.roleId === 'support_coordinator') return 'support_coordinator';
  if (FIELD_TECHNICIAN_ROLE_IDS.includes(user.roleId)) return 'technician';
  return null;
};

export const hasPermission = (user, permission) => {
  const group = getPermissionGroup(user);
  if (!group) return false;
  return ROLE_GROUP_PERMISSIONS[group]?.includes(permission) ?? false;
};

export const getPermissionsForUser = (user) => {
  const group = getPermissionGroup(user);
  return group ? [...ROLE_GROUP_PERMISSIONS[group]] : [];
};
