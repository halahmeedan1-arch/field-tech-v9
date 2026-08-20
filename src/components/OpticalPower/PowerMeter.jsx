import React, { useState } from 'react';
import { Activity, CheckCircle2, AlertTriangle, XCircle, Gauge } from 'lucide-react';
import PowerIndicator from './PowerIndicator';
import { validateOpticalPower } from '../../utils/validators';
import { useLanguage } from '../../context/LanguageContext';

const STATUS_META = {
  excellent: {
    messageKey: 'signalExcellentMsg',
    Icon: CheckCircle2,
    className: 'power-excellent',
  },
  warning: {
    messageKey: 'signalWeakMsg',
    Icon: AlertTriangle,
    className: 'power-warning',
  },
  critical: {
    messageKey: 'signalRejectedMsg',
    Icon: XCircle,
    className: 'power-critical',
  },
};

const PowerMeter = () => {
  const { t } = useLanguage();
  const [powerValue, setPowerValue] = useState('');
  const [result, setResult] = useState(null);

  const checkPower = () => {
    const validation = validateOpticalPower(powerValue);

    if (!validation.isValid) {
      setResult({ level: 'error', messageKey: 'enterValidValue', Icon: XCircle, className: 'power-critical' });
      return;
    }

    setResult({ level: validation.level, ...STATUS_META[validation.level] });
  };

  return (
    <div className="animate-fade-in">
      <h2 className="text-2xl font-extrabold text-white mb-6 flex items-center gap-2">
        <Gauge className="w-6 h-6 text-emerald-400" />
        {t('opticalPowerCheckTitle')}
      </h2>

      <div className="glass-card-strong p-6 mb-6">
        <div className="text-center mb-6">
          <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-gradient-to-r from-emerald-500 to-emerald-800 flex items-center justify-center shadow-glow-emerald">
            <Activity className="w-10 h-10 text-white" />
          </div>
          <p className="text-slate-400">{t('enterOpticalReading')}</p>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-300 mb-2">{t('powerValueLabel')}</label>
          <div className="relative">
            <input
              type="number"
              step="0.1"
              value={powerValue}
              onChange={(e) => setPowerValue(e.target.value)}
              placeholder={t('powerValuePh')}
              className="input-field text-center text-2xl font-bold"
            />
            <span className="absolute left-3 top-4 text-slate-500">dBm</span>
          </div>
        </div>

        <button onClick={checkPower} className="btn-primary w-full">
          {t('checkSignal')}
        </button>
      </div>

      {result && (
        <div className={`${result.className} p-6 animate-bounce-in`}>
          <div className="text-center">
            <result.Icon className="w-12 h-12 mx-auto mb-2 text-white" strokeWidth={2.5} />
            <p className="text-lg font-extrabold text-white">{t(result.messageKey)}</p>
            <p className="text-sm mt-2 text-white/90 font-mono">{t('enteredValue')}: {powerValue} dBm</p>
          </div>
        </div>
      )}

      {result && result.level !== 'error' && (
        <div className="mt-6">
          <PowerIndicator value={powerValue} status={result.level} />
        </div>
      )}

      <div className="mt-6 glass-card p-4">
        <h3 className="font-bold text-white mb-3">{t('referenceRanges')}</h3>
        <div className="space-y-2">
          <div className="flex items-center justify-between p-2.5 rounded-lg power-excellent">
            <span className="font-bold text-white">{t('excellentLabel')}</span>
            <span className="font-mono text-sm text-white">{t('rangeExcellentText')}</span>
          </div>
          <div className="flex items-center justify-between p-2.5 rounded-lg power-warning">
            <span className="font-bold text-white">{t('weakLabel')}</span>
            <span className="font-mono text-sm text-white">{t('rangeWeakText')}</span>
          </div>
          <div className="flex items-center justify-between p-2.5 rounded-lg power-critical">
            <span className="font-bold text-white">{t('rejectedLabel')}</span>
            <span className="font-mono text-sm text-white">{t('rangeRejectedText')}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PowerMeter;
