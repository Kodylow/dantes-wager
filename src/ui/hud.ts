import type { Sim } from '../sim/sim.ts';
import type { SimEvent } from '../sim/types.ts';
import type { Choice, Line } from '../story/types.ts';
const el = (cls: string, p: HTMLElement) => { const d = document.createElement('div'); d.className = cls; p.append(d); return d; };
/** DOM overlay: status, prompts, subtitles, choices. */
export class Hud {
  root: HTMLElement; private hp; private ire; private obj; private hint; private prompt; private sub; private pick; private hintT = 0;
  constructor(root: HTMLElement) { this.root = root; el('bars', root); this.hp = el('hp', root); this.ire = el('ire', root); this.obj = el('obj', root); this.hint = el('hint', root); this.prompt = el('prompt', root); this.sub = el('sub', root); this.pick = el('pick', root); }
  event(e: SimEvent) { if (e.t === 'hint') { this.hint.textContent = e.text; this.hintT = 7; } }
  update(s: Sim, dt: number) {
    this.hintT -= dt; this.hint.style.opacity = this.hintT > 0 ? '1' : '0'; this.hp.style.setProperty('--v', `${s.player.hp}%`); this.ire.style.setProperty('--v', `${s.player.ire}%`); this.ire.dataset.band = s.band; this.ire.hidden = !s.level.ire;
    this.obj.textContent = s.objective; const p = s.prompt(); this.prompt.textContent = p ? `E  ${p.interact}` : ''; this.root.classList.toggle('scene', !!s.cutscene);
  }
  subtitle(l: Line | null) { this.sub.replaceChildren(); if (!l) return; el('who', this.sub).textContent = l.who; el('txt', this.sub).textContent = l.text; if (l.ref) el('ref', this.sub).textContent = `Inferno ${l.ref[0]}.${l.ref[1]}${l.ref[2] !== l.ref[1] ? '–' + l.ref[2] : ''}`; }
  choose(c: Choice, done: (id: string) => void) { this.pick.replaceChildren(); el('q', this.pick).textContent = c.prompt; for (const o of c.options) { const b = document.createElement('button'); b.textContent = o.text; b.onclick = () => { this.pick.replaceChildren(); done(o.id); }; this.pick.append(b); } }
}
