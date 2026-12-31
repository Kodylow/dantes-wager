import { describe, expect, it } from 'vitest';
import { launchOptions } from './launch.ts';

const link = '?open&test&level=gym&level=dis&suit=hawk&without=cloth&here&ink&count&post=off&notes&warm&fits&playtest&gl&quality=low';
const player = 'gl=&quality=low';

describe('launch links', () => {
  it.each(['friends', 'production'])('only keeps player settings on a published %s host', mode => {
    for (const hostname of ['dante.replit.app', 'localhost.example.org', '127.0.0.1.example.org']) {
      const o = launchOptions(link, hostname, mode, false, '0');
      expect(o.query.toString()).toBe(player);
      expect(o.preview).toBe(false);
      expect(o.studio).toBe(false);
      expect(o.bundledVoices).toBe(mode === 'friends');
    }
  });
  it('keeps the friends build on campaign progression even with inherited studio settings', () => {
    const o = launchOptions(link, 'game.example', 'friends', true, '1');
    expect(o.query.toString()).toBe(player);
    expect(o.preview || o.studio).toBe(false);
    expect(o.bundledVoices).toBe(true);
  });
  it.each(['127.0.0.1', 'localhost', '[::1]'])('allows the local menu driver on %s without chapter jumps', host => {
    const o = launchOptions(link, host, 'friends', false);
    expect(o.query.toString()).toBe('open=&' + player);
    expect(launchOptions('?test&level=dis&gl', host, 'friends', false).query.toString()).toBe('gl=');
  });
  it('keeps the studio, dev server and local performance harness usable', () => {
    const preview = launchOptions(link, 'studio.example', 'production', false, '1');
    const dev = launchOptions(link, 'studio.example', 'development', true);
    const local = launchOptions(link, '127.0.0.1', 'production', false);
    for (const o of [preview, dev, local]) expect(o.query.toString()).toBe(new URLSearchParams(link).toString());
    expect(preview.preview && preview.bundledVoices).toBe(true);
    expect(dev.preview || dev.bundledVoices || local.preview).toBe(false);
  });
});
