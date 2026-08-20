import React, { useState, useEffect } from 'react';
import { Wifi, WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';
import { syncManager } from '../../db/sync-manager';
import { useLanguage } from '../../context/LanguageContext';

const SyncStatusBar = ({ syncStatus }) => {
  const { t } = useLanguage();
  const [isVisible, setIsVisible] = useState(true);
  const [syncingNow, setSyncingNow] = useState(false);

  useEffect(() => {
    if (syncStatus.pending === 0) {
      const timer = setTimeout(() => setIsVisible(false), 3000);
      return () => clearTimeout(timer);
    } else {
      setIsVisible(true);
    }
  }, [syncStatus.pending]);

  const handleSyncNow = async () => {
    setSyncingNow(true);
    try {
      await syncManager.processSyncQueue();
    } finally {
      setSyncingNow(false);
    }
  };

  if (!isVisible && syncStatus.isOnline) return null;

  const bgClass = syncStatus.isOnline
    ? syncStatus.pending > 0
      ? 'bg-amber-950/90 border-amber-500/40'
      : 'bg-emerald-950/90 border-emerald-500/40'
    : 'bg-red-950/90 border-red-500/40';

  return (
    <div
      className={`fixed top-14 left-0 right-0 z-30 transition-all duration-500 ${
        isVisible ? 'translate-y-0 opacity-100' : '-translate-y-full opacity-0'
      }`}
    >
      <div className={`px-4 py-2 backdrop-blur-md border-b ${bgClass}`}>
        <div className="max-w-lg md:max-w-2xl lg:max-w-4xl xl:max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="relative flex items-center justify-center">
              {syncStatus.isOnline ? (
                <Wifi className="w-4 h-4 text-white" />
              ) : (
                <WifiOff className="w-4 h-4 text-red-200" />
              )}
              {syncStatus.isOnline && syncStatus.pending === 0 && (
                <span className="absolute -inset-1 rounded-full bg-emerald-400/30 animate-glow-pulse" />
              )}
            </div>
            <span className="text-white text-sm font-semibold">
              {syncStatus.isOnline
                ? syncStatus.pending > 0
                  ? `${t('syncingPending')} (${syncStatus.pending} ${t('pendingSuffix')})`
                  : t('onlineAllSynced')
                : t('offlineLocal')}
            </span>
          </div>

          {syncStatus.pending > 0 && (
            <button
              onClick={handleSyncNow}
              disabled={syncingNow || !syncStatus.isOnline}
              className="flex items-center gap-1.5 text-white text-xs bg-white/10 border border-white/20 px-3 py-1.5 rounded-full hover:bg-white/20 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingNow ? 'animate-spin' : ''}`} />
              {syncingNow ? t('syncingNowLabel') : t('syncNow')}
            </button>
          )}
          {syncStatus.pending === 0 && syncStatus.isOnline && (
            <CheckCircle2 className="w-4 h-4 text-emerald-300" />
          )}
        </div>
      </div>
    </div>
  );
};

export default SyncStatusBar;
