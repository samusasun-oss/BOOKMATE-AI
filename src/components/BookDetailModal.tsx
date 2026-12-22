import { useState, useEffect } from 'react';
import {
  X,
  Plus,
  Check,
  Sparkles,
  BookOpen,
  Star,
  Minus,
  Pencil,
  Trash2,
  Compass,
  AlertCircle,
} from 'lucide-react';
import { Book, BookStatus } from '../types';
import { calculateBookProgress } from '../utils/readingStats';
import { BookCover } from './BookCover';

interface BookDetailModalProps {
  book: Book | null;
  onClose: () => void;
  onToggleLibrary: (bookId: string) => void;
  onUpdateProgress: (bookId: string, newPage: number, logDelta?: boolean) => void;
  onUpdateStatus: (bookId: string, status: BookStatus) => void;
  onUpdateRating: (bookId: string, rating: number) => void;
  onAskAI: (book: Book) => void;
  onFindSimilar: (book: Book) => void;
  onEditBook: (book: Book) => void;
  onRequestDeleteBook: (book: Book) => void;
}

export function BookDetailModal({
  book,
  onClose,
  onToggleLibrary,
  onUpdateProgress,
  onUpdateStatus,
  onUpdateRating,
  onAskAI,
  onFindSimilar,
  onEditBook,
  onRequestDeleteBook,
}: BookDetailModalProps) {
  const [pageInput, setPageInput] = useState(String(book?.currentPage ?? 0));
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    setPageInput(String(book?.currentPage ?? 0));
    setPageError(null);
  }, [book?.id, book?.currentPage]);

  useEffect(() => {
    if (!book) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [book, onClose]);

  if (!book) return null;

  const pct = calculateBookProgress(book.currentPage, book.totalPages);

  const handleSaveProgress = () => {
    const parsed = Number(pageInput);
    if (!Number.isInteger(parsed) || parsed < 0 || parsed > book.totalPages) {
      setPageError(`Geçerli bir sayfa numarası girin (0 – ${book.totalPages}).`);
      return;
    }
    setPageError(null);
    onUpdateProgress(book.id, parsed, true);
  };

  const quickAdd = (delta: number) => {
    setPageError(null);
    const next = Math.max(0, Math.min(book.totalPages, book.currentPage + delta));
    setPageInput(String(next));
    onUpdateProgress(book.id, next, delta > 0);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-primary/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-light-outline-variant">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Kitap Detayları · {book.genre}
            {book.year ? ` · ${book.year}` : ''}
            {book.isDemoData ? ' · Örnek Veri' : ''}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditBook(book);
              }}
              aria-label="Kitabı düzenle"
              title="Düzenle"
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestDeleteBook(book);
              }}
              aria-label="Kitabı sil"
              title="Sil"
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant hover:bg-error-container/60 hover:text-error"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row gap-5">
            <BookCover book={book} className="w-28 h-40 self-center sm:self-start shadow-sm" />
            <div className="flex-1 min-w-0 flex flex-col gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-label text-label-sm text-light-on-secondary-container bg-light-secondary-container px-2.5 py-0.5 rounded-full">
                  {book.genre}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                  {book.totalPages} sayfa
                </span>
                {book.difficulty && (
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    · Zorluk: {book.difficulty}
                  </span>
                )}
                {book.readingDuration && (
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    · Süre: {book.readingDuration}
                  </span>
                )}
              </div>

              <h2
                id="book-detail-title"
                className="font-headline text-headline-lg text-light-on-surface"
              >
                {book.title}
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant">{book.author}</p>

              {/* Rating */}
              <div className="flex items-center gap-1 pt-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => onUpdateRating(book.id, star)}
                    aria-label={`${star} yıldız ver`}
                    className="p-0.5 rounded hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        (book.rating ?? 0) >= star
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-light-outline-variant'
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-1.5 font-label text-label-sm text-light-on-surface-variant tabular-nums">
                  {book.rating ? `${book.rating}/5` : 'Puanla'}
                </span>
              </div>

              <p className="font-body text-body-md text-light-on-surface-variant pt-1 leading-relaxed">
                {book.description}
              </p>

              {book.aiReason && (
                <div className="mt-1 p-3 rounded-xl bg-light-tertiary-container/45 border border-light-tertiary-container text-light-on-tertiary-container flex items-start gap-2.5">
                  <Sparkles className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="flex flex-col gap-1">
                    <p className="font-body text-body-md">{book.aiReason}</p>
                    {book.recommendationMessage && (
                      <p className="font-label text-label-sm opacity-90">
                        “{book.recommendationMessage}”
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {book.inLibrary && (
            <div className="p-4 rounded-xl bg-light-surface-container-low flex flex-col gap-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-light-secondary" aria-hidden="true" />
                  <span className="font-label text-label-lg text-light-on-surface">
                    Okuma Durumu ve İlerleme
                  </span>
                </div>
                <span className="font-label text-label-md text-light-secondary tabular-nums">
                  {book.currentPage} / {book.totalPages} sayfa (%{pct})
                </span>
              </div>

              <div className="w-full h-2.5 rounded-full bg-light-surface-container-high overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    pct >= 100 ? 'bg-success' : 'bg-light-secondary'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: 'reading', label: 'Okumakta Olduklarım' },
                    { id: 'want_to_read', label: 'Okumak İstediklerim' },
                    { id: 'completed', label: 'Tamamladıklarım' },
                  ] as Array<{ id: BookStatus; label: string }>
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onUpdateStatus(book.id, s.id)}
                    className={`px-3 py-1.5 rounded-lg font-label text-label-md transition-colors ${
                      book.status === s.id
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-high'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {pageError && (
                <div className="p-2.5 rounded-lg bg-error-container text-on-error-container flex items-center gap-2 font-body text-body-md">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{pageError}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => quickAdd(-5)}
                    className="w-9 h-9 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest inline-flex items-center justify-center hover:bg-light-surface-container-high"
                    aria-label="5 sayfa azalt"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={book.totalPages}
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value)}
                    className="w-24 px-3 py-2 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-center font-label text-label-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
                    aria-label="Mevcut sayfa"
                  />
                  <button
                    type="button"
                    onClick={() => quickAdd(5)}
                    className="w-9 h-9 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest inline-flex items-center justify-center hover:bg-light-surface-container-high"
                    aria-label="5 sayfa ekle"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleSaveProgress}
                  className="px-4 py-2 rounded-lg bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-90 transition-opacity"
                >
                  Sayfayı Güncelle
                </button>
                <button
                  type="button"
                  onClick={() => quickAdd(10)}
                  className="px-4 py-2 rounded-lg bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:bg-light-surface-container-high transition-colors"
                >
                  +10 Sayfa Okudum
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-light-outline-variant bg-light-surface-container-low/50 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onAskAI(book);
                onClose();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-light-tertiary-container text-light-on-tertiary-container font-label text-label-md hover:opacity-90 transition-opacity"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>BookMate AI’a Sor</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onFindSimilar(book);
                onClose();
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low transition-colors"
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              <span>Benzer Kitaplar Öner</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onToggleLibrary(book.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl font-label text-label-md transition-colors ${
              book.inLibrary
                ? 'bg-success-container text-on-success-container hover:opacity-90'
                : 'bg-light-primary text-light-on-primary hover:opacity-90'
            }`}
          >
            {book.inLibrary ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Kütüphanede</span>
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Kütüphaneme Ekle</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
