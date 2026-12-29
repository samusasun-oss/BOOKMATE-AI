import { useState, useRef, useEffect } from 'react';
import { Bot, Send, Sparkles, Loader2, Trash2, AlertCircle } from 'lucide-react';
import { Book, ChatMessage, ReadingGoal, User } from '../types';
import { ComputedReadingStats, calculateBookProgress } from '../utils/readingStats';
import { AiHealthState, ApiKeySource, postJson } from '../utils/apiClient';
import { ApiKeySourceSwitcher } from '../components/AiConnectionStatus';

interface AIAssistantPageProps {
  user: User;
  books: Book[];
  goals: ReadingGoal;
  stats: ComputedReadingStats;
  aiHealth: AiHealthState;
  apiKeySource: ApiKeySource;
  onChangeApiKeySource: (source: ApiKeySource) => void;
  messages: ChatMessage[];
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
  onSendMessage: (msg: ChatMessage) => void;
  onRequestClearChat: () => void;
}

const SUGGESTED_QUESTIONS = [
  'Bana bilim kurgu kitabı öner.',
  'Harry Potter seven birine hangi kitapları önerirsin?',
  'Günde 20 dakika okuyarak nasıl bir hedef belirleyebilirim?',
  'Okuduğum kitabın benzerlerini bul.',
  'Bu kitabı neden okumalıyım?',
  'Kitap okuma alışkanlığımı nasıl geliştirebilirim?',
];

export function AIAssistantPage({
  user,
  books,
  goals,
  stats,
  aiHealth,
  apiKeySource,
  onChangeApiKeySource,
  messages,
  pendingPrompt,
  onConsumePendingPrompt,
  onSendMessage,
  onRequestClearChat,
}: AIAssistantPageProps) {
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const submitPrompt = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    const now = new Date();
    const timestamp = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp,
    };

    onSendMessage(userMsg);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const libraryBooks = books.filter((b) => b.inLibrary);
      const currentlyReading = libraryBooks
        .filter((b) => b.status === 'reading')
        .map((b) => ({
          title: b.title,
          author: b.author,
          progress: `${b.currentPage}/${b.totalPages} sayfa (%${calculateBookProgress(
            b.currentPage,
            b.totalPages
          )})`,
        }));
      const wantToRead = libraryBooks
        .filter((b) => b.status === 'want_to_read')
        .map((b) => `${b.title} (${b.author})`);
      const completedBooks = libraryBooks
        .filter((b) => b.status === 'completed')
        .map((b) => `${b.title} (${b.author})`);

      const data = await postJson<{ reply?: string }>('/api/ai/chat', {
        keySource: apiKeySource,
        messages: [...messages, userMsg].map((m) => ({ role: m.role, text: m.text })),
        context: {
          userName: user.firstName,
          age: user.age,
          grade: user.grade,
          favoriteGenres: user.favoriteGenres,
          favoriteAuthors: user.favoriteAuthors,
          currentlyReading,
          wantToRead,
          completedBooks,
          stats: {
            dailyPages: stats.dailyPages,
            weeklyPages: stats.weeklyPages,
            monthlyPages: stats.monthlyPages,
            totalPages: stats.totalPagesRead,
            streakDays: stats.streakDays,
            avgDailyMinutes: stats.avgDailyMinutes,
            dailyGoal: goals.dailyPageGoal,
            weeklyGoal: goals.weeklyPageGoal,
            monthlyBookGoal: goals.monthlyBookGoal,
            completedThisMonth: stats.completedThisMonth,
          },
        },
      });

      const replyText = typeof data.reply === 'string' ? data.reply.trim() : '';
      if (!replyText) {
        throw new Error('BookMate AI boş bir yanıt döndürdü. Lütfen tekrar deneyin.');
      }

      onSendMessage({
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: replyText,
        timestamp: new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Asistana ulaşılamadı.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (pendingPrompt) {
      onConsumePendingPrompt();
      void submitPrompt(pendingPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitPrompt(input);
  };

  return (
    <div className="max-w-5xl mx-auto flex flex-col gap-5 h-[calc(100vh-8rem)] min-h-[560px]">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-light-secondary">
            <Sparkles className="w-4 h-4" />
            <span className="font-label text-label-md">Kişisel Yapay Zekâ Okuma Danışmanı</span>
          </div>
          <h1 className="font-display text-display-lg-mobile lg:text-headline-lg text-light-on-surface">
            BookMate AI
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Kütüphaneni, okuma serini ve hedeflerini dikkate alarak sana özel öneriler ve planlar sunar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <ApiKeySourceSwitcher
            apiKeySource={apiKeySource}
            availableKeys={aiHealth.availableKeys}
            disabled={loading || aiHealth.status === 'checking'}
            onChange={onChangeApiKeySource}
          />
          <button
            type="button"
            onClick={onRequestClearChat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
          >
            <Trash2 className="w-4 h-4" />
            <span>Sohbeti Temizle</span>
          </button>
        </div>
      </header>

      {/* Suggested Questions */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void submitPrompt(q)}
            disabled={loading}
            className="px-3 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm hover:bg-light-surface-container-high disabled:opacity-50 transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Panel */}
      <div className="flex-1 min-h-0 bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl shadow-sm flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto p-5 flex flex-col gap-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <span className="w-9 h-9 rounded-xl bg-light-tertiary-container text-light-on-tertiary-container inline-flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-5 h-5" />
                  </span>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 flex flex-col gap-1 ${
                    isUser
                      ? 'bg-light-primary text-light-on-primary rounded-tr-sm'
                      : 'bg-light-surface-container-low text-light-on-surface rounded-tl-sm'
                  }`}
                >
                  <p className="font-body text-body-md whitespace-pre-wrap leading-relaxed">
                    {msg.text}
                  </p>
                  <span
                    className={`font-label text-[11px] self-end tabular-nums ${
                      isUser ? 'text-white/70' : 'text-light-on-surface-variant'
                    }`}
                  >
                    {msg.timestamp}
                  </span>
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex items-start gap-3">
              <span className="w-9 h-9 rounded-xl bg-light-tertiary-container text-light-on-tertiary-container inline-flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5" />
              </span>
              <div className="bg-light-surface-container-low rounded-2xl rounded-tl-sm px-4 py-3 inline-flex items-center gap-2 text-light-on-surface-variant font-body text-body-md">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>BookMate AI yanıt hazırlıyor...</span>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-error-container text-on-error-container flex items-start gap-2.5 font-body text-body-md">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div ref={endRef} />
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 border-t border-light-outline-variant bg-light-surface-container-low/40 flex items-center gap-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="BookMate AI’a bir soru sor veya okuma planı iste..."
            disabled={loading}
            className="flex-1 px-4 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Mesajı gönder"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-light-secondary text-light-on-secondary font-label text-label-md hover:opacity-90 disabled:opacity-50 transition-opacity shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Gönder</span>
          </button>
        </form>
      </div>
    </div>
  );
}
