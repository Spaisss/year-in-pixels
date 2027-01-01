/** Цвета оценок 0–10: красный → жёлтый → зелёный → синий. */
export const MOOD_COLORS = [
  '#b63a3e', '#c4493a', '#d05a39', '#dc6d3b', '#eda355', '#f3cc6c',
  '#d6dc84', '#7fb96c', '#74ad8e', '#76a4b5', '#709ada',
] as const;

export const moodColor = (mood: number): string => MOOD_COLORS[Math.round(mood)]!;

/** Белый текст на тёмных красных, тёмный — на остальных. */
export const moodInk = (mood: number): string => (mood <= 3 ? '#fff' : '#17201c');
