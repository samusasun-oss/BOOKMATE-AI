import { useState, useEffect } from 'react';
import { Save, RotateCcw, Bell, HardDrive, Trash2, AlertCircle } from 'lucide-react';
import { User } from '../types';
import { ALL_GENRES } from '../data/initialData';
import { AiHealthState, ApiKeySource } from '../utils/apiClient';
import { Avatar } from '../components/Avatar';
import { AiConnectionStatus } from '../components/AiConnectionStatus';

interface SettingsPageProps {
  user: User;
  demoBookCount: number;
  userBookCount: number;
  aiHealth: AiHealthState;
  apiKeySource: ApiKeySource;
  onChangeApiKeySource: (source: ApiKeySource) => void;
  onRecheckAiHealth: () => void;
  onUpdateUser: (user: User) => void;
  onRequestResetDemo: () => void;
  onRequestClearDemoOnly: () => void;
}

export function SettingsPage({
  user,
  demoBookCount,
  userBookCount,
  aiHealth,
  apiKeySource,
  onChangeApiKeySource,
  onRecheckAiHealth,
  onUpdateUser,
  onRequestResetDemo,
  onRequestClearDemoOnly,
}: SettingsPageProps) {
  const [name, setName] = useState(user.name);
  const [age, setAge] = useState(String(user.age));
  const [grade, setGrade] = useState(user.grade);
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>(user.favoriteGenres);
  const [favoriteAuthorsInput, setFavoriteAuthorsInput] = useState(
    user.favoriteAuthors.join(', ')
  );
  const [remindersEnabled, setRemindersEnabled] = useState(user.remindersEnabled);
  const [reminderTime, setReminderTime] = useState(user.reminderTime);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name);
    setAge(String(user.age));
    setGrade(user.grade);
    setFavoriteGenres(user.favoriteGenres);
    setFavoriteAuthorsInput(user.favoriteAuthors.join(', '));
    setRemindersEnabled(user.remindersEnabled);
    setReminderTime(user.reminderTime);
  }, [user]);

  const toggleGenre = (genre: string) => {
    setFavoriteGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const parsedAge = Number(age);
    if (trimmedName.length < 2) {
      setError('Lütfen en az 2 karakterlik bir isim girin.');
      return;
    }
    if (!Number.isInteger(parsedAge) || parsedAge < 10 || parsedAge > 99) {
      setError('Yaş 10 ile 99 arasında geçerli bir tam sayı olmalıdır.');
      return;
    }

    const authors = favoriteAuthorsInput
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);

    onUpdateUser({
      ...user,
      name: trimmedName,
      firstName: trimmedName.split(' ')[0] || trimmedName,
      age: parsedAge,
      grade: grade.trim() || '11. Sınıf Öğrencisi',
      favoriteGenres: favoriteGenres.length > 0 ? favoriteGenres : ['Bilim Kurgu'],
      favoriteAuthors: authors,
      remindersEnabled,
      reminderTime,
    });
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-6">
      <header>
        <h1 className="font-display text-display-lg-mobile lg:text-headline-lg text-light-on-surface">
          Ayarlar
        </h1>
        <p className="font-body text-body-lg text-light-on-surface-variant">
          Profil bilgilerini, yapay zekâ API anahtarı seçimini, hatırlatıcılarını ve yerel verilerini yönet.
        </p>
      </header>

      <AiConnectionStatus
        health={aiHealth}
        apiKeySource={apiKeySource}
        onChangeApiKeySource={onChangeApiKeySource}
        onRecheck={onRecheckAiHealth}
        variant="settings"
      />

      <form
        onSubmit={handleSave}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col gap-6"
      >
        {/* Profile Header */}
        <div className="flex items-center gap-4 pb-5 border-b border-light-outline-variant">
          <Avatar src={user.avatarUrl} name={name || user.name} className="w-16 h-16" />
          <div>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              {name || user.name}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {grade || user.grade} · {age || user.age} yaş
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-error-container text-on-error-container flex items-center gap-2 font-body text-body-md">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Inputs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Ad Soyad
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">Yaş</span>
            <input
              type="number"
              min={10}
              max={99}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md tabular-nums focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Sınıf / Unvan
            </span>
            <input
              type="text"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Favori Yazarların (Virgülle ayır)
          </span>
          <input
            type="text"
            value={favoriteAuthorsInput}
            onChange={(e) => setFavoriteAuthorsInput(e.target.value)}
            placeholder="Örn: Frank Herbert, George Orwell, Ursula K. Le Guin"
            className="px-3.5 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md focus:outline-none focus:ring-2 focus:ring-light-secondary"
          />
        </label>

        {/* Favorite Genres */}
        <div className="flex flex-col gap-2">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Favori Kitap Türlerin
          </span>
          <div className="flex flex-wrap gap-2">
            {ALL_GENRES.map((genre) => {
              const active = favoriteGenres.includes(genre);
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

        {/* Reminder */}
        <div className="p-4 rounded-xl bg-light-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Bell className="w-5 h-5 text-light-secondary shrink-0 mt-0.5" />
            <div>
              <p className="font-label text-label-lg text-light-on-surface">
                Günlük Okuma Hatırlatıcısı
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Tercih ettiğin günlük okuma saatini kaydet.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              disabled={!remindersEnabled}
              className="px-3 py-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-md tabular-nums disabled:opacity-50"
            />
            <button
              type="button"
              role="switch"
              aria-checked={remindersEnabled}
              aria-label="Günlük hatırlatıcıyı aç veya kapat"
              onClick={() => setRemindersEnabled((v) => !v)}
              className={`w-11 h-6 rounded-full transition-colors relative ${
                remindersEnabled ? 'bg-light-secondary' : 'bg-light-outline/40'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform absolute top-0.5 ${
                  remindersEnabled ? 'translate-x-5.5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-90 transition-opacity"
          >
            <Save className="w-4 h-4" />
            <span>Değişiklikleri Kaydet</span>
          </button>
        </div>
      </form>

      {/* LocalStorage & Demo Data Management */}
      <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-xl bg-light-primary-container text-light-on-primary-container inline-flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-headline text-title-lg text-light-on-surface">
              Veri Yönetimi ve Gizlilik (Tarayıcı Depolama)
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Tüm kitapların, notların ve okuma kayıtların yalnızca bu tarayıcıdaki yerel depolamada
              (LocalStorage) saklanır; bulut senkronizasyonu veya cihazlar arası aktarım yapılmaz.
            </p>
            <p className="font-label text-label-sm text-light-on-surface-variant mt-2 tabular-nums">
              Kütüphanede: {userBookCount} kullanıcı kaydı · {demoBookCount} örnek demo kitabı
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-light-outline-variant">
          <button
            type="button"
            onClick={onRequestClearDemoOnly}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Örnek Verileri Temizle</span>
          </button>
          <button
            type="button"
            onClick={onRequestResetDemo}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-error/30 bg-error-container/40 text-on-error-container font-label text-label-md hover:bg-error-container transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Demo Verilerini Sıfırla</span>
          </button>
        </div>
      </section>
    </div>
  );
}
