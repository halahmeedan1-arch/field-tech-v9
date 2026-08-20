import React, { useMemo } from 'react';
import { Navigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { BarChart3, Clock3, MapPin, Zap, CheckCircle2 } from 'lucide-react';
import { db } from '../../db/dexie-config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const Bar = ({ label, value, max, color }) => (
  <div>
    <div className="flex items-center justify-between text-xs mb-1">
      <span className="text-slate-300 font-semibold truncate">{label}</span>
      <span className="text-slate-500">{value}</span>
    </div>
    <div className="h-2 rounded-full bg-slate-800/70 overflow-hidden">
      <div
        className="h-full rounded-full transition-all"
        style={{ width: `${max > 0 ? Math.max(4, (value / max) * 100) : 0}%`, background: color }}
      />
    </div>
  </div>
);

const ReportsView = () => {
  const { t } = useLanguage();
  const { currentUser } = useAuth();
  const orders = useLiveQuery(() => db.workOrders.toArray(), []) || [];

  if (!currentUser?.permissions?.canViewReports) return <Navigate to="/" replace />;

  const stats = useMemo(() => {
    const total = orders.length;
    const pending = orders.filter((o) => o.status === 'pending').length;
    const inProgress = orders.filter((o) => o.status === 'in_progress' || o.status === 'in-progress').length;
    const completed = orders.filter((o) => o.status === 'completed').length;
    const urgent = orders.filter((o) => o.priority === 'high').length;

    const byCity = {};
    orders.forEach((o) => {
      const city = o.assignedCity || t('unassignedCity');
      byCity[city] = (byCity[city] || 0) + 1;
    });

    const byServiceType = {};
    orders.forEach((o) => {
      const key = o.serviceType || t('unassignedCity');
      byServiceType[key] = (byServiceType[key] || 0) + 1;
    });

    const completionTimes = orders
      .filter((o) => o.status === 'completed' && o.createdAt && o.completedAt)
      .map((o) => (new Date(o.completedAt) - new Date(o.createdAt)) / 3600000)
      .filter((h) => h >= 0 && Number.isFinite(h));
    const avgHours = completionTimes.length
      ? completionTimes.reduce((a, b) => a + b, 0) / completionTimes.length
      : null;

    return { total, pending, inProgress, completed, urgent, byCity, byServiceType, avgHours };
  }, [orders, t]);

  const maxCity = Math.max(1, ...Object.values(stats.byCity));
  const maxService = Math.max(1, ...Object.values(stats.byServiceType));

  const summaryCards = [
    { label: t('totalOrders'), value: stats.total, icon: BarChart3, color: 'var(--accent-400)' },
    { label: t('pending'), value: stats.pending, icon: Clock3, color: '#fbbf24' },
    { label: t('inProgress'), value: stats.inProgress, icon: Zap, color: '#818cf8' },
    { label: t('completed'), value: stats.completed, icon: CheckCircle2, color: '#34d399' },
  ];

  return (
    <div className="animate-fade-in space-y-5">
      <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
        <BarChart3 className="w-6 h-6" style={{ color: 'var(--accent-400)' }} />
        {t('reportsTitle')}
      </h2>

      <div className="grid grid-cols-2 gap-3">
        {summaryCards.map((card) => (
          <div key={card.label} className="glass-card p-4">
            <card.icon className="w-5 h-5 mb-2" style={{ color: card.color }} />
            <p className="text-2xl font-extrabold text-white">{card.value}</p>
            <p className="text-xs text-slate-500">{card.label}</p>
          </div>
        ))}
      </div>

      <div className="glass-card-strong p-4">
        <p className="text-xs text-slate-500 mb-1">{t('avgCompletionTime')}</p>
        <p className="text-xl font-extrabold text-white">
          {stats.avgHours !== null ? `${stats.avgHours.toFixed(1)} ${t('hoursUnit')}` : '—'}
        </p>
      </div>

      <div className="glass-card-strong p-4 space-y-3">
        <h3 className="font-bold text-slate-200 text-sm flex items-center gap-1.5"><MapPin className="w-4 h-4" /> {t('ordersByCity')}</h3>
        {Object.entries(stats.byCity).sort((a, b) => b[1] - a[1]).map(([city, count]) => (
          <Bar key={city} label={city} value={count} max={maxCity} color="linear-gradient(90deg, var(--accent-500), var(--accent-400))" />
        ))}
        {Object.keys(stats.byCity).length === 0 && <p className="text-xs text-slate-500">{t('noDataYet')}</p>}
      </div>

      <div className="glass-card-strong p-4 space-y-3">
        <h3 className="font-bold text-slate-200 text-sm">{t('ordersByServiceType')}</h3>
        {Object.entries(stats.byServiceType).sort((a, b) => b[1] - a[1]).map(([svc, count]) => (
          <Bar key={svc} label={svc} value={count} max={maxService} color="#818cf8" />
        ))}
        {Object.keys(stats.byServiceType).length === 0 && <p className="text-xs text-slate-500">{t('noDataYet')}</p>}
      </div>

      <div className="glass-card p-4 flex items-center justify-between">
        <span className="text-sm text-slate-300 font-semibold">{t('urgentOrdersCount')}</span>
        <span className="status-badge status-pending">{stats.urgent}</span>
      </div>
    </div>
  );
};

export default ReportsView;
