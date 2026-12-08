import type { Client } from '@libsql/client';
import fs from 'fs';
import path from 'path';
import type { Period, Settings } from './types';

const remoteUrl = process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL;

function resolveLocalUrl(): string {
  const dbPath =
    process.env.DB_PATH || path.join(__dirname, '..', 'data', 'contabilidad.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  return `file:${dbPath.replace(/\\/g, '/')}`;
}

function createDbClient(): Client {
  if (remoteUrl) {
    // En Vercel/serverless usamos el cliente HTTP (sin binarios nativos).
    const { createClient } = require('@libsql/client/web') as typeof import('@libsql/client/web');
    return createClient({ url: remoteUrl, authToken: process.env.TURSO_AUTH_TOKEN });
  }

  const { createClient } = require('@libsql/client') as typeof import('@libsql/client');
  return createClient({ url: resolveLocalUrl() });
}

export const db = createDbClient();

async function initDb(): Promise<void> {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL CHECK (amount > 0),
      description TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      limit_amount REAL NOT NULL DEFAULT 0,
      period TEXT NOT NULL DEFAULT 'month',
      limit_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const columns = await db.execute('PRAGMA table_info(settings)');
  const names = columns.rows.map((row) => String(row.name));
  if (!names.includes('limit_enabled')) {
    await db.execute(
      'ALTER TABLE settings ADD COLUMN limit_enabled INTEGER NOT NULL DEFAULT 1'
    );
  }

  const countResult = await db.execute('SELECT COUNT(*) AS c FROM settings');
  if (Number(countResult.rows[0].c) === 0) {
    await db.execute(
      "INSERT INTO settings (id, limit_amount, period) VALUES (1, 0, 'month')"
    );
  }
}

let initPromise: Promise<void> | null = null;

export function ensureDb(): Promise<void> {
  if (!initPromise) {
    initPromise = initDb().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export async function getSettings(): Promise<Settings> {
  const result = await db.execute(
    'SELECT limit_amount, period, limit_enabled FROM settings WHERE id = 1'
  );
  const row = result.rows[0];
  return {
    limitAmount: Number(row.limit_amount),
    period: String(row.period) as Period,
    hasLimit: Number(row.limit_enabled) === 1,
  };
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  await db.execute({
    sql: "UPDATE settings SET limit_amount = ?, period = ?, limit_enabled = ?, updated_at = datetime('now') WHERE id = 1",
    args: [settings.limitAmount, settings.period, settings.hasLimit ? 1 : 0],
  });
  return getSettings();
}
