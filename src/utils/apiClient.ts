export const DEFAULT_AI_MODEL = 'gemini-3.5-flash-lite';

export class ApiRequestError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

export type AiConnectionStatusType =
  | 'checking'
  | 'connected'
  | 'not_configured'
  | 'unauthorized'
  | 'model_not_found'
  | 'error';

export type ConcreteApiKeyName = 'EVREN_API_KEY' | 'GEMINI_API_KEY';
export type ApiKeySource = 'auto' | ConcreteApiKeyName;

export interface AvailableKeyFlags {
  EVREN_API_KEY: boolean;
  GEMINI_API_KEY: boolean;
}

export interface AiHealthState {
  status: AiConnectionStatusType;
  model: string;
  checkedAt: string | null;
  message: string;
  selectedKeySource: ApiKeySource;
  activeKeySource: ConcreteApiKeyName | null;
  availableKeys: AvailableKeyFlags | null;
  fallbackUsed?: boolean;
  fallbackNotice?: string;
  errorCode?: string;
}

const KEY_SOURCE_STORAGE_KEY = 'bookmate_ai_key_source_v1';

export function loadSelectedApiKeySource(): ApiKeySource {
  try {
    const raw = window.localStorage.getItem(KEY_SOURCE_STORAGE_KEY);
    if (raw === 'EVREN_API_KEY' || raw === 'GEMINI_API_KEY' || raw === 'auto') {
      return raw;
    }
  } catch {
    // ignore storage access issues
  }
  return 'auto';
}

export function saveSelectedApiKeySource(source: ApiKeySource): void {
  try {
    window.localStorage.setItem(KEY_SOURCE_STORAGE_KEY, source);
  } catch {
    // ignore storage access issues
  }
}

function getFallbackStatusMessage(status: number, isNonJson: boolean): string {
  switch (status) {
    case 400:
      return 'Geçersiz API isteği (400). Lütfen gönderilen parametreleri kontrol edip tekrar deneyin.';
    case 401:
      return 'Geçersiz API anahtarı (401). Sunucudaki EVREN_API_KEY veya GEMINI_API_KEY ortam değişkenini kontrol edin.';
    case 403:
      return 'API erişim izni yok (403). Seçili API anahtarınızın yetkili ve aktif olduğundan emin olun.';
    case 404:
      return isNonJson
        ? 'API uç noktası bulunamadı (404). Vercel dağıtımında /api/* sunucu fonksiyonlarının yüklendiğinden emin olun.'
        : `Model veya endpoint bulunamadı (404). GEMINI_MODEL=${DEFAULT_AI_MODEL} kullanıldığından emin olun.`;
    case 405:
      return 'Bu API uç noktası gönderilen HTTP metodunu kabul etmiyor (405).';
    case 429:
      return 'İstek limiti aşıldı (429). Lütfen kısa bir süre bekleyip tekrar deneyin.';
    case 500:
    case 502:
    case 503:
    case 504:
      return `Sunucu hatası (${status}). Gemini servisi şu anda yanıt veremiyor; lütfen biraz sonra tekrar deneyin.`;
    default:
      return isNonJson
        ? `Sunucu beklenen JSON yerine geçersiz bir yanıt döndürdü (HTTP ${status}).`
        : `API isteği başarısız oldu (HTTP ${status}).`;
  }
}

async function safeParseResponse(response: Response): Promise<{
  isJson: boolean;
  parseFailed: boolean;
  body: unknown;
}> {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const isJson = contentType.includes('application/json') || contentType.includes('+json');

  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    return { isJson: false, parseFailed: true, body: null };
  }

  if (!isJson || rawText.trim().length === 0) {
    return { isJson, parseFailed: false, body: null };
  }

  try {
    return { isJson: true, parseFailed: false, body: JSON.parse(rawText) };
  } catch {
    return { isJson: true, parseFailed: true, body: null };
  }
}

export async function postJson<TResponse>(
  url: string,
  payload: unknown
): Promise<TResponse> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiRequestError(
      'Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.',
      0,
      'NETWORK_ERROR'
    );
  }

  const { isJson, parseFailed, body } = await safeParseResponse(response);

  if (!response.ok) {
    const serverMessage =
      body &&
      typeof body === 'object' &&
      'error' in body &&
      typeof (body as { error?: unknown }).error === 'string' &&
      (body as { error: string }).error.trim().length > 0
        ? (body as { error: string }).error.trim()
        : null;

    const serverCode =
      body &&
      typeof body === 'object' &&
      'code' in body &&
      typeof (body as { code?: unknown }).code === 'string'
        ? (body as { code: string }).code
        : undefined;

    throw new ApiRequestError(
      serverMessage || getFallbackStatusMessage(response.status, !isJson || parseFailed),
      response.status,
      serverCode
    );
  }

  if (!isJson || parseFailed || body === null) {
    throw new ApiRequestError(
      'Sunucu beklenen JSON verisi yerine HTML veya metin döndürdü. API rotasının doğru yapılandırıldığını kontrol edin.',
      response.status,
      'NON_JSON_RESPONSE'
    );
  }

  return body as TResponse;
}

export async function checkAiHealth(
  keySource: ApiKeySource = 'auto'
): Promise<AiHealthState> {
  const fallbackCheckedAt = new Date().toISOString();
  const query = `?keySource=${encodeURIComponent(keySource)}`;

  let response: Response;
  try {
    response = await fetch(`/api/health/ai${query}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
  } catch {
    return {
      status: 'error',
      model: DEFAULT_AI_MODEL,
      checkedAt: fallbackCheckedAt,
      message: 'Bağlantı testi sunucusuna ulaşılamadı. İnternet bağlantınızı kontrol edin.',
      selectedKeySource: keySource,
      activeKeySource: null,
      availableKeys: null,
      fallbackUsed: false,
    };
  }

  const { isJson, parseFailed, body } = await safeParseResponse(response);

  if (isJson && !parseFailed && body && typeof body === 'object') {
    const data = body as {
      status?: unknown;
      model?: unknown;
      checkedAt?: unknown;
      message?: unknown;
      error?: unknown;
      selectedKeySource?: unknown;
      activeKeySource?: unknown;
      availableKeys?: unknown;
      fallbackUsed?: unknown;
      fallbackNotice?: unknown;
      errorCode?: unknown;
    };

    const rawStatus = data.status;
    const normalizedStatus: AiConnectionStatusType =
      rawStatus === 'connected' ||
      rawStatus === 'not_configured' ||
      rawStatus === 'unauthorized' ||
      rawStatus === 'model_not_found' ||
      rawStatus === 'error'
        ? rawStatus
        : response.ok
        ? 'connected'
        : response.status === 401 || response.status === 403
        ? 'unauthorized'
        : response.status === 404
        ? 'model_not_found'
        : 'error';

    const model =
      typeof data.model === 'string' && data.model.trim()
        ? data.model.trim()
        : DEFAULT_AI_MODEL;
    const checkedAt =
      typeof data.checkedAt === 'string' && data.checkedAt.trim()
        ? data.checkedAt
        : fallbackCheckedAt;
    const message =
      typeof data.message === 'string' && data.message.trim()
        ? data.message.trim()
        : typeof data.error === 'string' && data.error.trim()
        ? data.error.trim()
        : getFallbackStatusMessage(response.status, false);

    const selectedKeySource: ApiKeySource =
      data.selectedKeySource === 'EVREN_API_KEY' ||
      data.selectedKeySource === 'GEMINI_API_KEY' ||
      data.selectedKeySource === 'auto'
        ? data.selectedKeySource
        : keySource;

    const activeKeySource: ConcreteApiKeyName | null =
      data.activeKeySource === 'EVREN_API_KEY' || data.activeKeySource === 'GEMINI_API_KEY'
        ? data.activeKeySource
        : null;

    const rawAvail = data.availableKeys;
    const availableKeys: AvailableKeyFlags | null =
      rawAvail &&
      typeof rawAvail === 'object' &&
      typeof (rawAvail as Record<string, unknown>).EVREN_API_KEY === 'boolean' &&
      typeof (rawAvail as Record<string, unknown>).GEMINI_API_KEY === 'boolean'
        ? {
            EVREN_API_KEY: (rawAvail as AvailableKeyFlags).EVREN_API_KEY,
            GEMINI_API_KEY: (rawAvail as AvailableKeyFlags).GEMINI_API_KEY,
          }
        : null;

    const fallbackUsed = data.fallbackUsed === true;
    const fallbackNotice =
      typeof data.fallbackNotice === 'string' && data.fallbackNotice.trim()
        ? data.fallbackNotice.trim()
        : undefined;
    const errorCode =
      typeof data.errorCode === 'string' && data.errorCode.trim()
        ? data.errorCode.trim()
        : undefined;

    return {
      status: normalizedStatus,
      model,
      checkedAt,
      message,
      selectedKeySource,
      activeKeySource,
      availableKeys,
      fallbackUsed,
      fallbackNotice,
      errorCode,
    };
  }

  // Non-JSON (HTML/plain text) or malformed response
  const mappedStatus: AiConnectionStatusType =
    response.status === 401 || response.status === 403
      ? 'unauthorized'
      : response.status === 404
      ? 'model_not_found'
      : 'error';

  return {
    status: mappedStatus,
    model: DEFAULT_AI_MODEL,
    checkedAt: fallbackCheckedAt,
    message: getFallbackStatusMessage(response.status, true),
    selectedKeySource: keySource,
    activeKeySource: null,
    availableKeys: null,
    fallbackUsed: false,
  };
}
