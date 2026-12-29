// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://masterofsomething.com',
  // Plain files in public/ are not seen by the sitemap plugin, so list them here. (print/ is noindex on purpose.)
  integrations: [sitemap({ customPages: ['https://masterofsomething.com/honest-archive/', 'https://masterofsomething.com/skywatch/map/'] })],
  vite: {
    plugins: [tailwindcss()],
  },
  output: 'static',
});
