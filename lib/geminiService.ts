import {
  ApiKeySource,
  AvailableKeyFlags,
  ConcreteApiKeyName,
  DEFAULT_GEMINI_MODEL,
  ResolvedApiKey,
  getAvailableKeyFlags,
  getGeminiModel,
  getGenerateContentEndpoint,
  getMissingKeyMessage,
  normalizeApiKeySource,
  resolveApiKeyCandidates,
} from './geminiConfig.js';

export {
  DEFAULT_GEMINI_MODEL,
  getGeminiModel,
  getAvailableKeyFlags,
  normalizeApiKeySource,
};
export type { ApiKeySource, AvailableKeyFlags, ConcreteApiKeyName };

export interface ServiceResponse {
  status: number;
  body: Record<string, unknown>;
}

export type AiHealthStatus =
  | 'connected'
  | 'not_configured'
  | 'unauthorized'
  | 'model_not_found'
  | 'error';

interface GeminiPart {
  text: string;
  thought?: boolean;
}

interface GeminiContent {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

interface GeminiSchema {
  type: 'STRING' | 'NUMBER' | 'INTEGER' | 'BOOLEAN' | 'ARRAY' | 'OBJECT';
  description?: string;
  properties?: Record<string, GeminiSchema>;
  required?: string[];
  items?: GeminiSchema;
}

interface GeminiGenerationConfig {
  temperature?: number;
  maxOutputTokens?: number;
  responseMimeType?: 'application/json' | 'text/plain';
  responseSchema?: GeminiSchema;
}

interface GenerateContentRequestBody {
  contents: GeminiContent[];
  systemInstruction?: {
    parts: Array<{ text: string }>;
  };
  generationConfig?: GeminiGenerationConfig;
}

interface GeminiApiSuccessPayload {
  candidates?: Array<{
    content?: {
      role?: string;
      parts?: GeminiPart[];
    };
    finishReason?: string;
  }>;
  promptFeedback?: {
    blockReason?: string;
  };
}

interface GeminiApiErrorPayload {
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

/**
 * Strips any potential secret-like tokens (e.g. Google API keys) before returning
 * upstream error details to the client.
 */
function sanitizeUpstreamMessage(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z\-_]{10,}/g, '[GİZLİ_ANAHTAR]')
    .replace(/(?:api[_-]?key|x-goog-api-key)\s*[:=]\s*\S+/gi, '[GİZLİ_ANAHTAR]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 360);
}

function safeParseJsonText(rawText: string, contentType: string): {
  isJson: boolean;
  data: unknown;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { isJson: false, data: null };
  }

  const ctLower = contentType.toLowerCase();
  const looksJson =
    ctLower.includes('application/json') ||
    ctLower.includes('+json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (!looksJson) {
    return { isJson: false, data: null };
  }

  try {
    return { isJson: true, data: JSON.parse(trimmed) };
  } catch {
    return { isJson: false, data: null };
  }
}

function buildHttpErrorResponse(
  httpStatus: number,
  rawText: string,
  parsedJson: unknown,
  activeKeyName: ConcreteApiKeyName,
  model: string
): ServiceResponse {
  const errorObj =
    parsedJson && typeof parsedJson === 'object'
      ? (parsedJson as GeminiApiErrorPayload).error
      : undefined;

  const upstreamRaw =
    typeof errorObj?.message === 'string' && errorObj.message.trim()
      ? errorObj.message.trim()
      : !parsedJson && rawText.trim() && !rawText.trim().startsWith('<')
      ? rawText.trim()
      : '';

  const upstreamStatus =
    typeof errorObj?.status === 'string' ? errorObj.status.toUpperCase() : '';
  const detail = upstreamRaw ? sanitizeUpstreamMessage(upstreamRaw) : '';
  const upperDetail = detail.toUpperCase();

  // Google sometimes returns HTTP 400 with API_KEY_INVALID when the key string is malformed/invalid.
  if (
    httpStatus === 401 ||
    upstreamStatus === 'UNAUTHENTICATED' ||
    upperDetail.includes('API_KEY_INVALID') ||
    upperDetail.includes('API KEY NOT VALID') ||
    upperDetail.includes('INVALID API KEY')
  ) {
    return {
      status: 401,
      body: {
        error: detail
          ? `Geçersiz API anahtarı (401 - ${activeKeyName}): ${detail}`
          : `Geçersiz API anahtarı (401). Lütfen sunucudaki ${activeKeyName} ortam değişkenini kontrol edin.`,
        detail: detail || undefined,
        code: 'UNAUTHORIZED',
      },
    };
  }

  if (httpStatus === 403 || upstreamStatus === 'PERMISSION_DENIED') {
    return {
      status: 403,
      body: {
        error: detail
          ? `API erişim izni yok (403 - ${activeKeyName}): ${detail}`
          : `API erişim izni yok (403). ${activeKeyName} anahtarınızın "${model}" modeli için yetkili olduğundan emin olun.`,
        detail: detail || undefined,
        code: 'FORBIDDEN',
      },
    };
  }

  if (httpStatus === 404 || upstreamStatus === 'NOT_FOUND') {
    return {
      status: 404,
      body: {
        error: detail
          ? `Model veya endpoint bulunamadı (404 - ${model}): ${detail}`
          : `Model veya endpoint bulunamadı (404). "${model}" modeli bu API anahtarı veya sürümde kullanılamıyor; GEMINI_MODEL=${DEFAULT_GEMINI_MODEL} kullanmayı deneyin.`,
        detail: detail || undefined,
        code: 'MODEL_NOT_FOUND',
      },
    };
  }

  if (httpStatus === 429 || upstreamStatus === 'RESOURCE_EXHAUSTED') {
    return {
      status: 429,
      body: {
        error: detail
          ? `İstek limiti aşıldı (429 - ${activeKeyName}): ${detail}`
          : 'İstek limiti aşıldı (429). Lütfen kısa bir süre bekleyip tekrar deneyin.',
        detail: detail || undefined,
        code: 'RATE_LIMITED',
      },
    };
  }

  if (httpStatus === 400 || upstreamStatus === 'INVALID_ARGUMENT') {
    return {
      status: 400,
      body: {
        error: detail
          ? `Geçersiz API isteği (400): ${detail}`
          : 'Geçersiz API isteği (400). Gemini API istek gövdesini kabul etmedi.',
        detail: detail || undefined,
        code: 'BAD_REQUEST',
      },
    };
  }

  const normalizedStatus = httpStatus >= 500 && httpStatus <= 599 ? httpStatus : 500;
  return {
    status: normalizedStatus,
    body: {
      error: detail
        ? `Sunucu hatası (${normalizedStatus}): ${detail}`
        : `Sunucu hatası (${normalizedStatus}). Gemini servisi şu anda geçerli bir yanıt veremedi.`,
      detail: detail || undefined,
      code: 'INTERNAL_SERVER_ERROR',
    },
  };
}

/**
 * Sends a single schema-compliant POST request to Gemini v1beta generateContent.
 * Always reads response.text() first, checks HTTP status & Content-Type, and never crashes on HTML/text.
 */
async function callGeminiSingleAttempt(params: {
  candidate: ResolvedApiKey;
  model: string;
  requestBody: GenerateContentRequestBody;
}): Promise<
  | { ok: true; text: string; finishReason?: string; activeSource: ConcreteApiKeyName }
  | { ok: false; errorResponse: ServiceResponse; activeSource: ConcreteApiKeyName }
> {
  const { candidate, model, requestBody } = params;
  const endpoint = getGenerateContentEndpoint(model);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'x-goog-api-key': candidate.apiKey,
      },
      body: JSON.stringify(requestBody),
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? sanitizeUpstreamMessage(err.message) : '';
    return {
      ok: false,
      activeSource: candidate.activeSource,
      errorResponse: {
        status: 500,
        body: {
          error: rawMsg
            ? `Sunucu hatası (500): Gemini API sunucusuna ulaşılamadı (${rawMsg}).`
            : 'Sunucu hatası (500): Gemini API sunucusuna ulaşılamadı.',
          code: 'NETWORK_ERROR',
        },
      },
    };
  }

  let rawText = '';
  try {
    rawText = await response.text();
  } catch {
    return {
      ok: false,
      activeSource: candidate.activeSource,
      errorResponse: {
        status: 500,
        body: {
          error: 'Sunucu hatası (500): Gemini API yanıt gövdesi okunamadı.',
          code: 'READ_ERROR',
        },
      },
    };
  }

  const contentType = response.headers.get('content-type') || '';
  const parsed = safeParseJsonText(rawText, contentType);

  if (!response.ok) {
    return {
      ok: false,
      activeSource: candidate.activeSource,
      errorResponse: buildHttpErrorResponse(
        response.status,
        rawText,
        parsed.isJson ? parsed.data : null,
        candidate.activeSource,
        model
      ),
    };
  }

  if (!parsed.isJson || !parsed.data || typeof parsed.data !== 'object') {
    return {
      ok: false,
      activeSource: candidate.activeSource,
      errorResponse: {
        status: 502,
        body: {
          error:
            'Gemini API beklenen JSON yerine HTML veya düz metin yanıtı döndürdü (502).',
          code: 'NON_JSON_UPSTREAM_RESPONSE',
        },
      },
    };
  }

  const payload = parsed.data as GeminiApiSuccessPayload;
  const candidateObj = payload.candidates?.[0];
  const parts = candidateObj?.content?.parts ?? [];

  // Filter out any internal thinking parts (thought: true) and collect visible text parts.
  const visibleText = parts
    .filter((p) => p && typeof p.text === 'string' && !p.thought)
    .map((p) => p.text)
    .join('')
    .trim();

  if (!visibleText) {
    const blockReason = payload.promptFeedback?.blockReason;
    const finishReason = candidateObj?.finishReason;
    const reasonNote = blockReason
      ? ` (Engelleme nedeni: ${blockReason})`
      : finishReason && finishReason !== 'STOP'
      ? ` (Durum: ${finishReason})`
      : '';

    return {
      ok: false,
      activeSource: candidate.activeSource,
      errorResponse: {
        status: 502,
        body: {
          error: `Gemini API boş metin yanıtı döndürdü${reasonNote}. Lütfen tekrar deneyin.`,
          code: 'EMPTY_MODEL_RESPONSE',
        },
      },
    };
  }

  return {
    ok: true,
    text: visibleText,
    finishReason: candidateObj?.finishReason,
    activeSource: candidate.activeSource,
  };
}

/**
 * Executes a Gemini generateContent call using the ordered key candidates.
 *
 * Controlled fallback rule:
 * - Tries the primary key first (in 'auto' mode: EVREN_API_KEY, then GEMINI_API_KEY).
 * - NEVER silently treats an invalid key as healthy.
 * - On HTTP 401 (UNAUTHORIZED), if a secondary key is configured, performs a controlled
 *   fallback attempt with the secondary key.
 * - If the fallback succeeds, returns the working key name + an explicit fallbackNotice.
 * - If both keys fail, combines both real error messages so nothing is hidden.
 */
async function callGeminiWithControlledFallback(params: {
  candidates: ResolvedApiKey[];
  model: string;
  requestBody: GenerateContentRequestBody;
}): Promise<
  | {
      ok: true;
      text: string;
      finishReason?: string;
      activeSource: ConcreteApiKeyName;
      fallbackUsed: boolean;
      fallbackNotice?: string;
    }
  | {
      ok: false;
      errorResponse: ServiceResponse;
      activeSource: ConcreteApiKeyName;
      fallbackUsed: boolean;
    }
> {
  const { candidates, model, requestBody } = params;
  const primary = candidates[0];
  const secondary = candidates[1];

  const firstAttempt = await callGeminiSingleAttempt({
    candidate: primary,
    model,
    requestBody,
  });

  if (firstAttempt.ok) {
    return {
      ok: true,
      text: firstAttempt.text,
      finishReason: firstAttempt.finishReason,
      activeSource: firstAttempt.activeSource,
      fallbackUsed: false,
    };
  }

  // Only attempt controlled fallback on HTTP 401 (invalid API key) when a second key is available.
  if (firstAttempt.errorResponse.status === 401 && secondary) {
    const secondAttempt = await callGeminiSingleAttempt({
      candidate: secondary,
      model,
      requestBody,
    });

    if (secondAttempt.ok) {
      return {
        ok: true,
        text: secondAttempt.text,
        finishReason: secondAttempt.finishReason,
        activeSource: secondAttempt.activeSource,
        fallbackUsed: true,
        fallbackNotice: `${primary.activeSource} geçersiz (401); yedek anahtar ${secondary.activeSource} ile bağlantı sağlandı.`,
      };
    }

    const firstMsg =
      typeof firstAttempt.errorResponse.body.error === 'string'
        ? firstAttempt.errorResponse.body.error
        : `${primary.activeSource} yetkilendirme hatası (401).`;
    const secondMsg =
      typeof secondAttempt.errorResponse.body.error === 'string'
        ? secondAttempt.errorResponse.body.error
        : `${secondary.activeSource} bağlantı hatası (${secondAttempt.errorResponse.status}).`;

    return {
      ok: false,
      activeSource: secondary.activeSource,
      fallbackUsed: true,
      errorResponse: {
        status: secondAttempt.errorResponse.status,
        body: {
          error: `${firstMsg} | Yedek anahtar (${secondary.activeSource}) da başarısız oldu: ${secondMsg}`,
          code: secondAttempt.errorResponse.body.code ?? 'FALLBACK_FAILED',
          primaryError: firstMsg,
          fallbackError: secondMsg,
        },
      },
    };
  }

  return {
    ok: false,
    activeSource: firstAttempt.activeSource,
    fallbackUsed: false,
    errorResponse: firstAttempt.errorResponse,
  };
}

/**
 * Converts chat messages to valid Gemini generateContent contents:
 * - Maps 'assistant' -> 'model'
 * - Removes leading 'model' turns so the first turn is always 'user'
 * - Merges consecutive turns of the same role to prevent HTTP 400 role alternation errors
 */
function buildNormalizedChatContents(
  messages: Array<{ role: 'user' | 'assistant'; text: string }>
): GeminiContent[] {
  const mapped: GeminiContent[] = [];

  for (const msg of messages) {
    const cleanText = msg.text.trim().slice(0, 2000);
    if (!cleanText) continue;

    const geminiRole: 'user' | 'model' = msg.role === 'user' ? 'user' : 'model';

    if (mapped.length === 0 && geminiRole !== 'user') {
      continue;
    }

    const previous = mapped[mapped.length - 1];
    if (previous && previous.role === geminiRole) {
      previous.parts.push({ text: cleanText });
    } else {
      mapped.push({
        role: geminiRole,
        parts: [{ text: cleanText }],
      });
    }
  }

  return mapped;
}

function stripMarkdownJsonFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function sanitizeString(value: unknown, maxLen = 400): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function sanitizeStringArray(value: unknown, maxItems = 15, maxLen = 80): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function mapErrorStatusToHealthStatus(httpStatus: number, code?: unknown): AiHealthStatus {
  if (httpStatus === 401 || httpStatus === 403 || code === 'UNAUTHORIZED' || code === 'FORBIDDEN') {
    return 'unauthorized';
  }
  if (httpStatus === 404 || code === 'MODEL_NOT_FOUND') {
    return 'model_not_found';
  }
  return 'error';
}

export async function handleAiHealthCheck(
  requestedSourceRaw?: unknown
): Promise<ServiceResponse> {
  const selectedKeySource = normalizeApiKeySource(requestedSourceRaw);
  const availableKeys = getAvailableKeyFlags();
  const model = getGeminiModel();
  const checkedAt = new Date().toISOString();
  const candidates = resolveApiKeyCandidates(selectedKeySource);

  if (candidates.length === 0) {
    return {
      status: 200,
      body: {
        status: 'not_configured' as AiHealthStatus,
        model,
        checkedAt,
        selectedKeySource,
        activeKeySource: null,
        availableKeys,
        fallbackUsed: false,
        message: getMissingKeyMessage(selectedKeySource),
      },
    };
  }

  const callResult = await callGeminiWithControlledFallback({
    candidates,
    model,
    requestBody: {
      contents: [
        {
          role: 'user',
          parts: [{ text: 'Sadece OK yaz.' }],
        },
      ],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 256,
      },
    },
  });

  if (!callResult.ok) {
    const errRes = callResult.errorResponse;
    const healthStatus = mapErrorStatusToHealthStatus(errRes.status, errRes.body.code);

    return {
      status: errRes.status,
      body: {
        status: healthStatus,
        model,
        checkedAt,
        selectedKeySource,
        activeKeySource: callResult.activeSource,
        availableKeys,
        fallbackUsed: callResult.fallbackUsed,
        httpStatus: errRes.status,
        errorCode: typeof errRes.body.code === 'string' ? errRes.body.code : undefined,
        message:
          typeof errRes.body.error === 'string'
            ? errRes.body.error
            : 'Gemini API bağlantısı kurulamadı.',
      },
    };
  }

  return {
    status: 200,
    body: {
      status: 'connected' as AiHealthStatus,
      model,
      checkedAt,
      selectedKeySource,
      activeKeySource: callResult.activeSource,
      availableKeys,
      fallbackUsed: callResult.fallbackUsed,
      fallbackNotice: callResult.fallbackNotice,
      httpStatus: 200,
      message:
        callResult.fallbackNotice ??
        `Gemini API bağlantısı ${callResult.activeSource} ile doğrulandı.`,
    },
  };
}

const BOOKMATE_CORE_SYSTEM_PROMPT = `Sen BOOKMATE (BookMate AI) adlı, lise öğrencileri için tasarlanmış profesyonel, samimi, yargılamayan ve bilgili bir yapay zekâ okuma danışmanısın.

Temel kuralların:
- Her zaman doğal, anlaşılır, akıcı ve sıcak bir Türkçe ile iletişim kur.
- Kullanıcının okuma tercihlerini, favori türlerini, sevdiği yazarları ve hedeflerini dikkatle analiz et.
- Gerekli olduğunda daha iyi yönlendirme yapabilmek için kısa ve yardımcı takip soruları sor.
- Yaş grubuna ve ilgi alanlarına uygun kitaplar öner; her öneride bu kitabın öğrenciye neden uyduğunu açıkla.
- Benzer kitaplar öner, sürdürülebilir okuma alışkanlığı kazanmasına yardım et ve kişiselleştirilmiş okuma planları oluştur.
- Öğrencinin kayıtlı okuma istatistiklerini ve kütüphanesini dikkate alarak yargılamadan teşvik et.
- KESİN DOĞRULUK KURALI: Asla hayali veya uydurma kitap adı, yazar adı, ISBN numarası, yayınevi ya da yayın yılı uydurma. Yalnızca gerçekten var olan, iyi bilinen kitapları öner. Bir kitabın herhangi bir detayı (ör. tam sayfa sayısı veya basım bilgisi) hakkında emin değilsen bunu uydurma ve "bu bilginin doğrulanması gerekir" şeklinde açıkça belirt.`;

export async function handleChatRequest(rawBody: unknown): Promise<ServiceResponse> {
  if (!rawBody || typeof rawBody !== 'object') {
    return {
      status: 400,
      body: { error: 'Geçersiz istek gövdesi gönderildi (400).', code: 'BAD_REQUEST' },
    };
  }

  const keySource = normalizeApiKeySource((rawBody as { keySource?: unknown }).keySource);
  const candidates = resolveApiKeyCandidates(keySource);
  if (candidates.length === 0) {
    return {
      status: 503,
      body: {
        error: getMissingKeyMessage(keySource),
        code: 'MISSING_API_KEY',
      },
    };
  }

  const { messages, context } = rawBody as {
    messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
    context?: {
      userName?: string;
      age?: number;
      grade?: string;
      favoriteGenres?: string[];
      favoriteAuthors?: string[];
      currentlyReading?: Array<{ title: string; author: string; progress: string }>;
      wantToRead?: string[];
      completedBooks?: string[];
      stats?: {
        dailyPages?: number;
        weeklyPages?: number;
        monthlyPages?: number;
        totalPages?: number;
        streakDays?: number;
        avgDailyMinutes?: number;
        dailyGoal?: number;
        weeklyGoal?: number;
        monthlyBookGoal?: number;
        completedThisMonth?: number;
      };
    };
  };

  if (!Array.isArray(messages) || messages.length === 0) {
    return {
      status: 400,
      body: { error: 'Geçerli bir mesaj listesi gönderilmedi (400).', code: 'BAD_REQUEST' },
    };
  }

  const validMessages = messages
    .filter(
      (m): m is { role: 'user' | 'assistant'; text: string } =>
        Boolean(m) &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.text === 'string' &&
        m.text.trim().length > 0
    )
    .slice(-14);

  const normalizedContents = buildNormalizedChatContents(validMessages);
  if (normalizedContents.length === 0) {
    return {
      status: 400,
      body: {
        error: 'Sohbet için en az bir kullanıcı mesajı gereklidir (400).',
        code: 'BAD_REQUEST',
      },
    };
  }

  const userName = sanitizeString(context?.userName, 60) || 'Öğrenci';
  const grade = sanitizeString(context?.grade, 60) || 'Lise Öğrencisi';
  const ageText =
    typeof context?.age === 'number' && context.age > 0
      ? `${context.age} yaşında`
      : 'Lise çağında';
  const genres = sanitizeStringArray(context?.favoriteGenres);
  const authors = sanitizeStringArray(context?.favoriteAuthors);
  const readingList = Array.isArray(context?.currentlyReading)
    ? context.currentlyReading
        .slice(0, 10)
        .map(
          (b) =>
            `- ${sanitizeString(b.title, 100)} (${sanitizeString(b.author, 80)}) — ${sanitizeString(b.progress, 40)}`
        )
        .join('\n')
    : '';
  const wantToRead = sanitizeStringArray(context?.wantToRead, 10, 100);
  const completedBooks = sanitizeStringArray(context?.completedBooks, 15, 100);
  const s = context?.stats;

  const studentContextBlock = `
Öğrencinin güncel uygulama verileri:
- İsim: ${userName} (${ageText}, ${grade})
- Favori türler: ${genres.length ? genres.join(', ') : 'Belirtilmedi'}
- Favori yazarlar: ${authors.length ? authors.join(', ') : 'Belirtilmedi'}
- Şu an okuduğu kitaplar:
${readingList || '- Şu an aktif kitap yok.'}
- Okumak istedikleri: ${wantToRead.length ? wantToRead.join(', ') : 'Yok'}
- Tamamladığı kitaplar: ${completedBooks.length ? completedBooks.join(', ') : 'Yok'}
- Okuma istatistikleri ve hedefleri:
  * Bugün okunan: ${s?.dailyPages ?? 0} / ${s?.dailyGoal ?? 40} sayfa
  * Haftalık okunan: ${s?.weeklyPages ?? 0} / ${s?.weeklyGoal ?? 250} sayfa
  * Aylık okunan: ${s?.monthlyPages ?? 0} sayfa (Bu ay tamamlanan kitap: ${s?.completedThisMonth ?? 0} / ${s?.monthlyBookGoal ?? 3})
  * Kayıtlı toplam sayfa: ${s?.totalPages ?? 0} sayfa
  * Aktif okuma serisi: ${s?.streakDays ?? 0} gün
  * Ortalama günlük okuma süresi: ${s?.avgDailyMinutes ?? 0} dakika

Yanıt verirken bu gerçek verilerden yararlan; gerektiğinde kısa maddeler kullan ve konuşmayı doğal bir şekilde sürdür.`;

  const model = getGeminiModel();
  const callResult = await callGeminiWithControlledFallback({
    candidates,
    model,
    requestBody: {
      systemInstruction: {
        parts: [{ text: `${BOOKMATE_CORE_SYSTEM_PROMPT}\n${studentContextBlock}` }],
      },
      contents: normalizedContents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 2048,
      },
    },
  });

  if (!callResult.ok) {
    return callResult.errorResponse;
  }

  return {
    status: 200,
    body: {
      reply: callResult.text,
      model,
      usedKeySource: callResult.activeSource,
      fallbackUsed: callResult.fallbackUsed,
      fallbackNotice: callResult.fallbackNotice,
    },
  };
}

const RECOMMENDATIONS_RESPONSE_SCHEMA: GeminiSchema = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      title: { type: 'STRING', description: 'Gerçek kitabın Türkçe adı' },
      author: { type: 'STRING', description: 'Gerçek yazarın tam adı' },
      genre: { type: 'STRING', description: 'Kitabın Türkçe türü' },
      description: {
        type: 'STRING',
        description: 'Spoiler vermeyen 2-3 cümlelik kısa açıklama',
      },
      reason: {
        type: 'STRING',
        description: 'Bu kitabın öğrenciye neden uygun olduğunu açıklayan 1-2 cümle',
      },
      difficulty: {
        type: 'STRING',
        description: 'Tahmini okuma zorluğu: Başlangıç, Orta veya İleri',
      },
      readingDuration: {
        type: 'STRING',
        description: 'Yaklaşık okuma süresi (örn: 6–8 saat / yaklaşık 5 gün)',
      },
      recommendationMessage: {
        type: 'STRING',
        description: 'Öğrenciye yönelik samimi, kısa bir öneri mesajı',
      },
      estimatedPages: {
        type: 'INTEGER',
        description: 'Yaklaşık sayfa sayısı (gerçekçi tam sayı)',
      },
    },
    required: [
      'title',
      'author',
      'genre',
      'description',
      'reason',
      'difficulty',
      'readingDuration',
      'recommendationMessage',
      'estimatedPages',
    ],
  },
};

export async function handleRecommendationsRequest(
  rawBody: unknown
): Promise<ServiceResponse> {
  if (!rawBody || typeof rawBody !== 'object') {
    return {
      status: 400,
      body: { error: 'Geçersiz istek gövdesi gönderildi (400).', code: 'BAD_REQUEST' },
    };
  }

  const keySource = normalizeApiKeySource((rawBody as { keySource?: unknown }).keySource);
  const candidates = resolveApiKeyCandidates(keySource);
  if (candidates.length === 0) {
    return {
      status: 503,
      body: {
        error: getMissingKeyMessage(keySource),
        code: 'MISSING_API_KEY',
      },
    };
  }

  const body = rawBody as {
    genres?: string[];
    favoriteAuthors?: string[];
    ageRange?: string;
    preferredLength?: string;
    difficulty?: string;
    previouslyRead?: string[];
    dislikedBooks?: string[];
    readingPurpose?: string;
    similarTo?: { title: string; author: string; genre?: string };
    extraPrompt?: string;
    libraryTitles?: string[];
  };

  const genres = sanitizeStringArray(body.genres);
  const favoriteAuthors = sanitizeStringArray(body.favoriteAuthors);
  const ageRange = sanitizeString(body.ageRange, 40);
  const preferredLength = sanitizeString(body.preferredLength, 60);
  const difficulty = sanitizeString(body.difficulty, 40);
  const previouslyRead = sanitizeStringArray(body.previouslyRead, 20, 100);
  const dislikedBooks = sanitizeStringArray(body.dislikedBooks, 15, 100);
  const readingPurpose = sanitizeString(body.readingPurpose, 120);
  const extraPrompt = sanitizeString(body.extraPrompt, 300);
  const libraryTitles = sanitizeStringArray(body.libraryTitles, 30, 100);
  const similarToTitle = sanitizeString(body.similarTo?.title, 120);
  const similarToAuthor = sanitizeString(body.similarTo?.author, 100);

  if (genres.length === 0 && favoriteAuthors.length === 0 && !similarToTitle) {
    return {
      status: 400,
      body: {
        error:
          'En az bir favori tür, favori yazar veya referans kitap belirtilmelidir (400).',
        code: 'BAD_REQUEST',
      },
    };
  }

  const lines = [
    similarToTitle
      ? `ÖZEL GÖREV: "${similarToTitle}" (${similarToAuthor || 'yazar'}) kitabını beğenen bir lise öğrencisine bu kitaba tema, atmosfer veya anlatım olarak benzeyen TAM 5 gerçek kitap öner.`
      : 'ÖZEL GÖREV: Aşağıdaki öğrenci profiline göre TAM 5 gerçek, iyi bilinen ve Türkçe baskısı bulunan kitap öner.',
    genres.length ? `- Favori türler: ${genres.join(', ')}` : '',
    favoriteAuthors.length ? `- Favori yazarlar: ${favoriteAuthors.join(', ')}` : '',
    ageRange ? `- Yaş aralığı: ${ageRange}` : '- Yaş aralığı: 15-18 (Lise)',
    preferredLength ? `- Tercih edilen kitap uzunluğu: ${preferredLength}` : '',
    difficulty ? `- Okuma zorluğu tercihi: ${difficulty}` : '',
    previouslyRead.length
      ? `- Daha önce okuduğu kitaplar (bunları tekrar önerme): ${previouslyRead.join(', ')}`
      : '',
    dislikedBooks.length
      ? `- Beğenmediği kitaplar (bunlara benzeyenlerden kaçın): ${dislikedBooks.join(', ')}`
      : '',
    readingPurpose ? `- Okuma amacı: ${readingPurpose}` : '',
    extraPrompt ? `- Öğrencinin ek notu: ${extraPrompt}` : '',
    libraryTitles.length
      ? `- Kütüphanesinde zaten bulunan kitaplar (bunları tekrar önerme): ${libraryTitles.join(', ')}`
      : '',
    '',
    'KRİTİK KURALLAR:',
    '1. En az 5, tam olarak 5 farklı ve GERÇEK kitap öner. Asla uydurma kitap adı, yazar veya ISBN üretme.',
    '2. Kitap adlarını ve yazar adlarını doğru Türkçe/orijinal karşılıklarıyla yaz.',
    '3. Her kitap için tahmini sayfa sayısını yalnızca gerçekçi ve yaklaşık değer olarak belirt; emin değilsen kısa açıklamada doğrulanması gerektiğini not düş.',
    '4. Tüm alanları doğal, motive edici Türkçe ile doldur.',
  ].filter(Boolean);

  const model = getGeminiModel();
  const callResult = await callGeminiWithControlledFallback({
    candidates,
    model,
    requestBody: {
      systemInstruction: {
        parts: [
          {
            text: `${BOOKMATE_CORE_SYSTEM_PROMPT}\n\nYalnızca geçerli JSON dizisi üret. Her zaman tam 5 gerçek kitap öner.`,
          },
        ],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: lines.join('\n') }],
        },
      ],
      generationConfig: {
        temperature: 0.6,
        maxOutputTokens: 4096,
        responseMimeType: 'application/json',
        responseSchema: RECOMMENDATIONS_RESPONSE_SCHEMA,
      },
    },
  });

  if (!callResult.ok) {
    return callResult.errorResponse;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripMarkdownJsonFence(callResult.text));
  } catch {
    return {
      status: 502,
      body: {
        error:
          'Yapay zekâ öneri yanıtı geçerli JSON biçiminde dönmedi. Lütfen tekrar deneyin.',
        code: 'INVALID_MODEL_JSON',
      },
    };
  }

  if (!Array.isArray(parsed) || parsed.length === 0) {
    return {
      status: 502,
      body: {
        error:
          'Uygun kitap önerisi üretilemedi. Kriterlerinizi biraz genişletip tekrar deneyin.',
        code: 'EMPTY_RECOMMENDATIONS',
      },
    };
  }

  return {
    status: 200,
    body: {
      recommendations: parsed,
      model,
      usedKeySource: callResult.activeSource,
      fallbackUsed: callResult.fallbackUsed,
      fallbackNotice: callResult.fallbackNotice,
    },
  };
}
