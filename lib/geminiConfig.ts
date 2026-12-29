export type ConcreteApiKeyName = 'EVREN_API_KEY' | 'GEMINI_API_KEY';
export type ApiKeySource = 'auto' | ConcreteApiKeyName;

export interface AvailableKeyFlags {
  EVREN_API_KEY: boolean;
  GEMINI_API_KEY: boolean;
}

export interface ResolvedApiKey {
  apiKey: string;
  activeSource: ConcreteApiKeyName;
}

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const GEMINI_API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

const PLACEHOLDER_KEYS = new Set([
  'MY_EVREN_API_KEY',
  'MY_GEMINI_API_KEY',
  'YOUR_API_KEY',
  'YOUR_GEMINI_API_KEY',
]);

/**
 * Returns the configured Gemini model name from GEMINI_MODEL env var,
 * falling back to gemini-2.5-flash. Strips accidental quotes or leading "models/".
 */
export function getGeminiModel(): string {
  const raw = process.env.GEMINI_MODEL?.trim();
  if (!raw) return DEFAULT_GEMINI_MODEL;

  const cleaned = raw
    .replace(/^['"]+|['"]+$/g, '')
    .replace(/^models\//i, '')
    .trim();

  return cleaned || DEFAULT_GEMINI_MODEL;
}

/**
 * Builds the official Gemini REST v1beta generateContent endpoint URL.
 * The API key is never placed in the URL; it is sent via the x-goog-api-key header.
 */
export function getGenerateContentEndpoint(model: string = getGeminiModel()): string {
  return `${GEMINI_API_BASE_URL}/models/${encodeURIComponent(model)}:generateContent`;
}

export function normalizeApiKeySource(value: unknown): ApiKeySource {
  if (value === 'EVREN_API_KEY') return 'EVREN_API_KEY';
  if (value === 'GEMINI_API_KEY') return 'GEMINI_API_KEY';
  return 'auto';
}

function readValidKey(keyName: ConcreteApiKeyName): string | null {
  const raw =
    keyName === 'EVREN_API_KEY'
      ? process.env.EVREN_API_KEY?.trim()
      : process.env.GEMINI_API_KEY?.trim();

  if (!raw) return null;
  const cleaned = raw.replace(/^['"]+|['"]+$/g, '').trim();
  if (!cleaned || PLACEHOLDER_KEYS.has(cleaned)) {
    return null;
  }
  return cleaned;
}

export function getAvailableKeyFlags(): AvailableKeyFlags {
  return {
    EVREN_API_KEY: Boolean(readValidKey('EVREN_API_KEY')),
    GEMINI_API_KEY: Boolean(readValidKey('GEMINI_API_KEY')),
  };
}

/**
 * Resolves the server-side API key strictly from environment variables.
 * Priority in 'auto' mode:
 *   1. EVREN_API_KEY
 *   2. GEMINI_API_KEY
 */
export function resolveGeminiApiKey(
  requestedSource: ApiKeySource = 'auto'
): ResolvedApiKey | null {
  if (requestedSource === 'EVREN_API_KEY') {
    const key = readValidKey('EVREN_API_KEY');
    return key ? { apiKey: key, activeSource: 'EVREN_API_KEY' } : null;
  }

  if (requestedSource === 'GEMINI_API_KEY') {
    const key = readValidKey('GEMINI_API_KEY');
    return key ? { apiKey: key, activeSource: 'GEMINI_API_KEY' } : null;
  }

  const evrenKey = readValidKey('EVREN_API_KEY');
  if (evrenKey) {
    return { apiKey: evrenKey, activeSource: 'EVREN_API_KEY' };
  }

  const geminiKey = readValidKey('GEMINI_API_KEY');
  if (geminiKey) {
    return { apiKey: geminiKey, activeSource: 'GEMINI_API_KEY' };
  }

  return null;
}

export function getMissingKeyMessage(requestedSource: ApiKeySource): string {
  if (requestedSource === 'EVREN_API_KEY') {
    return 'Sunucuda EVREN_API_KEY ortam değişkeni tanımlı değil. Vercel Environment Variables bölümüne EVREN_API_KEY ekleyin veya GEMINI_API_KEY seçeneğine geçin.';
  }
  if (requestedSource === 'GEMINI_API_KEY') {
    return 'Sunucuda GEMINI_API_KEY ortam değişkeni tanımlı değil. Vercel Environment Variables bölümüne GEMINI_API_KEY ekleyin veya EVREN_API_KEY seçeneğine geçin.';
  }
  return 'Sunucuda EVREN_API_KEY veya GEMINI_API_KEY ortam değişkeni tanımlı değil. Lütfen Vercel Environment Variables bölümüne en az birini ekleyin.';
}
