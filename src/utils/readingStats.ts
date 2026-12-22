import { Book, ReadingActivity, ReadingGoal } from '../types';

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function getDateDaysAgoISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return formatDateISO(d);
}

const TURKISH_DAY_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const TURKISH_DAY_LONG = [
  'Pazar',
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
];
const TURKISH_MONTHS = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

export function formatTurkishTodayDisplay(): string {
  const now = new Date();
  return `${now.getDate()} ${TURKISH_MONTHS[now.getMonth()]} ${now.getFullYear()}, ${TURKISH_DAY_LONG[now.getDay()]}`;
}

export function calculateBookProgress(currentPage: number, totalPages: number): number {
  if (!Number.isFinite(totalPages) || totalPages <= 0) return 0;
  const clamped = Math.max(0, Math.min(totalPages, currentPage));
  return Math.round((clamped / totalPages) * 100);
}

export interface DailyChartPoint {
  date: string;
  label: string;
  pages: number;
  minutes: number;
  isToday: boolean;
}

export interface ComputedReadingStats {
  dailyPages: number;
  weeklyPages: number;
  monthlyPages: number;
  totalPagesRead: number;
  totalMinutesRead: number;
  totalReadingHours: number;
  totalReadingDays: number;
  streakDays: number;
  avgDailyMinutes: number;
  avgWeeklyPagesPerDay: number;
  totalCompletedBooks: number;
  completedThisMonth: number;
  currentlyReadingCount: number;
  wantToReadCount: number;
  weeklySeries: DailyChartPoint[];
  last14DaysSeries: DailyChartPoint[];
  dailyGoalPct: number;
  dailyGoalRemaining: number;
  weeklyGoalPct: number;
  weeklyGoalRemaining: number;
  monthlyBookGoalPct: number;
  monthlyBookGoalRemaining: number;
}

export function computeReadingStats(
  books: Book[],
  activities: ReadingActivity[],
  goals: ReadingGoal
): ComputedReadingStats {
  const todayISO = getTodayISO();
  const currentMonthPrefix = todayISO.slice(0, 7); // YYYY-MM

  const byDate = new Map<string, { pages: number; minutes: number }>();
  for (const act of activities) {
    const prev = byDate.get(act.date) ?? { pages: 0, minutes: 0 };
    byDate.set(act.date, {
      pages: prev.pages + Math.max(0, act.pagesRead),
      minutes: prev.minutes + Math.max(0, act.minutesRead),
    });
  }

  // Build last 7 days series (oldest -> today)
  const weeklySeries: DailyChartPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = formatDateISO(d);
    const agg = byDate.get(iso) ?? { pages: 0, minutes: 0 };
    weeklySeries.push({
      date: iso,
      label: TURKISH_DAY_SHORT[d.getDay()],
      pages: agg.pages,
      minutes: agg.minutes,
      isToday: i === 0,
    });
  }

  // Build last 14 days series
  const last14DaysSeries: DailyChartPoint[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = formatDateISO(d);
    const agg = byDate.get(iso) ?? { pages: 0, minutes: 0 };
    last14DaysSeries.push({
      date: iso,
      label: `${d.getDate()} ${TURKISH_MONTHS[d.getMonth()].slice(0, 3)}`,
      pages: agg.pages,
      minutes: agg.minutes,
      isToday: i === 0,
    });
  }

  const dailyPages = byDate.get(todayISO)?.pages ?? 0;
  const weeklyPages = weeklySeries.reduce((sum, item) => sum + item.pages, 0);
  const monthlyPages = activities
    .filter((a) => a.date.startsWith(currentMonthPrefix))
    .reduce((sum, a) => sum + Math.max(0, a.pagesRead), 0);

  const totalPagesRead = activities.reduce((sum, a) => sum + Math.max(0, a.pagesRead), 0);
  const totalMinutesRead = activities.reduce((sum, a) => sum + Math.max(0, a.minutesRead), 0);
  const totalReadingHours = Math.round((totalMinutesRead / 60) * 10) / 10;

  const activeDates = Array.from(byDate.entries())
    .filter(([, v]) => v.pages > 0 || v.minutes > 0)
    .map(([date]) => date);
  const totalReadingDays = activeDates.length;
  const avgDailyMinutes = totalReadingDays > 0 ? Math.round(totalMinutesRead / totalReadingDays) : 0;
  const avgWeeklyPagesPerDay = Math.round(weeklyPages / 7);

  // Consecutive reading streak ending today (or yesterday if today has no entry yet)
  const activeSet = new Set(activeDates);
  let streakDays = 0;
  let offset = activeSet.has(todayISO) ? 0 : 1;
  while (activeSet.has(getDateDaysAgoISO(offset))) {
    streakDays++;
    offset++;
  }

  const libraryBooks = books.filter((b) => b.inLibrary);
  const completedBooks = libraryBooks.filter((b) => b.status === 'completed');
  const totalCompletedBooks = completedBooks.length;
  const completedThisMonth = completedBooks.filter((b) =>
    (b.completedDate ?? '').startsWith(currentMonthPrefix)
  ).length;
  const currentlyReadingCount = libraryBooks.filter((b) => b.status === 'reading').length;
  const wantToReadCount = libraryBooks.filter((b) => b.status === 'want_to_read').length;

  const safeDailyGoal = Math.max(1, goals.dailyPageGoal);
  const safeWeeklyGoal = Math.max(1, goals.weeklyPageGoal);
  const safeMonthlyBookGoal = Math.max(1, goals.monthlyBookGoal);

  return {
    dailyPages,
    weeklyPages,
    monthlyPages,
    totalPagesRead,
    totalMinutesRead,
    totalReadingHours,
    totalReadingDays,
    streakDays,
    avgDailyMinutes,
    avgWeeklyPagesPerDay,
    totalCompletedBooks,
    completedThisMonth,
    currentlyReadingCount,
    wantToReadCount,
    weeklySeries,
    last14DaysSeries,
    dailyGoalPct: Math.min(100, Math.round((dailyPages / safeDailyGoal) * 100)),
    dailyGoalRemaining: Math.max(0, safeDailyGoal - dailyPages),
    weeklyGoalPct: Math.min(100, Math.round((weeklyPages / safeWeeklyGoal) * 100)),
    weeklyGoalRemaining: Math.max(0, safeWeeklyGoal - weeklyPages),
    monthlyBookGoalPct: Math.min(100, Math.round((completedThisMonth / safeMonthlyBookGoal) * 100)),
    monthlyBookGoalRemaining: Math.max(0, safeMonthlyBookGoal - completedThisMonth),
  };
}

export function normalizeBookKey(title: string, author: string): string {
  return `${title.trim().toLocaleLowerCase('tr-TR')}::${author.trim().toLocaleLowerCase('tr-TR')}`;
}
