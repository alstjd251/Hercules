// server/src/app.js
import express from 'express';
import cors from 'cors';
import session from 'express-session';
import pgSession from 'connect-pg-simple';
import runRoutes from './routes/run.routes.js';
import authRoutes from './routes/auth.routes.js';
import { requireAuth } from './middleware/requireAuth.js';
import { pool } from './db/pool.js';

const app = express();
const PgStore = pgSession(session);

app.set('trust proxy', 1);

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.use(
  session({
    name: 'heracles.sid',
    store: new PgStore({
      pool,
      tableName: 'user_sessions',
    }),
    secret: process.env.SESSION_SECRET || 'dev-session-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 24 * 7,
    },
  })
);

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1;');
    res.status(200).json({ status: 'ok', db: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'disconnected', message: err.message });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/runs', requireAuth, runRoutes);

app.use((err, _req, res, _next) => {
  const status = err.statusCode || err.status || 500;
  res.status(status).json({
    message:
      status === 404
        ? '요청한 런 데이터를 찾을 수 없습니다.'
        : err.message || '서버 내부 오류가 발생했습니다.',
    detail: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

export default app;