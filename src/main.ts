import './ui/style.css';
import { Game } from './game.ts';
const q = new URLSearchParams(location.search), ui = document.getElementById('ui')!;
const g = new Game(document.getElementById('view') as HTMLCanvasElement, ui, q.has('gl')); await g.init();
let start = q.get('level') ?? ''; if (!start) try { start = localStorage.getItem('inferno.level') ?? 'wood'; } catch { start = 'wood'; }
g.load(start);
const menu = document.createElement('div'); menu.className = 'menu'; menu.innerHTML = '<h1>Inferno</h1><button id="go">Descend</button><button id="new">Begin again</button>';
const show = () => { g.paused = true; ui.append(menu); }, play = () => { menu.remove(); g.paused = false; g.audio.start(); g.ctl.lock(); };
menu.querySelector<HTMLElement>('#go')!.onclick = play; menu.querySelector<HTMLElement>('#new')!.onclick = () => { g.load('wood'); play(); };
g.onEnd = show; document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && !g.sim.cutscene && !q.has('test')) show(); });
document.getElementById('view')!.addEventListener('click', () => { if (!g.paused) g.ctl.lock(); });
if (q.has('test')) { Object.assign(window, { __g: g }); g.paused = false; } else { show(); let last = performance.now(); g.r.setAnimationLoop(t => { g.frame((t - last) / 1000); last = t; }); }
