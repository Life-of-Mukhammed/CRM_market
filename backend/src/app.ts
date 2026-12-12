import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';

import { connectDB } from './utils/db';
import { authRoutes } from './routes/auth';
import { productRoutes } from './routes/products';
import { categoryRoutes } from './routes/categories';
import { salesRoutes } from './routes/sales';
import { reportsRoutes } from './routes/reports';
import { expensesRoutes } from './routes/expenses';
import { shopRoutes } from './routes/shop';
import { orderRoutes } from './routes/orders';
import { settingsRoutes } from './routes/settings';

let appPromise: Promise<FastifyInstance> | null = null;

// Builds (and, on later calls within the same warm serverless instance,
// reuses) the Fastify app + its DB connection. Vercel keeps the module
// cached between invocations on the same instance, so without this guard
// every request would re-run plugin registration and reconnect to Mongo.
export function buildApp(): Promise<FastifyInstance> {
  if (!appPromise) {
    appPromise = createApp();
  }
  return appPromise;
}

async function createApp(): Promise<FastifyInstance> {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
    throw new Error('JWT_SECRET .env faylida kamida 16 belgidan iborat bo\'lishi kerak.');
  }

  // Default 1MB body limit is too small for base64 payment-receipt
  // screenshots and product PDFs (up to 20MB decoded, ~27MB as base64) sent
  // as JSON data URLs.
  const app = Fastify({ logger: true, bodyLimit: 30 * 1024 * 1024 });

  await connectDB();

  await app.register(helmet, { crossOriginResourcePolicy: { policy: 'cross-origin' } });

  const allowedOrigins = [
    ...(process.env.FRONTEND_URL || '').split(',').map((url) => url.trim()).filter(Boolean),
    ...(process.env.SHOP_URL || '').split(',').map((url) => url.trim()).filter(Boolean),
    'http://localhost:3000',
    'http://localhost:3001',
  ];

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) {
        cb(null, true);
        return;
      }
      cb(new Error('CORS: ruxsat etilmagan manba'), false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    credentials: true,
  });

  await app.register(rateLimit, {
    max: 600,
    timeWindow: '1 minute',
  });

  await app.register(jwt, {
    secret: process.env.JWT_SECRET,
    sign: { expiresIn: '7d' },
  });

  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(productRoutes, { prefix: '/api/products' });
  await app.register(categoryRoutes, { prefix: '/api/categories' });
  await app.register(salesRoutes, { prefix: '/api/sales' });
  await app.register(reportsRoutes, { prefix: '/api/reports' });
  await app.register(expensesRoutes, { prefix: '/api/expenses' });
  await app.register(shopRoutes, { prefix: '/api/shop' });
  await app.register(orderRoutes, { prefix: '/api/orders' });
  await app.register(settingsRoutes, { prefix: '/api/settings' });

  app.get('/health', async () => ({ status: 'ok', time: new Date().toISOString() }));

  await app.ready();
  return app;
}
