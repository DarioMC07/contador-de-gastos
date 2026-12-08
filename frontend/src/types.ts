export type Period = 'day' | 'month';

export interface Expense {
  id: number;
  amount: number;
  description: string;
  date: string;
  createdAt: string;
}

export interface Settings {
  limitAmount: number;
  period: Period;
  hasLimit: boolean;
}

export interface Summary {
  period: Period;
  total: number;
  count: number;
  limit: number;
  remaining: number | null;
  exceeded: boolean;
  hasLimit: boolean;
}

export interface MonthHistory {
  month: string;
  total: number;
  count: number;
}
