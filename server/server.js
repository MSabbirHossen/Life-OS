import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { connectDB, lastDbError } from './config/db.js';
import { getJwtSecretProblem } from './config/jwt.js';
import authRoutes from './routes/authRoutes.js';
import journalRoutes from './routes/journalRoutes.js';
import timeTrackerRoutes from './routes/timeTrackerRoutes.js';
import financeRoutes from './routes/financeRoutes.js';
import habitsRoutes from './routes/habitsRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import foodRoutes from './routes/foodRoutes.js';
import exerciseRoutes from './routes/exerciseRoutes.js';
import journalQuestionRoutes from './routes/journalQuestionRoutes.js';
import workoutPlanRoutes from './routes/workoutPlanRoutes.js';
import dietPlanRoutes from './routes/dietPlanRoutes.js';
import planRoutes from './routes/planRoutes.js';
import islamicRoutes from './routes/islamicRoutes.js';
import studyRoutes from './routes/studyRoutes.js';
import goalsRoutes from './routes/goalsRoutes.js';
import reportsRoutes from './routes/reportsRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import fastingRoutes from './routes/fastingRoutes.js';
import calendarRoutes from './routes/calendarRoutes.js';
import syncRoutes from './routes/syncRoutes.js';
import { REVISION_HEADER, trackChanges } from './middleware/trackChanges.js';
import { useLiveRates } from './utils/currency.js';

// Life OS Backend Engine
const app = express();

// On Vercel every request comes through Vercel's proxy, which puts the visitor's own address
// in X-Forwarded-For. Trust that one proxy only (never `true`): req.ip is then the last address
// in the header, so a visitor cannot dodge the sign-in limit by sending a made-up one.
// Elsewhere there is no proxy, and the header is ignored.
if (process.env.VERCEL) app.set('trust proxy', 1);

// Enable GZIP compression for all responses
useLiveRates();

app.use(compression());

// Security Headers Middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS Middleware
const configuredOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const defaultAllowedOrigins = [
  'https://lifeosclient.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
];

// Origins of the Capacitor mobile app's WebView: Android (androidScheme https) and iOS.
const nativeAppOrigins = ['https://localhost', 'capacitor://localhost'];

const allAllowedOrigins = Array.from(
  new Set([...defaultAllowedOrigins, ...nativeAppOrigins, ...configuredOrigins])
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps, curl, serverless, health checks)
      if (!origin) return callback(null, true);

      // Allow if explicit match
      if (allAllowedOrigins.includes(origin)) return callback(null, true);

      // Allow any *.vercel.app deployment preview
      if (/^https:\/\/.*\.vercel\.app$/.test(origin)) return callback(null, true);

      // Allow non-production environments
      if (process.env.NODE_ENV !== 'production') return callback(null, true);

      return callback(new Error(`Blocked by CORS policy for origin: ${origin}`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: [REVISION_HEADER],
    // Browsers remember the answer (Chrome for two hours at most) instead of asking before every request
    maxAge: 7200,
  })
);

app.use(express.json({ limit: '1mb' }));

// Auth Rate Limiting (15 attempts per 15 mins per IP)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: { message: 'Too many authentication attempts from this IP, please try again after 15 minutes' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Root endpoint (Public)
app.get('/', (req, res) => {
  res.json({
    name: 'Life OS API Server',
    status: 'online',
    version: '1.0.0',
    health: '/api/health',
    clientOrigin: process.env.CLIENT_ORIGIN || 'https://lifeosclient.vercel.app',
    timestamp: new Date().toISOString(),
  });
});

// Health check endpoint (Public)
app.get('/api/health', async (req, res) => {
  let connectError = null;
  if (mongoose.connection.readyState !== 1) {
    try {
      await connectDB();
    } catch (err) {
      connectError = err.message;
    }
  }

  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  const dbState = mongoose.connection.readyState;
  const rawUri = process.env.MONGODB_URI || '';
  const maskedUri = rawUri
    ? rawUri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@')
    : 'NOT_SET';

  res.json({
    status: 'ok',
    message: 'Life OS API Server running',
    dbState: states[dbState] || dbState,
    dbHost: mongoose.connection.host || null,
    dbName: mongoose.connection.name || null,
    hasMongoUriEnv: Boolean(process.env.MONGODB_URI),
    mongoUriMasked: maskedUri,
    dbError: connectError || lastDbError || null,
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
});

// The foods, exercises and journal questions are part of the code, so they need neither MongoDB nor an account
app.use('/api/foods', foodRoutes);
app.use('/api/exercises', exerciseRoutes);
app.use('/api/journal-questions', journalQuestionRoutes);

// Database Readiness Middleware for all /api endpoints (prevents 10s timeouts)
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();

  if (mongoose.connection.readyState !== 1) {
    try {
      await connectDB();
    } catch (err) {
      return res.status(503).json({
        message: `Database connection unavailable: ${err.message}. Please verify that MONGODB_URI is set in Vercel settings and MongoDB Atlas allows 0.0.0.0/0.`,
        dbState: ['disconnected', 'connected', 'connecting', 'disconnecting'][mongoose.connection.readyState],
        error: err.message,
      });
    }
  }
  next();
});

// Tells the account's other devices about every change
app.use('/api', trackChanges);

// API Routes
app.use('/api/sync', syncRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', authRoutes);
app.use('/api/journal', journalRoutes);
app.use('/api/time-tracker', timeTrackerRoutes);
app.use('/api/calendar', calendarRoutes);
app.use('/api/finance', financeRoutes);
app.use('/api/habits', habitsRoutes);
app.use('/api/workout-plan', workoutPlanRoutes); // Before /api: guests may preview a plan
app.use('/api/diet-plan', dietPlanRoutes);
app.use('/api/plan', planRoutes); // Workouts and meals together
app.use('/api/health-module', healthRoutes);
app.use('/api', healthRoutes); // Mount health endpoints (/meals, /workouts, /body-metrics, /water, /summary, /food-items/search, /workout-types/search)
app.use('/api/islamic', islamicRoutes); // Mounted: /salah, /qada, /hadith, /vows, /quran, /adhkar, /fasts
app.use('/api/study', studyRoutes);
app.use('/api/goals', goalsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/backup', reportsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/fasting', fastingRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: `Route ${req.originalUrl} not found` });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('[Server Error]:', err.stack);
  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5050;

const jwtSecretProblem = getJwtSecretProblem();
if (jwtSecretProblem) {
  // Serverless (Vercel) keeps serving: protected routes answer 503 and no tokens are issued.
  console.error(`[Life OS Backend] ${jwtSecretProblem}. Set JWT_SECRET in server/.env (see .env.example).`);
}

if (!process.env.VERCEL) {
  if (jwtSecretProblem) {
    console.error('[Life OS Backend] Refusing to start without a valid JWT_SECRET.');
    process.exit(1);
  }
  app.listen(PORT, (err) => {
    // Express 5 passes listen errors (e.g. EADDRINUSE) to this callback
    if (err) {
      console.error(`[Life OS Backend] Could not listen on port ${PORT}: ${err.message}`);
      process.exit(1);
    }
    console.log(`[Life OS Backend] Server listening on port ${PORT}`);
    connectDB();
  });
}

export default app;
