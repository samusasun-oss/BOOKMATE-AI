import { useState, useEffect } from 'react';
import { Target, Flame, BookOpen, CheckCircle2, Save, Award, AlertCircle } from 'lucide-react';
import { ReadingGoal } from '../types';
import { ComputedReadingStats } from '../utils/readingStats';

interface GoalsPageProps {
  goals: ReadingGoal;
  stats: ComputedReadingStats;
  onUpdateGoals: (goals: ReadingGoal) => void;
}

export function GoalsPage({ goals, stats, onUpdateGoals }: GoalsPageProps) {
  const [dailyPageGoal, setDailyPageGoal] = useState(String(goals.dailyPageGoal));
  const [weeklyPageGoal, setWeeklyPageGoal] = useState(String(goals.weeklyPageGoal));
  const [monthlyBookGoal, setMonthlyBookGoal] = useState(String(goals.monthlyBookGoal));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDailyPageGoal(String(goals.dailyPageGoal));
    setWeeklyPageGoal(String(goals.weeklyPageGoal));
    setMonthlyBookGoal(String(goals.monthlyBookGoal));
  }, [goals]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const d = Number(dailyPageGoal);
    const w = Number(weeklyPageGoal);
    const m = Number(monthlyBookGoal);

    if (!Number.isInteger(d) || d < 5 || d > 500) {
      setError('Günlük sayfa hedefi 5 ile 500 arasında olmalıdır.');
      return;
    }
    if (!Number.isInteger(w) || w < 20 || w > 3500) {
      setError('Haftalık sayfa hedefi 20 ile 3500 arasında olmalıdır.');
      return;
    }
    if (!Number.isInteger(m) || m < 1 || m > 30) {
      setError('Aylık kitap hedefi 1 ile 30 arasında olmalıdır.');
      return;
    }

    onUpdateGoals({
      dailyPageGoal: d,
      weeklyPageGoal: w,
      monthlyBookGoal: m,
    });
  };

  const dailyAchievement =
    stats.dailyGoalPct >= 100
      ? 'Tebrikler! Bugünkü sayfa hedefine ulaştın!'
      : stats.dailyGoalPct >= 60
      ? `Çok yaklaştın! Hedefine ulaşmak için ${stats.dailyGoalRemaining} sayfa kaldı.`
      : `Bugün hedefin için ${stats.dailyGoalRemaining} sayfa kaldı.`;

  const weeklyAchievement =
    stats.weeklyGoalPct >= 100
      ? 'Harika iş! Haftalık okuma hedefini tamamladın!'
      : `Haftalık hedefine ulaşmak için ${stats.weeklyGoalRemaining} sayfa kaldı.`;

  const monthlyAchievement =
    stats.monthlyBookGoalPct >= 100
      ? 'Muhteşem! Bu ayki kitap hedefini başarıyla tamamladın!'
      : `Bu ay hedefine ulaşmak için ${stats.monthlyBookGoalRemaining} kitap kaldı.`;

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-6">
      <header>
        <h1 className="font-display text-display-lg-mobile lg:text-headline-lg text-light-on-surface">
          Okuma Hedefleri
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant">
          Günlük, haftalık ve aylık okuma hedeflerini yönet; okuma aktivitesi kaydettikçe ilerlemen otomatik güncellenir.
        </p>
      </header>

      {/* 3 Core Goal Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
        {/* Daily Page Goal */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Günlük Sayfa Hedefi
            </span>
            <Target className="w-5 h-5 text-light-secondary" />
          </div>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {stats.dailyPages} / {goals.dailyPageGoal} sayfa
            </p>
            <p className="font-label text-label-sm text-light-secondary tabular-nums mt-1">
              %{stats.dailyGoalPct} tamamlandı
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  stats.dailyGoalPct >= 100 ? 'bg-success' : 'bg-light-secondary'
                }`}
                style={{ width: `${stats.dailyGoalPct}%` }}
              />
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant flex items-start gap-1.5">
              {stats.dailyGoalPct >= 100 && <Award className="w-4 h-4 text-success shrink-0 mt-0.5" />}
              <span>{dailyAchievement}</span>
            </p>
          </div>
        </article>

        {/* Weekly Page Goal */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Haftalık Okuma Hedefi
            </span>
            <BookOpen className="w-5 h-5 text-light-tertiary" />
          </div>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {stats.weeklyPages} / {goals.weeklyPageGoal} sayfa
            </p>
            <p className="font-label text-label-sm text-light-tertiary tabular-nums mt-1">
              %{stats.weeklyGoalPct} tamamlandı
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  stats.weeklyGoalPct >= 100 ? 'bg-success' : 'bg-light-tertiary'
                }`}
                style={{ width: `${stats.weeklyGoalPct}%` }}
              />
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant flex items-start gap-1.5">
              {stats.weeklyGoalPct >= 100 && <Award className="w-4 h-4 text-success shrink-0 mt-0.5" />}
              <span>{weeklyAchievement}</span>
            </p>
          </div>
        </article>

        {/* Monthly Book Goal */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Aylık Kitap Hedefi
            </span>
            <CheckCircle2 className="w-5 h-5 text-success" />
          </div>
          <div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {stats.completedThisMonth} / {goals.monthlyBookGoal} kitap
            </p>
            <p className="font-label text-label-sm text-success tabular-nums mt-1">
              %{stats.monthlyBookGoalPct} tamamlandı
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <div className="w-full h-2.5 rounded-full bg-light-surface-container overflow-hidden">
              <div
                className="h-full rounded-full bg-success transition-all duration-300"
                style={{ width: `${stats.monthlyBookGoalPct}%` }}
              />
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant flex items-start gap-1.5">
              {stats.monthlyBookGoalPct >= 100 && (
                <Award className="w-4 h-4 text-success shrink-0 mt-0.5" />
              )}
              <span>{monthlyAchievement}</span>
            </p>
          </div>
        </article>
      </div>

      {/* Streak & Goal Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl bg-warning-container text-on-warning-container inline-flex items-center justify-center shrink-0">
              <Flame className="w-6 h-6" />
            </span>
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Okuma Serisi
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Toplam {stats.totalReadingDays} aktif okuma günü
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <p className="font-display text-display-lg text-light-on-surface tabular-nums">
              {stats.streakDays} Gün
            </p>
            <div className="grid grid-cols-7 gap-1.5">
              {stats.weeklySeries.map((d) => (
                <div
                  key={d.date}
                  title={`${d.label}: ${d.pages} sayfa`}
                  className={`py-2 rounded-lg text-center font-label text-label-sm ${
                    d.pages > 0
                      ? 'bg-warning-container text-on-warning-container font-semibold'
                      : 'bg-light-surface-container-low text-light-on-surface-variant'
                  }`}
                >
                  {d.label}
                </div>
              ))}
            </div>
          </div>
        </article>

        <form
          onSubmit={handleSave}
          className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-5"
        >
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Hedeflerini Özelleştir
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Güncellediğin hedefler Ana Sayfa, Okuma Takibi ve BookMate AI önerilerine anında yansır.
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-error-container text-on-error-container flex items-center gap-2 font-body text-body-md">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Günlük Sayfa Hedefi
              </span>
              <input
                type="number"
                min={5}
                max={500}
                value={dailyPageGoal}
                onChange={(e) => setDailyPageGoal(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Haftalık Sayfa Hedefi
              </span>
              <input
                type="number"
                min={20}
                max={3500}
                value={weeklyPageGoal}
                onChange={(e) => setWeeklyPageGoal(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Aylık Kitap Hedefi
              </span>
              <input
                type="number"
                min={1}
                max={30}
                value={monthlyBookGoal}
                onChange={(e) => setMonthlyBookGoal(e.target.value)}
                className="px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90"
            >
              <Save className="w-4 h-4" />
              <span>Hedefleri Kaydet</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
