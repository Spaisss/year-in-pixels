import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages отдаёт сайт из подпапки /имя-репозитория/.
const base = process.env.BASE_PATH || '/year-in-pixels/';

export default defineConfig({
  base,
  plugins: [
    VitePWA({
      // Не перезагружаем страницу сами: можно потерять набранную заметку.
      registerType: 'prompt',
      includeAssets: ['apple-touch-icon.png', 'favicon.svg'],
      manifest: {
        name: 'Год в пикселях',
        short_name: 'Пиксели',
        description: 'Дневник настроения: один день — один пиксель',
        lang: 'ru',
        id: base,
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#dde7e1',
        theme_color: '#dde7e1',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,png,svg,webmanifest}'] },
    }),
  ],
  test: { environment: 'node' },
});
