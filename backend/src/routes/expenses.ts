import { Router } from 'express';
import { db } from '../db';
import type { Expense } from '../types';

export const expensesRouter = Router();

function toExpense(row: Record<string, unknown>): Expense {
  return {
    id: Number(row.id),
    amount: Number(row.amount),
    description: String(row.description ?? ''),
    date: String(row.date),
    createdAt: String(row.created_at),
  };
}

expensesRouter.get('/history/months', async (_req, res) => {
  const result = await db.execute(
    "SELECT substr(date, 1, 7) AS month, SUM(amount) AS total, COUNT(*) AS count FROM expenses GROUP BY month ORDER BY month DESC"
  );
  res.json(
    result.rows.map((row) => ({
      month: String(row.month),
      total: Number(row.total),
      count: Number(row.count),
    }))
  );
});

expensesRouter.get('/', async (req, res) => {
  const { from, to } = req.query;
  let result;

  if (typeof from === 'string' && typeof to === 'string') {
    result = await db.execute({
      sql: 'SELECT * FROM expenses WHERE date BETWEEN ? AND ? ORDER BY date DESC, id DESC',
      args: [from, to],
    });
  } else {
    result = await db.execute(
      'SELECT * FROM expenses ORDER BY date DESC, id DESC'
    );
  }

  res.json(result.rows.map(toExpense));
});

expensesRouter.post('/', async (req, res) => {
  const { amount, description, date } = req.body ?? {};

  const parsedAmount = Number(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    res.status(400).json({ error: 'El monto debe ser un número mayor a 0.' });
    return;
  }

  const isoDate =
    typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
      ? date
      : new Date().toISOString().slice(0, 10);

  const info = await db.execute({
    sql: 'INSERT INTO expenses (amount, description, date) VALUES (?, ?, ?)',
    args: [parsedAmount, String(description ?? '').trim(), isoDate],
  });

  const result = await db.execute({
    sql: 'SELECT * FROM expenses WHERE id = ?',
    args: [Number(info.lastInsertRowid)],
  });

  res.status(201).json(toExpense(result.rows[0]));
});

expensesRouter.delete('/reset', async (_req, res) => {
  await db.execute(
    "UPDATE settings SET limit_amount = 0, updated_at = datetime('now') WHERE id = 1"
  );
  res.status(204).end();
});

expensesRouter.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: 'ID inválido.' });
    return;
  }

  const info = await db.execute({
    sql: 'DELETE FROM expenses WHERE id = ?',
    args: [id],
  });

  if (Number(info.rowsAffected) === 0) {
    res.status(404).json({ error: 'Gasto no encontrado.' });
    return;
  }

  res.status(204).end();
});
