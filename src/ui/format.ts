import { fromKey } from '../dates';

export const MONTH_LETTERS = ['Я', 'Ф', 'М', 'А', 'М', 'И', 'И', 'А', 'С', 'О', 'Н', 'Д'];
export const MONTHS = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];

export const formatDate = (key: string): string =>
  fromKey(key).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });

export const formatWeekday = (key: string): string =>
  fromKey(key).toLocaleDateString('ru-RU', { weekday: 'long' });

export const formatAverage = (value: number): string => value.toFixed(1).replace('.', ',');

export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
