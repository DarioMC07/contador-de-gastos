import type { Client, InStatement, ResultSet } from '@libsql/client';
import { createClient as createWebClient } from '@libsql/client/web';
import fs from 'fs';
import path from 'path';
import type { Period, Settings } from './types';

export class DbConfigError extends Error {}

function getRemoteConfig(): { url: string; authToken?: string } | null {
  const url = (process.env.TURSO_DATABASE_URL || process.env.DATABASE_URL || '').trim();
  if (!url) return null;
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim() || undefined;
  return { url, authToken };
}

function resolveLocalUrl(): string {
  const dbPath =
    process.env.DB_PATH || path.join(__dirname, '..', 'data', 'contabilidad.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  return `file:${dbPath.replace(/\\/g, '/')}`;
}

let clientPromise: Promise<Client> | null = null;

async function createDbClient(): Promise<Client> {
  const remote = getRemoteConfig();
  if (remote) {
    return createWebClient({ url: remote.url, authToken: remote.authToken });
  }

  if (process.env.VERCEL) {
    throw new DbConfigError(
      'Falta configurar TURSO_DATABASE_URL y TURSO_AUTH_TOKEN en las variables de entorno de Vercel.'
    );
  }

  const { createClient } = await import('@libsql/client');
  return createClient({ url: resolveLocalUrl() });
}

function getClient(): Promise<Client> {
  if (!clientPromise) {
    clientPromise = createDbClient().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }
  return clientPromise;
}

export const db = {
  async execute(stmt: InStatement): Promise<ResultSet> {
    const client = await getClient();
    return client.execute(stmt);
  },
};

async function initDb(): Promise<void> {
  const client = await getClient();

  await client.execute(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL CHECK (amount > 0),
      description TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      limit_amount REAL NOT NULL DEFAULT 0,
      period TEXT NOT NULL DEFAULT 'month',
      limit_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const columns = await client.execute('PRAGMA table_info(settings)');
  const names = columns.rows.map((row) => String(row.name));
  if (!names.includes('limit_enabled')) {
    await client.execute(
      'ALTER TABLE settings ADD COLUMN limit_enabled INTEGER NOT NULL DEFAULT 1'
    );
  }

  const countResult = await client.execute('SELECT COUNT(*) AS c FROM settings');
  if (Number(countResult.rows[0].c) === 0) {
    await client.execute(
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
