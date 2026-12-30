/** Photographs a living face close up, in a scene of the game and in that scene's light: node src/render/face/look.mjs wood.virgil:2:0.4 [--who dante] [--port 53xx] [--out shots/face] [--w 1280] [--as rest,blink=1,wrath,wrath+snarl=1] [--side 0] [--dist 0.75] [--fov 24] [--own]
 *  `--as`: one picture for each; a mood, controls of controls.ts with how far each one goes, or `say:<key>@<seconds>` for a moment of a recorded line, joined with +. `--side`: degrees round his head. `--own`: the shot's own camera, untouched. `--off`: the still face the body was built with. */
import { mkdirSync, writeFileSync } from 'node:fs'; import { openGame, photograph } from '../../../tools/lab/page.mjs';
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a[i + 1]; }, [id, i, u] = a[0].split(':'), out = opt('out', 'shots/face'); mkdirSync(out, { recursive: true });
const { page, errors, load, close } = await openGame({ port: +opt('port', 5361), width: +opt('w', 1280) });
try {
  if (await load(id.split(/[.-]/)[0])) { await page.addStyleTag({ content: '.skip,.hud,.sub{visibility:hidden!important}' });
    for (const as of opt('as', 'rest').split(',')) {
      const said = await page.evaluate(async ([id, i, u, who, as, side, dist, fov, own, off]) => {
        const g = window.__g, { SCENES } = await import('/src/story/index.ts'), { C, MOODS } = await import('/src/render/face/controls.ts'), { fetchLips } = await import('/src/render/face/lips.ts'), shot = SCENES[id].shots[i], was = window.__was ??= {}; Object.assign(shot, was[id + i] ??= { from: shot.from, to: shot.to, look: shot.look, lookTo: shot.lookTo, fov: shot.fov, film: shot.film });
        const him = () => g.director.troupe.get(who).rig.skin, still = () => { const S = him(), F = S.face; if (off) return; if (!F) throw new Error(who + ' has no living face'); F.life.step0 ??= F.life.step.bind(F.life); const want = {}; let mood = null, say = null; for (const w of as.split('+')) { const [k, v] = w.split('='); if (k.startsWith('say:')) say = k.slice(4).split('@'); else if (k in MOODS) mood = k; else if (k in C) want[k] = +v; }
          F.life.step = (A, dt, now) => { if (mood) A.mood = mood; const o = F.life.step0(A, dt, now); if (!Object.keys(want).length && as !== 'rest') return o; for (const k in C) if (/blink/.test(k)) o[C[k]] = 0; for (const k in want) o[C[k]] = want[k]; return o; }; };
        g.showShot(id, i, u); still(); const step = async n => { for (let k = 0; k < n; k++) { g.frame(1 / 60); await new Promise(requestAnimationFrame); } }; await step(1);
        if (!own) { const S = him(), h = (S.face ? S.face.head : S.mesh.skeleton.bones.find(b => b.name === 'Head')), m = h.matrixWorld.elements, at = (x, y, z) => ({ x: m[0] * x + m[4] * y + m[8] * z + m[12], y: m[1] * x + m[5] * y + m[9] * z + m[13], z: m[2] * x + m[6] * y + m[10] * z + m[14] }), t = side * Math.PI / 180;
          const eye = at(-Math.sin(t) * dist, 0.07, -Math.cos(t) * dist - 0.05), look = at(0, 0.055, -0.05); Object.assign(shot, { from: eye, to: eye, look, lookTo: look, fov, film: { ...shot.film, exact: true, hand: 0, focus: look } }); g.showShot(id, i, u); }
        await step(5); return g.info();
      }, [id, +i, +(u ?? 0.5), opt('who', 'dante'), as, +opt('side', 0), +opt('dist', 0.75), +opt('fov', 24), a.includes('--own'), a.includes('--off')]);
      writeFileSync(`${out}/${id}-${i}-${as.replace(/[^\w=.+-]/g, '_')}${opt('side', '') && `-${opt('side')}`}.png`, await photograph(page, 'png')); console.log(as, JSON.stringify(said));
    }
  }
} catch (e) { errors.push(String(e)); }
await close(); if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 12).join('\n')); process.exit(1); }
