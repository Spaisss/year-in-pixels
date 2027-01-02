import { isValidKey } from './dates';
import type { Entry } from './model';

const APP_ID = 'year-in-pixels';

export function serializeBackup(entries: Entry[], now = new Date()): string {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  return JSON.stringify({ app: APP_ID, version: 1, exportedAt: now.toISOString(), entries: sorted }, null, 2);
}

function isEntry(value: unknown): value is Entry {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    isValidKey(e.date) &&
    Number.isInteger(e.mood) &&
    (e.mood as number) >= 0 &&
    (e.mood as number) <= 10 &&
    typeof e.note === 'string' &&
    typeof e.updatedAt === 'string' &&
    !Number.isNaN(Date.parse(e.updatedAt))
  );
}

const newer = (a: Entry, b: Entry): boolean => Date.parse(a.updatedAt) > Date.parse(b.updatedAt);

/** Бросает Error с понятным пользователю текстом, если это не наша копия. */
export function parseBackup(text: string): { entries: Entry[]; invalid: number } {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('Файл повреждён или это не JSON.');
  }
  const file = data as { app?: unknown; version?: unknown; entries?: unknown } | null;
  if (!file || file.app !== APP_ID || !Array.isArray(file.entries)) {
    throw new Error('Это не резервная копия «Года в пикселях».');
  }
  if (file.version !== 1) {
    throw new Error('Копия сделана более новой версией приложения. Обновите приложение.');
  }

  const byDate = new Map<string, Entry>();
  let invalid = 0;
  for (const item of file.entries) {
    if (!isEntry(item)) {
      invalid += 1;
      continue;
    }
    const entry: Entry = { date: item.date, mood: item.mood, note: item.note, updatedAt: item.updatedAt };
    const seen = byDate.get(entry.date);
    if (!seen || newer(entry, seen)) byDate.set(entry.date, entry);
  }
  return { entries: [...byDate.values()], invalid };
}

export interface ImportPlan {
  /** Дней, которых ещё нет в дневнике. */
  added: Entry[];
  /** В файле версия новее, чем на устройстве. */
  updated: Entry[];
  /** На устройстве версия новее (или того же времени, но другая). Без явного согласия не заменяется. */
  conflicts: Entry[];
  unchanged: number;
}

export function planImport(existing: Entry[], incoming: Entry[]): ImportPlan {
  const local = new Map(existing.map((e) => [e.date, e]));
  const plan: ImportPlan = { added: [], updated: [], conflicts: [], unchanged: 0 };
  for (const entry of incoming) {
    const current = local.get(entry.date);
    if (!current) plan.added.push(entry);
    else if (current.mood === entry.mood && current.note === entry.note) plan.unchanged += 1;
    else if (newer(entry, current)) plan.updated.push(entry);
    else plan.conflicts.push(entry);
  }
  return plan;
}

export function entriesToWrite(plan: ImportPlan, overwriteNewer = false): Entry[] {
  return [...plan.added, ...plan.updated, ...(overwriteNewer ? plan.conflicts : [])];
}
