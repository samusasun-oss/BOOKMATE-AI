import { useState } from 'react';
import {
  BookOpen,
  Search,
  Plus,
  Play,
  CheckCircle2,
  Clock,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Book, BookStatus } from '../types';
import { calculateBookProgress } from '../utils/readingStats';
import { BookCover } from '../components/BookCover';

interface LibraryPageProps {
  books: Book[];
  onSelectBook: (book: Book) => void;
  onUpdateStatus: (bookId: string, status: BookStatus) => void;
  onOpenAddBook: () => void;
  onEditBook: (book: Book) => void;
  onRequestDeleteBook: (book: Book) => void;
}

const TABS: Array<{ id: 'all' | BookStatus; label: string }> = [
  { id: 'all', label: 'Tümü' },
  { id: 'reading', label: 'Okumakta Olduklarım' },
  { id: 'want_to_read', label: 'Okumak İstediklerim' },
  { id: 'completed', label: 'Tamamladıklarım' },
];

export function LibraryPage({
  books,
  onSelectBook,
  onUpdateStatus,
  onOpenAddBook,
  onEditBook,
  onRequestDeleteBook,
}: LibraryPageProps) {
  const [filter, setFilter] = useState<'all' | BookStatus>('all');
  const [query, setQuery] = useState('');

  const libraryBooks = books.filter((b) => b.inLibrary);
  const demoCount = libraryBooks.filter((b) => b.isDemoData).length;
  const userAddedCount = libraryBooks.length - demoCount;

  const filtered = libraryBooks.filter((b) => {
    const matchesStatus = filter === 'all' || b.status === filter;
    const q = query.trim().toLocaleLowerCase('tr-TR');
    const matchesQuery =
      !q ||
      b.title.toLocaleLowerCase('tr-TR').includes(q) ||
      b.author.toLocaleLowerCase('tr-TR').includes(q) ||
      b.genre.toLocaleLowerCase('tr-TR').includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-6">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-headline-lg text-light-on-surface">
            Kütüphanem
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Toplam {libraryBooks.length} kitap ({userAddedCount} senin eklediğin · {demoCount} örnek veri)
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddBook}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Yeni Kitap Ekle</span>
        </button>
      </header>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-light-surface-container-low rounded-xl border border-light-outline-variant">
          {TABS.map((tab) => {
            const count =
              tab.id === 'all'
                ? libraryBooks.length
                : libraryBooks.filter((b) => b.status === tab.id).length;
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-2 rounded-lg font-label text-label-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-light-surface-container-lowest text-light-on-surface shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {tab.label} <span className="tabular-nums opacity-75">({count})</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-light-outline absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kitap, yazar veya tür ara..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
          />
        </div>
      </div>

      {/* Book Grid */}
      {filtered.length === 0 ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-10 text-center flex flex-col items-center gap-3">
          <BookOpen className="w-8 h-8 text-light-on-surface-variant" />
          <p className="font-title text-title-md text-light-on-surface">
            Bu kategoride kitap bulunamadı
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Arama terimini değiştirebilir veya yeni bir kitap ekleyebilirsin.
          </p>
          <button
            type="button"
            onClick={onOpenAddBook}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md"
          >
            <Plus className="w-4 h-4" />
            <span>Kitap Ekle</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          {filtered.map((book) => {
            const pct = calculateBookProgress(book.currentPage, book.totalPages);
            return (
              <article
                key={book.id}
                className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="flex gap-4">
                  <button
                    type="button"
                    onClick={() => onSelectBook(book)}
                    className="shrink-0 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
                  >
                    <BookCover book={book} className="w-20 h-28" />
                  </button>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="font-label text-label-sm text-light-on-secondary-container bg-light-secondary-container px-2 py-0.5 rounded-full truncate">
                          {book.genre}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditBook(book)}
                            aria-label={`${book.title} düzenle`}
                            title="Düzenle"
                            className="p-1.5 rounded-lg text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteBook(book)}
                            aria-label={`${book.title} sil`}
                            title="Sil"
                            className="p-1.5 rounded-lg text-light-on-surface-variant hover:bg-error-container/60 hover:text-error"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <h3 className="font-headline text-title-lg text-light-on-surface truncate">
                        {book.title}
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant truncate">
                        {book.author}
                      </p>
                      <p className="font-label text-[11px] text-light-on-surface-variant mt-0.5">
                        {book.status === 'completed' ? (
                          <span className="inline-flex items-center gap-1 text-success">
                            <CheckCircle2 className="w-3 h-3" /> Tamamlandı
                          </span>
                        ) : book.status === 'want_to_read' ? (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" /> Okuma Listesinde
                          </span>
                        ) : (
                          'Okumakta Olduklarım'
                        )}
                        {book.isDemoData ? ' · Örnek Veri' : ' · Senin Kaydın'}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1.5">
                      <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                        {book.currentPage} / {book.totalPages} sayfa
                      </span>
                      <span className="font-label text-label-md text-light-secondary tabular-nums">
                        %{pct}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3">
                  <div
                    className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden"
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        book.status === 'completed' ? 'bg-success' : 'bg-light-secondary'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectBook(book)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90 transition-opacity"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{book.status === 'completed' ? 'Detayları Gör' : 'İlerleme Kaydet'}</span>
                    </button>
                    {book.status === 'want_to_read' && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(book.id, 'reading')}
                        className="px-3 py-2 rounded-xl bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:bg-light-surface-container-high transition-colors"
                      >
                        Başla
                      </button>
                    )}
                    {book.status === 'reading' && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(book.id, 'completed')}
                        className="px-3 py-2 rounded-xl bg-success-container text-on-success-container font-label text-label-md hover:opacity-90 transition-opacity"
                      >
                        Bitirdim
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
