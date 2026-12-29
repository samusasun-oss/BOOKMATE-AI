import type { IncomingMessage, ServerResponse } from 'node:http';
import { getGeminiModel, handleAiHealthCheck } from '../../lib/geminiService.js';

function sendJson(res: ServerResponse, status: number, body: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, {
      status: 'error',
      model: getGeminiModel(),
      checkedAt: new Date().toISOString(),
      message: 'Bu uç nokta yalnızca GET isteklerini kabul eder.',
    });
    return;
  }

  try {
    const parsedUrl = new URL(req.url || '/api/health/ai', 'http://localhost');
    const keySource = parsedUrl.searchParams.get('keySource') ?? undefined;
    const result = await handleAiHealthCheck(keySource);
    sendJson(res, result.status, result.body);
  } catch {
    sendJson(res, 500, {
      status: 'error',
      model: getGeminiModel(),
      checkedAt: new Date().toISOString(),
      message: 'Bağlantı testi sırasında sunucu hatası oluştu (500).',
    });
  }
}
