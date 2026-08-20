import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

// تم إصلاح مشكلة التباين الضعيف: كانت الألوان القديمة فاتحة على خلفية
// فاتحة (مثال: نص أصفر باهت) مما يفشل معايير WCAG AAA. الآن نستخدم
// خلفيات داكنة صلبة (emerald-950 / amber-950 / red-950) + نص أبيض
// ساطع + حدود نيون متوهجة، لضمان تباين عالٍ في وضع Dark Mode بالكامل.

const STATUS_CONFIG = {
  excellent: {
    labelKey: 'excellentLabel',
    badgeClass: 'power-badge-excellent',
    barClass: 'from-emerald-400 to-emerald-600',
    glowClass: 'shadow-glow-emerald',
    Icon: CheckCircle2,
  },
  warning: {
    labelKey: 'weakLabel',
    badgeClass: 'power-badge-warning',
    barClass: 'from-amber-400 to-amber-600',
    glowClass: 'shadow-glow-amber',
    Icon: AlertTriangle,
  },
  critical: {
    labelKey: 'rejectedLabel',
    badgeClass: 'power-badge-critical',
    barClass: 'from-red-400 to-red-600',
    glowClass: 'shadow-glow-red',
    Icon: XCircle,
  },
};

const PowerIndicator = ({ value, status }) => {
  const { t } = useLanguage();
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.critical;
  const { Icon } = config;

  const getPercentage = () => {
    const normalizedValue = Math.abs(value);
    if (normalizedValue <= 14) return 100;
    if (normalizedValue >= 30) return 0;
    return ((30 - normalizedValue) / 16) * 100;
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-slate-300 text-sm font-medium">{t('signalStrengthLabel')}</span>
        <span className={config.badgeClass}>
          <Icon className="w-3.5 h-3.5" />
          {value} dBm — {t(config.labelKey)}
        </span>
      </div>
      <div className={`h-3.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700 ${config.glowClass}`}>
        <div
          className={`h-full bg-gradient-to-r ${config.barClass} rounded-full transition-all duration-1000`}
          style={{ width: `${getPercentage()}%` }}
        />
      </div>
    </div>
  );
};

export default PowerIndicator;
