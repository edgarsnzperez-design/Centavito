import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['apple-touch-icon.png'],
      manifest: {
        name: 'Centavo — finanzas personales',
        short_name: 'Centavo',
        description: 'Tus finanzas en quetzales, ordenadas y siempre a mano.',
        lang: 'es-GT',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f5ead8',
        theme_color: '#f5ead8',
        categories: ['finance', 'productivity'],
        icons: [
          { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icono-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        shortcuts: [
          {
            name: 'Registrar movimiento',
            short_name: 'Registrar',
            url: '/nuevo',
            icons: [{ src: '/icono-192.png', sizes: '192x192' }],
          },
        ],
      },
      workbox: {
        // Las fuentes son parte del sistema visual: sin ellas la app offline
        // se vería con la tipografía del sistema, que no es lo diseñado.
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        // El bundle de SheetJS pasa de 2 MB sin comprimir.
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        navigateFallback: '/index.html',
        // Las llamadas a Supabase nunca se cachean: los datos ya viven en
        // IndexedDB y una respuesta rancia solo confundiría a la sincronía.
        navigateFallbackDenylist: [/^\/api/],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.hostname.endsWith('.supabase.co'),
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  // host: true expone el servidor en la red local para probar desde el teléfono
  server: { host: true },
  test: {
    globals: true,
    // Los tests de dominio y datos corren en node; los de pantallas necesitan
    // DOM, y se lo piden con `// @vitest-environment jsdom` en su cabecera.
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
