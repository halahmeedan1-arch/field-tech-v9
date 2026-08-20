import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bell, MessageSquare, CheckCheck } from 'lucide-react';
import { db } from '../../db/dexie-config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const NotificationBell = () => {
  const { currentUser } = useAuth();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const notifications =
    useLiveQuery(() => (currentUser ? db.getNotificationsForUser(currentUser.id) : []), [currentUser?.id]) || [];
  const unreadCount = notifications.filter((n) => n.read === 0).length;

  const handleOpenNotification = async (n) => {
    if (!n.read) await db.markNotificationRead(n.id);
    setOpen(false);
    navigate(`/work-order/${n.workOrderId}`);
  };

  const handleMarkAllRead = async (e) => {
    e.stopPropagation();
    if (currentUser) await db.markAllNotificationsRead(currentUser.id);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative w-9 h-9 rounded-full bg-slate-900/60 border border-slate-700/70 flex items-center justify-center text-slate-300 hover:text-white"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-extrabold flex items-center justify-center border-2 border-slate-950">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 mt-2 w-72 glass-card-strong p-3 z-50 animate-slide-up">
          <div className="flex items-center justify-between mb-2">
            <p className="font-bold text-white text-sm flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5" />
              {t('notificationsTitle')}
            </p>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[11px] flex items-center gap-1 hover:opacity-80"
                style={{ color: 'var(--accent-400)' }}
              >
                <CheckCheck className="w-3.5 h-3.5" />
                {t('markAllRead')}
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">{t('noNotifications')}</p>
          ) : (
            <div className="space-y-1.5 max-h-80 overflow-y-auto">
              {notifications.map((n) => (
                <button
                  key={n.id}
                  onClick={() => handleOpenNotification(n)}
                  className={`w-full text-right p-2.5 rounded-xl border transition-all ${
                    n.read
                      ? 'border-slate-800 bg-slate-900/40'
                      : 'border-slate-700 bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <MessageSquare
                      className="w-3.5 h-3.5 mt-0.5 shrink-0"
                      style={{ color: n.read ? '#64748b' : 'var(--accent-400)' }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-200 truncate">
                        {n.authorName} {t('commentedOn')} {n.subscriberName}
                      </p>
                      <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{n.text}</p>
                      <p className="text-[10px] text-slate-600 mt-1">
                        {new Date(n.createdAt).toLocaleString(language === 'ar' ? 'ar-SA' : 'en-US', {
                          hour: '2-digit',
                          minute: '2-digit',
                          day: '2-digit',
                          month: '2-digit',
                        })}
                      </p>
                    </div>
                    {!n.read && <span className="w-2 h-2 rounded-full bg-red-500 mt-1 shrink-0" />}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
