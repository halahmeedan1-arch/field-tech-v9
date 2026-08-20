import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, X, ScanLine, FilePlus2, PhoneCall } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const FabSpeedDial = () => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { t } = useLanguage();

  const ACTIONS = [
    { key: 'new-ticket', label: t('fabNewTicket'), icon: FilePlus2, path: '/new-ticket', color: 'from-emerald-500 to-emerald-700' },
    { key: 'scan', label: t('fabScan'), icon: ScanLine, path: '/scan', color: 'from-indigo-500 to-indigo-700' },
    { key: 'emergency', label: t('fabEmergency'), icon: PhoneCall, path: null, color: 'from-red-500 to-red-700' },
  ];

  const handleAction = (action) => {
    setOpen(false);
    if (action.key === 'emergency') {
      window.location.href = 'tel:920000000';
      return;
    }
    if (action.path) navigate(action.path);
  };

  return (
    <div className="fixed bottom-24 left-4 z-40 flex flex-col items-start gap-3">
      {open &&
        ACTIONS.map((action, i) => {
          const Icon = action.icon;
          return (
            <button
              key={action.key}
              onClick={() => handleAction(action)}
              style={{ transitionDelay: `${i * 40}ms` }}
              className="flex items-center gap-2 animate-slide-up"
            >
              <span className="text-xs font-semibold bg-slate-900/90 text-slate-100 border border-slate-700 px-2.5 py-1.5 rounded-lg shadow-soft whitespace-nowrap">
                {action.label}
              </span>
              <span
                className={`w-11 h-11 rounded-full bg-gradient-to-br ${action.color} flex items-center justify-center text-white shadow-glass-lg active:scale-90 transition-transform`}
              >
                <Icon className="w-5 h-5" />
              </span>
            </button>
          );
        })}

      <button
        onClick={() => setOpen((v) => !v)}
        className={`w-14 h-14 rounded-full flex items-center justify-center text-white shadow-glow-accent active:scale-90 transition-all duration-300 ${
          open ? 'rotate-45' : ''
        }`}
        style={{ background: 'linear-gradient(135deg, var(--accent-500), var(--accent-700))' }}
      >
        {open ? <X className="w-6 h-6" /> : <Plus className="w-6 h-6" />}
      </button>
    </div>
  );
};

export default FabSpeedDial;
