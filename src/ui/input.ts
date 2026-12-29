import type { Input } from '../sim/types.ts';
import { NO_INPUT } from '../sim/types.ts';
/** Keyboard, mouse and gamepad to camera-relative intent. */
export class Controls {
  private keys = new Set<string>(); private btn = new Set<number>(); lookX = 0; lookY = 0; skip = false; private el: HTMLElement;
  constructor(el: HTMLElement) {
    this.el = el;
    addEventListener('keydown', e => { this.keys.add(e.code); if (e.code === 'Enter' && !e.repeat) this.skip = true; if (['Space', 'Tab', 'AltLeft'].includes(e.code)) e.preventDefault(); }); addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.btn.clear(); });
    el.addEventListener('mousedown', e => { if (document.pointerLockElement === el) this.btn.add(e.button); }); addEventListener('mouseup', e => this.btn.delete(e.button)); addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => { if (document.pointerLockElement === el) { this.lookX += e.movementX * 0.0023; this.lookY += e.movementY * 0.0023; } });
  }
  lock() { this.el.requestPointerLock()?.catch?.(() => {}); }
  read(yaw: number, dt: number): Input {
    const k = (...c: string[]) => c.some(x => this.keys.has(x)), i = { ...NO_INPUT }; let x = +k('KeyD', 'ArrowRight') - +k('KeyA', 'ArrowLeft'), y = +k('KeyW', 'ArrowUp') - +k('KeyS', 'ArrowDown');
    i.sprint = k('ShiftLeft', 'ShiftRight'); i.jump = k('Space'); i.attack = this.btn.has(0) || k('KeyJ'); i.parry = this.btn.has(2) || k('KeyK'); i.dodge = k('KeyC', 'ControlLeft'); i.interact = k('KeyE'); i.sense = k('KeyQ');
    const g = navigator.getGamepads?.().find(p => p?.connected);
    if (g) { const dz = (v: number) => Math.abs(v) < 0.16 ? 0 : v, b = (n: number) => !!g.buttons[n]?.pressed; x += dz(g.axes[0]); y -= dz(g.axes[1]); this.lookX += dz(g.axes[2]) * 3 * dt; this.lookY += dz(g.axes[3]) * 2.2 * dt; i.jump ||= b(0); i.dodge ||= b(1); i.attack ||= b(2); i.interact ||= b(3); i.parry ||= b(4); i.sprint ||= b(5) || b(7); i.sense ||= b(6); }
    const s = Math.sin(yaw), c = Math.cos(yaw); i.mx = x * c - y * s; i.mz = -x * s - y * c; return i;
  }
}
