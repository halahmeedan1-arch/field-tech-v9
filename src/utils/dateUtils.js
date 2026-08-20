// أدوات مساعدة لتقويم جدولة المهام

const pad2 = (n) => String(n).padStart(2, '0');

export const toDateStr = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

export const todayStr = () => toDateStr(new Date());

export const isSameDay = (a, b) => toDateStr(a) === toDateStr(b);

export const startOfWeek = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = Sunday
  d.setDate(d.getDate() - day);
  return d;
};

export const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};

export const addMonths = (date, n) => {
  const d = new Date(date);
  d.setMonth(d.getMonth() + n);
  return d;
};

export const addWeeks = (date, n) => addDays(date, n * 7);

// شبكة الأسبوع: 7 أيام تبدأ من الأحد الذي يحتوي على التاريخ المُعطى
export const getWeekGrid = (date) => {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};

// شبكة الشهر: مصفوفة أسابيع (كل أسبوع 7 أيام) تغطي الشهر بالكامل مع أيام تمهيدية من الشهر السابق/التالي
export const getMonthGrid = (date) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const gridStart = startOfWeek(firstOfMonth);
  const lastOfMonth = new Date(year, month + 1, 0);
  const gridEnd = startOfWeek(lastOfMonth);
  const totalDays = Math.round((addDays(gridEnd, 6) - gridStart) / 86400000) + 1;
  const weeks = [];
  let cursor = gridStart;
  const numWeeks = Math.ceil(totalDays / 7);
  for (let w = 0; w < numWeeks; w++) {
    const week = [];
    for (let i = 0; i < 7; i++) {
      week.push(cursor);
      cursor = addDays(cursor, 1);
    }
    weeks.push(week);
  }
  return weeks;
};

const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const EN_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const AR_WEEKDAYS_SHORT = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
const EN_WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const formatMonthLabel = (date, language) => {
  const months = language === 'ar' ? AR_MONTHS : EN_MONTHS;
  return `${months[date.getMonth()]} ${date.getFullYear()}`;
};

export const weekdayLabels = (language) => (language === 'ar' ? AR_WEEKDAYS_SHORT : EN_WEEKDAYS_SHORT);

export const formatDayNum = (date) => date.getDate();
