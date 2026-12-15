// server/src/app.js
import express from 'express';
import cors from 'cors';
import runRoutes from './routes/run.routes.js';
import { pool } from './db/pool.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1;');
    res.status(200).json({ status: 'ok', db: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'disconnected', message: err.message });
  }
});

app.use('/api/runs', runRoutes);

app.use((err, _req, res, _next) => {
  const status = err.statusCode || 500;
  res.status(status).json({
    message: status === 404 ? '요청한 런 데이터를 찾을 수 없습니다.' : '서버 내부 오류가 발생했습니다.',
    detail: process.env.NODE_ENV === 'development' ? err.message : undefined,
  });
});

export default app;