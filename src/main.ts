import { registerSW } from 'virtual:pwa-register';
import { daysInMonth, makeKey, splitKey, toKey } from './dates';
import { h } from './dom';
import type { Entry } from './model';
import { MOOD_COLORS, moodColor, moodInk } from './mood';
import { currentStreak, entriesOfYear, monthAverages } from './stats';
import { createIndexedDbStore } from './storage';
import './style.css';
import { initTheme } from './theme';
import { openData } from './ui/data-sheet';
import { openEditor, type EditorHost } from './ui/editor';
import { formatAverage, formatDate, MONTH_LETTERS, MONTHS, plural } from './ui/format';
import { openStats } from './ui/stats-sheet';
import { toast } from './ui/sheet';

const store = createIndexedDbStore();
let entries = new Map<string, Entry>();
let today = toKey(new Date());
let year = splitKey(today).year;

const list = (): Entry[] => [...entries.values()];

const yearLabel = h('h1', { 'aria-live': 'polite' });
const prevYear = h('button', { class: 'step', type: 'button', 'aria-label': 'Предыдущий год', onclick: () => showYear(year - 1) }, '‹');
const nextYear = h('button', { class: 'step', type: 'button', 'aria-label': 'Следующий год', onclick: () => showYear(year + 1) }, '›');
const streak = h('button', { class: 'streak', type: 'button', onclick: () => showStats() });
const logged = h('p', { class: 'logged' });
const grid = h('div', { class: 'grid' });
const card = h('div', { class: 'card' }, grid);
const legend = h(
  'div',
  { class: 'legend', 'aria-hidden': 'true' },
  h('span', {}, 'плохо'),
  ...MOOD_COLORS.map((color) => h('i', { style: `--c:${color}` })),
  h('span', {}, 'отлично'),
);
const cta = h('button', { class: 'cta', type: 'button', onclick: () => openToday() }, 'Как прошёл сегодня?');

const icon = (path: string): SVGElement => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  shape.setAttribute('d', path);
  svg.append(shape);
  return svg;
};

const statsButton = h('button', { class: 'icon', type: 'button', 'aria-label': 'Статистика', onclick: () => showStats() });
statsButton.append(icon('M5 20v-7M12 20V4M19 20v-11'));
const dataButton = h(
  'button',
  {
    class: 'icon',
    type: 'button',
    'aria-label': 'Данные и настройки',
    onclick: () => openData({ store, entries: list, reload }),
  },
);
dataButton.append(icon('M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4'));

const app = document.querySelector<HTMLElement>('#app')!;
// Пока записи не прочитаны, ничего нажать нельзя: иначе можно затереть день вслепую.
app.inert = true;
app.append(
  h(
    'header',
    {},
    h('div', { class: 'years' }, prevYear, h('div', { class: 'title' }, yearLabel, logged), nextYear),
    h('div', { class: 'tools' }, streak, statsButton, dataButton),
  ),
  h('main', {}, card, legend),
  h('footer', {}, cta),
);

// Позиция задаётся переменными --m и --d, а CSS решает, где строки и столбцы.
const place = (m: number, d: number): string => `--m:${m};--d:${d}`;

function renderGrid(popDate?: string): void {
  const nodes: HTMLElement[] = [];
  MONTH_LETTERS.forEach((name, m) => nodes.push(h('span', { class: 'label month', style: place(m, 0) }, name)));
  for (const d of [1, 5, 10, 15, 20, 25, 30]) {
    nodes.push(h('span', { class: 'label day', style: place(-1, d) }, String(d)));
  }
  for (let m = 0; m < 12; m++) {
    for (let d = 1; d <= daysInMonth(year, m + 1); d++) {
      const date = makeKey(year, m + 1, d);
      const entry = entries.get(date);
      const classes = ['cell', entry ? 'filled' : '', date === today ? 'today' : '', date > today ? 'future' : ''];
      if (date === popDate) classes.push('pop');
      nodes.push(
        h('button', {
          class: classes.filter(Boolean).join(' '),
          type: 'button',
          style: place(m, d) + (entry ? `;--c:${moodColor(entry.mood)}` : ''),
          disabled: date > today,
          'data-date': date,
          'aria-label': `${formatDate(date)}: ${entry ? `оценка ${entry.mood}` : 'нет записи'}${date === today ? ', сегодня' : ''}`,
        }),
      );
    }
  }
  monthAverages(list(), year).forEach((value, m) => {
    nodes.push(
      h(
        'span',
        {
          class: value === null ? 'label avg' : 'avg filled',
          style: place(m, 32) + (value === null ? '' : `;--c:${moodColor(value)};--ink:${moodInk(Math.round(value))}`),
          'aria-label': `${MONTHS[m]}: ${value === null ? 'нет записей' : `среднее ${formatAverage(value)}`}`,
        },
        value === null ? '·' : formatAverage(value),
      ),
    );
  });
  grid.replaceChildren(...nodes);
}

grid.addEventListener('click', (event) => {
  const date = (event.target as HTMLElement).closest<HTMLElement>('.cell')?.dataset.date;
  if (date) openDay(date);
});

function yearBounds(): [number, number] {
  const now = splitKey(today).year;
  const years = list().map((e) => splitKey(e.date).year);
  return [Math.min(now - 10, ...years), Math.max(now, ...years)];
}

function render(popDate?: string): void {
  const [min, max] = yearBounds();
  yearLabel.textContent = String(year);
  const filled = entriesOfYear(list(), year).length;
  logged.textContent = `${filled} ${plural(filled, 'день', 'дня', 'дней')} отмечено`;
  prevYear.disabled = year <= min;
  nextYear.disabled = year >= max;
  const count = currentStreak(new Set([...entries.keys()].filter((d) => d <= today)), today);
  streak.textContent = `🔥 ${count}`;
  streak.setAttribute('aria-label', `Серия: ${count} ${plural(count, 'день', 'дня', 'дней')} подряд`);
  renderGrid(popDate);
  if (popDate) showFlag(popDate);
}

/** Плашка с датой возле только что сохранённого дня. */
function showFlag(date: string): void {
  card.querySelector('.flag')?.remove();
  const cell = grid.querySelector<HTMLElement>(`[data-date="${date}"]`);
  if (!cell) return;
  const box = cell.getBoundingClientRect();
  const around = card.getBoundingClientRect();
  const leftSide = box.left - around.left > around.width / 2;
  const flag = h('span', { class: leftSide ? 'flag left' : 'flag', 'aria-hidden': 'true' }, formatDate(date));
  flag.style.top = `${box.top - around.top + box.height / 2}px`;
  flag.style.left = `${(leftSide ? box.left - 6 : box.right + 6) - around.left}px`;
  card.append(flag);
  setTimeout(() => flag.remove(), 2200);
}

function showYear(value: number): void {
  const direction = value > year ? 'from-right' : 'from-left';
  year = value;
  render();
  grid.classList.remove('from-left', 'from-right');
  void grid.offsetWidth; // перезапуск анимации
  grid.classList.add(direction);
}

const editorHost: EditorHost = {
  today: () => today,
  find: (date) => entries.get(date),
  save: async (entry) => {
    await store.put(entry);
    entries.set(entry.date, entry);
    year = splitKey(entry.date).year;
    render(entry.date);
    // Просим браузер не очищать хранилище при нехватке места.
    void navigator.storage?.persist?.();
  },
  remove: async (date) => {
    await store.remove(date);
    entries.delete(date);
    render();
  },
};

const openDay = (date: string): void => openEditor(editorHost, date);
const showStats = (): void => openStats(list(), year, openDay);

function openToday(): void {
  refreshToday();
  if (year !== splitKey(today).year) showYear(splitKey(today).year);
  openDay(today);
}

let introduced = false;

async function reload(): Promise<void> {
  entries = new Map((await store.getAll()).map((e) => [e.date, e]));
  render();
  if (!introduced) {
    introduced = true;
    // Один раз при запуске клетки проявляются волной.
    grid.classList.add('intro');
    setTimeout(() => grid.classList.remove('intro'), 1100);
  }
}

/** Приложение может оставаться открытым через полночь. */
function refreshToday(): void {
  const now = toKey(new Date());
  if (now === today) return;
  if (year === splitKey(today).year) year = splitKey(now).year;
  today = now;
  render();
}
setInterval(refreshToday, 60_000);

// На iOS клавиатура перекрывает низ окна: поднимаем панели на её высоту.
const viewport = window.visualViewport;
const trackKeyboard = (): void => {
  if (!viewport) return;
  const hidden = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
  document.documentElement.style.setProperty('--keyboard', `${hidden}px`);
};
viewport?.addEventListener('resize', trackKeyboard);
viewport?.addEventListener('scroll', trackKeyboard);

let registration: ServiceWorkerRegistration | undefined;
const updateApp = registerSW({
  onNeedRefresh: () => toast('Доступна новая версия', { label: 'Обновить', run: () => void updateApp(true) }),
  onOfflineReady: () => toast('Готово: приложение работает без интернета'),
  onRegisteredSW: (_url, value) => (registration = value),
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  refreshToday();
  // Записи могли измениться в другой вкладке.
  void reload().catch(() => {});
  void registration?.update().catch(() => {});
});

initTheme();
render();
reload().then(
  () => (app.inert = false),
  () => toast('Не удалось открыть хранилище. Выйдите из частного доступа.', { label: 'Повторить', run: () => location.reload() }),
);
