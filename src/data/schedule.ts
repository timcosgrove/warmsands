import type { Segment } from './types';

export interface SegmentInput { rate: string; target: string; hold: string }
export type ParseResult =
  | { ok: true; segment: Segment }
  | { ok: false; errors: Partial<Record<keyof SegmentInput, string>> };

const NUMBER = /^-?\d+(\.\d+)?$/;

export function parseSegmentInput(input: SegmentInput): ParseResult {
  const errors: Partial<Record<keyof SegmentInput, string>> = {};

  let rate: Segment['rate'] = 0;
  const rateText = input.rate.trim();
  if (rateText === '') errors.rate = 'Enter a rate or AFAP';
  else if (rateText.toLowerCase() === 'afap') rate = 'AFAP';
  else if (NUMBER.test(rateText) && Number(rateText) > 0) rate = Number(rateText);
  else errors.rate = 'Rate must be a positive number or AFAP';

  let target = 0;
  const targetText = input.target.trim();
  if (targetText === '') errors.target = 'Enter a target temperature';
  else if (NUMBER.test(targetText)) target = Number(targetText);
  else errors.target = 'Target must be a number';

  let holdMinutes = 0;
  const holdText = input.hold.trim();
  if (holdText !== '') {
    const m = /^(\d+):(\d{2})$/.exec(holdText);
    if (m) {
      if (Number(m[2]) > 59) errors.hold = 'Minutes must be 0-59';
      else holdMinutes = Number(m[1]) * 60 + Number(m[2]);
    } else if (/^\d+$/.test(holdText)) holdMinutes = Number(holdText);
    else errors.hold = 'Hold must be minutes or h:mm';
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, segment: { rate, target, holdMinutes } };
}

/** True when the user never typed anything in the row; such rows are ignored and dropped on save. */
export function isBlankSegmentInput(input: SegmentInput): boolean {
  return input.rate.trim() === '' && input.target.trim() === '' && input.hold.trim() === '';
}

export function formatHold(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

export function formatSegment(s: Segment): SegmentInput {
  return { rate: String(s.rate), target: String(s.target), hold: formatHold(s.holdMinutes) };
}
