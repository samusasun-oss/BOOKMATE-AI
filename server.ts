import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getGeminiModel,
  handleAiHealthCheck,
  handleChatRequest,
  handleRecommendationsRequest,
} from './lib/geminiService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '1mb' }));

  // Return JSON instead of Express HTML error pages on malformed JSON request bodies
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api/') && err instanceof SyntaxError) {
      res.status(400).json({
        error: 'Gönderilen istek geçerli bir JSON değil (400).',
        code: 'INVALID_JSON_BODY',
      });
      return;
    }
    next(err);
  });

  app.get('/api/health/ai', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const keySource =
        typeof req.query.keySource === 'string' ? req.query.keySource : undefined;
      const result = await handleAiHealthCheck(keySource);
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({
        status: 'error',
        model: getGeminiModel(),
        checkedAt: new Date().toISOString(),
        message: 'Bağlantı testi sırasında sunucu hatası oluştu (500).',
      });
    }
  });

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const result = await handleChatRequest(req.body);
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({
        error: 'Sunucu tarafında beklenmeyen bir hata oluştu (500).',
        code: 'INTERNAL_SERVER_ERROR',
      });
    }
  });

  app.post('/api/ai/recommendations', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    try {
      const result = await handleRecommendationsRequest(req.body);
      res.status(result.status).json(result.body);
    } catch {
      res.status(500).json({
        error: 'Sunucu tarafında beklenmeyen bir hata oluştu (500).',
        code: 'INTERNAL_SERVER_ERROR',
      });
    }
  });

  // Always return JSON 404 for unknown /api/* routes instead of HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'İstenen API uç noktası bulunamadı (404).',
      code: 'API_ROUTE_NOT_FOUND',
    });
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
