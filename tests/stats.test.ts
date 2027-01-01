import { describe, expect, it } from 'vitest';
import type { Entry } from '../src/model';
import { bestAndWorst, currentStreak, longestStreak, monthAverages } from '../src/stats';

const entry = (date: string, mood: number): Entry => ({ date, mood, note: '', updatedAt: '2027-01-01T00:00:00Z' });

describe('статистика', () => {
  const entries = [entry('2027-01-01', 4), entry('2027-01-02', 8), entry('2027-03-01', 8), entry('2026-01-01', 0)];

  it('считает среднее по месяцам только за выбранный год', () => {
    const averages = monthAverages(entries, 2027);
    expect(averages.slice(0, 3)).toEqual([6, null, 8]);
  });

  it('находит лучший и худший день, при равенстве берёт поздний', () => {
    const result = bestAndWorst(entries, 2027)!;
    expect([result.best.date, result.worst.date]).toEqual(['2027-03-01', '2027-01-01']);
    expect(bestAndWorst(entries, 2030)).toBeNull();
  });

  it('считает серию через границу года и не обрывает до конца дня', () => {
    const dates = new Set(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(currentStreak(dates, '2027-01-01')).toBe(3);
    expect(currentStreak(dates, '2027-01-02')).toBe(3);
    expect(currentStreak(dates, '2027-01-03')).toBe(0);
    expect(longestStreak(new Set([...dates, '2027-02-01']))).toBe(3);
  });
});
