import { useState } from 'react';
import { BookOpen } from 'lucide-react';
import { Book } from '../types';

interface BookCoverProps {
  book: Pick<Book, 'title' | 'author' | 'coverUrl' | 'coverTone'>;
  className?: string;
  compact?: boolean;
}

const TONE_CLASSES: Record<Book['coverTone'], string> = {
  indigo: 'from-light-secondary to-indigo-800 text-white',
  purple: 'from-light-tertiary to-purple-900 text-white',
  navy: 'from-light-primary to-slate-700 text-white',
  emerald: 'from-emerald-700 to-teal-900 text-white',
  amber: 'from-amber-700 to-orange-900 text-white',
};

export function BookCover({ book, className = 'w-20 h-28', compact = false }: BookCoverProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (book.coverUrl && !imgFailed) {
    return (
      <img
        src={book.coverUrl}
        alt={`${book.title} kitap kapağı`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} rounded-sm object-cover shrink-0 border border-light-outline-variant bg-light-surface-container-low`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`${book.title} kitap kapağı`}
      className={`${className} rounded-sm shrink-0 bg-gradient-to-br ${TONE_CLASSES[book.coverTone]} border border-light-outline-variant flex flex-col justify-between p-2 select-none overflow-hidden`}
    >
      <BookOpen className={compact ? 'w-3.5 h-3.5 opacity-75 shrink-0' : 'w-4 h-4 opacity-75 shrink-0'} />
      <div className="min-w-0">
        <p className={`font-semibold leading-tight line-clamp-3 ${compact ? 'text-[10px]' : 'text-[11px]'}`}>
          {book.title}
        </p>
        {!compact && (
          <p className="text-[9px] opacity-80 truncate mt-0.5">{book.author}</p>
        )}
      </div>
    </div>
  );
}
