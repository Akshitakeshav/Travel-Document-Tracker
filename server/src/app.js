import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import env, { isAllowedClientOrigin } from './config/env.js';
import { databaseState } from './config/db.js';
import { notFoundHandler, errorHandler } from './middleware/error.js';
import { verifyRequestOrigin } from './middleware/origin.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import cronRoutes from './routes/cronRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import destinationRoutes from './routes/destinationRoutes.js';
import documentRoutes from './routes/documentRoutes.js';
import reminderRoutes from './routes/reminderRoutes.js';
import supportRoutes from './routes/supportRoutes.js';
import tripRoutes from './routes/tripRoutes.js';
import ApiError from './utils/ApiError.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(__dirname, '../../client/dist');
const clientIndex = path.join(clientDist, 'index.html');

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', env.trustProxy);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || isAllowedClientOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback(new ApiError(403, 'This origin is not allowed.'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Cron-Secret'],
    optionsSuccessStatus: 204,
  })
);

app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(cookieParser());
app.use(verifyRequestOrigin);

app.use('/api', apiLimiter);

app.get('/api/health', (_req, res) => {
  const database = databaseState();
  const healthy = database === 'connected';
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    data: {
      status: healthy ? 'ok' : 'degraded',
      database,
      timestamp: new Date().toISOString(),
    },
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/reminders', reminderRoutes);
app.use('/api/destinations', destinationRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/cron', cronRoutes);

// Serve the built client from the same service when client/dist exists.
if (fs.existsSync(clientIndex)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(clientIndex);
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
