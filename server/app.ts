// ============================================================
// server/app.ts
// Express 5 application factory with security chain and API routes
// ============================================================

import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import express, { type Express, type Request, type Response } from 'express';
import {
  aiRateLimiter,
  corsMiddleware,
  cwe209ErrorHandler,
  helmetMiddleware,
  jsonPayloadLimiter,
} from './middleware';
import { validateSupplyRequest } from './validators';
import { getSupplyDecisionBrief } from './aiService';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distPath = path.resolve(__dirname, '../dist');

export function createApp(): Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmetMiddleware);
  app.use(corsMiddleware);
  app.use(jsonPayloadLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok', service: 'medbridge-ai-gateway', timestamp: Date.now() });
  });

  app.post('/api/supply-insights', aiRateLimiter, async (req: Request, res: Response, next) => {
    try {
      const validated = validateSupplyRequest(req.body);
      if (!validated) {
        res.status(400).json({ error: 'Invalid supply telemetry payload.' });
        return;
      }
      const insight = await getSupplyDecisionBrief(validated);
      res.status(200).json(insight);
    } catch (err) {
      next(err);
    }
  });

  app.use(express.static(distPath));
  app.get('*splat', (_req: Request, res: Response) => {
    res.sendFile(path.join(distPath, 'index.html'), (err) => {
      if (err) res.status(200).send('MedBridge AI backend running. Run npm run build for SPA.');
    });
  });

  app.use(cwe209ErrorHandler);
  return app;
}
