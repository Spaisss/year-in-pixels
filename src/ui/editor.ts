import { addDays, splitKey } from '../dates';
import { h } from '../dom';
import type { Entry } from '../model';
import { moodColor, moodInk } from '../mood';
import { formatDate, formatWeekday } from './format';
import { confirmDialog, openSheet, toast } from './sheet';

export interface EditorHost {
  today(): string;
  find(date: string): Entry | undefined;
  save(entry: Entry): Promise<void>;
  remove(date: string): Promise<void>;
}

export function openEditor(host: EditorHost, initial: string): void {
  let date = initial;
  let mood: number | null = null;
  let original: Entry | undefined;
  let busy = false;

  const title = h('h2', { class: 'pill' });
  const weekday = h('p', { class: 'muted weekday' });
  const question = h('p', { class: 'question', 'aria-live': 'polite' });
  const prev = h('button', { class: 'step', type: 'button', 'aria-label': 'Предыдущий день', onclick: () => void go(-1) }, '‹');
  const next = h('button', { class: 'step', type: 'button', 'aria-label': 'Следующий день', onclick: () => void go(1) }, '›');
  const moods = Array.from({ length: 11 }, (_, value) =>
    h(
      'button',
      {
        class: 'mood',
        type: 'button',
        style: `--c:${moodColor(value)};--ink:${moodInk(value)}`,
        'aria-label': `Оценка ${value} из 10`,
        onclick: () => {
          mood = value;
          update();
        },
      },
      String(value),
    ),
  );
  const note = h('textarea', {
    rows: 3,
    maxlength: 2000,
    placeholder: 'Короткая заметка (необязательно)',
    'aria-label': 'Заметка',
    oninput: () => update(),
  });
  const save = h('button', { class: 'btn primary', type: 'button', onclick: () => void submit() }, 'Сохранить');
  const remove = h('button', { class: 'btn link-danger', type: 'button', onclick: () => void erase() }, 'Удалить запись');

  const dirty = (): boolean => mood !== (original?.mood ?? null) || note.value !== (original?.note ?? '');
  const mayDiscard = async (): Promise<boolean> =>
    !dirty() || confirmDialog('Не сохранять изменения?', 'Оценка и заметка за этот день не сохранятся.', 'Не сохранять');

  const sheet = openSheet('Запись дня', { canClose: mayDiscard });

  function update(): void {
    moods.forEach((button, value) => button.setAttribute('aria-pressed', String(value === mood)));
    question.textContent = mood === null ? 'Как прошёл день?' : `Оценка: ${mood} из 10`;
    save.disabled = mood === null || busy;
  }

  function load(): void {
    original = host.find(date);
    mood = original?.mood ?? null;
    note.value = original?.note ?? '';
    const { year } = splitKey(date);
    title.textContent = date === host.today() ? 'Сегодня' : `${formatDate(date)} ${year}`;
    weekday.textContent = date === host.today() ? `${formatWeekday(date)}, ${formatDate(date)}` : formatWeekday(date);
    next.disabled = date >= host.today();
    remove.hidden = !original;
    update();
  }

  async function go(delta: number): Promise<void> {
    if (!(await mayDiscard())) return;
    date = addDays(date, delta);
    load();
  }

  async function submit(): Promise<void> {
    if (mood === null || busy || date > host.today()) return;
    if (!dirty()) return sheet.close();
    busy = true;
    update();
    try {
      await host.save({ date, mood, note: note.value.trim(), updatedAt: new Date().toISOString() });
      sheet.close();
    } catch {
      toast('Не удалось сохранить. Попробуйте ещё раз.');
    } finally {
      busy = false;
      update();
    }
  }

  async function erase(): Promise<void> {
    const ok = await confirmDialog(
      'Удалить запись?',
      `Оценка и заметка за ${formatDate(date)} будут удалены без возможности восстановления.`,
      'Удалить',
    );
    if (!ok) return;
    try {
      await host.remove(date);
      sheet.close();
    } catch {
      toast('Не удалось удалить. Попробуйте ещё раз.');
    }
  }

  sheet.body.append(
    h('div', { class: 'day-head' }, prev, h('div', {}, title, weekday), next),
    question,
    h('div', { class: 'moods', role: 'group', 'aria-label': 'Оценка дня' }, ...moods),
    h('div', { class: 'scale muted' }, h('span', {}, 'плохо'), h('span', {}, 'отлично')),
    note,
    save,
    remove,
  );
  load();
}
