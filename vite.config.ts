import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';
// A note made while playing says which build it was made in.
try { process.env.VITE_BUILD ??= execSync('git describe --always --dirty --abbrev=9', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a clone */ }
// Bot-driven tests play whole levels; the default 5 s is too short when suites run side by side.
export default defineConfig({ base: './', build: { target: 'esnext', chunkSizeWarningLimit: 2000 }, server: { hmr: false }, test: { testTimeout: 90000 } });
