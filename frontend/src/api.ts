import type { Expense, MonthHistory, Period, Settings, Summary } from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    let message = `Error ${res.status}`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function getExpenses(from?: string, to?: string): Promise<Expense[]> {
  const params = new URLSearchParams();
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  const qs = params.toString();
  return request<Expense[]>(`/api/expenses${qs ? `?${qs}` : ''}`);
}

export function addExpense(input: {
  amount: number;
  description: string;
  date: string;
}): Promise<Expense> {
  return request<Expense>('/api/expenses', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function deleteExpense(id: number): Promise<void> {
  return request<void>(`/api/expenses/${id}`, { method: 'DELETE' });
}

export function resetAll(): Promise<void> {
  return request<void>('/api/expenses/reset', { method: 'DELETE' });
}

export function getMonthlyHistory(): Promise<MonthHistory[]> {
  return request<MonthHistory[]>('/api/expenses/history/months');
}

export function getSettings(): Promise<Settings> {
  return request<Settings>('/api/settings');
}

export function saveSettings(input: Settings): Promise<Settings> {
  return request<Settings>('/api/settings', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export function getSummary(period: Period, date: string): Promise<Summary> {
  const params = new URLSearchParams({ period, date });
  return request<Summary>(`/api/summary?${params.toString()}`);
}
