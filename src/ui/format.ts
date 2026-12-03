import type { PieceSummary } from '../data/types';

export function fireDates(p: PieceSummary): string {
  if (!p.firstFiringDate) return 'not fired';
  if (!p.lastFiringDate || p.lastFiringDate === p.firstFiringDate) return p.firstFiringDate;
  return `${p.firstFiringDate} – ${p.lastFiringDate}`;
}
