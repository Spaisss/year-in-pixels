export interface Entry {
  /** Локальная дата YYYY-MM-DD (не UTC). */
  date: string;
  /** Целое число 0–10. */
  mood: number;
  note: string;
  /** Момент последнего изменения, ISO 8601. */
  updatedAt: string;
}
