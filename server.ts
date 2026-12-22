import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getApiErrorInfo(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : 'Beklenmeyen bir hata oluştu.';
  if (
    message.includes('API_KEY_INVALID') ||
    message.includes('PERMISSION_DENIED') ||
    message.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Gemini API anahtarı geçersiz veya yetkisiz. Lütfen Settings > Secrets panelinden anahtarınızı kontrol edin.',
    };
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return {
      status: 429,
      message:
        'API kota sınırına ulaşıldı. Lütfen biraz bekleyin veya Settings > Secrets panelinden ücretli bir anahtar seçin.',
    };
  }
  return { status: 500, message };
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY tanımlı değil. Lütfen Settings > Secrets panelinden API anahtarınızı ekleyin.',
      });
      return;
    }

    const { messages, context } = req.body as {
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
      res.status(400).json({ error: 'Geçerli bir mesaj listesi gönderilmedi.' });
      return;
    }

    const validMessages = messages
      .filter(
        (m): m is { role: 'user' | 'assistant'; text: string } =>
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string' &&
          m.text.trim().length > 0
      )
      .slice(-14);

    if (validMessages.length === 0) {
      res.status(400).json({ error: 'Boş mesaj gönderilemez.' });
      return;
    }

    const userName = sanitizeString(context?.userName, 60) || 'Öğrenci';
    const grade = sanitizeString(context?.grade, 60) || 'Lise Öğrencisi';
    const ageText = typeof context?.age === 'number' && context.age > 0 ? `${context.age} yaşında` : 'Lise çağında';
    const genres = sanitizeStringArray(context?.favoriteGenres);
    const authors = sanitizeStringArray(context?.favoriteAuthors);
    const readingList = Array.isArray(context?.currentlyReading)
      ? context.currentlyReading
          .slice(0, 10)
          .map((b) => `- ${sanitizeString(b.title, 100)} (${sanitizeString(b.author, 80)}) — ${sanitizeString(b.progress, 40)}`)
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
        model: 'gemini-helium',
        input: conversationText,
        system_instruction: `${BOOKMATE_CORE_SYSTEM_PROMPT}\n${studentContextBlock}`,
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({
          error: 'BookMate AI şu anda boş bir yanıt döndürdü. Lütfen sorunuzu tekrar gönderin.',
        });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const { status, message } = getApiErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/recommendations', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY tanımlı değil. Lütfen Settings > Secrets panelinden API anahtarınızı ekleyin.',
      });
      return;
    }

    const body = req.body as {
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

    const lines = [
      similarToTitle
        ? `ÖZEL GÖREV: "${similarToTitle}" (${similarToAuthor || 'yazar'}) kitabını beğenen bir lise öğrencisine bu kitaba tema, atmosfer veya anlatım olarak benzeyen TAM 5 gerçek kitap öner.`
        : 'ÖZEL GÖREV: Aşağıdaki öğrenci profiline göre TAM 5 gerçek, iyi bilinen ve Türkçe baskısı bulunan kitap öner.',
      genres.length ? `- Favori türler: ${genres.join(', ')}` : '',
      favoriteAuthors.length ? `- Favori yazarlar: ${favoriteAuthors.join(', ')}` : '',
      ageRange ? `- Yaş aralığı: ${ageRange}` : '- Yaş aralığı: 15-18 (Lise)',
      preferredLength ? `- Tercih edilen kitap uzunluğu: ${preferredLength}` : '',
      difficulty ? `- Okuma zorluğu tercihi: ${difficulty}` : '',
      previouslyRead.length ? `- Daha önce okuduğu kitaplar (bunları tekrar önerme): ${previouslyRead.join(', ')}` : '',
      dislikedBooks.length ? `- Beğenmediği kitaplar (bunlara benzeyenlerden kaçın): ${dislikedBooks.join(', ')}` : '',
      readingPurpose ? `- Okuma amacı: ${readingPurpose}` : '',
      extraPrompt ? `- Öğrencinin ek notu: ${extraPrompt}` : '',
      libraryTitles.length ? `- Kütüphanesinde zaten bulunan kitaplar (bunları tekrar önerme): ${libraryTitles.join(', ')}` : '',
      '',
      'KRİTİK KURALLAR:',
      '1. En az 5, tam olarak 5 farklı ve GERÇEK kitap öner. Asla uydurma kitap adı, yazar veya ISBN üretme.',
      '2. Kitap adlarını ve yazar adlarını doğru Türkçe/orijinal karşılıklarıyla yaz.',
      '3. Her kitap için tahmini sayfa sayısını yalnızca gerçekçi ve yaklaşık değer olarak belirt; emin değilsen kısa açıklamada doğrulanması gerektiğini not düş.',
      '4. Tüm alanları doğal, motive edici Türkçe ile doldur.',
    ].filter(Boolean);

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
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
                description: { type: 'string', description: 'Spoiler vermeyen 2-3 cümlelik kısa açıklama' },
                reason: { type: 'string', description: 'Bu kitabın öğrenciye neden uygun olduğunu açıklayan 1-2 cümle' },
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
        res.status(502).json({
          error: 'Yapay zekâdan öneri yanıtı alınamadı. Lütfen tekrar deneyin.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        res.status(502).json({
          error: 'Öneri verisi işlenemedi. Lütfen tekrar deneyin.',
        });
        return;
      }

      if (!Array.isArray(parsed) || parsed.length === 0) {
        res.status(502).json({
          error: 'Uygun kitap önerisi üretilemedi. Kriterlerinizi biraz genişletip tekrar deneyin.',
        });
        return;
      }

      res.json({ recommendations: parsed });
    } catch (err) {
      const { status, message } = getApiErrorInfo(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BOOKMATE AI server running at http://localhost:${PORT}`);
  });
}

startServer();
