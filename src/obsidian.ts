import { strToU8, zipSync, type Zippable } from 'fflate';
import { fromKey } from './dates';
import type { Entry } from './model';

export function toMarkdown(entry: Entry): string {
  const note = entry.note.replace(/\r\n?/g, '\n');
  return `---\nmood: ${entry.mood}\nupdatedAt: ${JSON.stringify(entry.updatedAt)}\n---\n${note ? `\n${note}\n` : ''}`;
}

export function buildObsidianZip(entries: Entry[]): Uint8Array<ArrayBuffer> {
  const files: Zippable = {};
  for (const entry of entries) {
    // Дата файла в архиве — день записи (формат ZIP знает только 1980–2099).
    const day = fromKey(entry.date);
    const year = day.getFullYear();
    const options = year >= 1980 && year <= 2099 ? { mtime: day } : {};
    files[`${entry.date}.md`] = [strToU8(toMarkdown(entry)), options];
  }
  return zipSync(files) as Uint8Array<ArrayBuffer>;
}
