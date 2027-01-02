import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { buildObsidianZip, toMarkdown } from '../src/obsidian';

const updatedAt = '2027-01-01T20:00:00.000Z';

describe('экспорт для Obsidian', () => {
  it('кладёт mood и updatedAt в свойства, а заметку в текст', () => {
    expect(toMarkdown({ date: '2027-01-01', mood: 7, note: 'Гулял\r\nмного', updatedAt })).toBe(
      `---\nmood: 7\nupdatedAt: "${updatedAt}"\n---\n\nГулял\nмного\n`,
    );
    expect(toMarkdown({ date: '2027-01-01', mood: 0, note: '', updatedAt })).toBe(
      `---\nmood: 0\nupdatedAt: "${updatedAt}"\n---\n`,
    );
  });

  it('заметка с --- не ломает свойства', () => {
    const markdown = toMarkdown({ date: '2027-01-01', mood: 1, note: '---\nmood: 10', updatedAt });
    expect(markdown.split('\n').slice(0, 4)).toEqual(['---', 'mood: 1', `updatedAt: "${updatedAt}"`, '---']);
  });

  it('собирает ZIP с файлом на каждый день, включая годы вне диапазона ZIP', () => {
    const files = unzipSync(
      buildObsidianZip([
        { date: '2027-01-01', mood: 7, note: 'Привет 👋', updatedAt },
        { date: '1975-06-15', mood: 3, note: '', updatedAt },
      ]),
    );
    expect(Object.keys(files).sort()).toEqual(['1975-06-15.md', '2027-01-01.md']);
    expect(strFromU8(files['2027-01-01.md']!)).toContain('Привет 👋');
  });
});
