import { defineConfig } from 'vitest/config';
// Bot-driven tests play whole levels; the default 5 s is too short when suites run side by side.
export default defineConfig({ base: './', build: { target: 'esnext', chunkSizeWarningLimit: 2000 }, server: { hmr: false }, /* `npm run play` on Replit is reached under a name of Replit's. */ preview: { allowedHosts: ['.replit.dev', '.replit.app', '.repl.co'] }, test: { testTimeout: 90000 } });
