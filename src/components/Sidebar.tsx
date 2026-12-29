import {
  BookOpen,
  LayoutDashboard,
  Sparkles,
  Compass,
  Library,
  BarChart3,
  Target,
  FileText,
  Bot,
  Settings,
  Menu,
  X,
} from 'lucide-react';
import { NavPage, User } from '../types';
import { AiHealthState, ApiKeySource } from '../utils/apiClient';
import { Avatar } from './Avatar';
import { AiConnectionStatus } from './AiConnectionStatus';

interface SidebarProps {
  activePage: NavPage;
  onSelectPage: (page: NavPage) => void;
  user: User;
  aiHealth: AiHealthState;
  apiKeySource: ApiKeySource;
  onChangeApiKeySource: (source: ApiKeySource) => void;
  onRecheckAiHealth: () => void;
  mobileOpen: boolean;
  onOpenMobile: () => void;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'home', label: 'Ana Sayfa', icon: LayoutDashboard },
  { id: 'ai-recommendations', label: 'AI Kitap Önerileri', icon: Sparkles },
  { id: 'discover', label: 'Kitapları Keşfet', icon: Compass },
  { id: 'library', label: 'Kütüphanem', icon: Library },
  { id: 'tracking', label: 'Okuma Takibi', icon: BarChart3 },
  { id: 'goals', label: 'Okuma Hedefleri', icon: Target },
  { id: 'notes', label: 'Notlarım ve İncelemelerim', icon: FileText },
  { id: 'ai-assistant', label: 'AI Okuma Asistanı', icon: Bot },
  { id: 'settings', label: 'Ayarlar', icon: Settings },
];

export function Sidebar({
  activePage,
  onSelectPage,
  user,
  aiHealth,
  apiKeySource,
  onChangeApiKeySource,
  onRecheckAiHealth,
  mobileOpen,
  onOpenMobile,
  onCloseMobile,
}: SidebarProps) {
  const handleNavigate = (page: NavPage) => {
    onSelectPage(page);
    onCloseMobile();
  };

  return (
    <>
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-light-surface-container-lowest border-b border-light-outline-variant">
        <button
          type="button"
          onClick={() => handleNavigate('home')}
          className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary rounded"
        >
          <span className="w-9 h-9 rounded-lg bg-light-primary text-light-on-primary inline-flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" aria-hidden="true" />
          </span>
          <span className="font-headline text-title-md text-light-on-surface tracking-tight whitespace-nowrap">
            BOOKMATE AI
          </span>
        </button>
        <button
          type="button"
          onClick={onOpenMobile}
          aria-label="Navigasyon menüsünü aç"
          className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary transition-colors"
        >
          <Menu className="w-5 h-5" aria-hidden="true" />
        </button>
      </header>

      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-light-primary/40 lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        aria-label="Ana navigasyon"
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-light-surface-container-lowest border-r border-light-outline-variant flex flex-col justify-between transition-transform duration-200 ease-surface-enter lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen lg:shrink-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-6 flex flex-col gap-6 overflow-y-auto">
          {/* Brand Logo */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary rounded-lg"
            >
              <span className="w-10 h-10 rounded-xl bg-light-primary text-light-on-primary inline-flex items-center justify-center shadow-sm shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-title-md text-light-on-surface tracking-tight whitespace-nowrap">
                  BOOKMATE AI
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant truncate">
                  Akıllı Okuma Asistanı
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Navigasyon menüsünü kapat"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-light-on-surface-variant hover:bg-light-surface-container-low"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Primary Navigation Links */}
          <nav className="flex flex-col gap-1" aria-label="Sayfalar">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-label text-label-lg text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary ${
                    isActive
                      ? 'bg-light-primary text-light-on-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* AI Connection Status & Student Profile Footer */}
        <div className="p-4 border-t border-light-outline-variant flex flex-col gap-3">
          <AiConnectionStatus
            health={aiHealth}
            apiKeySource={apiKeySource}
            onChangeApiKeySource={onChangeApiKeySource}
            onRecheck={onRecheckAiHealth}
            variant="sidebar"
          />
          <button
            type="button"
            onClick={() => handleNavigate('settings')}
            className="w-full flex items-center gap-3 p-2 rounded-xl bg-light-surface-container-low hover:bg-light-surface-container-high transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-secondary"
          >
            <Avatar src={user.avatarUrl} name={user.name} className="w-10 h-10" />
            <div className="min-w-0 flex-1">
              <p className="font-label text-label-lg text-light-on-surface truncate">
                {user.name}
              </p>
              <p className="font-label text-label-sm text-light-on-surface-variant truncate">
                {user.grade}
              </p>
            </div>
          </button>
        </div>
      </aside>
    </>
  );
}
