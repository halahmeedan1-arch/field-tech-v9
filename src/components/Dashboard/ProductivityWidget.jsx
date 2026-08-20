import React, { useMemo } from 'react';
import { TrendingUp, Clock3, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

// حساب متوسط زمن الإنجاز بالساعات بين إنشاء الطلب واكتماله
const avgResolutionHours = (orders) => {
  const completed = orders.filter((o) => o.status === 'completed' && o.completedAt);
  if (completed.length === 0) return 0;
  const totalHours = completed.reduce((sum, o) => {
    const created = new Date(o.createdAt).getTime();
    const done = new Date(o.completedAt).getTime();
    return sum + Math.max(0, (done - created) / 36e5);
  }, 0);
  return totalHours / completed.length;
};

const isToday = (isoString) => {
  if (!isoString) return false;
  const d = new Date(isoString);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
};

const ProductivityWidget = ({ orders = [] }) => {
  const { t } = useLanguage();
  const stats = useMemo(() => {
    const total = orders.length;
    const completed = orders.filter((o) => o.status === 'completed').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    const avgHours = avgResolutionHours(orders);
    const doneToday = orders.filter((o) => o.status === 'completed' && isToday(o.completedAt)).length;
    return { completionRate, avgHours, doneToday };
  }, [orders]);

  const cards = [
    {
      label: t('completionRate'),
      value: `${stats.completionRate}%`,
      icon: TrendingUp,
      color: 'text-emerald-300',
      ring: 'border-emerald-500/30',
    },
    {
      label: t('avgResolutionTime'),
      value: stats.avgHours > 0 ? `${stats.avgHours.toFixed(1)} ${t('hourUnit')}` : '—',
      icon: Clock3,
      color: 'text-indigo-300',
      ring: 'border-indigo-500/30',
    },
    {
      label: t('tasksToday'),
      value: stats.doneToday,
      icon: CheckCircle2,
      color: 'text-amber-300',
      ring: 'border-amber-500/30',
    },
  ];

  return (
    <div className="grid grid-cols-3 gap-3">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div key={card.label} className={`glass-card p-3.5 border ${card.ring} text-center`}>
            <Icon className={`w-5 h-5 mx-auto mb-1.5 ${card.color}`} />
            <p className="text-lg font-extrabold text-white leading-tight">{card.value}</p>
            <p className="text-[10px] text-slate-400 mt-1">{card.label}</p>
          </div>
        );
      })}
    </div>
  );
};

export default ProductivityWidget;
