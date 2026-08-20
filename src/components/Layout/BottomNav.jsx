import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ClipboardList, ScanLine, Activity, LayoutDashboard, PlusCircle, UserCog, CalendarDays } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { isFieldTechnician } from '../../utils/roleHelpers';

const BottomNav = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const isAdmin = currentUser?.role === 'admin';
  const showFieldTools = isFieldTechnician(currentUser);

  const canCreateTickets = currentUser?.permissions?.canCreateTickets !== false;

  // مسح الباركود وفحص الإشارة أداتان خاصتان بالفنيين الميدانيين فقط — لا تظهران في
  // شريط التنقل السفلي لأي دور إداري (مدير/مشرف/منسق دعم)، حتى لو لم تكن عنده صلاحية
  // إدارة الفريق.
  const navItems = isAdmin
    ? [
        { path: '/', icon: LayoutDashboard, label: t('navDashboard') },
        { path: '/work-orders', icon: ClipboardList, label: t('navOrders') },
        ...(canCreateTickets ? [{ path: '/new-ticket', icon: PlusCircle, label: t('navNewTicket') }] : []),
        { path: '/calendar', icon: CalendarDays, label: t('navCalendar') },
        ...(currentUser?.permissions?.canManageUsers
          ? [{ path: '/admin/users', icon: UserCog, label: t('navTeam') }]
          : []),
      ]
    : [
        { path: '/', icon: ClipboardList, label: t('navOrders') },
        ...(canCreateTickets ? [{ path: '/new-ticket', icon: PlusCircle, label: t('navNewTicket') }] : []),
        { path: '/calendar', icon: CalendarDays, label: t('navCalendar') },
        ...(showFieldTools
          ? [
              { path: '/scan', icon: ScanLine, label: t('navScan') },
              { path: '/power-meter', icon: Activity, label: t('navSignal') },
            ]
          : []),
      ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40">
      <div className="max-w-lg md:max-w-2xl lg:max-w-4xl xl:max-w-5xl mx-auto px-4 pb-4">
        <div className="glass-card-strong px-2 py-2">
          <div className="flex justify-around items-center">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`flex flex-col items-center gap-1 px-2 py-2 rounded-xl transition-all duration-200 ${
                    isActive ? 'scale-105 shadow-glow-accent' : 'text-slate-500 hover:bg-slate-800/60'
                  }`}
                  style={
                    isActive
                      ? { color: 'var(--accent-400)', background: 'rgba(var(--accent-glow), 0.1)' }
                      : undefined
                  }
                >
                  <Icon className={`w-5 h-5 transition-transform duration-200 ${isActive ? 'scale-110' : ''}`} />
                  <span className="text-[11px] font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </nav>
  );
};

export default BottomNav;
