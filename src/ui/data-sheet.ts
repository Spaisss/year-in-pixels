import { entriesToWrite, parseBackup, planImport, serializeBackup, type ImportPlan } from '../backup';
import { toKey } from '../dates';
import { h } from '../dom';
import type { Entry } from '../model';
import { buildObsidianZip } from '../obsidian';
import { shareOrDownload } from '../share';
import type { EntryStore } from '../storage';
import { applyTheme, currentTheme, type Theme } from '../theme';
import { formatDate, plural } from './format';
import { openSheet, toast } from './sheet';

const records = (n: number): string => `${n} ${plural(n, 'запись', 'записи', 'записей')}`;

export interface DataHost {
  store: EntryStore;
  entries(): Entry[];
  reload(): Promise<void>;
}

async function send(file: File): Promise<void> {
  if ((await shareOrDownload(file)) === 'downloaded') toast(`Файл ${file.name} скачан`);
}

export function openData(host: DataHost): void {
  const sheet = openSheet('Данные и настройки');

  const exportJson = (): void => {
    const name = `year-in-pixels-${toKey(new Date())}.json`;
    void send(new File([serializeBackup(host.entries())], name, { type: 'application/json' }));
  };
  const exportObsidian = (): void => {
    if (!host.entries().length) return toast('Пока нечего экспортировать');
    const name = `year-in-pixels-obsidian-${toKey(new Date())}.zip`;
    void send(new File([buildObsidianZip(host.entries())], name, { type: 'application/zip' }));
  };

  const input = h('input', {
    type: 'file',
    accept: '.json,application/json',
    hidden: true,
    onchange: () => {
      const file = input.files?.[0];
      input.value = '';
      if (file) void startImport(host, file);
    },
  });

  const themes: [Theme, string][] = [['auto', 'Авто'], ['light', 'Светлая'], ['dark', 'Тёмная']];
  const themeButtons = themes.map(([value, label]) =>
    h(
      'button',
      {
        type: 'button',
        'aria-pressed': String(currentTheme() === value),
        onclick: () => {
          applyTheme(value);
          themeButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(themes[i]![0] === value)));
        },
      },
      label,
    ),
  );

  sheet.body.append(
    h('h2', {}, 'Данные и настройки'),
    h('h3', {}, 'Резервная копия'),
    h('p', { class: 'muted' }, 'Записи хранятся только на этом устройстве. Время от времени сохраняйте копию в «Файлы».'),
    h('button', { class: 'btn', type: 'button', onclick: exportJson }, 'Сохранить копию (JSON)'),
    h('button', { class: 'btn', type: 'button', onclick: () => input.click() }, 'Восстановить из копии'),
    input,
    h('h3', {}, 'Obsidian'),
    h('p', { class: 'muted' }, 'ZIP-архив с файлом YYYY-MM-DD.md на каждый день.'),
    h('button', { class: 'btn', type: 'button', onclick: exportObsidian }, 'Экспорт для Obsidian (ZIP)'),
    h('h3', {}, 'Тема'),
    h('div', { class: 'segmented' }, ...themeButtons),
  );
}

async function startImport(host: DataHost, file: File): Promise<void> {
  let parsed: ReturnType<typeof parseBackup>;
  let plan: ImportPlan;
  try {
    parsed = parseBackup(await file.text());
    plan = planImport(await host.store.getAll(), parsed.entries);
  } catch (error) {
    return toast(error instanceof Error ? error.message : 'Не удалось прочитать файл');
  }

  const sheet = openSheet('Импорт');
  const apply = (overwrite: boolean) => async () => {
    try {
      // Пересчитываем на свежих данных: они могли измениться в другой вкладке.
      const fresh = planImport(await host.store.getAll(), parsed.entries);
      const write = entriesToWrite(fresh, overwrite);
      await host.store.putMany(write);
      await host.reload();
      sheet.close();
      toast(`Импортировано: ${records(write.length)}`);
    } catch {
      toast('Импорт не удался, данные не изменены');
    }
  };

  const conflictDates = plan.conflicts.map((e) => e.date).sort();
  const safe = plan.added.length + plan.updated.length;

  sheet.body.append(
    h('h2', {}, 'Импорт копии'),
    h(
      'ul',
      { class: 'summary' },
      h('li', {}, `Новых дней: ${plan.added.length}`),
      h('li', {}, `Обновятся (в файле новее): ${plan.updated.length}`),
      h('li', {}, `Совпадают: ${plan.unchanged}`),
      h('li', {}, `На устройстве новее, чем в файле: ${plan.conflicts.length}`),
      parsed.invalid ? h('li', {}, `Пропущено повреждённых: ${parsed.invalid}`) : null,
    ),
    conflictDates.length
      ? h(
          'p',
          { class: 'muted' },
          `Более новые записи останутся как есть: ${conflictDates.slice(0, 5).map(formatDate).join(', ')}${conflictDates.length > 5 ? ' и другие' : ''}.`,
        )
      : h('p', { class: 'muted' }, 'Более новые записи на устройстве не пострадают.'),
    h(
      'button',
      { class: 'btn primary', type: 'button', disabled: !safe, onclick: apply(false) },
      safe ? `Импортировать ${records(safe)}` : 'Добавлять нечего',
    ),
    conflictDates.length
      ? h(
          'button',
          { class: 'btn link-danger', type: 'button', onclick: apply(true) },
          `Заменить и более новые (${conflictDates.length}) версиями из файла`,
        )
      : h('span', {}),
    h('button', { class: 'btn', type: 'button', onclick: () => sheet.close() }, 'Отмена'),
  );
}
