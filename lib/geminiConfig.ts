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

export const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_API_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

const PLACEHOLDER_KEYS = new Set([
  'MY_EVREN_API_KEY',
  'MY_GEMINI_API_KEY',
  'YOUR_API_KEY',
  'YOUR_GEMINI_API_KEY',
]);

/**
 * Normalizes a model name by stripping quotes, whitespace, and any repeated
 * leading "models/" segments so URLs never contain "models/models/...".
 */
export function normalizeModelName(raw?: string | null): string {
  if (!raw) return DEFAULT_GEMINI_MODEL;

  const cleaned = raw
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .replace(/^(?:models\/)+/i, '')
    .replace(/^\/+|\/+$/g, '')
    .trim();

  return cleaned || DEFAULT_GEMINI_MODEL;
}

/**
 * Returns the configured Gemini model name from GEMINI_MODEL env var,
 * falling back to gemini-3.5-flash-lite.
 */
export function getGeminiModel(): string {
  return normalizeModelName(process.env.GEMINI_MODEL);
}

/**
 * Builds the official Gemini REST v1beta generateContent endpoint URL.
 * Guarantees "models/" appears exactly once and never embeds the API key in the URL.
 */
export function getGenerateContentEndpoint(model: string = getGeminiModel()): string {
  const safeModel = normalizeModelName(model);
  return `${GEMINI_API_BASE_URL}/models/${encodeURIComponent(safeModel)}:generateContent`;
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
 * Resolves ordered API key candidates strictly from server-side environment variables.
 *
 * Priority in 'auto' mode:
 *   1. EVREN_API_KEY
 *   2. GEMINI_API_KEY
 *
 * If an explicit key is requested, it is tried first; if the alternate key is also
 * configured, it is returned as the controlled fallback candidate (used ONLY on 401).
 */
export function resolveApiKeyCandidates(
  requestedSource: ApiKeySource = 'auto'
): ResolvedApiKey[] {
  const evrenKey = readValidKey('EVREN_API_KEY');
  const geminiKey = readValidKey('GEMINI_API_KEY');

  const candidates: ResolvedApiKey[] = [];

  if (requestedSource === 'GEMINI_API_KEY') {
    if (geminiKey) candidates.push({ apiKey: geminiKey, activeSource: 'GEMINI_API_KEY' });
    if (evrenKey) candidates.push({ apiKey: evrenKey, activeSource: 'EVREN_API_KEY' });
    return candidates;
  }

  // Both 'auto' and 'EVREN_API_KEY' try EVREN_API_KEY first, then GEMINI_API_KEY.
  if (evrenKey) candidates.push({ apiKey: evrenKey, activeSource: 'EVREN_API_KEY' });
  if (geminiKey) candidates.push({ apiKey: geminiKey, activeSource: 'GEMINI_API_KEY' });
  return candidates;
}

export function getMissingKeyMessage(requestedSource: ApiKeySource): string {
  if (requestedSource === 'EVREN_API_KEY') {
    return 'Sunucuda EVREN_API_KEY (ve yedek GEMINI_API_KEY) ortam değişkeni tanımlı değil. Lütfen Vercel Environment Variables bölümünü kontrol edin.';
  }
  if (requestedSource === 'GEMINI_API_KEY') {
    return 'Sunucuda GEMINI_API_KEY (ve yedek EVREN_API_KEY) ortam değişkeni tanımlı değil. Lütfen Vercel Environment Variables bölümünü kontrol edin.';
  }
  return 'Sunucuda EVREN_API_KEY veya GEMINI_API_KEY ortam değişkeni tanımlı değil. Lütfen Vercel Environment Variables bölümüne en az birini ekleyin.';
}
