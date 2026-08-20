import React, { useMemo } from 'react';
import { Navigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Award, CheckCircle2, Clock3, TimerReset } from 'lucide-react';
import { db } from '../../db/dexie-config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getFieldTechnicians } from '../../utils/roleHelpers';

const PerformanceView = () => {
  const { t } = useLanguage();
  const { currentUser, accounts } = useAuth();
  const orders = useLiveQuery(() => db.workOrders.toArray(), []) || [];

  if (!currentUser?.permissions?.canViewReports) return <Navigate to="/" replace />;

  // إحصائيات الأداء لِلفنيين الميدانيين الحقيقيين فقط — لا مدير، لا مشرف، ولا
  // منسق دعم فني (راجع src/utils/roleHelpers.js).
  const technicians = useMemo(() => getFieldTechnicians(accounts), [accounts]);

  const rows = useMemo(() => {
    return technicians
      .map((tech) => {
        const own = orders.filter((o) => o.assignedTo === tech.id);
        const completed = own.filter((o) => o.status === 'completed');
        const pending = own.filter((o) => o.status !== 'completed');
        const scheduled = own.filter((o) => o.scheduledDate && o.status === 'completed');
        const onTime = scheduled.filter((o) => o.completedAt && o.completedAt.slice(0, 10) <= o.scheduledDate);
        const durations = completed
          .filter((o) => o.createdAt && o.completedAt)
          .map((o) => (new Date(o.completedAt) - new Date(o.createdAt)) / 3600000)
          .filter((h) => h >= 0 && Number.isFinite(h));
        const avgHours = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null;
        const onTimeRate = scheduled.length ? Math.round((onTime.length / scheduled.length) * 100) : null;
        return {
          id: tech.id,
          name: tech.name,
          city: tech.city,
          total: own.length,
          completedCount: completed.length,
          pendingCount: pending.length,
          avgHours,
          onTimeRate,
        };
      })
      .sort((a, b) => b.completedCount - a.completedCount);
  }, [technicians, orders]);

  return (
    <div className="animate-fade-in space-y-5">
      <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
        <Award className="w-6 h-6" style={{ color: 'var(--accent-400)' }} />
        {t('performanceTitle')}
      </h2>

      {rows.length === 0 && (
        <div className="glass-card p-6 text-center">
          <p className="text-slate-500 text-sm">{t('noDataYet')}</p>
        </div>
      )}

      <div className="space-y-3">
        {rows.map((row, idx) => (
          <div key={row.id} className="glass-card-strong p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center text-[11px] font-bold text-slate-400 shrink-0">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-bold text-slate-100 text-sm truncate">{row.name}</p>
                  {row.city && <p className="text-[11px] text-slate-500 truncate">{row.city}</p>}
                </div>
              </div>
              {idx === 0 && row.completedCount > 0 && (
                <Award className="w-4 h-4 text-amber-300 shrink-0" />
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-slate-900/60 rounded-xl py-2">
                <p className="text-lg font-extrabold text-emerald-300">{row.completedCount}</p>
                <p className="text-[10px] text-slate-500 flex items-center justify-center gap-1"><CheckCircle2 className="w-3 h-3" />{t('completed')}</p>
              </div>
              <div className="bg-slate-900/60 rounded-xl py-2">
                <p className="text-lg font-extrabold text-amber-300">{row.pendingCount}</p>
                <p className="text-[10px] text-slate-500 flex items-center justify-center gap-1"><Clock3 className="w-3 h-3" />{t('pending')}</p>
              </div>
              <div className="bg-slate-900/60 rounded-xl py-2">
                <p className="text-lg font-extrabold text-indigo-300">
                  {row.avgHours !== null ? row.avgHours.toFixed(1) : '—'}
                </p>
                <p className="text-[10px] text-slate-500 flex items-center justify-center gap-1"><TimerReset className="w-3 h-3" />{t('hoursUnit')}</p>
              </div>
            </div>

            {row.onTimeRate !== null && (
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span className="text-slate-400">{t('onTimeRate')}</span>
                  <span className="text-slate-300 font-bold">{row.onTimeRate}%</span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800/70 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-emerald-400"
                    style={{ width: `${row.onTimeRate}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default PerformanceView;
