import { useState } from 'react';
import {
  Plus,
  Trash2,
  Quote,
  Star,
  Search,
  Pencil,
  Save,
  X,
  AlertCircle,
} from 'lucide-react';
import { Book, BookNote } from '../types';

interface NotesPageProps {
  books: Book[];
  notes: BookNote[];
  onAddNote: (note: {
    bookId: string;
    content: string;
    quotation?: string;
    rating?: number;
    pageNumber?: number;
  }) => void;
  onUpdateNote: (
    noteId: string,
    updates: {
      bookId: string;
      content: string;
      quotation?: string;
      rating?: number;
      pageNumber?: number;
    }
  ) => void;
  onRequestDeleteNote: (note: BookNote) => void;
}

export function NotesPage({
  books,
  notes,
  onAddNote,
  onUpdateNote,
  onRequestDeleteNote,
}: NotesPageProps) {
  const [filterBookId, setFilterBookId] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);

  const [bookId, setBookId] = useState(books[0]?.id ?? '');
  const [content, setContent] = useState('');
  const [quotation, setQuotation] = useState('');
  const [pageNumber, setPageNumber] = useState('');
  const [rating, setRating] = useState<number>(5);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingNoteId(null);
    setContent('');
    setQuotation('');
    setPageNumber('');
    setRating(5);
    setFormError(null);
  };

  const startEditing = (note: BookNote) => {
    setEditingNoteId(note.id);
    setBookId(note.bookId);
    setContent(note.content);
    setQuotation(note.quotation ?? '');
    setPageNumber(note.pageNumber ? String(note.pageNumber) : '');
    setRating(note.rating ?? 5);
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const activeBookId = bookId || books[0]?.id;
    if (!activeBookId) {
      setFormError('Önce en az bir kitap bulunmalıdır.');
      return;
    }
    if (!content.trim() && !quotation.trim()) {
      setFormError('Lütfen bir not/inceleme veya favori alıntı yazın.');
      return;
    }

    const parsedPage = pageNumber ? Number(pageNumber) : undefined;
    if (parsedPage !== undefined && (!Number.isInteger(parsedPage) || parsedPage < 1)) {
      setFormError('Sayfa numarası 1 veya daha büyük geçerli bir tam sayı olmalıdır.');
      return;
    }

    const payload = {
      bookId: activeBookId,
      content: content.trim(),
      quotation: quotation.trim() || undefined,
      rating: rating >= 1 && rating <= 5 ? rating : undefined,
      pageNumber: parsedPage,
    };

    if (editingNoteId) {
      onUpdateNote(editingNoteId, payload);
    } else {
      onAddNote(payload);
    }
    resetForm();
  };

  const filtered = notes.filter((n) => {
    const matchBook = filterBookId === 'all' || n.bookId === filterBookId;
    const q = search.trim().toLocaleLowerCase('tr-TR');
    const matchSearch =
      !q ||
      n.content.toLocaleLowerCase('tr-TR').includes(q) ||
      (n.quotation ?? '').toLocaleLowerCase('tr-TR').includes(q) ||
      n.bookTitle.toLocaleLowerCase('tr-TR').includes(q) ||
      n.bookAuthor.toLocaleLowerCase('tr-TR').includes(q);
    return matchBook && matchSearch;
  });

  return (
    <div className="max-w-7xl mx-auto flex flex-col gap-6">
      <header>
        <h1 className="font-display text-display-lg-mobile lg:text-headline-lg text-light-on-surface">
          Notlarım ve İncelemelerim
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant">
          Kişisel kitap notlarını, favori alıntılarını, 1–5 yıldız puanlarını ve incelemelerini kaydet ve düzenle.
        </p>
      </header>

      {/* Create / Edit Note Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-title-lg text-light-on-surface">
            {editingNoteId ? 'Notu Düzenle' : 'Yeni Not, Alıntı veya İnceleme Ekle'}
          </h2>
          {editingNoteId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-light-outline-variant font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface"
            >
              <X className="w-3.5 h-3.5" />
              <span>Düzenlemeyi İptal Et</span>
            </button>
          )}
        </div>

        {formError && (
          <div className="p-3 rounded-xl bg-error-container text-on-error-container flex items-center gap-2 font-body text-body-md">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">Kitap</span>
            <select
              value={bookId}
              onChange={(e) => setBookId(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            >
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title} — {b.author}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Sayfa No (İsteğe Bağlı)
            </span>
            <input
              type="number"
              min={1}
              value={pageNumber}
              onChange={(e) => setPageNumber(e.target.value)}
              placeholder="Örn: 42"
              className="px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Kitap Puanı (1–5)
            </span>
            <div className="flex items-center justify-between h-[42px] px-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`${star} yıldız`}
                    className="p-0.5 hover:scale-110 transition-transform"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        rating >= star
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-light-outline-variant'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
                {rating}/5
              </span>
            </div>
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Kişisel Not / İnceleme
          </span>
          <textarea
            rows={3}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Kitap hakkındaki düşüncelerini, tema notlarını veya değerlendirmeni yaz..."
            className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Favori Alıntı (İsteğe Bağlı)
          </span>
          <input
            type="text"
            value={quotation}
            onChange={(e) => setQuotation(e.target.value)}
            placeholder="Kitaptan aklında kalan etkileyici bir cümle..."
            className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
          />
        </label>

        <div className="flex justify-end gap-2">
          {editingNoteId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 rounded-xl border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              Vazgeç
            </button>
          )}
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90"
          >
            {editingNoteId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>{editingNoteId ? 'Notu Güncelle' : 'Notu Kaydet'}</span>
          </button>
        </div>
      </form>

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <select
          value={filterBookId}
          onChange={(e) => setFilterBookId(e.target.value)}
          aria-label="Kitaba göre filtrele"
          className="px-3.5 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-secondary sm:w-64"
        >
          <option value="all">Tüm Kitaplar ({notes.length})</option>
          {books
            .filter((b) => notes.some((n) => n.bookId === b.id))
            .map((b) => (
              <option key={b.id} value={b.id}>
                {b.title}
              </option>
            ))}
        </select>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-light-outline absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Notlarda veya alıntılarda ara..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
          />
        </div>
      </div>

      {/* Notes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {filtered.length === 0 ? (
          <div className="md:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-8 text-center font-body text-body-md text-light-on-surface-variant">
            Bu filtreye uygun kayıtlı not veya alıntı bulunamadı.
          </div>
        ) : (
          filtered.map((n) => (
            <article
              key={n.id}
              className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap text-light-on-surface-variant font-label text-label-sm">
                    <span className="tabular-nums">{n.createdAt}</span>
                    {n.pageNumber && <span className="tabular-nums">· Sayfa {n.pageNumber}</span>}
                    <span>{n.isDemoData ? '· Örnek Veri' : '· Senin Notun'}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditing(n)}
                      aria-label="Notu düzenle"
                      title="Düzenle"
                      className="p-1.5 rounded-lg text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteNote(n)}
                      aria-label="Notu sil"
                      title="Sil"
                      className="p-1.5 rounded-lg text-light-on-surface-variant hover:text-error hover:bg-error-container/60 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {n.quotation && (
                  <blockquote className="p-3.5 rounded-xl bg-light-tertiary-container/35 border border-light-tertiary-container/60 flex items-start gap-2.5">
                    <Quote className="w-4 h-4 text-light-tertiary shrink-0 mt-0.5" />
                    <p className="font-body text-body-md text-light-on-surface italic leading-relaxed">
                      “{n.quotation}”
                    </p>
                  </blockquote>
                )}

                {n.content && (
                  <p className="font-body text-body-md text-light-on-surface leading-relaxed">
                    {n.content}
                  </p>
                )}
              </div>

              <footer className="flex items-center justify-between pt-3 border-t border-light-outline-variant">
                <span className="font-label text-label-md text-light-on-surface truncate">
                  {n.bookTitle}{' '}
                  <span className="text-light-on-surface-variant font-normal">
                    · {n.bookAuthor}
                  </span>
                </span>
                {n.rating && (
                  <span className="inline-flex items-center gap-1 text-amber-500 font-label text-label-sm tabular-nums shrink-0">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {n.rating}/5
                  </span>
                )}
              </footer>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
