import { useState, useEffect } from 'react';
import { X, Save, Plus, AlertCircle } from 'lucide-react';
import { Book, BookStatus } from '../types';
import { ALL_GENRES } from '../data/initialData';

export interface BookFormValues {
  title: string;
  author: string;
  genre: string;
  totalPages: number;
  currentPage: number;
  status: BookStatus;
  description: string;
  coverUrl?: string;
}

interface BookFormModalProps {
  open: boolean;
  editingBook?: Book | null;
  onClose: () => void;
  onSubmit: (values: BookFormValues, editingBookId?: string) => string | null;
}

export function BookFormModal({
  open,
  editingBook,
  onClose,
  onSubmit,
}: BookFormModalProps) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [genre, setGenre] = useState('Bilim Kurgu');
  const [totalPages, setTotalPages] = useState('250');
  const [currentPage, setCurrentPage] = useState('0');
  const [status, setStatus] = useState<BookStatus>('reading');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingBook) {
      setTitle(editingBook.title);
      setAuthor(editingBook.author);
      setGenre(editingBook.genre || 'Roman');
      setTotalPages(String(editingBook.totalPages));
      setCurrentPage(String(editingBook.currentPage));
      setStatus(editingBook.status ?? 'want_to_read');
      setDescription(editingBook.description);
      setCoverUrl(editingBook.coverUrl ?? '');
    } else {
      setTitle('');
      setAuthor('');
      setGenre('Bilim Kurgu');
      setTotalPages('250');
      setCurrentPage('0');
      setStatus('reading');
      setDescription('');
      setCoverUrl('');
    }
    setError(null);
  }, [open, editingBook]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleStatusChange = (nextStatus: BookStatus) => {
    setStatus(nextStatus);
    const total = Number(totalPages) || 0;
    if (nextStatus === 'completed' && total > 0) {
      setCurrentPage(String(total));
    } else if (nextStatus === 'want_to_read') {
      setCurrentPage('0');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanTitle = title.trim();
    const cleanAuthor = author.trim();
    const total = Number(totalPages);
    const current = Number(currentPage);

    if (cleanTitle.length < 2) {
      setError('Kitap adı en az 2 karakter olmalıdır.');
      return;
    }
    if (cleanAuthor.length < 2) {
      setError('Yazar adı en az 2 karakter olmalıdır.');
      return;
    }
    if (!Number.isInteger(total) || total < 1 || total > 10000) {
      setError('Toplam sayfa sayısı 1 ile 10.000 arasında geçerli bir tam sayı olmalıdır.');
      return;
    }
    if (!Number.isInteger(current) || current < 0 || current > total) {
      setError(`Okunan sayfa sayısı 0 ile ${total} arasında olmalıdır.`);
      return;
    }

    const cleanCover = coverUrl.trim();
    if (cleanCover && !/^https?:\/\/.+/i.test(cleanCover)) {
      setError('Kapak görseli bağlantısı http:// veya https:// ile başlamalıdır.');
      return;
    }

    const finalStatus: BookStatus =
      current >= total ? 'completed' : status === 'completed' ? 'reading' : status;

    const submissionError = onSubmit(
      {
        title: cleanTitle,
        author: cleanAuthor,
        genre,
        totalPages: total,
        currentPage: finalStatus === 'completed' ? total : current,
        status: finalStatus,
        description:
          description.trim() || 'Kişisel kütüphaneye eklenen kitap.',
        coverUrl: cleanCover || undefined,
      },
      editingBook?.id
    );

    if (submissionError) {
      setError(submissionError);
      return;
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-light-primary/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-form-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-light-outline-variant">
          <h2 id="book-form-title" className="font-headline text-title-lg text-light-on-surface">
            {editingBook ? 'Kitap Bilgilerini Düzenle' : 'Kütüphaneye Yeni Kitap Ekle'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-9 h-9 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto flex flex-col gap-4">
          {error && (
            <div className="p-3 rounded-xl bg-error-container text-on-error-container flex items-start gap-2 font-body text-body-md">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Kitap Adı *
              </span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn: Suç ve Ceza"
                className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Yazar *
              </span>
              <input
                type="text"
                required
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Örn: Fyodor Dostoyevski"
                className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant">Tür</span>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
              >
                {ALL_GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Okuma Durumu
              </span>
              <select
                value={status}
                onChange={(e) => handleStatusChange(e.target.value as BookStatus)}
                className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
              >
                <option value="reading">Okumakta Olduklarım</option>
                <option value="want_to_read">Okumak İstediklerim</option>
                <option value="completed">Tamamladıklarım</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Toplam Sayfa Sayısı *
              </span>
              <input
                type="number"
                required
                min={1}
                max={10000}
                value={totalPages}
                onChange={(e) => setTotalPages(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Mevcut Sayfa *
              </span>
              <input
                type="number"
                required
                min={0}
                max={Math.max(1, Number(totalPages) || 10000)}
                value={currentPage}
                onChange={(e) => setCurrentPage(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Kapak Görseli URL (İsteğe Bağlı)
            </span>
            <input
              type="url"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="https://..."
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Kısa Açıklama
            </span>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Kitabın konusu veya senin için önemi..."
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-light-outline-variant">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container-low"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-90"
            >
              {editingBook ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{editingBook ? 'Değişiklikleri Kaydet' : 'Kitabı Ekle'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
