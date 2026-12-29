import {
  Calendar,
  Sparkles,
  BookOpen,
  BookMarked,
  FileSpreadsheet,
  Flame,
  ArrowRight,
  Play,
  Target,
  Plus,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  Tooltip,
  Cell,
  LabelList,
} from 'recharts';
import { Book, NavPage, ReadingGoal, User } from '../types';
import {
  ComputedReadingStats,
  calculateBookProgress,
  formatTurkishTodayDisplay,
} from '../utils/readingStats';
import { AiHealthState, ApiKeySource } from '../utils/apiClient';
import { BookCover } from '../components/BookCover';
import { AiConnectionStatus } from '../components/AiConnectionStatus';

interface HomePageProps {
  user: User;
  books: Book[];
  goals: ReadingGoal;
  stats: ComputedReadingStats;
  aiHealth: AiHealthState;
  apiKeySource: ApiKeySource;
  onChangeApiKeySource: (source: ApiKeySource) => void;
  onRecheckAiHealth: () => void;
  onNavigate: (page: NavPage) => void;
  onAddFivePages: () => void;
  onSelectBook: (book: Book) => void;
  onToggleLibrary: (bookId: string) => void;
  onFindSimilar: (book: Book) => void;
}

function getGenreBadgeStyle(genre: string): string {
  switch (genre) {
    case 'Bilim Kurgu':
      return 'text-light-on-secondary-container bg-light-secondary-container';
    case 'Macera':
    case 'Fantastik':
      return 'text-light-on-tertiary-container bg-light-tertiary-container';
    case 'Klasik':
    case 'Tarih':
    default:
      return 'text-light-on-primary-container bg-light-primary-container';
  }
}

export function HomePage({
  user,
  books,
  goals,
  stats,
  aiHealth,
  apiKeySource,
  onChangeApiKeySource,
  onRecheckAiHealth,
  onNavigate,
  onAddFivePages,
  onSelectBook,
  onToggleLibrary,
  onFindSimilar,
}: HomePageProps) {
  const currentlyReading = books.filter((b) => b.inLibrary && b.status === 'reading').slice(0, 3);
  const recentlyAdded = [...books]
    .filter((b) => b.inLibrary)
    .sort((a, b) => (b.addedAt || '').localeCompare(a.addedAt || ''))
    .slice(0, 4);
  const recommendations = books.filter((b) => b.isFeaturedRecommendation).slice(0, 4);

  const circumference = 314.16;
  const clampedRatio = Math.min(1, stats.dailyPages / Math.max(1, goals.dailyPageGoal));
  const dashOffset = circumference - circumference * clampedRatio;

  const peakPages = Math.max(0, ...stats.weeklySeries.map((d) => d.pages));
  const todayFormatted = formatTurkishTodayDisplay();

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-8">
      {/* Welcome Section */}
      <section
        aria-labelledby="welcome-heading"
        className="flex flex-col md:flex-row md:items-center md:justify-between gap-4"
      >
        <div className="flex flex-col gap-1">
          <div className="inline-flex items-center gap-2 text-light-on-surface-variant">
            <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="font-label text-label-md tabular-nums">{todayFormatted}</span>
          </div>
          <h1
            id="welcome-heading"
            className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface text-balance"
          >
            Merhaba, {user.firstName}! 👋
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
            Bugün yeni bir hikâye keşfetmeye hazır mısın?
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('ai-assistant')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-light-secondary text-light-on-secondary font-label text-label-lg hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary transition-opacity shadow-sm whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>AI Asistana Sor</span>
          </button>
        </div>
      </section>

      {/* Live AI Connection Status */}
      <AiConnectionStatus
        health={aiHealth}
        apiKeySource={apiKeySource}
        onChangeApiKeySource={onChangeApiKeySource}
        onRecheck={onRecheckAiHealth}
        variant="dashboard"
      />

      {/* Statistics Cards (4 Cards - 100% derived from saved application data) */}
      <section
        aria-label="Okuma istatistikleri"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
      >
        {/* Stat 1 */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Toplam Okunan Kitap
            </span>
            <span className="w-10 h-10 rounded-xl bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" aria-hidden="true" />
            </span>
          </header>
          <div className="flex items-center justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {stats.totalCompletedBooks}
            </p>
            <span className="font-label text-label-sm text-on-success-container bg-success-container px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums">
              +{stats.completedThisMonth} bu ay
            </span>
          </div>
        </article>

        {/* Stat 2 */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Şu An Okunan
            </span>
            <span className="w-10 h-10 rounded-xl bg-light-tertiary-container text-light-on-tertiary-container inline-flex items-center justify-center shrink-0">
              <BookMarked className="w-5 h-5" aria-hidden="true" />
            </span>
          </header>
          <div className="flex items-center justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {stats.currentlyReadingCount}
            </p>
            <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap tabular-nums">
              {stats.wantToReadCount} listede
            </span>
          </div>
        </article>

        {/* Stat 3 */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Toplam Okunan Sayfa
            </span>
            <span className="w-10 h-10 rounded-xl bg-light-primary-container text-light-on-primary-container inline-flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            </span>
          </header>
          <div className="flex items-center justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {stats.totalPagesRead}
            </p>
            <span className="font-label text-label-sm text-light-on-surface-variant whitespace-nowrap tabular-nums">
              {stats.totalReadingHours} saat
            </span>
          </div>
        </article>

        {/* Stat 4 */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-2">
          <header className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Okuma Serisi
            </span>
            <span className="w-10 h-10 rounded-xl bg-warning-container text-on-warning-container inline-flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" aria-hidden="true" />
            </span>
          </header>
          <div className="flex items-center justify-between gap-2">
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {stats.streakDays} Gün
            </p>
            <span className="font-label text-label-sm text-on-success-container bg-success-container px-2 py-0.5 rounded-full whitespace-nowrap">
              {stats.streakDays >= 7 ? 'Rekor yolda' : 'Devam et'}
            </span>
          </div>
        </article>
      </section>

      {/* Currently Reading Section */}
      <section aria-labelledby="currently-reading-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="currently-reading-heading"
            className="font-headline text-headline-md text-light-on-surface"
          >
            Şu An Okudukların
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-1 font-label text-label-lg text-light-secondary hover:underline whitespace-nowrap"
          >
            <span>Tümünü Gör</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {currentlyReading.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-8 text-center flex flex-col items-center gap-3">
            <BookOpen className="w-8 h-8 text-light-on-surface-variant" />
            <p className="font-body text-body-md text-light-on-surface-variant">
              Şu an okuduğun aktif bir kitap yok. Kütüphanenden bir kitabı okumaya başlayabilirsin.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md"
            >
              Kütüphaneme Git
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
            {currentlyReading.map((book, idx) => {
              const pct = calculateBookProgress(book.currentPage, book.totalPages);
              return (
                <article
                  key={book.id}
                  className={`h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4 ${
                    idx === 2 ? 'md:col-span-2 xl:col-span-1' : ''
                  }`}
                >
                  <div className="flex gap-4">
                    <button
                      type="button"
                      onClick={() => onSelectBook(book)}
                      className="shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
                      aria-label={`${book.title} detaylarını aç`}
                    >
                      <BookCover book={book} className="w-20 h-28" />
                    </button>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <span
                          className={`inline-block font-label text-label-sm px-2 py-0.5 rounded-full mb-1.5 ${getGenreBadgeStyle(
                            book.genre
                          )}`}
                        >
                          {book.genre}
                        </span>
                        <h3 className="font-headline text-title-lg text-light-on-surface truncate">
                          {book.title}
                        </h3>
                        <p className="font-body text-body-md text-light-on-surface-variant truncate">
                          {book.author}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-light-on-surface-variant pt-1">
                        <span className="font-label text-label-sm tabular-nums">
                          {book.currentPage} / {book.totalPages} sayfa
                        </span>
                        <span className="font-label text-label-md text-light-secondary tabular-nums">
                          %{pct}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-4">
                    <div
                      className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${book.title} okuma ilerlemesi`}
                    >
                      <div
                        className="h-full rounded-full bg-light-secondary transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectBook(book)}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary transition-opacity"
                    >
                      <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
                      <span>Okumaya Devam Et</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Weekly Reading Activity (Recharts) & Daily Reading Goal */}
      <section
        aria-label="Okuma aktivitesi ve günlük hedef"
        className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch"
      >
        {/* Weekly Reading Activity Chart (2 cols) */}
        <article className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4">
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Haftalık Okuma Aktivitesi
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Son 7 günde kaydedilen günlük sayfa sayıları
              </p>
            </div>
            <div className="sm:text-right">
              <p className="font-headline text-title-lg text-light-on-surface tabular-nums">
                {stats.weeklyPages} sayfa
              </p>
              <p className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                Ortalama {stats.avgWeeklyPagesPerDay} sayfa/gün
              </p>
            </div>
          </header>

          <div className="w-full h-56 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stats.weeklySeries}
                margin={{ top: 22, right: 8, left: 8, bottom: 0 }}
              >
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#475569', fontSize: 12, fontWeight: 500 }}
                />
                <Tooltip
                  cursor={{ fill: '#F1F5F9', radius: 8 }}
                  formatter={(value: unknown) => [`${value} sayfa`, 'Okunan']}
                  labelFormatter={(label) => `Gün: ${label}`}
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                    fontSize: '13px',
                  }}
                />
                <Bar dataKey="pages" radius={[8, 8, 0, 0]} maxBarSize={42}>
                  <LabelList
                    dataKey="pages"
                    position="top"
                    style={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
                  />
                  {stats.weeklySeries.map((entry) => {
                    const isPeak = entry.pages > 0 && entry.pages === peakPages && !entry.isToday;
                    const fill = entry.isToday
                      ? '#6D3BD7'
                      : isPeak
                      ? '#494BD6'
                      : '#E1E0FF';
                    return <Cell key={entry.date} fill={fill} />;
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Daily Reading Goal (1 col) */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between items-center text-center gap-4">
          <header className="w-full flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Günlük Okuma Hedefi
            </h2>
            <Target className="w-5 h-5 text-light-tertiary shrink-0" aria-hidden="true" />
          </header>

          {/* Circular Progress Ring */}
          <div className="relative w-36 h-36 flex items-center justify-center">
            <svg className="w-36 h-36 -rotate-90" viewBox="0 0 120 120" aria-hidden="true">
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke="#EFF1F3"
                strokeWidth="10"
              />
              <circle
                cx="60"
                cy="60"
                r="50"
                fill="none"
                stroke={stats.dailyGoalPct >= 100 ? '#15803D' : '#6366F1'}
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-300"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                %{stats.dailyGoalPct}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Tamamlandı
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <p className="font-title text-title-md text-light-on-surface tabular-nums">
              Bugün {stats.dailyPages} / {goals.dailyPageGoal} sayfa tamamlandı
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant tabular-nums text-balance">
              {stats.dailyGoalRemaining > 0
                ? `Günlük hedefine ulaşmak için ${stats.dailyGoalRemaining} sayfa kaldı.`
                : 'Harika! Bugünkü okuma hedefini tamamladın.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onAddFivePages}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-light-secondary-container text-light-on-secondary-container font-label text-label-lg hover:bg-light-surface-container-high active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary transition-colors"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>+5 Sayfa Kaydet</span>
          </button>
        </article>
      </section>

      {/* Recently Added Books */}
      <section aria-labelledby="recent-books-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-light-secondary" aria-hidden="true" />
            <h2
              id="recent-books-heading"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Kütüphanene Son Eklenenler
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('library')}
            className="inline-flex items-center gap-1 font-label text-label-lg text-light-secondary hover:underline whitespace-nowrap"
          >
            <span>Kütüphanem</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {recentlyAdded.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 text-center font-body text-body-md text-light-on-surface-variant">
            Henüz kütüphanende kitap yok.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
            {recentlyAdded.map((book) => {
              const statusLabel =
                book.status === 'reading'
                  ? 'Okunuyor'
                  : book.status === 'completed'
                  ? 'Tamamlandı'
                  : 'Okuma Listesi';
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => onSelectBook(book)}
                  className="text-left h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-4 shadow-sm hover:border-light-secondary/40 transition-colors flex items-center gap-3.5"
                >
                  <BookCover book={book} className="w-14 h-20" compact />
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {book.genre} · {statusLabel}
                    </span>
                    <h3 className="font-headline text-title-md text-light-on-surface truncate">
                      {book.title}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant truncate">
                      {book.author}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* AI Recommendations Section */}
      <section aria-labelledby="ai-recs-heading" className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-light-tertiary-container text-light-on-tertiary-container inline-flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2
              id="ai-recs-heading"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Yapay Zekâ Önerileri
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ai-recommendations')}
            className="inline-flex items-center gap-1 font-label text-label-lg text-light-secondary hover:underline whitespace-nowrap"
          >
            <span>Kişisel Öneri Al</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
          {recommendations.map((book) => (
            <article
              key={book.id}
              className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-4">
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectBook(book)}
                    className="shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
                    aria-label={`${book.title} detaylarını gör`}
                  >
                    <BookCover book={book} className="w-16 h-24" compact />
                  </button>
                  <div className="min-w-0 flex flex-col gap-1">
                    <span
                      className={`self-start font-label text-label-sm px-2 py-0.5 rounded-full ${getGenreBadgeStyle(
                        book.genre
                      )}`}
                    >
                      {book.genre}
                    </span>
                    <h3 className="font-headline text-title-md text-light-on-surface leading-snug">
                      {book.title}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant truncate">
                      {book.author}
                    </p>
                  </div>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
                  {book.aiReason || book.description}
                </p>
              </div>

              <footer className="flex flex-col items-stretch gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onSelectBook(book)}
                  className="w-full px-3 py-2 rounded-xl bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:bg-light-surface-container-high transition-colors"
                >
                  Detayları Gör
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleLibrary(book.id)}
                    className={`px-2.5 py-2 rounded-xl font-label text-label-sm transition-colors ${
                      book.inLibrary
                        ? 'bg-success-container text-on-success-container border border-transparent hover:opacity-90'
                        : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low'
                    }`}
                  >
                    {book.inLibrary ? 'Kütüphanede' : 'Ekle'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onFindSimilar(book)}
                    className="px-2.5 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant font-label text-label-sm hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors"
                  >
                    Benzerleri
                  </button>
                </div>
              </footer>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
