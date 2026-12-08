import type { VercelRequest, VercelResponse } from '@vercel/node';
import app from '../backend/src/app';

const handler = app as unknown as (req: VercelRequest, res: VercelResponse) => void;

export default function (req: VercelRequest, res: VercelResponse): void {
  handler(req, res);
}
