// SPDX-License-Identifier: Apache-2.0
import crypto from 'node:crypto';
import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config/environment.js';
import { apiRouter } from './routes/index.js';
import { notFoundHandler, errorHandler } from './middlewares/error-middleware.js';
import {
  logStructuredHttpRequest,
  recordHttpMetric,
} from './utils/observability.js';

const DEFAULT_ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

const TRYCLOUDFLARE_ORIGIN_REGEX = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i;
const NGROK_ORIGIN_REGEX = /^https:\/\/[a-z0-9-]+\.ngrok-free\.(?:app|dev)$/i;

export function isAllowedCorsOrigin(origin?: string): boolean {
  if (!origin) return true;
  if (DEFAULT_ALLOWED_ORIGINS.includes(origin)) return true;
  if (TRYCLOUDFLARE_ORIGIN_REGEX.test(origin)) return true;
  if (NGROK_ORIGIN_REGEX.test(origin)) return true;
  if (config.security.corsAllowedOrigins.includes(origin)) return true;
  return false;
}

export const createApp = (): Express => {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Bật CORS kiểm soát theo danh sách origin hợp lệ (local dev, same-origin & trycloudflare HTTPS)
  app.use(
    cors({
      origin: (origin, callback) => {
        if (isAllowedCorsOrigin(origin)) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Correlation-ID'],
    })
  );

  // Phân tích dữ liệu JSON và form-urlencoded trong request body
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Middleware JSON structured logging theo múi giờ +07:00 kèm X-Correlation-ID & bộ đếm metrics
  app.use((req, res, next) => {
    const startHr = process.hrtime.bigint();
    const rawCorr = req.headers['x-correlation-id'];
    const correlationId =
      typeof rawCorr === 'string' && rawCorr.trim()
        ? rawCorr.trim().slice(0, 128)
        : crypto.randomUUID();
    res.setHeader('X-Correlation-ID', correlationId);

    // Gỡ query string (?exp=&sig=...) khỏi log đường dẫn để không làm lộ chữ ký HMAC vào stdout
    const safePath = (req.originalUrl || req.url || '/').split('?')[0];

    res.on('finish', () => {
      const durationMs = Number(process.hrtime.bigint() - startHr) / 1_000_000;
      recordHttpMetric(res.statusCode, durationMs);
      logStructuredHttpRequest({
        correlationId,
        method: req.method,
        path: safePath,
        statusCode: res.statusCode,
        durationMs,
      });
    });

    next();
  });

  // Gắn router chính với tiền tố /api
  app.use('/api', apiRouter);

  // Xử lý 404 khi không tìm thấy route
  app.use(notFoundHandler);

  // Xử lý lỗi toàn cục
  app.use(errorHandler);

  return app;
};
