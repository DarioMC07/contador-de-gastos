import {
  addExpense,
  deleteExpense,
  getExpenses,
  getMonthlyHistory,
  getSettings,
  getSummary,
  resetAll,
  saveSettings,
} from './api';
import type { Expense, MonthHistory, Period, Settings, Summary } from './types';

type View = 'day' | 'month' | 'all';

const state: {
  settings: Settings;
  view: View;
  expenses: Expense[];
  months: MonthHistory[];
} = {
  settings: { limitAmount: 0, period: 'month', hasLimit: true },
  view: 'day',
  expenses: [],
  months: [],
};

const money = new Intl.NumberFormat('es-BO', {
  style: 'currency',
  currency: 'BOB',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatMoney(value: number): string {
  return money.format(value);
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function todayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function monthRange(): { from: string; to: string } {
  const d = new Date();
  const first = new Date(d.getFullYear(), d.getMonth(), 1);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  const iso = (x: Date) => `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
  return { from: iso(first), to: iso(last) };
}

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector(sel);
  if (!el) throw new Error(`No se encontró ${sel}`);
  return el as T;
};

async function loadSettings(): Promise<void> {
  state.settings = await getSettings();
}

async function loadExpenses(): Promise<void> {
  if (state.view === 'day') {
    const today = todayISO();
    state.expenses = await getExpenses(today, today);
  } else if (state.view === 'month') {
    const { from, to } = monthRange();
    state.expenses = await getExpenses(from, to);
  } else {
    state.expenses = await getExpenses();
  }
}

async function refreshSummary(): Promise<void> {
  const summary: Summary = await getSummary(state.settings.period, todayISO());
  renderSummary(summary);
}

function renderSummary(summary: Summary): void {
  const container = $('#summary');
  const periodLabel = summary.period === 'day' ? 'diario' : 'mensual';

  if (!summary.hasLimit) {
    container.innerHTML = `
      <div class="summary-top">
        <div>
          <div class="summary-label">Gastado (${periodLabel})</div>
          <div class="summary-remaining positive">${formatMoney(summary.total)}</div>
        </div>
        <div class="summary-stats">
          <div>
            <span class="summary-label">Gastos</span>
            <span class="value">${summary.count}</span>
          </div>
          <div>
            <span class="summary-label">Límite</span>
            <span class="value limit">Sin límite</span>
          </div>
        </div>
      </div>
    `;
    return;
  }

  const remaining = summary.remaining ?? 0;
  const negative = remaining < 0;
  const pct =
    summary.limit > 0 ? Math.min(100, (summary.total / summary.limit) * 100) : 0;

  container.innerHTML = `
    <div class="summary-top">
      <div>
        <div class="summary-label">Saldo restante (${periodLabel})</div>
        <div class="summary-remaining ${negative ? 'negative' : 'positive'}">
          ${formatMoney(remaining)}
        </div>
      </div>
      <div class="summary-stats">
        <div>
          <span class="summary-label">Gastado</span>
          <span class="value">${formatMoney(summary.total)}</span>
        </div>
        <div>
          <span class="summary-label">Límite</span>
          <span class="value limit">${formatMoney(summary.limit)}</span>
        </div>
      </div>
    </div>
    <div class="progress" aria-hidden="true">
      <div class="progress-fill ${negative ? 'exceeded' : ''}" style="width: ${pct}%"></div>
    </div>
  `;
}

function renderExpenses(): void {
  const container = $('#expense-list');

  if (state.expenses.length === 0) {
    container.innerHTML = '<div class="empty">Todavía no hay gastos en este periodo.</div>';
    return;
  }

  const total = state.expenses.reduce((acc, e) => acc + e.amount, 0);

  const rows = state.expenses
    .map(
      (e) => `
      <div class="expense-item" data-id="${e.id}">
        <div class="expense-info">
          <div class="expense-desc">${escapeHtml(e.description || 'Sin descripción')}</div>
          <div class="expense-date">${e.date}</div>
        </div>
        <div class="expense-amount">${formatMoney(e.amount)}</div>
        <button class="delete-btn" type="button" title="Eliminar" data-delete="${e.id}">×</button>
      </div>`
    )
    .join('');

  container.innerHTML =
    rows +
    `<div class="expense-list-total"><span>Total</span><span>${formatMoney(total)}</span></div>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadHistory(): Promise<void> {
  state.months = await getMonthlyHistory();
}

function monthLabel(month: string): string {
  const [year, m] = month.split('-').map(Number);
  const label = new Intl.DateTimeFormat('es-BO', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, m - 1, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function renderHistory(): void {
  const container = $('#history-list');

  if (state.months.length === 0) {
    container.innerHTML = '<div class="empty">Todavía no hay gastos registrados.</div>';
    return;
  }

  const currentMonth = todayISO().slice(0, 7);

  container.innerHTML = state.months
    .map((entry) => {
      const isCurrent = entry.month === currentMonth;
      return `
      <div class="history-item ${isCurrent ? 'current' : ''}">
        <div class="history-info">
          <span class="history-month">
            ${monthLabel(entry.month)}${isCurrent ? '<span class="badge">Este mes</span>' : ''}
          </span>
          <span class="history-count">${entry.count} gasto${entry.count === 1 ? '' : 's'}</span>
        </div>
        <span class="history-total">${formatMoney(entry.total)}</span>
      </div>`;
    })
    .join('');
}

async function reload(): Promise<void> {
  await Promise.all([loadExpenses(), refreshSummary(), loadHistory()]);
  renderExpenses();
  renderHistory();
}

function showError(message: string): void {
  const el = $('#form-error');
  el.textContent = message;
  el.hidden = false;
}

function clearError(): void {
  const el = $('#form-error');
  el.textContent = '';
  el.hidden = true;
}

function initEvents(): void {
  const form = $('#expense-form') as HTMLFormElement;
  const dateInput = form.querySelector<HTMLInputElement>('input[name="date"]')!;
  dateInput.value = todayISO();

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();
    const data = new FormData(form);
    const amount = Number(data.get('amount'));
    const description = String(data.get('description') ?? '').trim();
    const date = String(data.get('date') ?? todayISO());

    if (!Number.isFinite(amount) || amount <= 0) {
      showError('Ingresa un monto válido mayor a 0.');
      return;
    }

    try {
      await addExpense({ amount, description, date });
      form.reset();
      dateInput.value = todayISO();
      form.querySelector<HTMLInputElement>('input[name="amount"]')?.focus();
      await reload();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo agregar el gasto.');
    }
  });

  const tabs = $('#view-tabs');
  tabs.addEventListener('click', async (event) => {
    const target = event.target as HTMLElement;
    const view = target.dataset.view as View | undefined;
    if (!view || view === state.view) return;
    state.view = view;
    tabs.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
    target.classList.add('active');
    await reload();
  });

  const list = $('#expense-list');
  list.addEventListener('click', async (event) => {
    const target = event.target as HTMLElement;
    const id = Number(target.dataset.delete);
    if (!id) return;
    try {
      await deleteExpense(id);
      await reload();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo eliminar el gasto.');
    }
  });

  const dialog = $('#settings-dialog') as HTMLDialogElement;
  const settingsForm = $('#settings-form') as HTMLFormElement;
  const noLimitInput = settingsForm.querySelector<HTMLInputElement>('input[name="noLimit"]')!;
  const amountInput = settingsForm.querySelector<HTMLInputElement>('input[name="limitAmount"]')!;

  noLimitInput.addEventListener('change', () => {
    amountInput.disabled = noLimitInput.checked;
  });

  $('#reset-btn').addEventListener('click', async () => {
    const confirmed = window.confirm(
      '¿Reiniciar el límite de gasto a cero? Los gastos y el historial NO se borrarán.'
    );
    if (!confirmed) return;

    try {
      await resetAll();
      await loadSettings();
      clearError();
      await reload();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo reiniciar el límite.');
    }
  });

  $('#settings-btn').addEventListener('click', () => {
    noLimitInput.checked = !state.settings.hasLimit;
    amountInput.value = String(state.settings.limitAmount);
    amountInput.disabled = noLimitInput.checked;
    (settingsForm.querySelector('select[name="period"]') as HTMLSelectElement).value =
      state.settings.period;
    dialog.showModal();
  });

  $('#cancel-settings').addEventListener('click', () => dialog.close());

  settingsForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = new FormData(settingsForm);
    const period = (data.get('period') as Period) ?? 'month';
    const noLimit = noLimitInput.checked;
    const limitAmount = noLimit ? 0 : Number(data.get('limitAmount'));

    if (!noLimit && (!Number.isFinite(limitAmount) || limitAmount < 0)) {
      return;
    }

    try {
      state.settings = await saveSettings({ limitAmount, period, hasLimit: !noLimit });
      dialog.close();
      await reload();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'No se pudo guardar el límite.');
    }
  });
}

async function init(): Promise<void> {
  try {
    await loadSettings();
  } catch {
    /* usa valores por defecto si falla */
  }
  initEvents();
  await reload();
}

void init();
