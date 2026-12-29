import { RefreshCw, CheckCircle2, KeyRound } from 'lucide-react';
import { AiHealthState, ApiKeySource } from '../utils/apiClient';

interface AiConnectionStatusProps {
  health: AiHealthState;
  apiKeySource: ApiKeySource;
  onChangeApiKeySource: (source: ApiKeySource) => void;
  onRecheck: () => void;
  variant: 'sidebar' | 'dashboard' | 'settings';
}

interface ApiKeySourceSwitcherProps {
  apiKeySource: ApiKeySource;
  availableKeys: AiHealthState['availableKeys'];
  disabled?: boolean;
  onChange: (source: ApiKeySource) => void;
  compact?: boolean;
}

const KEY_OPTIONS: Array<{
  id: ApiKeySource;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'auto',
    label: 'Otomatik',
    shortLabel: 'Oto',
    description:
      'Önce EVREN_API_KEY denenir; eksik veya 401 geçersiz ise otomatik olarak GEMINI_API_KEY yedek anahtarı kullanılır.',
  },
  {
    id: 'GEMINI_API_KEY',
    label: 'GEMINI_API_KEY',
    shortLabel: 'GEMINI',
    description:
      'Öncelikle sunucudaki GEMINI_API_KEY değişkenini kullanır (401 durumunda EVREN_API_KEY yedeğini dener).',
  },
  {
    id: 'EVREN_API_KEY',
    label: 'EVREN_API_KEY',
    shortLabel: 'EVREN',
    description:
      'Öncelikle sunucudaki EVREN_API_KEY değişkenini kullanır (401 durumunda GEMINI_API_KEY yedeğini dener).',
  },
];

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
  compactLabel: string;
  textClass: string;
} {
  switch (status) {
    case 'connected':
      return {
        dotClass: 'bg-emerald-500',
        label: 'Yapay Zekâ Bağlı',
        compactLabel: 'Yapay Zekâ Bağlı',
        textClass: 'text-on-success-container',
      };
    case 'checking':
      return {
        dotClass: 'bg-amber-400 animate-pulse',
        label: 'Bağlantı Kontrol Ediliyor',
        compactLabel: 'Kontrol Ediliyor',
        textClass: 'text-on-warning-container',
      };
    case 'not_configured':
      return {
        dotClass: 'bg-slate-400',
        label: 'API Key Tanımlanmamış',
        compactLabel: 'API Key Yok',
        textClass: 'text-light-on-surface-variant',
      };
    case 'unauthorized':
      return {
        dotClass: 'bg-red-500',
        label: 'Bağlantı Yok · Geçersiz API Anahtarı',
        compactLabel: 'Geçersiz API Key',
        textClass: 'text-error',
      };
    case 'model_not_found':
      return {
        dotClass: 'bg-red-500',
        label: 'Bağlantı Yok · Model Bulunamadı (404)',
        compactLabel: 'Model Bulunamadı',
        textClass: 'text-error',
      };
    case 'error':
    default:
      return {
        dotClass: 'bg-red-500',
        label: 'Yapay Zekâ Bağlantısı Yok',
        compactLabel: 'Bağlantı Yok',
        textClass: 'text-error',
      };
  }
}

function getKeyAvailabilityDot(
  id: ApiKeySource,
  availableKeys: AiHealthState['availableKeys']
): string | null {
  if (!availableKeys || id === 'auto') return null;
  const isAvailable =
    id === 'EVREN_API_KEY'
      ? availableKeys.EVREN_API_KEY
      : availableKeys.GEMINI_API_KEY;
  return isAvailable ? 'bg-emerald-500' : 'bg-slate-300';
}

export function ApiKeySourceSwitcher({
  apiKeySource,
  availableKeys,
  disabled = false,
  onChange,
  compact = false,
}: ApiKeySourceSwitcherProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Kullanılacak API anahtarı seçimi"
      className={`inline-flex items-center rounded-xl border border-light-outline-variant bg-light-surface-container-low p-0.5 ${
        compact ? 'w-full grid grid-cols-3' : 'flex-wrap'
      }`}
    >
      {KEY_OPTIONS.map((opt) => {
        const selected = apiKeySource === opt.id;
        const availDot = getKeyAvailabilityDot(opt.id, availableKeys);
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => onChange(opt.id)}
            title={opt.description}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-label transition-colors disabled:opacity-50 ${
              compact ? 'px-1.5 py-1 text-[10px]' : 'px-2.5 py-1.5 text-label-sm'
            } ${
              selected
                ? 'bg-light-primary text-light-on-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            {availDot && (
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  selected ? 'bg-emerald-300' : availDot
                }`}
                aria-hidden="true"
              />
            )}
            <span className="truncate">{compact ? opt.shortLabel : opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function AiConnectionStatus({
  health,
  apiKeySource,
  onChangeApiKeySource,
  onRecheck,
  variant,
}: AiConnectionStatusProps) {
  const presentation = getStatusPresentation(health.status);
  const isChecking = health.status === 'checking';
  const formattedTime = formatCheckedTime(health.checkedAt);
  const activeKeyLabel =
    health.activeKeySource ??
    (apiKeySource === 'auto' ? 'Tanımlı değil' : apiKeySource);

  const detailMessage =
    health.status === 'connected'
      ? health.fallbackNotice
      : health.status !== 'checking'
      ? health.message
      : undefined;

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
              {presentation.compactLabel}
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

        <div className="flex flex-col gap-1">
          <span className="text-[10px] font-label text-light-on-surface-variant">
            API Anahtarı Seçimi
          </span>
          <ApiKeySourceSwitcher
            apiKeySource={apiKeySource}
            availableKeys={health.availableKeys}
            disabled={isChecking}
            onChange={onChangeApiKeySource}
            compact
          />
        </div>

        <div className="flex flex-col gap-0.5 text-[11px] text-light-on-surface-variant font-label">
          <span className="truncate">Model: {health.model}</span>
          <span className="truncate">Aktif API Key: {activeKeyLabel}</span>
          <span className="tabular-nums truncate">Son kontrol: {formattedTime}</span>
        </div>

        {detailMessage && (
          <p
            className={`text-[11px] leading-snug line-clamp-3 ${
              health.status === 'connected'
                ? 'text-on-warning-container'
                : 'text-light-on-surface-variant'
            }`}
            title={detailMessage}
          >
            {detailMessage}
          </p>
        )}
      </div>
    );
  }

  if (variant === 'settings') {
    return (
      <section
        aria-label="Yapay zekâ API anahtarı seçimi"
        aria-live="polite"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl p-6 shadow-sm flex flex-col gap-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-xl bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface">
                Yapay Zekâ Bağlantısı ve API Anahtarı Seçimi
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
                Sunucuda tanımlı <code className="font-label text-light-on-surface">EVREN_API_KEY</code> ve{' '}
                <code className="font-label text-light-on-surface">GEMINI_API_KEY</code> ortam değişkenleri arasından
                kullanmak istediğini seç. Öncelikli anahtar 401 hatası verirse yedek anahtar kontrollü olarak denenir.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRecheck}
            disabled={isChecking}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 self-start"
          >
            <RefreshCw
              className={`w-4 h-4 shrink-0 ${isChecking ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Tekrar Kontrol Et</span>
          </button>
        </div>

        {/* Live Status Banner */}
        <div className="p-4 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${presentation.dotClass}`}
              aria-hidden="true"
            />
            <span className={`font-label text-label-lg ${presentation.textClass}`}>
              {presentation.label}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              · Model: <span className="text-light-on-surface">{health.model}</span>
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant">
              · Aktif API Key: <span className="text-light-on-surface">{activeKeyLabel}</span>
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              · Son kontrol: {formattedTime}
            </span>
          </div>
          {health.message && (
            <p
              className={`font-body text-body-md ${
                health.status === 'connected' && health.fallbackUsed
                  ? 'text-on-warning-container'
                  : 'text-light-on-surface-variant'
              }`}
            >
              {health.message}
            </p>
          )}
        </div>

        {/* Selectable Key Source Cards */}
        <div
          role="radiogroup"
          aria-label="API anahtarı kaynağı seçenekleri"
          className="grid grid-cols-1 md:grid-cols-3 gap-3"
        >
          {KEY_OPTIONS.map((opt) => {
            const selected = apiKeySource === opt.id;
            const isDefined =
              opt.id === 'EVREN_API_KEY'
                ? health.availableKeys?.EVREN_API_KEY
                : opt.id === 'GEMINI_API_KEY'
                ? health.availableKeys?.GEMINI_API_KEY
                : undefined;

            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={isChecking}
                onClick={() => onChangeApiKeySource(opt.id)}
                className={`text-left p-4 rounded-xl border transition-colors flex flex-col justify-between gap-2 disabled:opacity-60 ${
                  selected
                    ? 'border-light-secondary bg-light-secondary-container/40 ring-1 ring-light-secondary'
                    : 'border-light-outline-variant bg-light-surface-container-lowest hover:bg-light-surface-container-low'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-lg text-light-on-surface">
                    {opt.label}
                  </span>
                  {selected && (
                    <CheckCircle2
                      className="w-4 h-4 text-light-secondary shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p className="font-body text-body-md text-light-on-surface-variant leading-snug">
                  {opt.description}
                </p>
                <div className="pt-1">
                  {opt.id === 'auto' ? (
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Öncelik: EVREN → GEMINI (401 yedeği)
                    </span>
                  ) : isDefined === undefined ? (
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      Durum kontrol ediliyor...
                    </span>
                  ) : isDefined ? (
                    <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-on-success-container">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                      Sunucuda tanımlı
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant">
                      <span className="w-2 h-2 rounded-full bg-slate-400" aria-hidden="true" />
                      Sunucuda tanımlı değil
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Yapay zekâ bağlantı durumu"
      aria-live="polite"
      className="bg-light-surface-container-lowest border border-light-outline-variant rounded-2xl px-5 py-4 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-3.5"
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
            <span className="font-label text-label-sm text-light-on-surface-variant">
              · Aktif API Key: <span className="text-light-on-surface">{activeKeyLabel}</span>
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              · Son kontrol: {formattedTime}
            </span>
          </div>
          {detailMessage && (
            <p
              className={`font-body text-body-md text-pretty ${
                health.status === 'connected'
                  ? 'text-on-warning-container'
                  : 'text-light-on-surface-variant'
              }`}
            >
              {detailMessage}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <ApiKeySourceSwitcher
          apiKeySource={apiKeySource}
          availableKeys={health.availableKeys}
          disabled={isChecking}
          onChange={onChangeApiKeySource}
        />

        <button
          type="button"
          onClick={onRecheck}
          disabled={isChecking}
          className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw
            className={`w-4 h-4 shrink-0 ${isChecking ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Tekrar Kontrol Et</span>
        </button>
      </div>
    </section>
  );
}
