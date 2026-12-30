import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { Shares } from './tests/share.ts';
// A note made while playing says which build it was made in.
try { process.env.VITE_BUILD ??= execSync('git describe --always --dirty --abbrev=9', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* not a clone */ }
// Bot-driven tests play whole levels; the default 5 s is too short when suites run side by side.
/** The physics engine comes with its machine code written out as text, once in the page and once in the worker. A build keeps it as one file that both read (plain, or zipped by tools/pack-preview.mjs). */
const physics = (): Plugin => ({ name: 'physics', apply: 'build', transform(code, id) {
  if (!/rapier3d-simd-compat\/dist\/rapier\.mjs/.test(id)) return; const m = /\w+\.toByteArray\("([A-Za-z0-9+/=]{100000,})"\)\.buffer/.exec(code); if (!m) throw new Error('rapier keeps its code in another way now: see vite.config.ts');
  const ref = this.emitFile({ type: 'asset', name: 'physics.wasm', source: Buffer.from(m[1]!, 'base64') });
  return { code: code.replace(m[0], `(yield fetch(import.meta.ROLLUP_FILE_URL_${ref}).then(async r => { if (!r.ok) throw new Error('physics ' + r.status); const b = await r.arrayBuffer(), z = new Uint8Array(b, 0, 2); return z[0] === 31 && z[1] === 139 ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b; }))`), map: null };
} });
export default defineConfig({ base: './', define: { __TRAILER__: existsSync('public/assets/home/trailer.mp4') }, plugins: [physics()], worker: { format: 'es', plugins: () => [physics()] }, build: { target: 'esnext', chunkSizeWarningLimit: 2000 }, server: { hmr: false }, /* `npm run play` on Replit is reached under a name of Replit's. */ preview: { allowedHosts: ['.replit.dev', '.replit.app', '.repl.co'] }, test: { testTimeout: 90000, sequence: { sequencer: Shares } } });
