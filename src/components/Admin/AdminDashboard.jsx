import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  LayoutDashboard,
  ClipboardList,
  Clock3,
  CheckCircle2,
  AlertCircle,
  Users,
  History,
  ChevronLeft,
  UserCog,
  BarChart3,
  Award,
  Boxes,
  XCircle,
} from 'lucide-react';
import { db } from '../../db/dexie-config';
import ProductivityWidget from '../Dashboard/ProductivityWidget';
import TodayTasksBanner from '../Dashboard/TodayTasksBanner';
import TechnicianMap from './TechnicianMap';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getFieldTechnicians } from '../../utils/roleHelpers';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { currentUser, accounts } = useAuth();
  const { t, language } = useLanguage();
  const workOrders = useLiveQuery(() => db.getAllWorkOrders(), []) || [];
  const technicianLocations = useLiveQuery(() => db.getAllTechnicianLocations(), []) || [];
  // Sprint 1: منسق الدعم الفني ليس فنيًا ميدانيًا — لا يجب أن يظهر في تتبع الفنيين
  // حتى لو وُجد له سجل موقع لسبب ما مستقبلًا. GPS الحقيقي مؤجّل لـ Sprint لاحق.
  const technicians = useMemo(() => {
    const fieldTechnicianIds = new Set(getFieldTechnicians(accounts).map((a) => a.id));
    return technicianLocations.filter((loc) => fieldTechnicianIds.has(loc.technicianId));
  }, [technicianLocations, accounts]);
  const syncLog = useLiveQuery(() => db.getRecentSyncItems(8), []) || [];

  const STATUS_LABEL = {
    pending: { text: t('pending'), className: 'status-pending' },
    assigned: { text: t('assigned'), className: 'status-assigned' },
    scheduled: { text: t('scheduled'), className: 'status-scheduled' },
    in_progress: { text: t('inProgress'), className: 'status-in-progress' },
    'in-progress': { text: t('inProgress'), className: 'status-in-progress' },
    blocked: { text: t('blocked'), className: 'status-blocked' },
    completed: { text: t('completed'), className: 'status-completed' },
    cancelled: { text: t('cancelled'), className: 'status-cancelled' },
  };

  const ACTION_LABEL = {
    UPDATE_WORK_ORDER: t('actionUpdateOrder'),
    ADD_HARDWARE_LOG: t('actionAddHardware'),
    ADD_SIGNATURE: t('actionAddSignature'),
    UPLOAD_IMAGE: t('actionUploadImage'),
    CREATE_WORK_ORDER: t('actionCreateTicket'),
    ADD_COMMENT: t('actionAddComment'),
  };

  const SYNC_STATE_LABEL = {
    synced: t('syncedState'),
    failed: t('failedState'),
    pending: t('pendingState'),
  };

  const summary = useMemo(() => {
    const pending = workOrders.filter((o) => o.status === 'pending').length;
    const assigned = workOrders.filter((o) => o.status === 'assigned').length;
    const scheduled = workOrders.filter((o) => o.status === 'scheduled').length;
    const inProgress = workOrders.filter((o) => o.status === 'in_progress' || o.status === 'in-progress').length;
    const blocked = workOrders.filter((o) => o.status === 'blocked').length;
    const completed = workOrders.filter((o) => o.status === 'completed').length;
    const cancelled = workOrders.filter((o) => o.status === 'cancelled').length;
    return { total: workOrders.length, pending, assigned, scheduled, inProgress, blocked, completed, cancelled };
  }, [workOrders]);

  const summaryCards = [
    { label: t('totalOrders'), value: summary.total, icon: ClipboardList, className: 'border-slate-700', status: null },
    { label: t('pending'), value: summary.pending, icon: AlertCircle, className: 'border-amber-500/30', status: 'pending' },
    { label: t('assigned'), value: summary.assigned, icon: Users, className: 'border-sky-500/35', status: 'assigned' },
    { label: t('scheduled'), value: summary.scheduled, icon: History, className: 'border-purple-500/35', status: 'scheduled' },
    { label: t('inProgress'), value: summary.inProgress, icon: Clock3, className: 'border-indigo-500/35', status: 'in_progress' },
    { label: t('blocked'), value: summary.blocked, icon: AlertCircle, className: 'border-rose-500/35', status: 'blocked' },
    { label: t('completed'), value: summary.completed, icon: CheckCircle2, className: 'border-emerald-500/35', status: 'completed' },
    { label: t('cancelled'), value: summary.cancelled, icon: XCircle, className: 'border-slate-500/35', status: 'cancelled' },
  ];

  const recentOrders = workOrders.slice(0, 5);

  return (
    <div className="animate-fade-in space-y-6">
      <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
        <LayoutDashboard className="w-6 h-6 text-indigo-400" />
        {t('adminDashboard')}
      </h2>

      <TodayTasksBanner />

      {/* بطاقات ملخص — كل بطاقة قابلة للنقر لعرض الطلبات المطابقة لحالتها */}
      <div className="grid grid-cols-2 gap-3">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              onClick={() => navigate(card.status ? `/work-orders?status=${card.status}` : '/work-orders')}
              className={`glass-card p-4 border text-right w-full ${card.className}`}
            >
              <Icon className="w-5 h-5 text-slate-400 mb-2" />
              <p className="text-2xl font-extrabold text-white">{card.value}</p>
              <p className="text-xs text-slate-400 mt-0.5">{card.label}</p>
            </button>
          );
        })}
      </div>

      {/* روابط أدوات المدير: التقارير، تقييم الأداء، المخزون */}
      {currentUser?.permissions?.canViewReports && (
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => navigate('/admin/reports')} className="glass-card p-4 text-right flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(129,140,248,0.15)', border: '1px solid rgba(129,140,248,0.35)' }}>
              <BarChart3 className="w-5 h-5 text-indigo-300" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-white text-xs">{t('reportsTitle')}</p>
            </div>
          </button>
          <button onClick={() => navigate('/admin/performance')} className="glass-card p-4 text-right flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.35)' }}>
              <Award className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-white text-xs">{t('performanceTitle')}</p>
            </div>
          </button>
          {currentUser?.permissions?.canManageInventory && (
            <button onClick={() => navigate('/admin/inventory')} className="glass-card p-4 text-right flex items-center gap-3 col-span-2">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(52,211,153,0.15)', border: '1px solid rgba(52,211,153,0.35)' }}>
                <Boxes className="w-5 h-5 text-emerald-300" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-white text-xs">{t('inventoryTitle')}</p>
              </div>
            </button>
          )}
        </div>
      )}

      {/* إدارة الحسابات — للمدير فقط */}
      {currentUser?.permissions?.canManageUsers && (
        <button
          onClick={() => navigate('/admin/users')}
          className="glass-card-strong p-4 w-full flex items-center gap-3 text-right"
        >
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: 'rgba(var(--accent-glow), 0.15)', border: '1px solid rgba(var(--accent-glow), 0.35)' }}
          >
            <UserCog className="w-5 h-5" style={{ color: 'var(--accent-400)' }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-white text-sm">{t('teamManagement')}</p>
            <p className="text-xs text-slate-400">{t('manageTeamDesc')}</p>
          </div>
          <ChevronLeft className="w-4 h-4 text-slate-500 shrink-0" />
        </button>
      )}

      {/* إنتاجية الفريق */}
      <div>
        <h3 className="text-sm font-bold text-slate-300 mb-2.5">{t('teamProductivity')}</h3>
        <ProductivityWidget orders={workOrders} />
      </div>

      {/* تتبع الفنيين */}
      <div>
        <h3 className="text-sm font-bold text-slate-300 mb-2.5 flex items-center gap-1.5">
          <Users className="w-4 h-4" />
          {t('technicianTracking')}
        </h3>
        <TechnicianMap technicians={technicians} />
      </div>

      {/* أحدث الطلبات */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-sm font-bold text-slate-300">{t('recentOrders')}</h3>
          <button
            onClick={() => navigate('/work-orders')}
            className="text-xs text-emerald-300 flex items-center gap-0.5 hover:text-emerald-200"
          >
            {t('viewAll')} <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="space-y-2">
          {recentOrders.map((order) => {
            const status = STATUS_LABEL[order.status] || STATUS_LABEL.pending;
            return (
              <button
                key={order.id}
                onClick={() => navigate(`/work-order/${order.id}`)}
                className="glass-card p-3.5 w-full text-right flex items-center justify-between"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-100 text-sm truncate">{order.subscriberName}</p>
                  <p className="text-[11px] text-slate-500 font-mono">{order.id}</p>
                </div>
                <span className={`status-badge ${status.className} shrink-0`}>{status.text}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* سجل المزامنة اللحظي */}
      <div>
        <h3 className="text-sm font-bold text-slate-300 mb-2.5 flex items-center gap-1.5">
          <History className="w-4 h-4" />
          {t('syncLog')}
        </h3>
        <div className="glass-card divide-y divide-slate-800">
          {syncLog.length === 0 && (
            <p className="p-4 text-center text-sm text-slate-500">{t('noSyncItems')}</p>
          )}
          {syncLog.map((item) => (
            <div key={item.id} className="p-3 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-200">
                  {ACTION_LABEL[item.action] || item.action}
                </p>
                <p className="text-[11px] text-slate-500">
                  {new Date(item.timestamp).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US')}
                </p>
              </div>
              <span
                className={`text-[11px] font-bold px-2 py-1 rounded-full border ${
                  item.status === 'synced'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                    : item.status === 'failed'
                    ? 'bg-red-500/15 text-red-300 border-red-500/40'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                }`}
              >
                {item.status === 'synced' ? SYNC_STATE_LABEL.synced : item.status === 'failed' ? SYNC_STATE_LABEL.failed : SYNC_STATE_LABEL.pending}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
