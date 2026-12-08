import 'express-async-errors';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { expensesRouter } from './routes/expenses';
import { settingsRouter, summaryRouter } from './routes/settings';
import { DbConfigError, ensureDb } from './db';

const app = express();
app.use(express.json());

app.use(async (_req, _res, next) => {
  try {
    await ensureDb();
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/expenses', expensesRouter);
app.use('/api/settings', settingsRouter);
app.use('/api/summary', summaryRouter);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

if (!process.env.VERCEL) {
  const staticDir = process.env.STATIC_DIR || path.join(__dirname, '..', 'public');
  if (fs.existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }
}

app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error(err);
    const message =
      err instanceof DbConfigError ? err.message : 'Error interno del servidor.';
    res.status(500).json({ error: message });
  }
);

export default app;
