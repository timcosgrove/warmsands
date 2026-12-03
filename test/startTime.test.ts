/** @jest-environment node */
import { parseStartTime } from '../src/data/startTime';

describe('parseStartTime', () => {
  test('normalizes and accepts valid times', () => {
    expect(parseStartTime('9:05')).toEqual({ ok: true, value: '09:05' });
    expect(parseStartTime('09:05')).toEqual({ ok: true, value: '09:05' });
    expect(parseStartTime('23:59')).toEqual({ ok: true, value: '23:59' });
    expect(parseStartTime('0:00')).toEqual({ ok: true, value: '00:00' });
    expect(parseStartTime(' 7:30 ')).toEqual({ ok: true, value: '07:30' });
  });
  test('blank is null', () => {
    expect(parseStartTime('')).toEqual({ ok: true, value: null });
    expect(parseStartTime('   ')).toEqual({ ok: true, value: null });
  });
  test.each(['24:00', '25:00', '12:60', '9:5', 'abc', '1200', '12:00:00', '-1:00'])('rejects %s', (s) => {
    const r = parseStartTime(s);
    expect(r.ok).toBe(false);
  });
});
