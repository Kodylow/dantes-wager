export const foes = [['thief', 'umbra', -5, -11]], bodies = ['thief', 'serpent'], secs = 9.6, every = 0.6, width = 960, cam = { at: { x: -3.2, y: 0, z: -9 }, fixed: 2.6, d: 6.2, h: 3.1, look: 0.7, fov: 46 };
/** The serpent goes round him, darts, bites; the smoke; Dante's shape; its strokes; and out of it again. */
export const play = (s, g, P) => { const e = s.enemies.find(e => e.spawn.breed === 'thief'); let n = 0; P.p.x = -2; P.p.z = -8.5; return t => { P.hp = 100; if (t > 8.2 && !n) { n = 1; s.fight.smite(e, { dmg: 999, poise: 5, react: 'stagger', push: 1 }, { x: 0, z: -1 }); } }; };
