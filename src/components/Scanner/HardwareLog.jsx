import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Cpu, ScanBarcode } from 'lucide-react';
import { db } from '../../db/dexie-config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { canManageHardware } from '../../utils/roleHelpers';

const HardwareLog = ({ workOrderId, order }) => {
  const { t, language } = useLanguage();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  // زر مسح الباركود يظهر هنا فقط — داخل التذكرة نفسها — للفني المسؤول عنها طالما
  // لم تُغلق بعد، بدل صفحة مسح منفصلة "على الجنب" يختار منها التذكرة يدويًا.
  const canScan = order ? canManageHardware(currentUser, order) : false;

  useEffect(() => {
    if (!workOrderId) return;
    loadLogs();
  }, [workOrderId]);

  const loadLogs = async () => {
    setLoading(true);
    try {
      const data = await db.getHardwareLogsByWorkOrder(workOrderId);
      setLogs(data.sort((a, b) => new Date(b.scannedAt) - new Date(a.scannedAt)));
    } catch (error) {
      console.error('Error loading hardware logs:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500 text-center py-4">{t('loadingHardwareLog')}</p>;
  }

  return (
    <div className="space-y-2">
      {canScan && (
        <button
          onClick={() => navigate(`/scan/${workOrderId}`)}
          className="btn-secondary w-full text-sm flex items-center justify-center gap-2 mb-1"
        >
          <ScanBarcode className="w-4 h-4" />
          {t('scanForThisTicket')}
        </button>
      )}

      {logs.length === 0 ? (
        <div className="glass-card p-4 text-center">
          <p className="text-sm text-slate-500">{t('noHardwareScanned')}</p>
        </div>
      ) : (
        logs.map((log) => (
          <div key={log.id} className="glass-card p-3 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center">
                <Cpu className="w-4 h-4 text-indigo-300" />
              </div>
              <div>
                <p className="font-medium text-slate-100 text-sm">{log.deviceType}</p>
                <p className="text-xs text-slate-500 font-mono">{log.serialNumber}</p>
              </div>
            </div>
            <span className="text-xs text-slate-500">{new Date(log.scannedAt).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US')}</span>
          </div>
        ))
      )}
    </div>
  );
};

export default HardwareLog;
