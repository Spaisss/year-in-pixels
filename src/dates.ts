// Все даты дневника — локальные календарные даты в виде строки YYYY-MM-DD.
// toISOString() здесь не используется: он переводит в UTC и может сдвинуть день.

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** month: 1–12 */
export function makeKey(year: number, month: number, day: number): string {
  return `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
}

export function toKey(date: Date): string {
  return makeKey(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** month: 1–12 */
export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

export function splitKey(key: string): { year: number; month: number; day: number } {
  return {
    year: Number(key.slice(0, 4)),
    month: Number(key.slice(5, 7)),
    day: Number(key.slice(8, 10)),
  };
}

export function isValidKey(key: unknown): key is string {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return false;
  const { year, month, day } = splitKey(key);
  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

/** Полдень местного времени, чтобы переход на летнее время не менял день. */
export function fromKey(key: string): Date {
  const { year, month, day } = splitKey(key);
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(year, month - 1, day);
  return date;
}

export function addDays(key: string, delta: number): string {
  const date = fromKey(key);
  date.setDate(date.getDate() + delta);
  return toKey(date);
}
