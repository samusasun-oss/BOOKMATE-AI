import { useState } from 'react';
import { Search, Plus, Compass } from 'lucide-react';
import { Book } from '../types';
import { ALL_GENRES } from '../data/initialData';
import { BookCover } from '../components/BookCover';

interface DiscoverPageProps {
  books: Book[];
  onSelectBook: (book: Book) => void;
  onToggleLibrary: (bookId: string) => void;
  onOpenAddBook: () => void;
  onFindSimilar: (book: Book) => void;
}

export function DiscoverPage({
  books,
  onSelectBook,
  onToggleLibrary,
  onOpenAddBook,
  onFindSimilar,
}: DiscoverPageProps) {
  const [query, setQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<string>('Tümü');

  const genres = ['Tümü', ...ALL_GENRES.filter((g) => books.some((b) => b.genre === g))];
  const filtered = books.filter((b) => {
    const matchesGenre = selectedGenre === 'Tümü' || b.genre === selectedGenre;
    const q = query.trim().toLocaleLowerCase('tr-TR');
    const matchesQuery =
      !q ||
      b.title.toLocaleLowerCase('tr-TR').includes(q) ||
      b.author.toLocaleLowerCase('tr-TR').includes(q) ||
      b.description.toLocaleLowerCase('tr-TR').includes(q);
    return matchesGenre && matchesQuery;
  });

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-6">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="font-display text-display-lg-mobile lg:text-headline-lg text-light-on-surface">
            Kitapları Keşfet
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant">
            Türlere göre yeni hikâyeler keşfet, kütüphanene ekle veya benzerlerini AI’a sor.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddBook}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-light-secondary text-light-on-secondary font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Yeni Kitap Ekle</span>
        </button>
      </header>

      {/* Search & Genre Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {genres.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setSelectedGenre(g)}
              className={`px-3.5 py-1.5 rounded-full font-label text-label-md transition-colors whitespace-nowrap ${
                selectedGenre === g
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-light-outline absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kitap veya yazar ara..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
          />
        </div>
      </div>

      {/* Catalog Grid */}
      {filtered.length === 0 ? (
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-10 text-center flex flex-col items-center gap-3">
          <Compass className="w-8 h-8 text-light-on-surface-variant" />
          <p className="font-title text-title-md text-light-on-surface">
            Aramana uygun kitap bulunamadı
          </p>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Farklı bir tür seçebilir veya kendi kitabını kütüphaneye ekleyebilirsin.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
          {filtered.map((book) => (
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
                  >
                    <BookCover book={book} className="w-16 h-24" compact />
                  </button>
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
                    <p className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                      {book.totalPages} sayfa{book.year ? ` · ${book.year}` : ''}
                    </p>
                  </div>
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant line-clamp-3">
                  {book.description}
                </p>
              </div>

              <footer className="flex flex-col items-stretch gap-2">
                <button
                  type="button"
                  onClick={() => onSelectBook(book)}
                  className="w-full px-3 py-2 rounded-xl bg-light-secondary-container text-light-on-secondary-container font-label text-label-md hover:bg-light-surface-container-high transition-colors"
                >
                  Kitap Detaylarını Gör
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
                    Benzer Öner
                  </button>
                </div>
              </footer>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
