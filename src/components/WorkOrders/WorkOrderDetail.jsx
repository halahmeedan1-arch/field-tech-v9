import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { MapPin, Activity, Phone, Zap, CheckCircle2, AlertTriangle, XCircle, UserRound, ArrowRightLeft, Pencil, Save, X, History, CalendarClock, Lock, LockOpen, Download, Loader2 } from 'lucide-react';
import { db } from '../../db/dexie-config';
import { syncManager } from '../../db/sync-manager';
import { openMapApp } from '../../utils/geoUtils';
import { validateOpticalPower } from '../../utils/validators';
import { toDateStr } from '../../utils/dateUtils';
import { generateCompletionCertificate } from '../../utils/certificateUtils';
import HardwareLog from '../Scanner/HardwareLog';
import WorkOrderComments from './WorkOrderComments';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { isFieldTechnician, canViewWorkOrder, getFieldTechnicians } from '../../utils/roleHelpers';
import { PERMISSIONS, hasPermission } from '../../config/permissions';

const WorkOrderDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const { currentUser, accounts } = useAuth();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [transferLogs, setTransferLogs] = useState([]);
  const [transferTo, setTransferTo] = useState('');
  const [editing, setEditing] = useState(false);
  const [editNotes, setEditNotes] = useState('');
  const [editServiceType, setEditServiceType] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editPriority, setEditPriority] = useState('normal');
  const [editScheduledDate, setEditScheduledDate] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [message, setMessage] = useState('');

  // isManager هنا تعني "مستخدم بصلاحيات مدير" — أي مدير أو مشرف ميداني يملك صلاحية
  // canTransferOrders، وليس بالضرورة رتبة "مدير" حرفيًا.
  const isManager = !!currentUser?.permissions?.canTransferOrders;
  const isAssignedTech = isFieldTechnician(currentUser) && order?.assignedTo === currentUser?.id;
  const isCompletedOrCancelled = order?.status === 'completed' || order?.status === 'cancelled';
  const isCompleted = order?.status === 'completed';
  // تعديل إداري كامل (نوع الخدمة/العنوان/الجدولة) محصور بالمدير فقط (EDIT_WORK_ORDER_ADMIN).
  // الفني المسؤول يملك فقط EDIT_WORK_ORDER_NOTES: يستطيع تعديل الملاحظات لتذكرته طالما
  // لم تُغلق بعد — ولا يستطيع تغيير نوع الخدمة، العنوان، أو الأولوية (Priority).
  const canAdminEdit = isManager;
  const canNotesEdit = isAssignedTech && !isCompletedOrCancelled;
  const canEdit = canAdminEdit || canNotesEdit;
  const canReopen = isManager && isCompleted && currentUser?.permissions?.canEditCompletedOrders;
  const isLockedForTech = isCompletedOrCancelled && !isManager;
  const canEditSchedule = canAdminEdit && currentUser?.permissions?.canAssignOrders;
  // الوصول لتفاصيل هذه التذكرة أصلًا: صاحب VIEW_ALL_WORK_ORDERS أو الفني المسند إليه فقط.
  const canView = canViewWorkOrder(currentUser, order);
  // إظهار زر "إكمال وتوقيع" حصريًا للفني الميداني المسند إليه التذكرة وطالما لم تكتمل بعد.
  const canGoToSignature = isFieldTechnician(currentUser) && order?.assignedTo === currentUser?.id && order?.status === 'in_progress';
  // فحص الإشارة (RUN_SIGNAL_TEST) أداة فنيين ميدانيين فقط.
  const canRunSignalTest = isFieldTechnician(currentUser);
  // تنزيل شهادة إنجاز الطلب (PDF/صورة) — للمدير والمشرف ومنسق الدعم فقط، وفقط بعد
  // اكتمال الطلب فعليًا (وجود توقيع المشترك).
  const canDownloadPdf = hasPermission(currentUser, PERMISSIONS.DOWNLOAD_WORK_ORDER_PDF);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  // New Lifecycle features states
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [blockNote, setBlockNote] = useState('');
  const [blockError, setBlockError] = useState('');

  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [rescheduleTech, setRescheduleTech] = useState('');
  const [rescheduling, setRescheduling] = useState(false);
  const [rescheduleError, setRescheduleError] = useState('');

  const isAdminOrCoordinator = currentUser && ['manager', 'supervisor', 'support_coordinator'].includes(currentUser.roleId);

  const canStart = isAssignedTech && (order?.status === 'assigned' || order?.status === 'scheduled');
  const canBlock = isAssignedTech && order?.status === 'in_progress';
  const canReschedule = order?.status === 'blocked' && (
    currentUser?.roleId === 'support_coordinator' ||
    (currentUser?.roleId === 'manager' && !!currentUser?.permissions?.canAssignOrders)
  );

  const downloadPdf = async () => {
    if (!order) return;
    setDownloadingPdf(true);
    try {
      const cert = await generateCompletionCertificate(order);
      const link = document.createElement('a');
      link.href = cert;
      link.download = `certificate-${order.id}.png`;
      link.click();
    } catch (e) {
      console.error('Certificate generation failed', e);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const load = async () => {
    const data = await db.getWorkOrderById(id);
    setOrder(data);
    if (data) {
      setEditNotes(data.notes || '');
      setEditServiceType(data.serviceType || '');
      setEditAddress(data.address || '');
      setEditPriority(data.priority || 'normal');
      setEditScheduledDate(data.scheduledDate || '');
      setTransferLogs(await db.getTransferLogsByWorkOrder(id));
    }
    setLoading(false);
  };

  useEffect(() => {
    let mounted = true;
    (async () => {
      const data = await db.getWorkOrderById(id);
      if (!mounted) return;
      setOrder(data);
      if (data) {
        setEditNotes(data.notes || '');
        setEditServiceType(data.serviceType || '');
        setEditAddress(data.address || '');
        setEditPriority(data.priority || 'normal');
        setEditScheduledDate(data.scheduledDate || '');
        setTransferLogs(await db.getTransferLogsByWorkOrder(id));
      }
      setLoading(false);
    })();
    return () => { mounted = false; };
  }, [id]);

  if (loading) return <div className="text-center py-12"><p className="text-slate-400">{t('loadingText')}</p></div>;
  if (!order) return <div className="text-center py-12"><p className="text-slate-400">{t('orderNotFound')}</p></div>;

  // Ownership Guard (Sprint 1, Test 1): فني ميداني لا يملك VIEW_ALL_WORK_ORDERS ولا يفتح
  // تذكرة فني آخر عبر الرابط المباشر — حتى لو عرف رقم التذكرة.
  if (!canViewWorkOrder(currentUser, order)) {
    return (
      <div className="glass-card-strong p-6 text-center space-y-2">
        <Lock className="w-6 h-6 mx-auto text-slate-400" />
        <p className="text-slate-300 text-sm font-semibold">{t('forbiddenSection')}</p>
      </div>
    );
  }

  const STATUS_LABEL = {
    pending: { text: t('pending'), className: 'status-pending' },
    assigned: { text: t('assigned'), className: 'status-assigned' },
    scheduled: { text: t('scheduled'), className: 'status-scheduled' },
    in_progress: { text: t('inProgress'), className: 'status-in-progress' },
    blocked: { text: t('blocked'), className: 'status-blocked' },
    completed: { text: t('completed'), className: 'status-completed' },
    cancelled: { text: t('cancelled'), className: 'status-cancelled' },
  };
  const POWER_BADGE = {
    excellent: { className: 'power-badge-excellent', Icon: CheckCircle2 },
    warning: { className: 'power-badge-warning', Icon: AlertTriangle },
    critical: { className: 'power-badge-critical', Icon: XCircle },
  };
  const status = STATUS_LABEL[order.status] || STATUS_LABEL.pending;
  const powerCheck = order.opticalPower != null ? validateOpticalPower(order.opticalPower) : null;
  const powerBadge = powerCheck ? POWER_BADGE[powerCheck.level] : null;
  const technicians = getFieldTechnicians(accounts).filter((a) => a.id !== order.assignedTo);

  const saveEdit = async () => {
    setSavingEdit(true); setMessage('');
    try {
      // Sprint 1: Priority غير قابلة للتغيير من أي طرف (لا فني ولا حتى مدير) — لذا لا تُدرج
      // ضمن التحديثات مهما كانت قيمة editPriority في الواجهة.
      const updates = { notes: editNotes, updatedAt: new Date().toISOString(), editedAfterCompletion: order.status === 'completed' };
      if (canAdminEdit) {
        updates.serviceType = editServiceType;
        updates.address = editAddress;
      }
      if (canEditSchedule) updates.scheduledDate = editScheduledDate || null;
      await db.transitionWorkOrderStatus(id, order.status, currentUser, updates);
      await syncManager.addToQueue('UPDATE_WORK_ORDER', { id, ...updates, editedBy: currentUser.id });
      await load(); setEditing(false); setMessage(t('ticketUpdated'));
    } catch (e) {
      console.error(e); setMessage(t('ticketUpdateError'));
    } finally { setSavingEdit(false); }
  };

  const reopenTicket = async () => {
    if (!canReopen) return;
    try {
      await db.transitionWorkOrderStatus(id, 'in_progress', currentUser, {
        isReopen: true,
        reopenedAt: new Date().toISOString(),
        reopenedBy: currentUser.id,
      });
      await syncManager.addToQueue('REOPEN_WORK_ORDER', { id, reopenedBy: currentUser.id });
      if (order.assignedTo) {
        await db.createNotification({
          userId: order.assignedTo,
          workOrderId: id,
          subscriberName: order.subscriberName,
          authorName: currentUser.name,
          text: t('ticketReopenedNotification'),
        });
      }
      await load();
      setMessage(t('ticketReopened'));
    } catch (e) {
      console.error(e);
    }
  };

  const handleStartTask = async () => {
    try {
      await db.transitionWorkOrderStatus(order.id, 'in_progress', currentUser);
      await syncManager.addToQueue('START_WORK_ORDER', {
        id: order.id,
        startedAt: new Date().toISOString(),
        startedBy: currentUser.id,
      });
      await load();
      setMessage(t('ticketUpdated'));
    } catch (e) {
      console.error(e);
      setMessage(e.message || t('ticketUpdateError'));
    }
  };

  const handleCancelTask = async () => {
    if (!window.confirm(t('confirmCancel') || 'Are you sure you want to cancel this task?')) return;
    try {
      await db.transitionWorkOrderStatus(order.id, 'cancelled', currentUser, { reason: 'Cancelled by administrative user' });
      await syncManager.addToQueue('UPDATE_WORK_ORDER', { id: order.id, status: 'cancelled', cancelledBy: currentUser.id });
      await load();
      setMessage(t('ticketUpdated'));
    } catch (e) {
      console.error(e);
      setMessage(e.message || t('ticketUpdateError'));
    }
  };

  const transfer = async () => {
    if (!transferTo) return;
    const target = accounts.find((a) => a.id === transferTo);
    if (!target || !isManager) return;
    try {
      const original = accounts.find((a) => a.id === order.assignedTo) || null;
      const log = await db.transferWorkOrder(id, target, currentUser, original);
      await syncManager.addToQueue('TRANSFER_WORK_ORDER', log);
      await db.createNotification({ userId: target.id, workOrderId: id, subscriberName: order.subscriberName, authorName: currentUser.name, text: t('ticketTransferredNotification') });
      await load(); setTransferTo(''); setMessage(t('ticketTransferred'));
    } catch (e) {
      console.error(e); setMessage(t('managerApprovalRequired'));
    }
  };

  return (
    <div className="animate-fade-in space-y-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-2xl font-extrabold text-white">{order.subscriberName}</h2>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          {order.priority === 'high' && <span className="flex items-center gap-1 text-[11px] font-extrabold text-red-300 bg-red-950 border border-red-500/50 px-2 py-0.5 rounded-full"><Zap className="w-3 h-3" />{t('urgentBadge')}</span>}
          <span className={`status-badge ${status.className}`}>{status.text}</span>
        </div>
      </div>

      <div className="glass-card p-4 space-y-2">
        <p className="text-sm text-slate-500 font-mono">{order.id}</p>
        <p className="text-slate-200 font-semibold">{order.serviceType}</p>
        <p className="text-slate-400 text-sm flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{order.address}</p>
        <p className="text-slate-400 text-sm flex items-center gap-1.5" dir="ltr"><Phone className="w-3.5 h-3.5" />{order.phone}</p>
        <p className="text-slate-400 text-sm flex items-center gap-1.5"><UserRound className="w-3.5 h-3.5" />{t('assignedTechnician')}: {order.assignedToName || order.assignedTo || t('unassigned')}</p>
        {order.assignedCity && <p className="text-slate-500 text-xs flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{order.assignedCity}</p>}
        {order.scheduledDate && <p className="text-slate-400 text-sm flex items-center gap-1.5"><CalendarClock className="w-3.5 h-3.5" style={{ color: 'var(--accent-400)' }} />{t('executionDate')}: {order.scheduledDate}</p>}
      </div>

      {isManager && (
        <div className="glass-card-strong p-4 space-y-3">
          <h3 className="font-bold text-slate-200 text-sm flex items-center gap-2"><ArrowRightLeft className="w-4 h-4" />{t('transferTicket')}</h3>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <select value={transferTo} onChange={(e) => setTransferTo(e.target.value)} className="input-field">
              <option value="">{t('selectNewTechnician')}</option>
              {technicians.map((tech) => <option key={tech.id} value={tech.id}>{tech.name} — {tech.city || t('unassignedCity')}</option>)}
            </select>
            <button onClick={transfer} disabled={!transferTo} className="btn-primary px-4">{t('transfer')}</button>
          </div>
          <p className="text-[11px] text-slate-500">{t('transferManagerOnly')}</p>
        </div>
      )}

      {canReopen && (
        <div className="glass-card-strong p-4 space-y-3 border border-amber-500/30">
          <h3 className="font-bold text-slate-200 text-sm flex items-center gap-2"><LockOpen className="w-4 h-4 text-amber-300" />{t('reopenTicket')}</h3>
          <p className="text-[11px] text-slate-500">{t('reopenTicketDesc')}</p>
          <button onClick={reopenTicket} className="btn-secondary w-full flex items-center justify-center gap-2">
            <LockOpen className="w-4 h-4" />{t('reopenTicketBtn')}
          </button>
        </div>
      )}

      {isLockedForTech && (
        <div className="glass-card p-4 flex items-center gap-3 border border-slate-700/70">
          <Lock className="w-4 h-4 text-slate-400 shrink-0" />
          <p className="text-xs text-slate-400">{t('ticketLockedTech')}</p>
        </div>
      )}

      {/* Blocked Status Banner */}
      {order.status === 'blocked' && (
        <div className="glass-card-strong p-4 border border-red-500/40 bg-red-950/20 space-y-2">
          <div className="flex items-center gap-2 text-red-400 font-bold">
            <AlertTriangle className="w-5 h-5 animate-pulse" />
            <span>{t('blocked')}</span>
          </div>
          <p className="text-slate-300 text-sm">
            <span className="font-semibold">{t('blockReasonLabel')}:</span> {t(order.blockedReason) || order.blockedReason}
          </p>
          {order.blockedNote && (
            <p className="text-slate-300 text-sm">
              <span className="font-semibold">{t('blockNoteLabel')}:</span> {order.blockedNote}
            </p>
          )}
          <p className="text-slate-500 text-[11px]">
            {t('blockedBy')}: {order.blockedByName || order.blockedBy} · {order.blockedAt ? new Date(order.blockedAt).toLocaleString(language === 'ar' ? 'ar-PS' : 'en-US') : ''}
          </p>
        </div>
      )}

      {/* Cancelled Status Banner */}
      {order.status === 'cancelled' && (
        <div className="glass-card-strong p-4 border border-slate-500/40 bg-slate-950/20 space-y-2">
          <div className="flex items-center gap-2 text-slate-400 font-bold">
            <XCircle className="w-5 h-5" />
            <span>{t('cancelled')}</span>
          </div>
          <p className="text-slate-500 text-[11px]">
            {t('cancelledBy') || 'Cancelled by'}: {order.cancelledByName || order.cancelledBy || 'System'} · {order.cancelledAt ? new Date(order.cancelledAt).toLocaleString(language === 'ar' ? 'ar-PS' : 'en-US') : ''}
          </p>
        </div>
      )}

      {/* Reschedule Section */}
      {order.status === 'blocked' && canReschedule && (
        <div className="glass-card-strong p-4 space-y-3 border border-indigo-500/30">
          <h3 className="font-bold text-slate-200 text-sm flex items-center gap-2">
            <CalendarClock className="w-4 h-4 text-indigo-400" />
            {t('rescheduleBtn')}
          </h3>
          
          {rescheduleError && (
            <div className="bg-red-950/50 border border-red-500/50 text-red-200 p-2.5 rounded-xl text-xs font-semibold">
              {rescheduleError}
            </div>
          )}

          <div className="space-y-3">
            <div>
              <label className="text-xs font-bold text-slate-400 block mb-1">{t('selectTech')}</label>
              <select
                value={rescheduleTech}
                onChange={(e) => setRescheduleTech(e.target.value)}
                className="input-field"
              >
                <option value="">{t('selectNewTechnician')}</option>
                {accounts.filter(a => isFieldTechnician(a)).map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.name} — {tech.city || t('unassignedCity')}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-400 block mb-1">{t('selectDate')}</label>
              <input
                type="date"
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-400 block mb-1">{t('rescheduleReasonLabel')}</label>
              <input
                type="text"
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                placeholder={t('rescheduleReasonLabel')}
                className="input-field"
              />
            </div>

            <button
              onClick={handleReschedule}
              disabled={rescheduling}
              className="btn-primary w-full py-2.5 flex items-center justify-center gap-2"
            >
              {rescheduling ? t('savingBtn') : t('rescheduleBtn')}
            </button>
          </div>
        </div>
      )}

      {/* Cancellation section for admins */}
      {isAdminOrCoordinator && order.status !== 'completed' && order.status !== 'cancelled' && (
        <div className="glass-card-strong p-4 space-y-3 border border-red-500/20">
          <h3 className="font-bold text-slate-200 text-sm flex items-center gap-2">
            <XCircle className="w-4 h-4 text-red-400" />
            {t('cancelTask') || 'Cancel Task'}
          </h3>
          <button
            onClick={handleCancelTask}
            className="btn-danger w-full py-2.5 flex items-center justify-center gap-2"
          >
            <XCircle className="w-4 h-4" />
            {t('cancelTask') || 'Cancel Task'}
          </button>
        </div>
      )}

      {canEdit && (
        <div className="glass-card-strong p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-200 flex items-center gap-2"><Pencil className="w-4 h-4" />{t('editTicket')}</h3>
            {!editing ? <button onClick={() => setEditing(true)} className="btn-secondary py-1.5 px-3 text-xs">{t('edit')}</button> : <button onClick={() => setEditing(false)} className="text-slate-500"><X className="w-4 h-4" /></button>}
          </div>
          {editing && (
            <>
              {canAdminEdit && (
                <>
                  <input className="input-field" value={editServiceType} onChange={(e) => setEditServiceType(e.target.value)} placeholder={t('serviceTypePh')} />
                  <textarea className="input-field resize-none h-20" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} placeholder={t('addressPh')} />
                </>
              )}
              <textarea className="input-field resize-none h-24" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder={t('detailedNotesPh')} />
              {/* Sprint 1: لا يوجد أي عنصر واجهة لتغيير Priority — غير قابلة للتعديل من أي دور حاليًا. */}
              {canEditSchedule && (
                <div>
                  <label className="text-xs font-bold text-slate-400 flex items-center gap-1.5 mb-1.5"><CalendarClock className="w-3.5 h-3.5" />{t('executionDate')}</label>
                  <input type="date" className="input-field" value={editScheduledDate} onChange={(e) => setEditScheduledDate(e.target.value)} />
                </div>
              )}
              <button onClick={saveEdit} disabled={savingEdit} className="btn-primary w-full flex items-center justify-center gap-2">
                <Save className="w-4 h-4" />{savingEdit ? t('savingBtn') : t('saveChanges')}
              </button>
            </>
          )}
          {message && <p className="text-xs text-emerald-300">{message}</p>}
        </div>
      )}

      {order.problemCategories?.length > 0 && <div className="glass-card p-4"><p className="text-sm text-slate-400 mb-2">{t('problemClassification')}</p><div className="flex flex-wrap gap-1.5">{order.problemCategories.map((cat) => <span key={cat} className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-slate-300">{cat}</span>)}</div>{order.notes && <p className="text-sm text-slate-400 mt-3">{order.notes}</p>}</div>}

      {powerCheck && powerBadge && <div className="glass-card p-4"><p className="text-sm text-slate-400 mb-2">{t('lastOpticalReading')}</p><span className={powerBadge.className}><powerBadge.Icon className="w-4 h-4" />{order.opticalPower} dBm — {powerCheck.message}</span></div>}
      <div className="glass-card p-4"><p className="text-sm text-slate-400 mb-3">{t('documentedHardware')}</p><HardwareLog workOrderId={order.id} order={order} /></div>
      <WorkOrderComments workOrderId={order.id} subscriberName={order.subscriberName} assignedTo={order.assignedTo} />

      {transferLogs.length > 0 && (
        <div className="glass-card p-4 space-y-2">
          <p className="text-sm text-slate-400 mb-2 flex items-center gap-2"><History className="w-4 h-4" />{t('transferHistory')}</p>
          {transferLogs.map((log) => (
            <div key={log.id} className="border border-slate-800 rounded-xl p-3 text-xs space-y-1">
              <p className="text-slate-200 font-bold">{log.ticketName} · {log.workOrderId}</p>
              <p className="text-slate-400">{t('area')}: {log.area}</p>
              <p className="text-slate-400">{log.originalTechnicianName} → {log.newTechnicianName}</p>
              <p className="text-slate-500">{new Date(log.transferredAt).toLocaleString(language === 'ar' ? 'ar-PS' : 'en-US')} · {t('transferredBy')}: {log.transferredByName}</p>
            </div>
          ))}
        </div>
      )}

      {order.images?.length > 0 && <div className="glass-card p-4"><p className="text-sm text-slate-400 mb-3">{t('attachedImages')}</p><div className="grid grid-cols-2 gap-3">{order.images.map((img, i) => <img key={i} src={typeof img === 'string' ? img : img.data} alt={`${t('photoAlt')} ${i + 1}`} className="w-full h-32 object-cover rounded-xl border border-slate-800" />)}</div></div>}
      {order.signature && <div className="glass-card p-4"><p className="text-sm text-slate-400 mb-3">{t('subscriberSignatureLabel')}</p><img src={order.signature} alt={t('subscriberSignatureLabel')} className="w-full bg-white rounded-xl border border-slate-800" /></div>}

      {canDownloadPdf && isCompleted && order.signature && (
        <button onClick={downloadPdf} disabled={downloadingPdf} className="btn-secondary w-full flex items-center justify-center gap-2">
          {downloadingPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
          {downloadingPdf ? t('generatingPdf') : t('downloadPdf')}
        </button>
      )}

      <div className="grid grid-cols-2 gap-3">
        {order.lat && order.lng && <button onClick={() => openMapApp(order.lat, order.lng, order.subscriberName)} className="btn-secondary flex items-center justify-center gap-2"><MapPin className="w-4 h-4" />{t('openLocation')}</button>}
        {canRunSignalTest && <button onClick={() => navigate('/power-meter')} className="btn-secondary flex items-center justify-center gap-2"><Activity className="w-4 h-4" />{t('checkSignalBtn')}</button>}
      </div>
      {canStart && (
        <button onClick={handleStartTask} className="btn-primary w-full text-lg py-4 flex items-center justify-center gap-2">
          {t('startTask')}
        </button>
      )}
      {canBlock && (
        <button onClick={() => setShowBlockDialog(true)} className="btn-danger w-full text-lg py-4 flex items-center justify-center gap-2">
          {t('cannotComplete')}
        </button>
      )}
      {canGoToSignature && <button onClick={() => navigate(`/signature/${order.id}`)} className="btn-primary w-full text-lg py-4">{t('completeAndSign')}</button>}

      {/* Status History Audit Log */}
      {order.statusHistory?.length > 0 && (
        <div className="glass-card p-4 space-y-2">
          <p className="text-sm text-slate-400 mb-2 flex items-center gap-2">
            <History className="w-4 h-4" />
            {t('statusHistoryLabel')}
          </p>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {order.statusHistory.map((h, i) => (
              <div key={i} className="border border-slate-800 rounded-xl p-3 text-xs space-y-1 bg-slate-900/30">
                <div className="flex justify-between items-center">
                  <span className="text-slate-400 font-semibold">{STATUS_LABEL[h.from]?.text || h.from} → {STATUS_LABEL[h.to]?.text || h.to}</span>
                  <span className="text-slate-500 text-[10px]">
                    {h.changedAt ? new Date(h.changedAt).toLocaleString(language === 'ar' ? 'ar-PS' : 'en-US') : ''}
                  </span>
                </div>
                <p className="text-slate-400 text-right">
                  {t('changedBy')}: {h.changedByName || h.changedBy}
                </p>
                {h.reason && (
                  <p className="text-slate-500 italic text-right">
                    {t('reason')}: {t(h.reason) || h.reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Block Task Dialog Overlay */}
      {showBlockDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="glass-card-strong max-w-md w-full p-6 space-y-4 border border-red-500/30">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-white text-lg flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-red-400" />
                {t('cannotComplete')}
              </h3>
              <button onClick={() => setShowBlockDialog(false)} className="text-slate-500 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {blockError && (
              <div className="bg-red-950/50 border border-red-500/50 text-red-200 p-2.5 rounded-xl text-xs font-semibold">
                {blockError}
              </div>
            )}

            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-400 text-right">{t('blockReasonLabel')}</label>
              <select
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                className="input-field text-right"
              >
                <option value="">-- {t('blockReasonLabel')} --</option>
                <option value="customer_not_available">{t('customer_not_available')}</option>
                <option value="needs_equipment">{t('needs_equipment')}</option>
                <option value="needs_other_team">{t('needs_other_team')}</option>
                <option value="external_issue">{t('external_issue')}</option>
                <option value="requires_follow_up">{t('requires_follow_up')}</option>
                <option value="other">{t('other')}</option>
              </select>

              <label className="block text-xs font-bold text-slate-400 text-right">{t('blockNoteLabel')}</label>
              <textarea
                value={blockNote}
                onChange={(e) => setBlockNote(e.target.value)}
                placeholder={t('detailedNotesPh')}
                className="input-field h-24 resize-none text-right"
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleConfirmBlock}
                className="btn-danger flex-1 py-3"
              >
                {t('confirmBlock')}
              </button>
              <button
                onClick={() => setShowBlockDialog(false)}
                className="btn-secondary flex-1 py-3"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkOrderDetail;
