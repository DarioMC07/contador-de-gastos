import type { VercelRequest, VercelResponse } from '@vercel/node';
import app from '../backend/src/app';

const handler = app as unknown as (req: VercelRequest, res: VercelResponse) => void;

export default function (req: VercelRequest, res: VercelResponse): void {
  const parsed = new URL(req.url || '/', 'http://localhost');
  const subPath = parsed.searchParams.get('__vercel_path');

  if (subPath !== null) {
    parsed.searchParams.delete('__vercel_path');
    const qs = parsed.searchParams.toString();
    req.url = `/api/${subPath}${qs ? `?${qs}` : ''}`;
  }

  handler(req, res);
}
