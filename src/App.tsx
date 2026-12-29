import { useState, useEffect, useRef, useMemo } from 'react';
import {
  AIRecommendationItem,
  AppState,
  Book,
  BookNote,
  BookStatus,
  ChatMessage,
  NavPage,
  ReadingActivity,
  ReadingGoal,
  User,
} from './types';
import { createDemoState } from './data/initialData';
import {
  clearDemoItems,
  loadAppState,
  resetToDemoState,
  saveAppState,
} from './utils/storage';
import {
  computeReadingStats,
  getTodayISO,
  normalizeBookKey,
} from './utils/readingStats';
import {
  AiHealthState,
  ApiKeySource,
  DEFAULT_AI_MODEL,
  checkAiHealth,
  loadSelectedApiKeySource,
  saveSelectedApiKeySource,
} from './utils/apiClient';
import { Sidebar } from './components/Sidebar';
import { BookDetailModal } from './components/BookDetailModal';
import { BookFormModal, BookFormValues } from './components/BookFormModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toast } from './components/Toast';
import { HomePage } from './pages/HomePage';
import { LibraryPage } from './pages/LibraryPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { TrackingPage } from './pages/TrackingPage';
import { GoalsPage } from './pages/GoalsPage';
import { NotesPage } from './pages/NotesPage';
import { AIRecommendationsPage } from './pages/AIRecommendationsPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { SettingsPage } from './pages/SettingsPage';

const PAGE_TITLES: Record<NavPage, string> = {
  home: 'Ana Sayfa',
  'ai-recommendations': 'AI Kitap Önerileri',
  discover: 'Kitapları Keşfet',
  library: 'Kütüphanem',
  tracking: 'Okuma Takibi',
  goals: 'Okuma Hedefleri',
  notes: 'Notlarım ve İncelemelerim',
  'ai-assistant': 'BookMate AI Asistanı',
  settings: 'Ayarlar',
};

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}

export default function App() {
  const [state, setState] = useState<AppState>(loadAppState);
  const [activePage, setActivePage] = useState<NavPage>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [previewBook, setPreviewBook] = useState<Book | null>(null);
  const [bookFormOpen, setBookFormOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<Book | null>(null);

  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);
  const [similarTargetBook, setSimilarTargetBook] = useState<Book | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);

  const [apiKeySource, setApiKeySource] = useState<ApiKeySource>(loadSelectedApiKeySource);
  const [aiHealth, setAiHealth] = useState<AiHealthState>(() => ({
    status: 'checking',
    model: DEFAULT_AI_MODEL,
    checkedAt: null,
    message: 'Gemini API bağlantısı kontrol ediliyor...',
    selectedKeySource: loadSelectedApiKeySource(),
    activeKeySource: null,
    availableKeys: null,
  }));
  const healthCheckInitializedRef = useRef(false);
  const latestHealthRequestIdRef = useRef(0);

  const [toast, setToast] = useState<{ message: string; variant: 'default' | 'error' } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const runAiHealthCheck = async (
    isManual = false,
    sourceOverride?: ApiKeySource
  ) => {
    const targetSource = sourceOverride ?? apiKeySource;
    const requestId = ++latestHealthRequestIdRef.current;

    setAiHealth((prev) => ({
      ...prev,
      status: 'checking',
      selectedKeySource: targetSource,
      message: 'Gemini API bağlantısı kontrol ediliyor...',
    }));
    const result = await checkAiHealth(targetSource);
    if (requestId !== latestHealthRequestIdRef.current) return;

    setAiHealth(result);
    if (isManual) {
      if (result.status === 'connected') {
        const activeLabel = result.activeKeySource ? ` (${result.activeKeySource})` : '';
        showToast(`Yapay zekâ bağlantısı doğrulandı${activeLabel}!`);
      } else if (result.status === 'not_configured') {
        showToast(result.message, 'error');
      } else {
        showToast(result.message, 'error');
      }
    }
  };

  const handleChangeApiKeySource = (nextSource: ApiKeySource) => {
    setApiKeySource(nextSource);
    saveSelectedApiKeySource(nextSource);
    void runAiHealthCheck(true, nextSource);
  };

  useEffect(() => {
    if (healthCheckInitializedRef.current) return;
    healthCheckInitializedRef.current = true;
    void runAiHealthCheck(false, apiKeySource);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    document.title = `BOOKMATE AI — ${PAGE_TITLES[activePage]}`;
  }, [activePage]);

  const showToast = (message: string, variant: 'default' | 'error' = 'default') => {
    setToast({ message, variant });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3000);
  };

  const stats = useMemo(
    () => computeReadingStats(state.books, state.activities, state.goals),
    [state.books, state.activities, state.goals]
  );

  const selectedBook =
    previewBook ?? state.books.find((b) => b.id === selectedBookId) ?? null;

  const handleCloseDetail = () => {
    setSelectedBookId(null);
    setPreviewBook(null);
  };

  // +5 quick pages button on Home Dashboard -> logs a real ReadingActivity record
  const handleAddFivePages = () => {
    const activeBook =
      state.books.find((b) => b.inLibrary && b.status === 'reading') ??
      state.books.find((b) => b.inLibrary);
    const today = getTodayISO();

    const nextDailyTotal = stats.dailyPages + 5;
    const remaining = Math.max(0, state.goals.dailyPageGoal - nextDailyTotal);

    setState((prev) => {
      const targetBook = activeBook
        ? prev.books.find((b) => b.id === activeBook.id)
        : undefined;

      const updatedBooks = targetBook
        ? prev.books.map((b) => {
            if (b.id !== targetBook.id) return b;
            const nextPage = Math.min(b.totalPages, b.currentPage + 5);
            const completed = nextPage >= b.totalPages;
            return {
              ...b,
              currentPage: nextPage,
              status: completed ? ('completed' as BookStatus) : ('reading' as BookStatus),
              completedDate: completed ? today : b.completedDate,
            };
          })
        : prev.books;

      const newActivity: ReadingActivity = {
        id: `act-${Date.now()}`,
        bookId: targetBook?.id ?? 'general',
        bookTitle: targetBook?.title ?? 'Günlük Okuma',
        date: today,
        pagesRead: 5,
        minutesRead: 7,
        note: 'Hızlı günlük okuma kaydı (+5 sayfa)',
        isDemoData: false,
      };

      return {
        ...prev,
        books: updatedBooks,
        activities: [newActivity, ...prev.activities],
      };
    });

    showToast(
      remaining > 0
        ? '+5 sayfa kaydedildi!'
        : `Tebrikler! Günlük ${state.goals.dailyPageGoal} sayfa hedefin tamamlandı!`
    );
  };

  const handleToggleLibrary = (bookId: string) => {
    const target = state.books.find((b) => b.id === bookId);
    if (!target) {
      // If previewing an AI recommendation not yet in catalog, add it directly
      if (previewBook && previewBook.id === bookId) {
        const key = normalizeBookKey(previewBook.title, previewBook.author);
        const dup = state.books.find(
          (b) => b.inLibrary && normalizeBookKey(b.title, b.author) === key
        );
        if (dup) {
          showToast(`"${previewBook.title}" zaten kütüphanende kayıtlı.`, 'error');
          return;
        }
        const newBook: Book = {
          ...previewBook,
          inLibrary: true,
          status: 'want_to_read',
          isDemoData: false,
          addedAt: getTodayISO(),
        };
        setState((prev) => ({ ...prev, books: [newBook, ...prev.books] }));
        setPreviewBook(null);
        setSelectedBookId(newBook.id);
        showToast(`${newBook.title} kütüphanene eklendi!`);
      }
      return;
    }

    const willAdd = !target.inLibrary;
    if (willAdd) {
      const key = normalizeBookKey(target.title, target.author);
      const duplicate = state.books.find(
        (b) => b.id !== target.id && b.inLibrary && normalizeBookKey(b.title, b.author) === key
      );
      if (duplicate) {
        showToast(`"${target.title}" zaten kütüphanende mevcut.`, 'error');
        return;
      }
    }

    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id === bookId
          ? {
              ...b,
              inLibrary: willAdd,
              status: willAdd ? b.status ?? 'want_to_read' : undefined,
              addedAt: willAdd ? getTodayISO() : b.addedAt,
            }
          : b
      ),
    }));

    showToast(
      willAdd ? `${target.title} kütüphanene eklendi!` : `${target.title} kütüphaneden çıkarıldı.`
    );
  };

  const handleSaveBookForm = (
    values: BookFormValues,
    editingBookId?: string
  ): string | null => {
    const incomingKey = normalizeBookKey(values.title, values.author);
    const duplicate = state.books.find(
      (b) =>
        b.id !== editingBookId &&
        b.inLibrary &&
        normalizeBookKey(b.title, b.author) === incomingKey
    );
    if (duplicate) {
      return `"${values.title}" (${values.author}) zaten kütüphanende bulunuyor.`;
    }

    const today = getTodayISO();

    if (editingBookId) {
      setState((prev) => ({
        ...prev,
        books: prev.books.map((b) =>
          b.id === editingBookId
            ? {
                ...b,
                ...values,
                inLibrary: true,
                completedDate:
                  values.status === 'completed' ? b.completedDate ?? today : undefined,
              }
            : b
        ),
      }));
      showToast(`${values.title} bilgileri güncellendi.`);
      return null;
    }

    const tones: Book['coverTone'][] = ['indigo', 'purple', 'navy', 'emerald', 'amber'];
    const newBook: Book = {
      id: `book-${Date.now()}`,
      ...values,
      coverTone: tones[state.books.length % tones.length],
      inLibrary: true,
      isDemoData: false,
      addedAt: today,
      completedDate: values.status === 'completed' ? today : undefined,
    };

    setState((prev) => ({ ...prev, books: [newBook, ...prev.books] }));
    showToast(`${newBook.title} kütüphanene eklendi!`);
    return null;
  };

  const handleRequestDeleteBook = (book: Book) => {
    setPendingConfirm({
      title: 'Kitabı Sil',
      description: `"${book.title}" kitabını kütüphanenden kalıcı olarak silmek istediğine emin misin?`,
      confirmLabel: 'Evet, Sil',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          books: prev.books.filter((b) => b.id !== book.id),
        }));
        if (selectedBookId === book.id) setSelectedBookId(null);
        setPendingConfirm(null);
        showToast(`${book.title} silindi.`);
      },
    });
  };

  const handleUpdateProgress = (bookId: string, newPage: number, logDelta = false) => {
    const target = state.books.find((b) => b.id === bookId);
    if (!target) return;

    const clamped = Math.max(0, Math.min(target.totalPages, Math.round(newPage)));
    const delta = clamped - target.currentPage;
    const isNowComplete = clamped >= target.totalPages;
    const today = getTodayISO();

    setState((prev) => {
      const nextBooks = prev.books.map((b) =>
        b.id === bookId
          ? {
              ...b,
              currentPage: clamped,
              inLibrary: true,
              status: isNowComplete ? ('completed' as BookStatus) : ('reading' as BookStatus),
              completedDate: isNowComplete ? today : b.completedDate,
            }
          : b
      );

      let nextActivities = prev.activities;
      if (logDelta && delta > 0) {
        nextActivities = [
          {
            id: `act-${Date.now()}`,
            bookId,
            bookTitle: target.title,
            date: today,
            pagesRead: delta,
            minutesRead: Math.max(5, Math.round(delta * 1.4)),
            note: `${clamped}. sayfaya kadar okundu.`,
            isDemoData: false,
          },
          ...prev.activities,
        ];
      }

      return { ...prev, books: nextBooks, activities: nextActivities };
    });

    showToast(
      isNowComplete
        ? `Tebrikler! ${target.title} kitabını tamamladın!`
        : `${target.title} — ${clamped}. sayfa kaydedildi.`
    );
  };

  const handleUpdateStatus = (bookId: string, status: BookStatus) => {
    const target = state.books.find((b) => b.id === bookId);
    if (!target) return;
    const today = getTodayISO();

    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id === bookId
          ? {
              ...b,
              inLibrary: true,
              status,
              currentPage:
                status === 'completed'
                  ? b.totalPages
                  : status === 'want_to_read'
                  ? 0
                  : b.currentPage,
              completedDate: status === 'completed' ? today : undefined,
            }
          : b
      ),
    }));

    const label =
      status === 'completed'
        ? 'Tamamladıklarım listesine taşındı'
        : status === 'reading'
        ? 'Okumakta Olduklarım listesine alındı'
        : 'Okumak İstediklerim listesine alındı';
    showToast(`${target.title}: ${label}.`);
  };

  const handleUpdateRating = (bookId: string, rating: number) => {
    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) => (b.id === bookId ? { ...b, rating } : b)),
    }));
    showToast(`Puanın kaydedildi (${rating}/5).`);
  };

  const handleAddRecommendedBook = (item: AIRecommendationItem) => {
    const key = normalizeBookKey(item.title, item.author);
    const existing = state.books.find((b) => normalizeBookKey(b.title, b.author) === key);
    if (existing) {
      if (existing.inLibrary) {
        showToast(`"${item.title}" zaten kütüphanende mevcut.`, 'error');
        return;
      }
      handleToggleLibrary(existing.id);
      return;
    }

    const newBook: Book = {
      id: `ai-book-${Date.now()}`,
      title: item.title,
      author: item.author,
      genre: item.genre,
      totalPages: item.estimatedPages,
      currentPage: 0,
      status: 'want_to_read',
      coverTone: item.coverTone,
      description: item.description,
      aiReason: item.reason,
      difficulty: item.difficulty,
      readingDuration: item.readingDuration,
      recommendationMessage: item.recommendationMessage,
      inLibrary: true,
      isDemoData: false,
      addedAt: getTodayISO(),
    };

    setState((prev) => ({ ...prev, books: [newBook, ...prev.books] }));
    showToast(`${newBook.title} kütüphanene eklendi!`);
  };

  const handlePreviewRecommendation = (item: AIRecommendationItem) => {
    setPreviewBook({
      id: item.id,
      title: item.title,
      author: item.author,
      genre: item.genre,
      totalPages: item.estimatedPages,
      currentPage: 0,
      coverTone: item.coverTone,
      description: item.description,
      aiReason: item.reason,
      difficulty: item.difficulty,
      readingDuration: item.readingDuration,
      recommendationMessage: item.recommendationMessage,
      inLibrary: false,
      isDemoData: false,
      addedAt: getTodayISO(),
    });
  };

  const handleLogActivity = (entry: {
    bookId: string;
    date: string;
    pagesRead: number;
    minutesRead: number;
    note?: string;
  }) => {
    const book = state.books.find((b) => b.id === entry.bookId);
    if (!book) return;
    const nextPage = Math.min(book.totalPages, book.currentPage + entry.pagesRead);
    const isComplete = nextPage >= book.totalPages;

    setState((prev) => ({
      ...prev,
      books: prev.books.map((b) =>
        b.id === entry.bookId
          ? {
              ...b,
              currentPage: nextPage,
              status: isComplete ? 'completed' : 'reading',
              completedDate: isComplete ? entry.date : b.completedDate,
            }
          : b
      ),
      activities: [
        {
          id: `act-${Date.now()}`,
          bookId: entry.bookId,
          bookTitle: book.title,
          date: entry.date,
          pagesRead: entry.pagesRead,
          minutesRead: entry.minutesRead,
          note: entry.note,
          isDemoData: false,
        },
        ...prev.activities,
      ],
    }));

    showToast(`${book.title} için ${entry.pagesRead} sayfa okuma kaydedildi!`);
  };

  const handleRequestDeleteActivity = (activity: ReadingActivity) => {
    setPendingConfirm({
      title: 'Okuma Kaydını Sil',
      description: `${activity.date} tarihli "${activity.bookTitle}" (${activity.pagesRead} sayfa) okuma kaydını silmek istiyor musun?`,
      confirmLabel: 'Kaydı Sil',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          activities: prev.activities.filter((a) => a.id !== activity.id),
        }));
        setPendingConfirm(null);
        showToast('Okuma aktivitesi silindi.');
      },
    });
  };

  const handleUpdateGoals = (goals: ReadingGoal) => {
    setState((prev) => ({ ...prev, goals }));
    showToast('Okuma hedeflerin güncellendi.');
  };

  const handleAddNote = (noteData: {
    bookId: string;
    content: string;
    quotation?: string;
    rating?: number;
    pageNumber?: number;
  }) => {
    const book = state.books.find((b) => b.id === noteData.bookId);
    if (!book) return;

    const newNote: BookNote = {
      id: `note-${Date.now()}`,
      bookId: book.id,
      bookTitle: book.title,
      bookAuthor: book.author,
      content: noteData.content,
      quotation: noteData.quotation,
      rating: noteData.rating,
      pageNumber: noteData.pageNumber,
      createdAt: getTodayISO(),
      isDemoData: false,
    };

    setState((prev) => ({
      ...prev,
      notes: [newNote, ...prev.notes],
      books: noteData.rating
        ? prev.books.map((b) => (b.id === book.id ? { ...b, rating: noteData.rating } : b))
        : prev.books,
    }));
    showToast('Notun kaydedildi!');
  };

  const handleUpdateNote = (
    noteId: string,
    updates: {
      bookId: string;
      content: string;
      quotation?: string;
      rating?: number;
      pageNumber?: number;
    }
  ) => {
    const book = state.books.find((b) => b.id === updates.bookId);
    if (!book) return;

    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === noteId
          ? {
              ...n,
              bookId: book.id,
              bookTitle: book.title,
              bookAuthor: book.author,
              content: updates.content,
              quotation: updates.quotation,
              rating: updates.rating,
              pageNumber: updates.pageNumber,
              updatedAt: getTodayISO(),
              isDemoData: false,
            }
          : n
      ),
    }));
    showToast('Notun güncellendi.');
  };

  const handleRequestDeleteNote = (note: BookNote) => {
    setPendingConfirm({
      title: 'Notu Sil',
      description: `"${note.bookTitle}" kitabına ait bu notu kalıcı olarak silmek istediğine emin misin?`,
      confirmLabel: 'Notu Sil',
      danger: true,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          notes: prev.notes.filter((n) => n.id !== note.id),
        }));
        setPendingConfirm(null);
        showToast('Not silindi.');
      },
    });
  };

  const handleSendChatMessage = (msg: ChatMessage) => {
    setState((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, msg],
    }));
  };

  const handleRequestClearChat = () => {
    setPendingConfirm({
      title: 'Sohbeti Temizle',
      description: 'BookMate AI ile olan mevcut sohbet geçmişini temizlemek istiyor musun?',
      confirmLabel: 'Temizle',
      danger: false,
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          chatMessages: createDemoState().chatMessages,
        }));
        setPendingConfirm(null);
        showToast('Sohbet temizlendi.');
      },
    });
  };

  const handleAskAIAboutBook = (book: Book) => {
    setPendingAiPrompt(
      `${book.author} tarafından yazılan "${book.title}" kitabını neden okumalıyım? Spoiler vermeden ana temalarını ve kimlere uygun olduğunu anlatır mısın?`
    );
    setActivePage('ai-assistant');
  };

  const handleFindSimilarBooks = (book: Book) => {
    setSimilarTargetBook(book);
    setActivePage('ai-recommendations');
  };

  const handleUpdateUser = (user: User) => {
    setState((prev) => ({ ...prev, user }));
    showToast('Profil ayarların kaydedildi.');
  };

  const handleRequestResetDemo = () => {
    setPendingConfirm({
      title: 'Demo Verilerini Sıfırla',
      description:
        'Tüm değişikliklerin silinecek ve Ahmet Yılmaz için başlangıç örnek verileri yeniden yüklenecek. Devam etmek istiyor musun?',
      confirmLabel: 'Sıfırla',
      danger: true,
      onConfirm: () => {
        const fresh = resetToDemoState();
        setState(fresh);
        setPendingConfirm(null);
        showToast('Örnek demo verileri yeniden yüklendi.');
      },
    });
  };

  const handleRequestClearDemoOnly = () => {
    setPendingConfirm({
      title: 'Örnek Verileri Temizle',
      description:
        'Yalnızca örnek (demo) kitaplar, aktiviteler ve notlar kaldırılacak; senin kendi eklediğin kayıtlar korunacak.',
      confirmLabel: 'Örnek Verileri Temizle',
      danger: false,
      onConfirm: () => {
        setState((prev) => clearDemoItems(prev));
        setPendingConfirm(null);
        showToast('Örnek veriler temizlendi.');
      },
    });
  };

  const libraryBooks = state.books.filter((b) => b.inLibrary);
  const demoBookCount = libraryBooks.filter((b) => b.isDemoData).length;
  const userBookCount = libraryBooks.length - demoBookCount;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-surface">
      <Sidebar
        activePage={activePage}
        onSelectPage={setActivePage}
        user={state.user}
        aiHealth={aiHealth}
        apiKeySource={apiKeySource}
        onChangeApiKeySource={handleChangeApiKeySource}
        onRecheckAiHealth={() => void runAiHealthCheck(true)}
        mobileOpen={mobileMenuOpen}
        onOpenMobile={() => setMobileMenuOpen(true)}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <main className="flex-1 min-w-0 px-4 py-6 pb-20 sm:px-6 lg:px-8 lg:py-8 lg:pb-20">
        {activePage === 'home' && (
          <HomePage
            user={state.user}
            books={state.books}
            goals={state.goals}
            stats={stats}
            aiHealth={aiHealth}
            apiKeySource={apiKeySource}
            onChangeApiKeySource={handleChangeApiKeySource}
            onRecheckAiHealth={() => void runAiHealthCheck(true)}
            onNavigate={setActivePage}
            onAddFivePages={handleAddFivePages}
            onSelectBook={(book) => setSelectedBookId(book.id)}
            onToggleLibrary={handleToggleLibrary}
            onFindSimilar={handleFindSimilarBooks}
          />
        )}

        {activePage === 'ai-recommendations' && (
          <AIRecommendationsPage
            user={state.user}
            books={state.books}
            aiHealth={aiHealth}
            apiKeySource={apiKeySource}
            onChangeApiKeySource={handleChangeApiKeySource}
            savedRecommendations={state.lastGeneratedRecommendations}
            similarTargetBook={similarTargetBook}
            onConsumeSimilarTarget={() => setSimilarTargetBook(null)}
            onSaveRecommendations={(items) =>
              setState((prev) => ({ ...prev, lastGeneratedRecommendations: items }))
            }
            onSelectBook={(book) => setSelectedBookId(book.id)}
            onToggleLibrary={handleToggleLibrary}
            onAddRecommendedBook={handleAddRecommendedBook}
            onPreviewRecommendation={handlePreviewRecommendation}
            onShowToast={showToast}
          />
        )}

        {activePage === 'discover' && (
          <DiscoverPage
            books={state.books}
            onSelectBook={(book) => setSelectedBookId(book.id)}
            onToggleLibrary={handleToggleLibrary}
            onOpenAddBook={() => {
              setEditingBook(null);
              setBookFormOpen(true);
            }}
            onFindSimilar={handleFindSimilarBooks}
          />
        )}

        {activePage === 'library' && (
          <LibraryPage
            books={state.books}
            onSelectBook={(book) => setSelectedBookId(book.id)}
            onUpdateStatus={handleUpdateStatus}
            onOpenAddBook={() => {
              setEditingBook(null);
              setBookFormOpen(true);
            }}
            onEditBook={(book) => {
              setEditingBook(book);
              setBookFormOpen(true);
            }}
            onRequestDeleteBook={handleRequestDeleteBook}
          />
        )}

        {activePage === 'tracking' && (
          <TrackingPage
            books={state.books}
            activities={state.activities}
            stats={stats}
            onLogActivity={handleLogActivity}
            onRequestDeleteActivity={handleRequestDeleteActivity}
          />
        )}

        {activePage === 'goals' && (
          <GoalsPage
            goals={state.goals}
            stats={stats}
            onUpdateGoals={handleUpdateGoals}
          />
        )}

        {activePage === 'notes' && (
          <NotesPage
            books={state.books}
            notes={state.notes}
            onAddNote={handleAddNote}
            onUpdateNote={handleUpdateNote}
            onRequestDeleteNote={handleRequestDeleteNote}
          />
        )}

        {activePage === 'ai-assistant' && (
          <AIAssistantPage
            user={state.user}
            books={state.books}
            goals={state.goals}
            stats={stats}
            aiHealth={aiHealth}
            apiKeySource={apiKeySource}
            onChangeApiKeySource={handleChangeApiKeySource}
            messages={state.chatMessages}
            pendingPrompt={pendingAiPrompt}
            onConsumePendingPrompt={() => setPendingAiPrompt(null)}
            onSendMessage={handleSendChatMessage}
            onRequestClearChat={handleRequestClearChat}
          />
        )}

        {activePage === 'settings' && (
          <SettingsPage
            user={state.user}
            demoBookCount={demoBookCount}
            userBookCount={userBookCount}
            aiHealth={aiHealth}
            apiKeySource={apiKeySource}
            onChangeApiKeySource={handleChangeApiKeySource}
            onRecheckAiHealth={() => void runAiHealthCheck(true)}
            onUpdateUser={handleUpdateUser}
            onRequestResetDemo={handleRequestResetDemo}
            onRequestClearDemoOnly={handleRequestClearDemoOnly}
          />
        )}
      </main>

      <BookDetailModal
        book={selectedBook}
        onClose={handleCloseDetail}
        onToggleLibrary={handleToggleLibrary}
        onUpdateProgress={handleUpdateProgress}
        onUpdateStatus={handleUpdateStatus}
        onUpdateRating={handleUpdateRating}
        onAskAI={handleAskAIAboutBook}
        onFindSimilar={handleFindSimilarBooks}
        onEditBook={(book) => {
          setEditingBook(book);
          setBookFormOpen(true);
        }}
        onRequestDeleteBook={handleRequestDeleteBook}
      />

      <BookFormModal
        open={bookFormOpen}
        editingBook={editingBook}
        onClose={() => {
          setBookFormOpen(false);
          setEditingBook(null);
        }}
        onSubmit={handleSaveBookForm}
      />

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        danger={pendingConfirm?.danger}
        onConfirm={() => pendingConfirm?.onConfirm()}
        onCancel={() => setPendingConfirm(null)}
      />

      <Toast message={toast?.message ?? null} variant={toast?.variant} />
    </div>
  );
}
