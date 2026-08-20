import React from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { openMapApp } from '../../utils/geoUtils';
import { useLanguage } from '../../context/LanguageContext';

// لوحة تتبع مبسطة لمواقع الفنيين (بدون الاعتماد على مكتبة خرائط
// خارجية ثقيلة) — تعرض كل فني كبطاقة إحداثيات مع رابط فتحه على الخريطة،
// وحالته الحالية (متاح / مشغول).

const TechnicianMap = ({ technicians = [] }) => {
  const { t } = useLanguage();
  if (technicians.length === 0) {
    return (
      <div className="glass-card p-4 text-center text-sm text-slate-400">
        {t('noTechnicianData')}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {technicians.map((tech) => (
        <div key={tech.technicianId} className="glass-card p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-indigo-800 flex items-center justify-center text-white">
                <MapPin className="w-5 h-5" />
              </div>
              <span
                className={`absolute -bottom-0.5 -left-0.5 w-3 h-3 rounded-full border-2 border-slate-900 ${
                  tech.status === 'available' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
            </div>
            <div>
              <p className="font-bold text-slate-100 text-sm">{tech.name}</p>
              <p className="text-[11px] text-slate-500 font-mono">
                {tech.lat?.toFixed(4)}, {tech.lng?.toFixed(4)}
              </p>
              {tech.activeTicket && (
                <p className="text-[11px] text-indigo-300 mt-0.5">{t('workingOn')} {tech.activeTicket}</p>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <span
              className={`status-badge ${
                tech.status === 'available' ? 'status-completed' : 'status-in-progress'
              }`}
            >
              {tech.status === 'available' ? t('available') : t('busy')}
            </span>
            <button
              onClick={() => openMapApp(tech.lat, tech.lng, tech.name)}
              className="flex items-center gap-1 text-[11px] text-emerald-300 hover:text-emerald-200"
            >
              <Navigation className="w-3 h-3" />
              {t('openLocation')}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

export default TechnicianMap;
