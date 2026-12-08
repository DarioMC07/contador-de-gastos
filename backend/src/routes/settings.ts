import { Router } from 'express';
import { db, getSettings, saveSettings } from '../db';
import { parsePeriod, parseDayRef } from './shared';

export const settingsRouter = Router();

settingsRouter.get('/', async (_req, res) => {
  res.json(await getSettings());
});

settingsRouter.put('/', async (req, res) => {
  const { limitAmount, period, hasLimit } = req.body ?? {};
  const parsedLimit = Number(limitAmount);
  const limitEnabled = hasLimit !== false;

  if (limitEnabled && (!Number.isFinite(parsedLimit) || parsedLimit < 0)) {
    res.status(400).json({ error: 'El límite debe ser un número mayor o igual a 0.' });
    return;
  }

  const saved = await saveSettings({
    limitAmount: limitEnabled ? parsedLimit : 0,
    period: parsePeriod(period),
    hasLimit: limitEnabled,
  });
  res.json(saved);
});

export const summaryRouter = Router();

summaryRouter.get('/', async (req, res) => {
  const period = parsePeriod(req.query.period);
  const ref = parseDayRef(req.query.date);
  const settings = await getSettings();

  let result;
  if (period === 'day') {
    result = await db.execute({
      sql: 'SELECT COALESCE(SUM(amount), 0) AS t, COUNT(*) AS c FROM expenses WHERE date = ?',
      args: [ref],
    });
  } else {
    result = await db.execute({
      sql: "SELECT COALESCE(SUM(amount), 0) AS t, COUNT(*) AS c FROM expenses WHERE substr(date, 1, 7) = ?",
      args: [ref.slice(0, 7)],
    });
  }

  const total = Number(result.rows[0].t);
  const count = Number(result.rows[0].c);

  if (!settings.hasLimit) {
    res.json({
      period,
      total,
      count,
      limit: 0,
      remaining: null,
      exceeded: false,
      hasLimit: false,
    });
    return;
  }

  const remaining = settings.limitAmount - total;

  res.json({
    period,
    total,
    count,
    limit: settings.limitAmount,
    remaining,
    exceeded: remaining < 0,
    hasLimit: true,
  });
});
