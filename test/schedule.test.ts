/** @jest-environment node */
import { parseSegmentInput, formatSegment, formatHold, isBlankSegmentInput } from '../src/data/schedule';
import type { Segment } from '../src/data/types';

describe('parseSegmentInput', () => {
  it('parses numeric rate, target, hold', () => {
    expect(parseSegmentInput({ rate: '300', target: '1225', hold: '0:30' })).toEqual({
      ok: true,
      segment: { rate: 300, target: 1225, holdMinutes: 30 },
    });
  });

  it('accepts AFAP case-insensitively', () => {
    for (const rate of ['afap', ' AFAP ']) {
      const r = parseSegmentInput({ rate, target: '1000', hold: '0' });
      expect(r.ok && r.segment.rate).toBe('AFAP');
    }
  });

  it('hold accepts bare minutes and h:mm', () => {
    const hold = (h: string) => {
      const r = parseSegmentInput({ rate: '100', target: '500', hold: h });
      return r.ok ? r.segment.holdMinutes : r;
    };
    expect(hold('10')).toBe(10);
    expect(hold('1:05')).toBe(65);
    expect(hold('')).toBe(0);
  });

  it('rejects bad input with per-field errors', () => {
    const errs = (i: Partial<{ rate: string; target: string; hold: string }>) => {
      const r = parseSegmentInput({ rate: '100', target: '500', hold: '0', ...i });
      return r.ok ? {} : r.errors;
    };
    for (const rate of ['', 'abc', '-5', '0']) expect(errs({ rate }).rate).toBeDefined();
    for (const target of ['', 'x']) expect(errs({ target }).target).toBeDefined();
    for (const hold of ['1:75', '-1', 'a']) expect(errs({ hold }).hold).toBeDefined();
  });

  it('reports multiple field errors at once', () => {
    const r = parseSegmentInput({ rate: '', target: '', hold: 'a' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['hold', 'rate', 'target']);
  });
});

describe('formatSegment', () => {
  it('round-trips', () => {
    const cases: Segment[] = [
      { rate: 'AFAP', target: 1465, holdMinutes: 10 },
      { rate: 300, target: 1225, holdMinutes: 0 },
      { rate: 82.5, target: 0, holdMinutes: 605 },
    ];
    for (const s of cases) {
      expect(parseSegmentInput(formatSegment(s))).toEqual({ ok: true, segment: s });
    }
  });
});

describe('formatHold', () => {
  it('formats minutes as h:mm', () => {
    expect(formatHold(0)).toBe('0:00');
    expect(formatHold(90)).toBe('1:30');
    expect(formatHold(605)).toBe('10:05');
  });
});

describe('isBlankSegmentInput', () => {
  it('is true only when rate, target and hold are all blank', () => {
    expect(isBlankSegmentInput({ rate: '', target: ' ', hold: '' })).toBe(true);
    expect(isBlankSegmentInput({ rate: '', target: '', hold: '0' })).toBe(false);
    expect(isBlankSegmentInput({ rate: '300', target: '', hold: '' })).toBe(false);
  });
});
