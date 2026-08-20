import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Zap, ChevronDown, LogOut, ShieldCheck, Wrench, Settings as SettingsIcon, RefreshCcw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import SettingsModal from '../Settings/SettingsModal';
import NotificationBell from './NotificationBell';

const Header = () => {
  const location = useLocation();
  const { currentUser, logout } = useAuth();
  const { t, language } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/') return currentUser?.role === 'admin' ? t('dashboard') : t('workOrders');
    if (path.includes('/admin/users')) return t('teamManagement');
    if (path.includes('/admin/reports')) return t('reportsTitle');
    if (path.includes('/admin/performance')) return t('performanceTitle');
    if (path.includes('/admin/inventory')) return t('inventoryTitle');
    if (path.includes('/calendar')) return t('calendarTitle');
    if (path.includes('/work-order/')) return t('orderDetailsTitle');
    if (path.includes('/new-ticket')) return t('newTicketPageTitle');
    if (path.includes('/scan')) return t('scanPageTitle');
    if (path.includes('/power-meter')) return t('powerMeterPageTitle');
    if (path.includes('/signature')) return t('signaturePageTitle');
    return t('appName');
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-40 header-gradient border-b border-slate-800/80 shadow-glass-lg">
        <div className="max-w-lg md:max-w-2xl lg:max-w-4xl xl:max-w-5xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div
                className="w-10 h-10 rounded-xl backdrop-blur-sm flex items-center justify-center shadow-glow-accent"
                style={{ background: 'rgba(var(--accent-glow), 0.15)', border: '1px solid rgba(var(--accent-glow), 0.3)' }}
              >
                <Zap className="w-5 h-5" style={{ color: 'var(--accent-400)' }} />
              </div>
              <div>
                <h1 className="text-white font-extrabold text-lg leading-tight">{getPageTitle()}</h1>
                <p className="text-[11px]" style={{ color: 'rgba(var(--accent-glow), 0.75)' }}>
                  ISP Field Technician Platform
                </p>
              </div>
            </div>

            {currentUser && (
              <div className="flex items-center gap-2">
                <NotificationBell />
                <div className="relative">
                <button
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex items-center gap-2 bg-slate-900/60 border border-slate-700/70 rounded-full pl-2 pr-1 py-1 transition-all"
                  onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--accent-500)')}
                  onMouseLeave={(e) => (e.currentTarget.style.borderColor = '')}
                >
                  {currentUser.role === 'admin' ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-indigo-300 mr-1" />
                  ) : (
                    <Wrench className="w-3.5 h-3.5 text-emerald-300 mr-1" />
                  )}
                  <div
                    className={`w-8 h-8 rounded-full bg-gradient-to-br ${currentUser.avatarColor} flex items-center justify-center text-white text-xs font-bold`}
                  >
                    {currentUser.initials}
                  </div>
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                </button>

                {menuOpen && (
                  <div className="absolute left-0 mt-2 w-60 glass-card-strong p-3 z-50 animate-slide-up">
                    <p className="font-bold text-white text-sm">{currentUser.name}</p>
                    <p className="text-xs text-slate-400 mb-3">{language === 'ar' ? currentUser.title : currentUser.titleEn}</p>

                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        setSettingsOpen(true);
                      }}
                      className="btn-secondary w-full text-xs py-2 mb-2 flex items-center justify-center gap-1.5"
                    >
                      <SettingsIcon className="w-3.5 h-3.5" />
                      {t('settings')}
                    </button>

                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                      className="btn-secondary w-full text-xs py-2 mb-2 flex items-center justify-center gap-1.5"
                    >
                      <RefreshCcw className="w-3.5 h-3.5" />
                      {t('switchAccount')}
                    </button>

                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center justify-center gap-1.5 text-xs py-2 rounded-xl text-red-300 border border-red-900/60 bg-red-950/40 hover:bg-red-950/70 transition-all"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      {t('logout')}
                    </button>
                  </div>
                )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </>
  );
};

export default Header;
