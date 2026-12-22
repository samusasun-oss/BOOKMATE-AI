import { RefreshCw } from 'lucide-react';
import { AiHealthState } from '../utils/apiClient';

interface AiConnectionStatusProps {
  health: AiHealthState;
  onRecheck: () => void;
  variant: 'sidebar' | 'dashboard';
}

function formatCheckedTime(iso: string | null): string {
  if (!iso) return 'Henüz kontrol edilmedi';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Henüz kontrol edilmedi';
  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getStatusPresentation(status: AiHealthState['status']): {
  dotClass: string;
  label: string;
  textClass: string;
} {
  switch (status) {
    case 'connected':
      return {
        dotClass: 'bg-emerald-500',
        label: 'Yapay Zekâ Bağlı',
        textClass: 'text-on-success-container',
      };
    case 'checking':
      return {
        dotClass: 'bg-amber-400 animate-pulse',
        label: 'Bağlantı Kontrol Ediliyor',
        textClass: 'text-on-warning-container',
      };
    case 'not_configured':
      return {
        dotClass: 'bg-slate-400',
        label: 'API Key Tanımlanmamış',
        textClass: 'text-light-on-surface-variant',
      };
    case 'unauthorized':
    case 'error':
    default:
      return {
        dotClass: 'bg-red-500',
        label: 'Yapay Zekâ Bağlantısı Yok',
        textClass: 'text-error',
      };
  }
}

export function AiConnectionStatus({
  health,
  onRecheck,
  variant,
}: AiConnectionStatusProps) {
  const presentation = getStatusPresentation(health.status);
  const isChecking = health.status === 'checking';
  const formattedTime = formatCheckedTime(health.checkedAt);

  if (variant === 'sidebar') {
    return (
      <div
        aria-live="polite"
        className="p-3 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${presentation.dotClass}`}
              aria-hidden="true"
            />
            <span className={`font-label text-label-sm truncate ${presentation.textClass}`}>
              {presentation.label}
            </span>
          </div>
          <button
            type="button"
            onClick={onRecheck}
            disabled={isChecking}
            aria-label="Yapay zekâ bağlantısını tekrar kontrol et"
            title="Tekrar kontrol et"
            className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-high hover:text-light-on-surface disabled:opacity-50 transition-colors shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant font-label">
          <span className="truncate">Model: {health.model}</span>
          <span className="tabular-nums truncate">Son kontrol: {formattedTime}</span>
        </div>

        {health.status !== 'connected' && health.status !== 'checking' && health.message && (
          <p className="text-[11px] leading-snug text-light-on-surface-variant line-clamp-2">
            {health.message}
          </p>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label="Yapay zekâ bağlantı durumu"
      aria-live="polite"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl px-5 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <span
          className={`w-3 h-3 rounded-full shrink-0 mt-1 sm:mt-0 ${presentation.dotClass}`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <span className={`font-label text-label-lg ${presentation.textClass}`}>
              {presentation.label}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              · Model: <span className="text-light-on-surface">{health.model}</span>
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              · Son kontrol: {formattedTime}
            </span>
          </div>
          {health.status !== 'connected' && health.status !== 'checking' && health.message && (
            <p className="font-body text-body-md text-light-on-surface-variant text-pretty">
              {health.message}
            </p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onRecheck}
        disabled={isChecking}
        className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
      >
        <RefreshCw
          className={`w-4 h-4 shrink-0 ${isChecking ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
        <span>Tekrar Kontrol Et</span>
      </button>
    </section>
  );
}
