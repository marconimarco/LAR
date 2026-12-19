import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { runMigrationsAndSeed } from './src/server/migrate.ts';
import { createApiRouter } from './src/server/routes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

interface AiRequestBody {
  prompt?: unknown;
  systemInstruction?: unknown;
  responseMimeType?: unknown;
  imageBase64?: unknown;
  imageMimeType?: unknown;
}

function isApiKeyConfigured(key: string | undefined): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  return trimmed.length > 0 && trimmed !== 'MY_GEMINI_API_KEY';
}

const AI_RATE_LIMIT_WINDOW_MS = 60_000;
const AI_RATE_LIMIT_MAX_REQ = 25;
const aiRateLimitBuckets = new Map<string, { count: number; resetAt: number }>();

function checkAiRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = aiRateLimitBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    aiRateLimitBuckets.set(ip, { count: 1, resetAt: now + AI_RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (bucket.count >= AI_RATE_LIMIT_MAX_REQ) {
    return false;
  }
  bucket.count += 1;
  return true;
}

async function startServer(): Promise<void> {
  const app = express();
  const httpServer = http.createServer(app);
  const isProd = process.env.NODE_ENV === 'production';
  const port = isProd
    ? Number(process.env.PORT) || 3000
    : Number(process.env.DEFAULT_APP_PORT) || 3000;

  app.use(express.json({ limit: '4mb' }));

  app.post('/api/ai', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAiRateLimit(clientIp)) {
      res.status(429).json({
        ok: false,
        configured: isApiKeyConfigured(process.env.GEMINI_API_KEY),
        reason: 'RATE_LIMITED',
        message: 'Troppi tentativi ravvicinati verso /api/ai: attendi un minuto.',
      });
      return;
    }

    const body = (req.body ?? {}) as AiRequestBody;
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const systemInstruction =
      typeof body.systemInstruction === 'string'
        ? body.systemInstruction.trim().slice(0, 2000)
        : '';
    const responseMimeType =
      body.responseMimeType === 'application/json' ? 'application/json' : undefined;
    const imageBase64 =
      typeof body.imageBase64 === 'string' && body.imageBase64.length <= 3_500_000
        ? body.imageBase64
        : undefined;
    const imageMimeType =
      typeof body.imageMimeType === 'string' && ALLOWED_IMAGE_MIME_TYPES.has(body.imageMimeType)
        ? body.imageMimeType
        : undefined;

    if (!prompt || prompt.length > 6000) {
      res.status(400).json({
        ok: false,
        configured: isApiKeyConfigured(process.env.GEMINI_API_KEY),
        reason: 'INVALID_INPUT',
        message: 'Richiesta non valida o troppo lunga (max 6000 caratteri).',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!isApiKeyConfigured(apiKey)) {
      res.status(200).json({
        ok: false,
        configured: false,
        reason: 'MISSING_API_KEY',
        message:
          'GEMINI_API_KEY non configurata: attivo il supporto locale L.A.R. basato sul catalogo certificato.',
      });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contents =
        imageBase64 && imageMimeType
          ? {
              parts: [
                {
                  inlineData: {
                    mimeType: imageMimeType,
                    data: imageBase64,
                  },
                },
                { text: prompt },
              ],
            }
          : prompt;

      const config: {
        systemInstruction?: string;
        responseMimeType?: string;
      } = {};
      if (systemInstruction) config.systemInstruction = systemInstruction;
      if (responseMimeType) config.responseMimeType = responseMimeType;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: Object.keys(config).length > 0 ? config : undefined,
      });

      res.status(200).json({
        ok: true,
        configured: true,
        model: 'gemini-4-hydrogen',
        text: response.text ?? '',
      });
    } catch {
      res.status(200).json({
        ok: false,
        configured: true,
        reason: 'UPSTREAM_ERROR',
        message:
          'Servizio Gemini temporaneamente non raggiungibile: attivo il fallback locale L.A.R.',
      });
    }
  });

  app.use('/api', createApiRouter());

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        allowedHosts: true,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Applicazione non compilata.');
      }
    });
  }

  try {
    const migration = await runMigrationsAndSeed();
    if (migration.migrated) {
      console.log(
        `PostgreSQL connesso e pronto (${migration.tables.length} tabelle attive, ${migration.seededStructures} strutture inizializzate).`
      );
    } else if (migration.error) {
      console.log(`Modalità fallback locale attiva: ${migration.error}`);
    }
  } catch (err) {
    console.warn('Avvio senza connessione PostgreSQL attiva (fallback locale attivo):', err);
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`L.A.R. Smart Network server listening on port ${port}`);
  });
}

void startServer();
