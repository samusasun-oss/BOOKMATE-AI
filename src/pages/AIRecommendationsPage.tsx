import { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Loader2,
  AlertCircle,
  Plus,
  Check,
  Compass,
  Clock,
  BarChart2,
  Eye,
} from 'lucide-react';
import { AIRecommendationItem, Book, User } from '../types';
import { ALL_GENRES } from '../data/initialData';
import { normalizeBookKey } from '../utils/readingStats';
import { AiHealthState, ApiKeySource, postJson } from '../utils/apiClient';
import { BookCover } from '../components/BookCover';
import { ApiKeySourceSwitcher } from '../components/AiConnectionStatus';

interface AIRecommendationsPageProps {
  user: User;
  books: Book[];
  aiHealth: AiHealthState;
  apiKeySource: ApiKeySource;
  onChangeApiKeySource: (source: ApiKeySource) => void;
  savedRecommendations: AIRecommendationItem[];
  similarTargetBook: Book | null;
  onConsumeSimilarTarget: () => void;
  onSaveRecommendations: (items: AIRecommendationItem[]) => void;
  onSelectBook: (book: Book) => void;
  onToggleLibrary: (bookId: string) => void;
  onAddRecommendedBook: (item: AIRecommendationItem) => void;
  onPreviewRecommendation: (item: AIRecommendationItem) => void;
  onShowToast: (msg: string, variant?: 'default' | 'error') => void;
}

const AGE_RANGES = ['13–15 yaş', '15–17 yaş', '17–19 yaş', '18+ yaş'];
const LENGTHS = [
  'Fark etmez',
  'Kısa (200 sayfadan az)',
  'Orta (200–400 sayfa)',
  'Uzun (400+ sayfa)',
];
const DIFFICULTIES = ['Fark etmez', 'Başlangıç (Akıcı ve kolay)', 'Orta', 'İleri (Derin ve yoğun)'];
const PURPOSES = [
  'Keyif ve hayal gücü için',
  'Okuma alışkanlığı kazanmak',
  'Edebiyat ve genel kültür geliştirmek',
  'Düşündürücü felsefi veya toplumsal temalar',
  'Sınav temposunda kafa dağıtmak',
];

interface ApiRecommendation {
  title: string;
  author: string;
  genre: string;
  description: string;
  reason: string;
  difficulty: string;
  readingDuration: string;
  recommendationMessage: string;
  estimatedPages?: number;
}

export function AIRecommendationsPage({
  user,
  books,
  aiHealth,
  apiKeySource,
  onChangeApiKeySource,
  savedRecommendations,
  similarTargetBook,
  onConsumeSimilarTarget,
  onSaveRecommendations,
  onSelectBook,
  onToggleLibrary,
  onAddRecommendedBook,
  onPreviewRecommendation,
  onShowToast,
}: AIRecommendationsPageProps) {
  const [selectedGenres, setSelectedGenres] = useState<string[]>(user.favoriteGenres);
  const [favoriteAuthorsInput, setFavoriteAuthorsInput] = useState(
    user.favoriteAuthors.join(', ')
  );
  const [ageRange, setAgeRange] = useState(
    user.age <= 15 ? AGE_RANGES[0] : user.age <= 17 ? AGE_RANGES[1] : AGE_RANGES[2]
  );
  const [preferredLength, setPreferredLength] = useState(LENGTHS[0]);
  const [difficulty, setDifficulty] = useState(DIFFICULTIES[2]);
  const [previouslyReadInput, setPreviouslyReadInput] = useState(
    books
      .filter((b) => b.inLibrary && (b.status === 'completed' || b.status === 'reading'))
      .slice(0, 6)
      .map((b) => b.title)
      .join(', ')
  );
  const [dislikedBooksInput, setDislikedBooksInput] = useState('');
  const [readingPurpose, setReadingPurpose] = useState(PURPOSES[0]);
  const [activeContextLabel, setActiveContextLabel] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const featuredBooks = books.filter((b) => b.isFeaturedRecommendation);

  const toggleGenre = (genre: string) => {
    setSelectedGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const splitCommaList = (val: string) =>
    val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const fetchRecommendations = useCallback(
    async (similarTo?: { title: string; author: string; genre?: string }) => {
      setLoading(true);
      setError(null);
      if (similarTo) {
        setActiveContextLabel(`"${similarTo.title}" kitabına benzer öneriler`);
      } else {
        setActiveContextLabel('Profiline ve tercihlerine özel öneriler');
      }

      try {
        const data = await postJson<{ recommendations?: ApiRecommendation[] }>(
          '/api/ai/recommendations',
          {
            keySource: apiKeySource,
            genres: selectedGenres,
            favoriteAuthors: splitCommaList(favoriteAuthorsInput),
            ageRange,
            preferredLength,
            difficulty,
            previouslyRead: splitCommaList(previouslyReadInput),
            dislikedBooks: splitCommaList(dislikedBooksInput),
            readingPurpose,
            similarTo,
            libraryTitles: books.filter((b) => b.inLibrary).map((b) => b.title),
          }
        );

        const tones: Book['coverTone'][] = ['indigo', 'purple', 'navy', 'emerald', 'amber'];
        const rawList = Array.isArray(data.recommendations) ? data.recommendations : [];
        const items: AIRecommendationItem[] = rawList.map((r, idx) => ({
          id: `ai-rec-${Date.now()}-${idx}`,
          title: r.title,
          author: r.author,
          genre: r.genre || 'Roman',
          description: r.description,
          reason: r.reason,
          difficulty: r.difficulty || 'Orta',
          readingDuration: r.readingDuration || '6–8 saat',
          recommendationMessage: r.recommendationMessage || r.reason,
          estimatedPages: Math.max(60, Number(r.estimatedPages) || 260),
          coverTone: tones[idx % tones.length],
        }));

        if (items.length === 0) {
          throw new Error('Uygun kitap önerisi üretilemedi. Lütfen tekrar deneyin.');
        }

        onSaveRecommendations(items);
        onShowToast(
          similarTo
            ? `"${similarTo.title}" benzeri ${items.length} kitap önerisi hazır!`
            : `Senin için ${items.length} kitap önerisi hazırlandı!`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Bir hata oluştu.';
        setError(msg);
        onShowToast(msg, 'error');
      } finally {
        setLoading(false);
      }
    },
    [
      apiKeySource,
      selectedGenres,
      favoriteAuthorsInput,
      ageRange,
      preferredLength,
      difficulty,
      previouslyReadInput,
      dislikedBooksInput,
      readingPurpose,
      books,
      onSaveRecommendations,
      onShowToast,
    ]
  );

  useEffect(() => {
    if (similarTargetBook) {
      const target = {
        title: similarTargetBook.title,
        author: similarTargetBook.author,
        genre: similarTargetBook.genre,
      };
      onConsumeSimilarTarget();
      void fetchRecommendations(target);
    }
  }, [similarTargetBook, onConsumeSimilarTarget, fetchRecommendations]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedGenres.length === 0 && !favoriteAuthorsInput.trim()) {
      setError('Lütfen en az bir favori tür seçin veya sevdiğiniz bir yazar adı girin.');
      return;
    }
    void fetchRecommendations();
  };

  const findExistingInLibrary = (title: string, author: string) => {
    const key = normalizeBookKey(title, author);
    return books.find((b) => normalizeBookKey(b.title, b.author) === key);
  };

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-8">
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="inline-flex items-center gap-2 text-light-tertiary">
            <Sparkles className="w-4 h-4" />
            <span className="font-label text-label-md">BOOKMATE Öneri Motoru</span>
          </div>
          <h1 className="font-display text-display-lg-mobile lg:text-headline-lg text-light-on-surface">
            AI Kitap Önerileri
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Okuma zevkini ve hedeflerini paylaş; BookMate AI senin için gerçek ve doğrulanabilir en az 5 kitap önersin.
          </p>
        </div>
        <div className="shrink-0">
          <ApiKeySourceSwitcher
            apiKeySource={apiKeySource}
            availableKeys={aiHealth.availableKeys}
            disabled={loading || aiHealth.status === 'checking'}
            onChange={onChangeApiKeySource}
          />
        </div>
      </header>

      {/* 8-Input Preference Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col gap-5"
      >
        {/* 1. Favorite Genres */}
        <div className="flex flex-col gap-2">
          <span className="font-label text-label-lg text-light-on-surface">
            Favori Türlerin
          </span>
          <div className="flex flex-wrap gap-2">
            {ALL_GENRES.map((genre) => {
              const active = selectedGenres.includes(genre);
              return (
                <button
                  key={genre}
                  type="button"
                  onClick={() => toggleGenre(genre)}
                  className={`px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors ${
                    active
                      ? 'bg-light-secondary text-light-on-secondary'
                      : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Favorite Authors & 3. Age Range & 4. Preferred Length */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Favori Yazarlar (Virgülle ayır)
            </span>
            <input
              type="text"
              value={favoriteAuthorsInput}
              onChange={(e) => setFavoriteAuthorsInput(e.target.value)}
              placeholder="Örn: Frank Herbert, George Orwell, Sabahattin Ali"
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Yaş Aralığı
            </span>
            <select
              value={ageRange}
              onChange={(e) => setAgeRange(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            >
              {AGE_RANGES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Tercih Edilen Uzunluk
            </span>
            <select
              value={preferredLength}
              onChange={(e) => setPreferredLength(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            >
              {LENGTHS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* 5. Reading Difficulty & 8. Reading Purpose */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Okuma Zorluğu
            </span>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            >
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Okuma Amacı
            </span>
            <select
              value={readingPurpose}
              onChange={(e) => setReadingPurpose(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            >
              {PURPOSES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* 6. Previously Read & 7. Disliked Books */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Daha Önce Okuduğun Kitaplar (Virgülle ayır)
            </span>
            <input
              type="text"
              value={previouslyReadInput}
              onChange={(e) => setPreviouslyReadInput(e.target.value)}
              placeholder="Örn: Dune, 1984, Fahrenheit 451"
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Beğenmediğin Kitaplar veya Türler (İsteğe Bağlı)
            </span>
            <input
              type="text"
              value={dislikedBooksInput}
              onChange={(e) => setDislikedBooksInput(e.target.value)}
              placeholder="Örn: Çok ağır akademik metinler, korku romanları..."
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-error-container text-on-error-container flex items-start gap-2.5 font-body text-body-md">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-light-secondary text-light-on-secondary font-label text-label-lg hover:opacity-90 disabled:opacity-60 transition-opacity shadow-sm"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>BookMate AI Önerileri Hazırlıyor...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Benim İçin Kitap Öner</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 animate-pulse flex flex-col gap-4"
            >
              <div className="flex gap-3">
                <div className="w-16 h-24 rounded-sm bg-light-surface-container-high shrink-0" />
                <div className="flex-1 flex flex-col gap-2">
                  <div className="h-4 w-20 rounded bg-light-surface-container-high" />
                  <div className="h-5 w-3/4 rounded bg-light-surface-container-high" />
                  <div className="h-4 w-1/2 rounded bg-light-surface-container" />
                </div>
              </div>
              <div className="h-14 w-full rounded bg-light-surface-container" />
              <div className="h-10 w-full rounded-xl bg-light-surface-container-high" />
            </div>
          ))}
        </div>
      )}

      {/* Generated Gemini Recommendations (5+ cards) */}
      {!loading && savedRecommendations.length > 0 && (
        <section className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {activeContextLabel || 'BookMate AI Kişisel Önerilerin'}
            </h2>
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              {savedRecommendations.length} kitap önerildi
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
            {savedRecommendations.map((rec) => {
              const existing = findExistingInLibrary(rec.title, rec.author);
              const inLib = Boolean(existing?.inLibrary);
              return (
                <article
                  key={rec.id}
                  className="h-full bg-light-surface-container-lowest border border-light-secondary/30 rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-3.5">
                    <div className="flex gap-3.5">
                      <BookCover
                        book={{
                          title: rec.title,
                          author: rec.author,
                          coverTone: rec.coverTone,
                        }}
                        className="w-16 h-24"
                        compact
                      />
                      <div className="min-w-0 flex-1 flex flex-col gap-1">
                        <span className="self-start font-label text-label-sm bg-light-tertiary-container text-light-on-tertiary-container px-2 py-0.5 rounded-full">
                          {rec.genre}
                        </span>
                        <h3 className="font-headline text-title-md text-light-on-surface leading-snug">
                          {rec.title}
                        </h3>
                        <p className="font-body text-body-md text-light-on-surface-variant truncate">
                          {rec.author}
                        </p>
                        <div className="flex items-center gap-3 text-light-on-surface-variant font-label text-[11px] pt-0.5 flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <BarChart2 className="w-3 h-3" /> {rec.difficulty}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {rec.readingDuration}
                          </span>
                        </div>
                      </div>
                    </div>

                    <p className="font-body text-body-md text-light-on-surface leading-relaxed">
                      {rec.description}
                    </p>

                    <div className="p-3 rounded-xl bg-light-surface-container-low flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-secondary">
                        Neden Sana Uygun?
                      </span>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {rec.reason}
                      </p>
                      <p className="font-label text-label-sm text-light-on-surface pt-1 italic">
                        “{rec.recommendationMessage}”
                      </p>
                    </div>
                  </div>

                  <footer className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (existing) {
                          onToggleLibrary(existing.id);
                        } else {
                          onAddRecommendedBook(rec);
                        }
                      }}
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl font-label text-label-md transition-colors ${
                        inLib
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-light-primary text-light-on-primary hover:opacity-90'
                      }`}
                    >
                      {inLib ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                      <span>{inLib ? 'Kütüphanede' : 'Kütüphaneme Ekle'}</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void fetchRecommendations({
                            title: rec.title,
                            author: rec.author,
                            genre: rec.genre,
                          })
                        }
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors"
                      >
                        <Compass className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Benzer Kitaplar Öner</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (existing) {
                            onSelectBook(existing);
                          } else {
                            onPreviewRecommendation(rec);
                          }
                        }}
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm hover:bg-light-surface-container-high transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Kitap Detaylarını Gör</span>
                      </button>
                    </div>
                  </footer>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Starter Curated Recommendations */}
      <section className="flex flex-col gap-4">
        <h2 className="font-headline text-headline-md text-light-on-surface">
          Öne Çıkan Başlangıç Seçimleri
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
          {featuredBooks.map((book) => (
            <article
              key={book.id}
              className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-4">
                <div className="flex gap-3">
                  <BookCover book={book} className="w-16 h-24" compact />
                  <div className="min-w-0 flex flex-col gap-1">
                    <span className="self-start font-label text-label-sm text-light-on-secondary-container bg-light-secondary-container px-2 py-0.5 rounded-full">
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
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {book.aiReason || book.description}
                </p>
              </div>
              <footer className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onToggleLibrary(book.id)}
                  className={`w-full px-3 py-2 rounded-xl font-label text-label-md transition-colors ${
                    book.inLibrary
                      ? 'bg-success-container text-on-success-container border border-transparent'
                      : 'bg-light-primary text-light-on-primary hover:opacity-90'
                  }`}
                >
                  {book.inLibrary ? 'Kütüphanede' : 'Kütüphaneme Ekle'}
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void fetchRecommendations({
                        title: book.title,
                        author: book.author,
                        genre: book.genre,
                      })
                    }
                    className="px-2.5 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-sm hover:bg-light-surface-container-low transition-colors truncate"
                  >
                    Benzer Öner
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectBook(book)}
                    className="px-2.5 py-2 rounded-xl bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm hover:bg-light-surface-container-high transition-colors truncate"
                  >
                    Detayları Gör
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
