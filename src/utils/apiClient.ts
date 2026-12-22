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
  | 'error';

export interface AiHealthState {
  status: AiConnectionStatusType;
  model: string;
  checkedAt: string | null;
  message: string;
}

function getFallbackStatusMessage(status: number, isNonJson: boolean): string {
  switch (status) {
    case 400:
      return 'Geçersiz istek gönderildi (400). Lütfen form bilgilerinizi kontrol edip tekrar deneyin.';
    case 401:
      return 'API kimlik doğrulaması başarısız (401). Sunucudaki EVREN_API_KEY ortam değişkenini kontrol edin.';
    case 403:
      return 'API erişim izni reddedildi (403). EVREN_API_KEY anahtarınızın yetkili ve aktif olduğundan emin olun.';
    case 404:
      return isNonJson
        ? 'API uç noktası bulunamadı (404). Vercel dağıtımında /api/* sunucu fonksiyonlarının yüklendiğinden emin olun.'
        : 'İstenen Gemini modeli veya API uç noktası bulunamadı (404).';
    case 405:
      return 'Bu API uç noktası gönderilen HTTP metodunu kabul etmiyor (405).';
    case 429:
      return 'Çok fazla istek gönderildi veya API kota sınırına ulaşıldı (429). Lütfen kısa bir süre bekleyip tekrar deneyin.';
    case 500:
    case 502:
    case 503:
    case 504:
      return `Sunucu veya Gemini servisi şu anda yanıt veremiyor (${status}). Lütfen biraz sonra tekrar deneyin.`;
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

export async function checkAiHealth(): Promise<AiHealthState> {
  const fallbackCheckedAt = new Date().toISOString();

  let response: Response;
  try {
    response = await fetch('/api/health/ai', {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
  } catch {
    return {
      status: 'error',
      model: 'gemini-helium',
      checkedAt: fallbackCheckedAt,
      message: 'Bağlantı testi sunucusuna ulaşılamadı. İnternet bağlantınızı kontrol edin.',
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
    };

    const rawStatus = data.status;
    const normalizedStatus: AiConnectionStatusType =
      rawStatus === 'connected' ||
      rawStatus === 'not_configured' ||
      rawStatus === 'unauthorized' ||
      rawStatus === 'error'
        ? rawStatus
        : response.ok
        ? 'connected'
        : response.status === 401 || response.status === 403
        ? 'unauthorized'
        : 'error';

    const model =
      typeof data.model === 'string' && data.model.trim() ? data.model.trim() : 'gemini-helium';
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

    return {
      status: normalizedStatus,
      model,
      checkedAt,
      message,
    };
  }

  // Non-JSON (HTML/plain text) or malformed response
  const isAuthError = response.status === 401 || response.status === 403;
  return {
    status: isAuthError ? 'unauthorized' : 'error',
    model: 'gemini-helium',
    checkedAt: fallbackCheckedAt,
    message: getFallbackStatusMessage(response.status, true),
  };
}
