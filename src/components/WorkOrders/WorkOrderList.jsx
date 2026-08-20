import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardList, MapPin, Zap, CheckCircle2, ListChecks } from 'lucide-react';
import { useWorkOrders } from '../../hooks/useWorkOrders';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { isFieldTechnician, getFieldTechnicians } from '../../utils/roleHelpers';
import ProductivityWidget from '../Dashboard/ProductivityWidget';
import TodayTasksBanner from '../Dashboard/TodayTasksBanner';

const OrderCard = ({ order, onClick, t }) => {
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
  const status = STATUS_LABEL[order.status] || STATUS_LABEL.pending;
  return (
    <button onClick={onClick} className="glass-card p-4 w-full text-right block">
      <div className="flex items-start justify-between mb-2 gap-2">
        <h3 className="font-bold text-slate-100">{order.subscriberName}</h3>
        <div className="flex items-center gap-1.5 shrink-0">
          {order.priority === 'high' && (
            <span className="flex items-center gap-0.5 text-[10px] font-extrabold text-red-300 bg-red-950 border border-red-500/50 px-1.5 py-0.5 rounded-full">
              <Zap className="w-2.5 h-2.5" />
              {t('urgentBadge')}
            </span>
          )}
          <span className={`status-badge ${status.className}`}>{status.text}</span>
        </div>
      </div>
      <p className="text-sm text-slate-400 mb-1">{order.serviceType}</p>
      <p className="text-xs text-slate-500 flex items-center gap-1">
        <MapPin className="w-3 h-3" />
        {order.address}
      </p>
      <p className="text-xs text-slate-600 mt-2 font-mono">{order.id}</p>
    </button>
  );
};

const WorkOrderList = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const statusFilter = searchParams.get('status'); // pending | in-progress | completed | null
  const { currentUser, accounts } = useAuth();
  const { t } = useLanguage();
  const { workOrders } = useWorkOrders();

  if (workOrders === undefined) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-400">{t('loadingText')}</p>
      </div>
    );
  }

  const isTech = isFieldTechnician(currentUser);
  // من يملك صلاحية canViewAllOrders (المدير، المشرف، ومنسق الدعم الفني) يرى كل
  // التذاكر. أي فني آخر يرى فقط التذاكر المسندة إليه تحديدًا.
  const canSeeAll = !!currentUser?.permissions?.canViewAllOrders;
  const scopedOrders = canSeeAll
    ? workOrders
    : workOrders.filter((o) => o.assignedTo === currentUser?.id);

  const isCompletedView = statusFilter === 'completed';

  // الصفحة الرئيسية (بدون فلتر) لا تعرض المهام المكتملة أو الملغاة أبدًا — هذه تنتقل إلى
  // قسم "المهام المكتملة" المستقل عبر الرابط أدناه.
  const visibleOrders = statusFilter
    ? scopedOrders.filter((o) => o.status === statusFilter || (statusFilter === 'in_progress' && o.status === 'in-progress'))
    : scopedOrders.filter((o) => o.status !== 'completed' && o.status !== 'cancelled');

  const STATUS_LABEL = {
    pending: t('pending'),
    assigned: t('assigned'),
    scheduled: t('scheduled'),
    in_progress: t('inProgress'),
    'in-progress': t('inProgress'),
    blocked: t('blocked'),
    completed: t('completed'),
    cancelled: t('cancelled'),
  };

  const heading = statusFilter
    ? (STATUS_LABEL[statusFilter] || t('workOrders'))
    : canSeeAll
    ? t('allWorkOrders')
    : t('myAssignedOrders');

  // عرض "المهام المكتملة" لمن يرى كل التذاكر (مدير/مشرف/منسق دعم): مجمّع حسب كل
  // فني — مهامه المكتملة، ومهامه التي لم تُحل بعد (قيد الانتظار/قيد التنفيذ).
  const groupedByTechnician = isCompletedView && canSeeAll
    ? getFieldTechnicians(accounts).map((tech) => ({
        tech,
        completedOrders: workOrders.filter((o) => o.assignedTo === tech.id && o.status === 'completed'),
        unresolvedOrders: workOrders.filter((o) => o.assignedTo === tech.id && o.status !== 'completed'),
      })).filter((g) => g.completedOrders.length > 0 || g.unresolvedOrders.length > 0)
    : null;

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
          {isCompletedView ? (
            <CheckCircle2 className="w-6 h-6" style={{ color: 'var(--accent-400)' }} />
          ) : (
            <ClipboardList className="w-6 h-6" style={{ color: 'var(--accent-400)' }} />
          )}
          {isCompletedView ? t('completedTasksTitle') : heading}
        </h2>
        {!statusFilter && (
          <button
            onClick={() => navigate('/work-orders?status=completed')}
            className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5 shrink-0"
          >
            <ListChecks className="w-3.5 h-3.5" />
            {t('completedTasks')}
          </button>
        )}
        {isCompletedView && (
          <button onClick={() => navigate('/work-orders')} className="btn-secondary text-xs py-1.5 px-3 shrink-0">
            {t('backToActiveOrders')}
          </button>
        )}
      </div>

      {isTech && !statusFilter && (
        <>
          <TodayTasksBanner />
          <ProductivityWidget orders={visibleOrders} />
        </>
      )}

      {groupedByTechnician ? (
        groupedByTechnician.length === 0 ? (
          <div className="text-center py-16 animate-fade-in">
            <p className="text-slate-500 text-lg">{t('noOrdersNow')}</p>
          </div>
        ) : (
          <div className="space-y-5">
            {groupedByTechnician.map(({ tech, completedOrders, unresolvedOrders }) => (
              <div key={tech.id} className="glass-card-strong p-4 space-y-3">
                <h3 className="font-bold text-slate-100 text-sm">{tech.name}</h3>

                <div>
                  <p className="text-xs font-bold text-emerald-300 mb-2 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t('completedTasks')} ({completedOrders.length})
                  </p>
                  {completedOrders.length === 0 ? (
                    <p className="text-xs text-slate-500">{t('noCompletedYet')}</p>
                  ) : (
                    <div className="space-y-2">
                      {completedOrders.map((order) => (
                        <OrderCard key={order.id} order={order} t={t} onClick={() => navigate(`/work-order/${order.id}`)} />
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-xs font-bold text-amber-300 mb-2">
                    {t('unresolvedTasks')} ({unresolvedOrders.length})
                  </p>
                  {unresolvedOrders.length === 0 ? (
                    <p className="text-xs text-slate-500">{t('noUnresolvedTasks')}</p>
                  ) : (
                    <div className="space-y-2">
                      {unresolvedOrders.map((order) => (
                        <OrderCard key={order.id} order={order} t={t} onClick={() => navigate(`/work-order/${order.id}`)} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : visibleOrders.length === 0 ? (
        <div className="text-center py-16 animate-fade-in">
          <p className="text-slate-500 text-lg">{isCompletedView ? t('noCompletedYet') : t('noOrdersNow')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleOrders.map((order) => (
            <OrderCard key={order.id} order={order} t={t} onClick={() => navigate(`/work-order/${order.id}`)} />
          ))}
        </div>
      )}
    </div>
  );
};

export default WorkOrderList;
