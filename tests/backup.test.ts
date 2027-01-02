import { describe, expect, it } from 'vitest';
import { entriesToWrite, parseBackup, planImport, serializeBackup } from '../src/backup';
import type { Entry } from '../src/model';

const entry = (date: string, mood: number, updatedAt = '2027-01-10T10:00:00.000Z', note = ''): Entry => ({
  date, mood, note, updatedAt,
});
const file = (entries: unknown[], extra = {}) => JSON.stringify({ app: 'year-in-pixels', version: 1, entries, ...extra });

describe('резервная копия', () => {
  it('переживает экспорт и импорт без потерь', () => {
    const entries = [entry('2027-01-02', 10, undefined, 'Строка 1\n"кавычки" 🎉'), entry('2026-12-31', 0)];
    const parsed = parseBackup(serializeBackup(entries));
    expect(parsed.invalid).toBe(0);
    expect(parsed.entries).toEqual([entries[1], entries[0]]);
  });

  it('отвергает чужие, битые и будущие форматы', () => {
    expect(() => parseBackup('не json')).toThrow(/повреждён/);
    expect(() => parseBackup('null')).toThrow(/не резервная копия/);
    expect(() => parseBackup('{"entries":[]}')).toThrow(/не резервная копия/);
    expect(() => parseBackup(file([], { version: 2 }))).toThrow(/новой версией/);
  });

  it('пропускает повреждённые записи и считает их', () => {
    const parsed = parseBackup(
      file([
        entry('2027-01-01', 5),
        entry('2027-02-30', 5),
        entry('2027-01-03', 11),
        entry('2027-01-04', 2.5),
        entry('2027-01-05', 5, 'вчера'),
        { date: '2027-01-06', mood: 5 },
        null,
      ]),
    );
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.invalid).toBe(6);
  });

  it('из дублей в файле берёт самый новый', () => {
    const parsed = parseBackup(
      file([entry('2027-01-01', 3, '2027-01-03T00:00:00Z'), entry('2027-01-01', 8, '2027-01-02T00:00:00Z')]),
    );
    expect(parsed.entries.map((e) => e.mood)).toEqual([3]);
  });
});

describe('слияние при импорте', () => {
  const local = [
    entry('2027-01-01', 5, '2027-01-05T00:00:00.000Z'),
    entry('2027-01-02', 5, '2027-01-05T00:00:00.000Z'),
    entry('2027-01-03', 5, '2027-01-05T00:00:00.000Z'),
    entry('2027-01-04', 5, '2027-01-05T00:00:00.000Z'),
  ];
  const incoming = [
    entry('2027-01-01', 9, '2027-01-01T00:00:00.000Z'), // старее
    entry('2027-01-02', 9, '2027-01-09T00:00:00.000Z'), // новее
    entry('2027-01-03', 5, '2027-01-09T00:00:00.000Z'), // то же содержимое
    entry('2027-01-04', 9, '2027-01-05T00:00:00.000Z'), // то же время, другое содержимое
    entry('2027-01-07', 7),
  ];
  const plan = planImport(local, incoming);
  const dates = (entries: Entry[]) => entries.map((e) => e.date);

  it('раскладывает записи по группам', () => {
    expect(dates(plan.added)).toEqual(['2027-01-07']);
    expect(dates(plan.updated)).toEqual(['2027-01-02']);
    expect(dates(plan.conflicts)).toEqual(['2027-01-01', '2027-01-04']);
    expect(plan.unchanged).toBe(1);
  });

  it('по умолчанию не трогает более новые записи', () => {
    expect(dates(entriesToWrite(plan))).toEqual(['2027-01-07', '2027-01-02']);
  });

  it('заменяет их только по явному согласию', () => {
    expect(dates(entriesToWrite(plan, true))).toHaveLength(4);
  });

  it('сравнивает моменты времени, а не строки', () => {
    const result = planImport(
      [entry('2027-01-01', 1, '2027-01-01T12:00:00+03:00')], // 09:00 UTC
      [entry('2027-01-01', 2, '2027-01-01T10:00:00Z')],
    );
    expect(result.updated).toHaveLength(1);
  });
});
