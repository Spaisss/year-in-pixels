import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createIndexedDbStore } from '../src/storage';

const entry = { date: '2027-01-01', mood: 5, note: 'a', updatedAt: '2027-01-01T00:00:00.000Z' };

describe('хранилище', () => {
  it('сохраняет, заменяет, удаляет и помнит после переоткрытия', async () => {
    const store = createIndexedDbStore('test-crud');
    await store.put(entry);
    await store.put({ ...entry, mood: 9 });
    await store.putMany([{ ...entry, date: '2027-01-02' }]);
    store.close();

    const reopened = createIndexedDbStore('test-crud');
    expect((await reopened.get('2027-01-01'))?.mood).toBe(9);
    expect(await reopened.getAll()).toHaveLength(2);
    await reopened.remove('2027-01-01');
    expect(await reopened.get('2027-01-01')).toBeUndefined();
  });

  it('putMany не оставляет половину данных при ошибке', async () => {
    const store = createIndexedDbStore('test-atomic');
    const broken = { mood: 1 } as unknown as typeof entry;
    await expect(store.putMany([entry, broken])).rejects.toBeDefined();
    expect(await store.getAll()).toEqual([]);
  });
});
