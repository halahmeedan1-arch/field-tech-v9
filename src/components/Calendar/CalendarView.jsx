import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Search,
  Plus,
  UserRound,
  Clock3,
  Zap,
} from 'lucide-react';
import { db } from '../../db/dexie-config';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  toDateStr,
  todayStr,
  addMonths,
  addWeeks,
  getMonthGrid,
  getWeekGrid,
  formatMonthLabel,
  weekdayLabels,
} from '../../utils/dateUtils';

const STATUS_DOT = {
  pending: 'bg-amber-400',
  assigned: 'bg-blue-400',
  scheduled: 'bg-purple-400',
  in_progress: 'bg-indigo-400',
  'in-progress': 'bg-indigo-400',
  blocked: 'bg-rose-400',
  completed: 'bg-emerald-400',
  cancelled: 'bg-slate-400',
};

const STATUS_BADGE_MAP = {
  pending: { textKey: 'pending', className: 'status-pending' },
  assigned: { textKey: 'assigned', className: 'status-assigned' },
  scheduled: { textKey: 'scheduled', className: 'status-scheduled' },
  in_progress: { textKey: 'inProgress', className: 'status-in-progress' },
  'in-progress': { textKey: 'inProgress', className: 'status-in-progress' },
  blocked: { textKey: 'blocked', className: 'status-blocked' },
  completed: { textKey: 'completed', className: 'status-completed' },
  cancelled: { textKey: 'cancelled', className: 'status-cancelled' },
};

const CalendarView = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const { t, language } = useLanguage();

  const [viewMode, setViewMode] = useState('month'); // 'month' | 'week'
  const [anchorDate, setAnchorDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [searchDate, setSearchDate] = useState('');

  const canSeeAll = !!currentUser?.permissions?.canViewAllOrders;
  const canAddTasks = !!currentUser?.permissions?.canAssignOrders && currentUser?.permissions?.canCreateTickets !== false;

  const allScheduled = useLiveQuery(() => db.getAllScheduledWorkOrders(), []) || [];

  const visibleOrders = useMemo(() => {
    if (canSeeAll) return allScheduled;
    return allScheduled.filter((o) => o.assignedTo === currentUser?.id);
  }, [allScheduled, canSeeAll, currentUser?.id]);

  const ordersByDate = useMemo(() => {
    const map = {};
    visibleOrders.forEach((o) => {
      if (!o.scheduledDate) return;
      map[o.scheduledDate] = map[o.scheduledDate] || [];
      map[o.scheduledDate].push(o);
    });
    return map;
  }, [visibleOrders]);

  const weeks = useMemo(
    () => (viewMode === 'month' ? getMonthGrid(anchorDate) : [getWeekGrid(anchorDate)]),
    [viewMode, anchorDate]
  );

  const goPrev = () => setAnchorDate((d) => (viewMode === 'month' ? addMonths(d, -1) : addWeeks(d, -1)));
  const goNext = () => setAnchorDate((d) => (viewMode === 'month' ? addMonths(d, 1) : addWeeks(d, 1)));
  const goToday = () => {
    const now = new Date();
    setAnchorDate(now);
    setSelectedDate(todayStr());
  };

  const handleSearch = (value) => {
    setSearchDate(value);
    if (!value) return;
    const parsed = new Date(`${value}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return;
    setAnchorDate(parsed);
    setSelectedDate(value);
  };

  const selectedTasks = ordersByDate[selectedDate] || [];

  const groupedByTechnician = useMemo(() => {
    if (!canSeeAll) return null;
    const groups = {};
    selectedTasks.forEach((task) => {
      const key = task.assignedToName || task.assignedTo || t('unassigned');
      groups[key] = groups[key] || [];
      groups[key].push(task);
    });
    return groups;
  }, [selectedTasks, canSeeAll, t]);

  const weekdays = weekdayLabels(language);
  const currentMonth = anchorDate.getMonth();

  return (
    <div className="animate-fade-in space-y-5">
      <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
        <CalendarDays className="w-6 h-6" style={{ color: 'var(--accent-400)' }} />
        {t('calendarTitle')}
      </h2>

      {/* بحث بتاريخ محدد */}
      <div className="glass-card-strong p-3 flex items-center gap-2">
        <Search className="w-4 h-4 text-slate-400 shrink-0" />
        <input
          type="date"
          className="input-field flex-1 py-2"
          value={searchDate}
          onChange={(e) => handleSearch(e.target.value)}
        />
        {searchDate && (
          <button
            onClick={() => setSearchDate('')}
            className="text-xs text-slate-400 hover:text-white shrink-0"
          >
            {t('clearSearch')}
          </button>
        )}
      </div>

      {/* تبديل شهري / أسبوعي */}
      <div className="flex items-center justify-between gap-2">
        <div className="glass-card p-1 flex gap-1">
          {[
            { id: 'month', label: t('monthView') },
            { id: 'week', label: t('weekView') },
          ].map((opt) => (
            <button
              key={opt.id}
              onClick={() => setViewMode(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                viewMode === opt.id ? 'text-white' : 'text-slate-400'
              }`}
              style={
                viewMode === opt.id
                  ? { background: 'rgba(var(--accent-glow), 0.18)', border: '1px solid rgba(var(--accent-glow), 0.4)' }
                  : undefined
              }
            >
              {opt.label}
            </button>
          ))}
        </div>
        <button onClick={goToday} className="text-xs font-bold text-emerald-300">
          {t('todayBtn')}
        </button>
      </div>

      {/* رأس التقويم مع أزرار التنقل */}
      <div className="glass-card-strong p-4 space-y-3">
        <div className="flex items-center justify-between">
          <button onClick={goPrev} className="w-8 h-8 rounded-lg bg-slate-800/70 flex items-center justify-center text-slate-300">
            <ChevronRight className="w-4 h-4 rtl:hidden" />
            <ChevronLeft className="w-4 h-4 hidden rtl:block" />
          </button>
          <p className="font-bold text-white text-sm">{formatMonthLabel(anchorDate, language)}</p>
          <button onClick={goNext} className="w-8 h-8 rounded-lg bg-slate-800/70 flex items-center justify-center text-slate-300">
            <ChevronLeft className="w-4 h-4 rtl:hidden" />
            <ChevronRight className="w-4 h-4 hidden rtl:block" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center">
          {weekdays.map((wd) => (
            <div key={wd} className="text-[10px] font-bold text-slate-500 py-1">{wd}</div>
          ))}
        </div>

        <div className="space-y-1">
          {weeks.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7 gap-1">
              {week.map((day) => {
                const dateStr = toDateStr(day);
                const inMonth = viewMode === 'week' || day.getMonth() === currentMonth;
                const isToday = dateStr === todayStr();
                const isSelected = dateStr === selectedDate;
                const dayTasks = ordersByDate[dateStr] || [];
                const statuses = [...new Set(dayTasks.map((t2) => t2.status))].slice(0, 3);
                return (
                  <button
                    key={dateStr}
                    onClick={() => setSelectedDate(dateStr)}
                    className={`relative aspect-square rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-all ${
                      isSelected
                        ? 'text-white'
                        : inMonth
                        ? 'text-slate-300 hover:bg-slate-800/60'
                        : 'text-slate-600'
                    }`}
                    style={
                      isSelected
                        ? { background: 'rgba(var(--accent-glow), 0.22)', border: '1px solid var(--accent-500)' }
                        : isToday
                        ? { border: '1px solid rgba(var(--accent-glow), 0.5)' }
                        : undefined
                    }
                  >
                    <span>{day.getDate()}</span>
                    {statuses.length > 0 && (
                      <div className="flex items-center gap-0.5">
                        {statuses.map((s) => (
                          <span key={s} className={`w-1.5 h-1.5 rounded-full ${STATUS_DOT[s] || 'bg-slate-400'}`} />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* لوحة تفاصيل اليوم المحدد */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-300 flex items-center gap-1.5">
            <Clock3 className="w-4 h-4" /> {selectedDate} · {t('tasksForDay')} ({selectedTasks.length})
          </h3>
          {canAddTasks && (
            <button
              onClick={() => navigate(`/new-ticket?date=${selectedDate}`)}
              className="btn-primary py-1.5 px-3 text-xs flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> {t('addTaskToDay')}
            </button>
          )}
        </div>

        {selectedTasks.length === 0 && (
          <div className="glass-card p-6 text-center">
            <p className="text-slate-500 text-sm">{t('noTasksForDay')}</p>
          </div>
        )}

        {canSeeAll && groupedByTechnician ? (
          <div className="space-y-4">
            {Object.entries(groupedByTechnician).map(([techName, tasks]) => (
              <div key={techName} className="space-y-2">
                <p className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
                  <UserRound className="w-3.5 h-3.5" /> {techName} <span className="text-slate-600">({tasks.length})</span>
                </p>
                {tasks.map((task) => (
                  <button
                    key={task.id}
                    onClick={() => navigate(`/work-order/${task.id}`)}
                    className="glass-card p-3.5 w-full text-right flex items-center justify-between"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-100 text-sm truncate flex items-center gap-1.5">
                        {task.priority === 'high' && <Zap className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                        {task.subscriberName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">{task.serviceType}</p>
                    </div>
                    <span className={`status-badge ${(STATUS_BADGE_MAP[task.status] || STATUS_BADGE_MAP.pending).className} shrink-0`}>
                      {t((STATUS_BADGE_MAP[task.status] || STATUS_BADGE_MAP.pending).textKey)}
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {selectedTasks.map((task) => (
              <button
                key={task.id}
                onClick={() => navigate(`/work-order/${task.id}`)}
                className="glass-card p-3.5 w-full text-right flex items-center justify-between"
              >
                <div className="min-w-0">
                  <p className="font-bold text-slate-100 text-sm truncate flex items-center gap-1.5">
                    {task.priority === 'high' && <Zap className="w-3.5 h-3.5 text-red-400 shrink-0" />}
                    {task.subscriberName}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{task.serviceType}</p>
                </div>
                <span className={`status-badge ${(STATUS_BADGE_MAP[task.status] || STATUS_BADGE_MAP.pending).className} shrink-0`}>
                  {t((STATUS_BADGE_MAP[task.status] || STATUS_BADGE_MAP.pending).textKey)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default CalendarView;
