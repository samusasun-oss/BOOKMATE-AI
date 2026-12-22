import { GoogleGenAI } from '@google/genai';

export interface ServiceResponse {
  status: number;
  body: Record<string, unknown>;
}

export type AiHealthStatus = 'connected' | 'not_configured' | 'unauthorized' | 'error';

const DEFAULT_GEMINI_MODEL = 'gemini-helium';
const API_KEY_ENV_NAME = 'EVREN_API_KEY';

export function getGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured || DEFAULT_GEMINI_MODEL;
}

function getConfiguredApiKey(): string | null {
  const apiKey = process.env.EVREN_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_EVREN_API_KEY' || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return apiKey;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getConfiguredApiKey();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractNumericStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const record = err as Record<string, unknown>;
  if (typeof record.status === 'number') return record.status;
  if (typeof record.statusCode === 'number') return record.statusCode;
  if (typeof record.code === 'number') return record.code;
  if (record.error && typeof record.error === 'object') {
    const inner = record.error as Record<string, unknown>;
    if (typeof inner.code === 'number') return inner.code;
    if (typeof inner.status === 'number') return inner.status;
  }
  return undefined;
}

export function classifyGeminiError(err: unknown): ServiceResponse {
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const upper = rawMessage.toUpperCase();
  const numericStatus = extractNumericStatus(err);

  if (
    numericStatus === 401 ||
    upper.includes('UNAUTHENTICATED') ||
    upper.includes('API KEY NOT VALID') ||
    upper.includes('API_KEY_INVALID') ||
    upper.includes('INVALID API KEY') ||
    upper.includes('401')
  ) {
    return {
      status: 401,
      body: {
        error: `Gemini API kimlik doğrulaması başarısız (401). Lütfen Vercel Environment Variables bölümündeki ${API_KEY_ENV_NAME} değerini kontrol edin.`,
        code: 'UNAUTHORIZED',
      },
    };
  }

  if (
    numericStatus === 403 ||
    upper.includes('PERMISSION_DENIED') ||
    upper.includes('FORBIDDEN') ||
    upper.includes('403')
  ) {
    return {
      status: 403,
      body: {
        error: `Gemini API erişim izni reddedildi (403). ${API_KEY_ENV_NAME} anahtarınızın bu model için yetkili olduğundan emin olun.`,
        code: 'FORBIDDEN',
      },
    };
  }

  if (
    numericStatus === 404 ||
    upper.includes('NOT_FOUND') ||
    upper.includes('IS NOT FOUND') ||
    upper.includes('404')
  ) {
    return {
      status: 404,
      body: {
        error: `Gemini modeli veya uç noktası bulunamadı (404). Kullanılan model (${getGeminiModel()}) bu API anahtarı veya bölge için erişilebilir olmayabilir.`,
        code: 'MODEL_NOT_FOUND',
      },
    };
  }

  if (
    numericStatus === 429 ||
    upper.includes('RESOURCE_EXHAUSTED') ||
    upper.includes('RATE LIMIT') ||
    upper.includes('QUOTA') ||
    upper.includes('429')
  ) {
    return {
      status: 429,
      body: {
        error:
          'Gemini API istek veya kota sınırına ulaşıldı (429). Lütfen kısa bir süre bekleyip tekrar deneyin veya faturalandırması etkin bir API anahtarı kullanın.',
        code: 'RATE_LIMITED',
      },
    };
  }

  if (
    numericStatus === 400 ||
    upper.includes('INVALID_ARGUMENT') ||
    upper.includes('BAD REQUEST') ||
    upper.includes('400')
  ) {
    return {
      status: 400,
      body: {
        error:
          'Gemini API isteği geçersiz parametre içeriyor (400). Lütfen girdilerinizi kontrol edip tekrar deneyin.',
        code: 'BAD_REQUEST',
      },
    };
  }

  return {
    status: 500,
    body: {
      error:
        'Gemini servisine bağlanırken beklenmeyen bir sunucu hatası oluştu (500). Lütfen biraz sonra tekrar deneyin.',
      code: 'INTERNAL_SERVER_ERROR',
    },
  };
}

export async function handleAiHealthCheck(): Promise<ServiceResponse> {
  const model = getGeminiModel();
  const checkedAt = new Date().toISOString();
  const ai = getGeminiClient();

  if (!ai) {
    return {
      status: 200,
      body: {
        status: 'not_configured' as AiHealthStatus,
        model,
        checkedAt,
        message: `Sunucuda ${API_KEY_ENV_NAME} ortam değişkeni tanımlı değil.`,
      },
    };
  }

  try {
    const supportsMinimalThinking =
      model === 'gemini-helium' || model === 'gemini-3.5-flash-lite';

    const interaction = await ai.interactions.create({
      model,
      input: 'Sadece OK yaz.',
      ...(supportsMinimalThinking
        ? { generation_config: { thinking_level: 'minimal' as const } }
        : {}),
      store: false,
    });

    const output = interaction.output_text?.trim();
    if (!output) {
      return {
        status: 502,
        body: {
          status: 'error' as AiHealthStatus,
          model,
          checkedAt,
          httpStatus: 502,
          message: 'Gemini API bağlantı testinde boş yanıt döndürdü.',
        },
      };
    }

    return {
      status: 200,
      body: {
        status: 'connected' as AiHealthStatus,
        model,
        checkedAt,
        httpStatus: 200,
        message: 'Gemini API bağlantısı doğrulandı.',
      },
    };
  } catch (err) {
    const classified = classifyGeminiError(err);
    const isUnauthorized = classified.status === 401 || classified.status === 403;

    return {
      status: classified.status,
      body: {
        status: (isUnauthorized ? 'unauthorized' : 'error') as AiHealthStatus,
        model,
        checkedAt,
        httpStatus: classified.status,
        message:
          typeof classified.body.error === 'string'
            ? classified.body.error
            : 'Gemini API bağlantısı kurulamadı.',
      },
    };
  }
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
  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        error: `Sunucuda ${API_KEY_ENV_NAME} ortam değişkeni tanımlı değil. Lütfen Vercel Project Settings > Environment Variables bölümüne ${API_KEY_ENV_NAME} ekleyin.`,
        code: 'MISSING_API_KEY',
      },
    };
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return {
      status: 400,
      body: { error: 'Geçersiz istek gövdesi gönderildi (400).', code: 'BAD_REQUEST' },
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

  if (validMessages.length === 0) {
    return {
      status: 400,
      body: { error: 'Boş mesaj gönderilemez (400).', code: 'BAD_REQUEST' },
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

  try {
    const conversationText = validMessages
      .map((m) => `${m.role === 'user' ? userName : 'BookMate AI'}: ${m.text.slice(0, 1500)}`)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: getGeminiModel(),
      input: conversationText,
      system_instruction: `${BOOKMATE_CORE_SYSTEM_PROMPT}\n${studentContextBlock}`,
      store: false,
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return {
        status: 502,
        body: {
          error:
            'BookMate AI şu anda boş bir yanıt döndürdü. Lütfen sorunuzu tekrar gönderin.',
          code: 'EMPTY_MODEL_RESPONSE',
        },
      };
    }

    return {
      status: 200,
      body: { reply },
    };
  } catch (err) {
    return classifyGeminiError(err);
  }
}

export async function handleRecommendationsRequest(
  rawBody: unknown
): Promise<ServiceResponse> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      status: 503,
      body: {
        error: `Sunucuda ${API_KEY_ENV_NAME} ortam değişkeni tanımlı değil. Lütfen Vercel Project Settings > Environment Variables bölümüne ${API_KEY_ENV_NAME} ekleyin.`,
        code: 'MISSING_API_KEY',
      },
    };
  }

  if (!rawBody || typeof rawBody !== 'object') {
    return {
      status: 400,
      body: { error: 'Geçersiz istek gövdesi gönderildi (400).', code: 'BAD_REQUEST' },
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

  try {
    const interaction = await ai.interactions.create({
      model: getGeminiModel(),
      system_instruction: `${BOOKMATE_CORE_SYSTEM_PROMPT}\n\nYalnızca geçerli JSON dizisi üret. Her zaman tam 5 gerçek kitap öner.`,
      input: lines.join('\n'),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Gerçek kitabın Türkçe adı' },
              author: { type: 'string', description: 'Gerçek yazarın tam adı' },
              genre: { type: 'string', description: 'Kitabın Türkçe türü' },
              description: {
                type: 'string',
                description: 'Spoiler vermeyen 2-3 cümlelik kısa açıklama',
              },
              reason: {
                type: 'string',
                description: 'Bu kitabın öğrenciye neden uygun olduğunu açıklayan 1-2 cümle',
              },
              difficulty: {
                type: 'string',
                description: 'Tahmini okuma zorluğu: Başlangıç, Orta veya İleri',
              },
              readingDuration: {
                type: 'string',
                description: 'Yaklaşık okuma süresi (örn: 6–8 saat / yaklaşık 5 gün)',
              },
              recommendationMessage: {
                type: 'string',
                description: 'Öğrenciye yönelik samimi, kısa bir öneri mesajı',
              },
              estimatedPages: {
                type: 'integer',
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
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      return {
        status: 502,
        body: {
          error: 'Yapay zekâdan öneri yanıtı alınamadı. Lütfen tekrar deneyin.',
          code: 'EMPTY_MODEL_RESPONSE',
        },
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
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
      body: { recommendations: parsed },
    };
  } catch (err) {
    return classifyGeminiError(err);
  }
}
