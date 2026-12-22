import { useState } from 'react';
import {
  Clock,
  BookOpen,
  Plus,
  Flame,
  Calendar,
  Trash2,
  CheckCircle2,
  CalendarDays,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { Book, ReadingActivity } from '../types';
import { ComputedReadingStats, getTodayISO } from '../utils/readingStats';

interface TrackingPageProps {
  books: Book[];
  activities: ReadingActivity[];
  stats: ComputedReadingStats;
  onLogActivity: (entry: {
    bookId: string;
    date: string;
    pagesRead: number;
    minutesRead: number;
    note?: string;
  }) => void;
  onRequestDeleteActivity: (activity: ReadingActivity) => void;
}

const PIE_COLORS = ['#494BD6', '#6D3BD7', '#111827', '#15803D', '#B45309', '#64748B'];

export function TrackingPage({
  books,
  activities,
  stats,
  onLogActivity,
  onRequestDeleteActivity,
}: TrackingPageProps) {
  const libraryBooks = books.filter((b) => b.inLibrary);
  const [chartRange, setChartRange] = useState<'7d' | '14d'>('7d');
  const [selectedBookId, setSelectedBookId] = useState(
    libraryBooks.find((b) => b.status === 'reading')?.id ?? libraryBooks[0]?.id ?? ''
  );
  const [date, setDate] = useState(getTodayISO());
  const [pagesRead, setPagesRead] = useState('20');
  const [minutesRead, setMinutesRead] = useState('30');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const chartData = chartRange === '7d' ? stats.weeklySeries : stats.last14DaysSeries;

  // Genre distribution across library books
  const genreCounts = libraryBooks.reduce<Record<string, number>>((acc, book) => {
    acc[book.genre] = (acc[book.genre] ?? 0) + 1;
    return acc;
  }, {});
  const genreData = Object.entries(genreCounts)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const sortedActivities = [...activities].sort((a, b) => b.date.localeCompare(a.date));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const activeBookId = selectedBookId || libraryBooks[0]?.id;
    if (!activeBookId) {
      setFormError('Önce kütüphanene en az bir kitap eklemelisin.');
      return;
    }

    const pages = Number(pagesRead);
    const mins = Number(minutesRead);
    if (!Number.isInteger(pages) || pages < 1 || pages > 1000) {
      setFormError('Okunan sayfa sayısı 1 ile 1000 arasında geçerli bir sayı olmalıdır.');
      return;
    }
    if (!Number.isInteger(mins) || mins < 1 || mins > 720) {
      setFormError('Okuma süresi 1 ile 720 dakika arasında olmalıdır.');
      return;
    }
    if (!date) {
      setFormError('Lütfen geçerli bir tarih seçin.');
      return;
    }

    onLogActivity({
      bookId: activeBookId,
      date,
      pagesRead: pages,
      minutesRead: mins,
      note: note.trim() || undefined,
    });
    setNote('');
  };

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-6">
      <header>
        <h1 className="font-display text-display-lg-mobile lg:text-headline-lg text-light-on-surface">
          Okuma Takibi
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant">
          Tüm istatistikler kayıtlı okuma seanslarından otomatik hesaplanır.
        </p>
      </header>

      {/* 7 Required Metrics Grid */}
      <section
        aria-label="Okuma metrikleri"
        className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-7 gap-3 items-stretch"
      >
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant">Bugün</span>
          <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {stats.dailyPages} <span className="text-label-sm font-normal text-light-on-surface-variant">syf</span>
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant">Haftalık</span>
          <p className="font-headline text-headline-md text-light-secondary tabular-nums">
            {stats.weeklyPages} <span className="text-label-sm font-normal text-light-on-surface-variant">syf</span>
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant">Aylık</span>
          <p className="font-headline text-headline-md text-light-tertiary tabular-nums">
            {stats.monthlyPages} <span className="text-label-sm font-normal text-light-on-surface-variant">syf</span>
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-success" /> Biten Kitap
          </span>
          <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {stats.totalCompletedBooks}
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant flex items-center gap-1">
            <CalendarDays className="w-3.5 h-3.5 text-light-secondary" /> Aktif Gün
          </span>
          <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {stats.totalReadingDays}
          </p>
        </article>

        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-warning" /> Seri
          </span>
          <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {stats.streakDays} <span className="text-label-sm font-normal text-light-on-surface-variant">gün</span>
          </p>
        </article>

        <article className="col-span-2 sm:col-span-1 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-2">
          <span className="font-label text-label-sm text-light-on-surface-variant flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-light-tertiary" /> Ort. Süre
          </span>
          <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
            {stats.avgDailyMinutes} <span className="text-label-sm font-normal text-light-on-surface-variant">dk/gün</span>
          </p>
        </article>
      </section>

      {/* Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <article className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Günlük Sayfa ve Süre Grafiği
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Kayıtlı okuma aktivitelerine göre günlük performansın
              </p>
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-light-surface-container-low rounded-xl border border-light-outline-variant self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setChartRange('7d')}
                className={`px-3 py-1.5 rounded-lg font-label text-label-sm transition-colors ${
                  chartRange === '7d'
                    ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Son 7 Gün
              </button>
              <button
                type="button"
                onClick={() => setChartRange('14d')}
                className={`px-3 py-1.5 rounded-lg font-label text-label-sm transition-colors ${
                  chartRange === '14d'
                    ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Son 14 Gün
              </button>
            </div>
          </div>

          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#475569', fontSize: 12 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  formatter={(value: unknown, name: unknown) => [
                    name === 'pages' ? `${value} sayfa` : `${value} dakika`,
                    name === 'pages' ? 'Okunan Sayfa' : 'Süre',
                  ]}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    fontSize: '13px',
                  }}
                />
                <Bar dataKey="pages" name="pages" radius={[6, 6, 0, 0]} maxBarSize={36}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.date}
                      fill={entry.isToday ? '#6D3BD7' : '#494BD6'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Genre Distribution PieChart */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Tür Dağılımı
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Kütüphanendeki kitap türleri
            </p>
          </div>

          {genreData.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-light-on-surface-variant font-body text-body-md">
              Henüz kütüphanede kitap yok.
            </div>
          ) : (
            <>
              <div className="w-full h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={genreData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={70}
                      paddingAngle={3}
                    >
                      {genreData.map((entry, idx) => (
                        <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: unknown) => [`${value} kitap`, 'Adet']}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid #E2E8F0',
                        fontSize: '13px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-col gap-1.5">
                {genreData.slice(0, 5).map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between font-label text-label-sm"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="text-light-on-surface truncate">{item.name}</span>
                    </div>
                    <span className="text-light-on-surface-variant tabular-nums">
                      {item.value} kitap
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </article>
      </div>

      {/* Log New Activity Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col gap-4"
      >
        <h2 className="font-headline text-headline-md text-light-on-surface">
          Yeni Okuma Aktivitesi Kaydet
        </h2>

        {formError && (
          <div className="p-3 rounded-xl bg-error-container text-on-error-container flex items-center gap-2 font-body text-body-md">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">Kitap</span>
            <select
              value={selectedBookId}
              onChange={(e) => setSelectedBookId(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            >
              {libraryBooks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">Tarih</span>
            <input
              type="date"
              value={date}
              max={getTodayISO()}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Okunan Sayfa
            </span>
            <input
              type="number"
              min={1}
              max={1000}
              value={pagesRead}
              onChange={(e) => setPagesRead(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Süre (Dakika)
            </span>
            <input
              type="number"
              min={1}
              max={720}
              value={minutesRead}
              onChange={(e) => setMinutesRead(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Kısa Not (İsteğe Bağlı)
            </span>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Bugünkü okuma notun..."
              className="px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={libraryBooks.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Aktiviteyi Kaydet</span>
          </button>
        </div>
      </form>

      {/* Reading Activity History */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-light-outline-variant flex items-center justify-between">
          <h2 className="font-headline text-title-lg text-light-on-surface">
            Kayıtlı Okuma Aktiviteleri
          </h2>
          <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
            {sortedActivities.length} kayıt
          </span>
        </div>

        {sortedActivities.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center gap-2 text-light-on-surface-variant">
            <BookOpen className="w-7 h-7" />
            <p className="font-body text-body-md">Henüz kaydedilmiş okuma aktivitesi yok.</p>
          </div>
        ) : (
          <div className="divide-y divide-light-outline-variant">
            {sortedActivities.map((act) => (
              <div
                key={act.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-light-surface-container-low/50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-title text-title-md text-light-on-surface">
                      {act.bookTitle}
                    </p>
                    <span className="font-label text-[11px] text-light-on-surface-variant">
                      {act.isDemoData ? '· Örnek Veri' : '· Senin Kaydın'}
                    </span>
                  </div>
                  {act.note && (
                    <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
                      {act.note}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-4 shrink-0 text-light-on-surface-variant font-label text-label-md tabular-nums">
                  <span className="text-light-secondary font-semibold">{act.pagesRead} sayfa</span>
                  <span>{act.minutesRead} dk</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {act.date}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRequestDeleteActivity(act)}
                    aria-label="Aktivite kaydını sil"
                    className="p-1.5 rounded-lg text-light-on-surface-variant hover:text-error hover:bg-error-container/60 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
