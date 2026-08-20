import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarClock, ChevronDown, ChevronUp, Zap } from 'lucide-react';
import { db } from '../../db/dexie-config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { todayStr } from '../../utils/dateUtils';
import { isFieldTechnician } from '../../utils/roleHelpers';

// بانر يظهر في الصفحة الرئيسية للفني الميداني فقط (المسؤول عن المهمة) عندما يكون
// هناك مهمة/مهام مجدولة في تقويم اليوم. الضغط عليه: يفتح المهمة مباشرة إن كانت
// واحدة، أو يعرض القائمة إن كانت أكثر من مهمة.
const TodayTasksBanner = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);

  // بانر "مهام اليوم" أداة فنيين ميدانيين حصريًا — لا يظهر لمنسق الدعم أو أي دور
  // إداري آخر حتى لو كان يملك صلاحية رؤية كل التذاكر.
  const isTech = isFieldTechnician(currentUser);
  const todayOrders = useLiveQuery(() => db.getWorkOrdersByScheduledDate(todayStr()), []) || [];

  const myTodayTasks = useMemo(() => {
    if (!isTech) return [];
    return todayOrders.filter((o) => o.assignedTo === currentUser?.id && o.status !== 'completed' && o.status !== 'cancelled');
  }, [todayOrders, isTech, currentUser?.id]);

  // إشعار (جرس) لمرة واحدة يوميًا لكل فني بأن لديه مهمة/مهام مجدولة اليوم — إضافة
  // إلى ظهور هذا البانر في الصفحة الرئيسية.
  useEffect(() => {
    if (!isTech || !currentUser?.id || myTodayTasks.length === 0) return;
    const flagKey = `fieldtech_today_notified_${currentUser.id}_${todayStr()}`;
    if (localStorage.getItem(flagKey)) return;
    (async () => {
      try {
        await db.createNotification({
          userId: currentUser.id,
          workOrderId: myTodayTasks[0].id,
          subscriberName: myTodayTasks.length === 1 ? myTodayTasks[0].subscriberName : '',
          authorName: t('appName'),
          text:
            myTodayTasks.length === 1
              ? t('todayTasksTitle')
              : `${t('todayTasksTitle')} (${myTodayTasks.length})`,
        });
        localStorage.setItem(flagKey, '1');
      } catch (e) {
        console.error('Failed to create today-task notification', e);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isTech, currentUser?.id, myTodayTasks.length]);

  if (myTodayTasks.length === 0) return null;

  const handleBannerClick = () => {
    if (myTodayTasks.length === 1) {
      navigate(`/work-order/${myTodayTasks[0].id}`);
    } else {
      setExpanded((v) => !v);
    }
  };

  return (
    <div className="glass-card-strong rounded-2xl overflow-hidden animate-fade-in" style={{ borderColor: 'rgba(245, 158, 11, 0.4)' }}>
      <button onClick={handleBannerClick} className="w-full p-4 flex items-center justify-between gap-3 text-right">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center shrink-0">
            <CalendarClock className="w-5 h-5 text-amber-300" />
          </div>
          <div className="min-w-0">
            <p className="font-bold text-white text-sm truncate">
              {t('todayTasksTitle')} ({myTodayTasks.length})
            </p>
            <p className="text-[11px] text-slate-400">{t('tapToViewTasks')}</p>
          </div>
        </div>
        {myTodayTasks.length > 1 && (
          expanded ? <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" /> : <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {expanded && myTodayTasks.length > 1 && (
        <div className="px-3 pb-3 space-y-2 border-t border-slate-800 pt-3">
          {myTodayTasks.map((task) => (
            <button
              key={task.id}
              onClick={() => navigate(`/work-order/${task.id}`)}
              className="glass-card p-3 w-full text-right flex items-center justify-between"
            >
              <div className="min-w-0">
                <p className="font-bold text-slate-100 text-sm truncate flex items-center gap-1.5">
                  {task.priority === 'high' && <Zap className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                  {task.subscriberName}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{task.serviceType}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default TodayTasksBanner;
