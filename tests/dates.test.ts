import { afterEach, describe, expect, it } from 'vitest';
import { addDays, daysInMonth, fromKey, isLeapYear, isValidKey, makeKey, toKey } from '../src/dates';

const originalTz = process.env.TZ;
afterEach(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});

describe('високосные годы', () => {
  it('знает правила 4, 100 и 400', () => {
    expect([2024, 2000, 2028].map(isLeapYear)).toEqual([true, true, true]);
    expect([2026, 2027, 1900, 2100].map(isLeapYear)).toEqual([false, false, false, false]);
  });

  it('даёт верное число дней', () => {
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2027, 2)).toBe(28);
    const total = (y: number) => Array.from({ length: 12 }, (_, i) => daysInMonth(y, i + 1)).reduce((a, b) => a + b);
    expect(total(2028)).toBe(366);
    expect(total(2027)).toBe(365);
  });
});

describe('локальная дата', () => {
  it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago', 'Europe/Moscow', 'UTC'])(
    'берёт местный день, а не UTC (%s)',
    (zone) => {
      process.env.TZ = zone;
      expect(toKey(new Date(2027, 0, 1, 0, 5))).toBe('2027-01-01');
      expect(toKey(new Date(2027, 11, 31, 23, 55))).toBe('2027-12-31');
    },
  );

  it('один и тот же момент — разные дни в разных поясах', () => {
    const moment = new Date('2027-01-01T00:30:00Z');
    process.env.TZ = 'America/New_York';
    expect(toKey(moment)).toBe('2026-12-31');
    process.env.TZ = 'Asia/Tokyo';
    expect(toKey(moment)).toBe('2027-01-01');
  });

  it.each(['Europe/Berlin', 'America/Santiago', 'America/Havana'])(
    'перебирает дни без пропусков через переводы часов (%s)',
    (zone) => {
      process.env.TZ = zone;
      let key = '2027-01-01';
      const seen = new Set<string>();
      while (key < '2028-01-01') {
        seen.add(key);
        expect(toKey(fromKey(key))).toBe(key);
        key = addDays(key, 1);
      }
      expect(seen.size).toBe(365);
    },
  );
});

describe('ключи дат', () => {
  it('складывает дни через границы месяцев и лет', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(makeKey(2027, 3, 4)).toBe('2027-03-04');
  });

  it('отклоняет несуществующие даты', () => {
    expect(isValidKey('2028-02-29')).toBe(true);
    for (const bad of ['2027-02-29', '2027-13-01', '2027-00-10', '2027-1-1', '2027-04-31', '', 20270101]) {
      expect(isValidKey(bad)).toBe(false);
    }
  });
});
