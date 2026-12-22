import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleRecommendationsRequest } from '../../lib/geminiService.js';

interface ServerlessRequest extends IncomingMessage {
  body?: unknown;
}

interface ServerlessResponse extends ServerResponse {
  status?: (code: number) => ServerlessResponse;
  json?: (body: unknown) => void;
}

function sendJson(res: ServerlessResponse, status: number, body: Record<string, unknown>) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: ServerlessRequest): Promise<{ ok: true; data: unknown } | { ok: false }> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return { ok: true, data: JSON.parse(req.body) };
      } catch {
        return { ok: false };
      }
    }
    if (Buffer.isBuffer(req.body)) {
      try {
        return { ok: true, data: JSON.parse(req.body.toString('utf8')) };
      } catch {
        return { ok: false };
      }
    }
    return { ok: true, data: req.body };
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    return { ok: true, data: {} };
  }
  try {
    return { ok: true, data: JSON.parse(raw) };
  } catch {
    return { ok: false };
  }
}

export default async function handler(req: ServerlessRequest, res: ServerlessResponse) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, {
      error: 'Bu uç nokta yalnızca POST isteklerini kabul eder.',
      code: 'METHOD_NOT_ALLOWED',
    });
    return;
  }

  const parsed = await readJsonBody(req);
  if (!parsed.ok) {
    sendJson(res, 400, {
      error: 'Gönderilen istek geçerli bir JSON değil (400).',
      code: 'INVALID_JSON_BODY',
    });
    return;
  }

  try {
    const result = await handleRecommendationsRequest(parsed.data);
    sendJson(res, result.status, result.body);
  } catch {
    sendJson(res, 500, {
      error: 'Sunucu tarafında beklenmeyen bir hata oluştu (500).',
      code: 'INTERNAL_SERVER_ERROR',
    });
  }
}
