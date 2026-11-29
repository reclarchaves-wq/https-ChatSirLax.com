import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

function resolveAdSenseClientId(): string {
  const raw = (
    process.env.ADSENSE_PUBLISHER_ID ||
    process.env.ADSENSE_CLIENT_ID ||
    process.env.VITE_ADSENSE_CLIENT_ID ||
    ''
  ).trim();
  if (/^ca-pub-\d{10,20}$/.test(raw)) return raw;
  if (/^pub-\d{10,20}$/.test(raw)) return `ca-${raw}`;
  return '';
}

export default defineConfig(() => {
  const adsenseClient = resolveAdSenseClientId();

  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'inject-adsense-head',
        transformIndexHtml(html) {
          if (!adsenseClient || html.includes('google-adsense-account')) {
            return html;
          }
          return html.replace(
            '</head>',
            `  <meta name="google-adsense-account" content="${adsenseClient}" />\n    <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adsenseClient}" crossorigin="anonymous"></script>\n  </head>`
          );
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
