import { addDays, splitKey } from './dates';
import type { Entry } from './model';

const average = (values: number[]): number | null =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

export function entriesOfYear(entries: Entry[], year: number): Entry[] {
  return entries.filter((e) => splitKey(e.date).year === year);
}

export function monthAverages(entries: Entry[], year: number): (number | null)[] {
  const inYear = entriesOfYear(entries, year);
  return Array.from({ length: 12 }, (_, i) =>
    average(inYear.filter((e) => splitKey(e.date).month === i + 1).map((e) => e.mood)),
  );
}

export function yearAverage(entries: Entry[], year: number): number | null {
  return average(entriesOfYear(entries, year).map((e) => e.mood));
}

/** При равных оценках берётся более поздний день. */
export function bestAndWorst(entries: Entry[], year: number): { best: Entry; worst: Entry } | null {
  const sorted = entriesOfYear(entries, year).sort((a, b) => a.date.localeCompare(b.date));
  if (!sorted.length) return null;
  let best = sorted[0]!;
  let worst = sorted[0]!;
  for (const entry of sorted) {
    if (entry.mood >= best.mood) best = entry;
    if (entry.mood <= worst.mood) worst = entry;
  }
  return { best, worst };
}

/** Дни подряд до сегодня. Пока сегодня не заполнен, серия считается по вчера. */
export function currentStreak(dates: Set<string>, today: string): number {
  let day = dates.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (dates.has(day)) {
    count += 1;
    day = addDays(day, -1);
  }
  return count;
}

export function longestStreak(dates: Set<string>): number {
  let longest = 0;
  for (const start of dates) {
    if (dates.has(addDays(start, -1))) continue;
    let length = 1;
    while (dates.has(addDays(start, length))) length += 1;
    longest = Math.max(longest, length);
  }
  return longest;
}
