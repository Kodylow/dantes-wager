import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';
// A note made while playing says which build it was made in.
try { process.env.VITE_BUILD ??= execSync('git describe --always --dirty --abbrev=9', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a clone */ }
// Bot-driven tests play whole levels; the default 5 s is too short when suites run side by side.
export default defineConfig({ base: './', define: { __TRAILER__: existsSync('public/assets/home/trailer.mp4') }, build: { target: 'esnext', chunkSizeWarningLimit: 2000 }, server: { hmr: false }, /* `npm run play` on Replit is reached under a name of Replit's. */ preview: { allowedHosts: ['.replit.dev', '.replit.app', '.repl.co'] }, test: { testTimeout: 90000 } });
