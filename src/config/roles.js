// تعريف الرتب الوظيفية المستخدمة في العمل الميداني لشركات الإنترنت/الاتصالات.
// عند اختيار المدير لرتبة أثناء إنشاء حساب جديد، تُفعَّل صلاحيات هذه الرتبة تلقائيًا.

// ملاحظة: canEditCompletedOrders يتحكم بمن يستطيع تعديل/إعادة فتح تذكرة بعد إغلاقها (حالة completed).
// وملاحظة: canCreateTickets يتحكم بمن يستطيع إنشاء تذكرة جديدة من الصفر — وهي حصريًا لرتبة
// "منسق الدعم الفني" الآن: هو من يستقبل بلاغ المشترك، يفتح التذكرة، يحدد الفني المسؤول
// عنها بناءً على مدينة المهمة (عبر canAssignOrders)، ويحدد يوم التنفيذ. لا رتبة أخرى — ولا
// حتى المدير — تستطيع إنشاء تذكرة جديدة من الصفر.
// وملاحظة: canTransferOrders يتحكم بمن يستطيع نقل تذكرة قائمة من فني لآخر بعد إسنادها —
// وهي حصريًا لرتبة "مدير الصيانة الميدانية".
export const ROLES = [
  {
    id: 'manager',
    labelAr: 'مدير الصيانة الميدانية',
    labelEn: 'Field Maintenance Manager',
    baseRole: 'admin', // يتحكم بالتوجيه (لوحة المدير مقابل واجهة الفني)
    badgeAr: 'مدير',
    badgeEn: 'Manager',
    permissions: {
      canManageUsers: true,
      canViewAllOrders: true,
      canAssignOrders: true,
      canTransferOrders: true,
      canEditCompletedOrders: true,
      canViewReports: true,
      canManageInventory: true,
      canCreateTickets: false,
    },
  },
  {
    id: 'supervisor',
    labelAr: 'مشرف ميداني',
    labelEn: 'Field Supervisor',
    baseRole: 'admin',
    badgeAr: 'مشرف',
    badgeEn: 'Supervisor',
    // يراجع التذاكر ويطّلع على كل شيء، لكنه لا يُنشئ تذاكر جديدة ولا ينقلها بين
    // الفنيين — هاتان الصلاحيتان محصورتان بمنسق الدعم والمدير على التوالي.
    permissions: {
      canManageUsers: true,
      canViewAllOrders: true,
      canAssignOrders: true,
      canTransferOrders: false,
      canEditCompletedOrders: true,
      canViewReports: true,
      canManageInventory: true,
      canCreateTickets: false,
    },
  },
  {
    id: 'senior_technician',
    labelAr: 'فني ميداني أول',
    labelEn: 'Senior Field Technician',
    baseRole: 'technician',
    badgeAr: 'فني أول',
    badgeEn: 'Senior Tech',
    permissions: {
      canManageUsers: false,
      canViewAllOrders: false,
      canAssignOrders: false,
      canEditCompletedOrders: false,
      canViewReports: false,
      canCreateTickets: false,
    },
  },
  {
    id: 'field_technician',
    labelAr: 'فني ميداني',
    labelEn: 'Field Technician',
    baseRole: 'technician',
    badgeAr: 'فني',
    badgeEn: 'Technician',
    permissions: {
      canManageUsers: false,
      canViewAllOrders: false,
      canAssignOrders: false,
      canEditCompletedOrders: false,
      canViewReports: false,
      canCreateTickets: false,
    },
  },
  {
    id: 'network_technician',
    labelAr: 'فني صيانة شبكات',
    labelEn: 'Network Maintenance Technician',
    baseRole: 'technician',
    badgeAr: 'فني شبكات',
    badgeEn: 'Network Tech',
    permissions: {
      canManageUsers: false,
      canViewAllOrders: false,
      canAssignOrders: false,
      canEditCompletedOrders: false,
      canViewReports: false,
      canCreateTickets: false,
    },
  },
  {
    id: 'fiber_technician',
    labelAr: 'فني ألياف بصرية',
    labelEn: 'Fiber Optic Technician',
    baseRole: 'technician',
    badgeAr: 'فني ألياف',
    badgeEn: 'Fiber Tech',
    permissions: {
      canManageUsers: false,
      canViewAllOrders: false,
      canAssignOrders: false,
      canEditCompletedOrders: false,
      canViewReports: false,
      canCreateTickets: false,
    },
  },
  {
    id: 'support_coordinator',
    labelAr: 'منسق الدعم الفني',
    labelEn: 'Technical Support Coordinator',
    // Sprint 1: لا يجوز أن يكون baseRole هنا 'technician' — فمنسق الدعم الفني ليس فنيًا
    // ميدانيًا، ولا يجب أن يظهر تلقائيًا في أي قائمة/إحصائية/أداة خاصة بالفنيين
    // الميدانيين (راجع src/utils/roleHelpers.js: isFieldTechnician تستثنيه صراحةً بغض
    // النظر عن قيمة هذا الحقل). baseRole هنا يُستخدم فقط لتوجيه التخطيط العام
    // (لوحة المدير مقابل واجهة الفني)، ونعطيه قيمة مستقلة خاصة به.
    baseRole: 'coordinator',
    badgeAr: 'منسق دعم',
    badgeEn: 'Coordinator',
    // الوحيد القادر على إنشاء تذكرة جديدة: يفتحها، يسند الفني المسؤول عنها بحسب
    // مدينة المهمة، ويحدد يوم التنفيذ. لا يملك صلاحية نقل تذكرة قائمة بين الفنيين
    // (canTransferOrders) — تلك محصورة بالمدير.
    permissions: {
      canManageUsers: false,
      canViewAllOrders: true,
      canAssignOrders: true,
      canTransferOrders: false,
      canViewReports: true,
      canCreateTickets: true,
    },
  },
];

export const getRoleById = (id) => ROLES.find((r) => r.id === id) || ROLES[3];

export const ROLE_AVATAR_COLORS = [
  'from-emerald-500 to-teal-600',
  'from-sky-500 to-indigo-600',
  'from-indigo-500 to-purple-600',
  'from-amber-500 to-orange-600',
  'from-rose-500 to-pink-600',
  'from-cyan-500 to-blue-600',
  'from-fuchsia-500 to-purple-600',
  'from-lime-500 to-emerald-600',
];

export const pickAvatarColor = (seed) => {
  const idx = Math.abs(
    String(seed)
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  ) % ROLE_AVATAR_COLORS.length;
  return ROLE_AVATAR_COLORS[idx];
};

export const initialsFromName = (name) => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}.${parts[1][0]}`;
};
