import { toKey } from '../dates';
import { h } from '../dom';
import type { Entry } from '../model';
import { moodColor, moodInk } from '../mood';
import { bestAndWorst, currentStreak, entriesOfYear, longestStreak, monthAverages, yearAverage } from '../stats';
import { formatAverage, formatDate, MONTHS, plural } from './format';
import { openSheet } from './sheet';

const days = (n: number): string => `${n} ${plural(n, 'день', 'дня', 'дней')}`;

export function openStats(entries: Entry[], year: number, openDay: (date: string) => void): void {
  const sheet = openSheet('Статистика');
  const today = toKey(new Date());
  const dates = new Set(entries.map((e) => e.date).filter((d) => d <= today));
  const filled = entriesOfYear(entries, year).length;
  const average = yearAverage(entries, year);
  const extremes = bestAndWorst(entries, year);

  const tile = (label: string, value: string) =>
    h('div', { class: 'tile' }, h('strong', {}, value), h('span', { class: 'muted' }, label));

  const dayCard = (label: string, entry: Entry) =>
    h(
      'button',
      {
        class: 'day-card',
        type: 'button',
        onclick: () => {
          sheet.close();
          openDay(entry.date);
        },
      },
      h('span', { class: 'badge', style: `--c:${moodColor(entry.mood)};--ink:${moodInk(entry.mood)}` }, String(entry.mood)),
      h(
        'span',
        { class: 'day-card-text' },
        h('strong', {}, `${label}: ${formatDate(entry.date)}`),
        h('span', { class: 'muted' }, entry.note || 'без заметки'),
      ),
    );

  sheet.body.append(
    h('h2', {}, `Статистика за ${year}`),
    h(
      'div',
      { class: 'tiles' },
      tile('среднее за год', average === null ? '—' : formatAverage(average)),
      tile('заполнено дней', String(filled)),
      tile('серия сейчас', days(currentStreak(dates, today))),
      tile('лучшая серия', days(longestStreak(dates))),
    ),
    ...(extremes
      ? [dayCard('Лучший', extremes.best), dayCard('Худший', extremes.worst)]
      : [h('p', { class: 'muted' }, 'За этот год пока нет записей.')]),
    h('h3', {}, 'Среднее по месяцам'),
    h(
      'ul',
      { class: 'bars' },
      ...monthAverages(entries, year).map((value, i) =>
        h(
          'li',
          {},
          h('span', {}, MONTHS[i]!),
          h(
            'span',
            { class: 'bar' },
            value === null ? null : h('i', { style: `width:${Math.max(value * 10, 3)}%;background:${moodColor(value)}` }),
          ),
          h('span', { class: 'value' }, value === null ? '—' : formatAverage(value)),
        ),
      ),
    ),
  );
}
