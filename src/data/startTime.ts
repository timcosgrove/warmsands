export type StartTimeResult = { ok: true; value: string | null } | { ok: false; error: string };

const HH_MM = /^(\d{1,2}):(\d{2})$/;
const NORMALIZED = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Parses the start time field: blank is null; H:MM or HH:MM (24-hour) is normalized to HH:MM. */
export function parseStartTime(input: string): StartTimeResult {
  const text = input.trim();
  if (text === '') return { ok: true, value: null };
  const m = HH_MM.exec(text);
  if (m && Number(m[1]) <= 23 && Number(m[2]) <= 59) {
    return { ok: true, value: `${m[1].padStart(2, '0')}:${m[2]}` };
  }
  return { ok: false, error: 'Enter a time like 09:15 (24-hour)' };
}

/** True for a stored/exported start time: exactly HH:MM, 24-hour. */
export function isStoredStartTime(v: unknown): v is string {
  return typeof v === 'string' && NORMALIZED.test(v);
}

export function nowHHMM(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(now.getHours())}:${p(now.getMinutes())}`;
}
