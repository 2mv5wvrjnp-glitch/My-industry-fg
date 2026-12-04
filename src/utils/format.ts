import { MONTHS_IT } from '../data/gameConfig';

export function formatEuro(value: number, compact = false): string {
  const abs = Math.abs(value);
  if (compact && abs >= 1_000_000) {
    const m = value / 1_000_000;
    return `${m.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} M€`;
  }
  return `${Math.round(value).toLocaleString('it-IT')} €`;
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toLocaleString('it-IT', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}%`;
}

export function formatGameDate(day: number, month: number, year: number): string {
  const monthName = MONTHS_IT[(month - 1) % 12] || 'Gennaio';
  return `${day} ${monthName} · Anno ${year}`;
}
