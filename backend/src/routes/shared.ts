import type { Period } from '../types';

export function parsePeriod(value: unknown): Period {
  return value === 'day' ? 'day' : 'month';
}

export function parseDayRef(value: unknown): string {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  return new Date().toISOString().slice(0, 10);
}
