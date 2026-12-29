/** Every gameplay number lives here, in metres and seconds. Tune feel here and nowhere else. */
export const T = {
  radius: 0.35, height: 1.8, step: 0.45, gravity: 22,
  walk: 4.6, sprint: 7.6, accel: 60, airAccel: 12, turn: 14,
  jumpV: 7.6, coyote: 0.12, buffer: 0.16,
  leapMin: 1.8, leapMax: 7.4, leapCone: 0.6, leapUp: 1.1, leapDown: 8,
  vaultMax: 1.25, mantleMax: 2.6, wallrunMax: 3.5,
  climbUp: 2.9, climbSide: 2.3, climbDown: 3.2, grabReach: 0.7, regrab: 0.35,
  hurtFall: 17, deathFall: 25,
  dodgeDur: 0.42, dodgeV: 10, iFrom: 0.03, iTo: 0.34,
  parryDur: 0.42, parryWin: 0.2, parryWinRight: 0.27,
  /** A parry begun this soon after one that met nothing has only `parryStale` of window: guess once, not constantly. */
  parryRest: 0.4, parryStale: 0.07,
  /** `cancel`: next cut. `guard`: parry or dodge, as soon as the cut has landed. */
  attack: [{ dur: 0.44, hit: 0.15, dmg: 14, cancel: 0.25, guard: 0.16 }, { dur: 0.44, hit: 0.15, dmg: 16, cancel: 0.25, guard: 0.16 }, { dur: 0.66, hit: 0.26, dmg: 30, cancel: 0.46, guard: 0.38 }],
  /** After this many deaths, each further one takes `per` off every enemy blow and all falling fire, down to `least`. Once no more than `guard` of a blow lands, foes no longer turn cuts aside. Each checkpoint reached forgives one death. */
  pity: { after: 1, per: 0.18, least: 0.25, guard: 0.65 },
  /** A jump pressed this long before a following gust waits for it. */
  gather: 0.4,
  hurtDur: 0.32, hurtGuard: 0.2, mercy: 0.35,
  /** Ticks the world holds still for. */
  stop: { block: 2, cut: 4, finisher: 7, riposte: 8, kill: 8, last: 14, parry: 7, evade: 3, hurt: 4 },
  /** Metres a foe is driven back, and how fast the push dies away. */
  push: { block: 0.25, cut: 0.4, finisher: 1.3, fade: 12 },
  /** Damage by band, and what a wrathful player suffers. */
  band: { sullen: 0.7, calm: 1, righteous: 1.4, wrath: 1.6, wrathHurt: 1.5 },
  /** An umbra facing you turns cuts aside and a hound slips them (by `slip` metres); after `hits` of them they answer at once. `armour`: share of damage taken once their own blow has begun. */
  guard: { chip: 0.15, hits: 2, arc: 1.4, slip: 1.5, armour: 0.5 },
  /** Seconds an opened foe reels after each kind of blow; after `max` blows it slips away. */
  reel: { cut: 0.42, finisher: 0.3, riposte: 0.75, max: 2 },
  /** An umbra that has been cut breaks off while another covers it: for `secs` it does not take a turn and comes no nearer than `room` metres further out than usual. It gives ground at `speed` for the first `back` seconds only, so a fight never drifts into the next one. Knock on its guard and it still answers. */
  wary: { secs: 6, back: 0.8, room: 2.2, speed: 4.6 },
  riposte: { umbra: 34, brute: 60, archer: 60, hound: 40 },
  /** Share of damage a brute takes when it is not recovering; health at which it starts to swing twice; what its blow does to its own side. */
  brute: { hide: 0.3, rage: 100, again: 0.35, bystander: 40 },
  reach: 2.3, lunge: 4.2, takedownRange: 2.3,
  hp: 100, regenDelay: 5, regen: 9, senseR: 40,
  ire: { clean: 2, swing: 5, whiff: 7, blocked: 10, hurt: 12, parry: 55, evade: 0.35, idle: 5, sullen: 15, low: 35, high: 78, wrathDur: 5 },
  enemy: {
    umbra: { hp: 145, r: 0.4, speed: 4.4, reach: 2.0, dmg: 14, windup: 0.62, recover: 0.7, unblockable: false, sight: 15 },
    brute: { hp: 200, r: 0.65, speed: 3.1, reach: 2.9, dmg: 26, windup: 0.95, recover: 1.1, unblockable: true, sight: 15 },
    archer: { hp: 36, r: 0.4, speed: 3, reach: 18, dmg: 12, windup: 0.95, recover: 1.5, unblockable: false, sight: 26 },
    hound: { hp: 60, r: 0.45, speed: 8.2, reach: 1.3, dmg: 11, windup: 0.42, recover: 0.95, unblockable: false, sight: 20 },
  },
  /** What loose elements do to a body, for one unit of mass. `reel`: share of a stagger. `push`: metres a second. `hero`: share the hero takes. `linger`: share of each touch of a fire that lies on the ground. */
  matter: { dmg: { fire: 26, water: 0, ice: 24, earth: 38, steam: 0 }, reel: { fire: 0.7, water: 0.9, ice: 0.6, earth: 1.2, steam: 0 }, push: { fire: 6, water: 24, ice: 9, earth: 20, steam: 0 }, hero: 0.45, linger: 0.3 },
  arrow: { speed: 21, r: 0.45, life: 2.5, returned: 40 },
  hound: { hold: 4.6, leap: 12.5, dur: 0.42, low: 0.8 },
  mire: { slow: 0.5, sink: 4, free: 0.9, held: 0.35 },
  river: { slow: 0.65 }, ice: { accel: 9, brake: 3 },
  cold: { sprint: 0.3, attack: 0.55, assist: 0.8, slow: 0.4, thaw: 0.25, fade: 0.1 },
  /** Below this headroom under something closing on you, you are crushed. */
  crush: 1.1,
  /** Riding a stream of air. `reach`: how far beyond its edge a press on the ground takes hold. `lean`: speed across it. `sticky`: how much nearer another stream must be to take you. `head`: cosine beyond which stone is met head on. */
  fly: { /** Share of the speed across a stream that is kept on entering it. */ carry: 0.4, radius: 3, speed: 11, reach: 1.5, gain: 14, lean: 7, accel: 24, settle: 1.2, sticky: 0.5, rest: 0.6, head: 0.7, /** Seconds of leaning on the edge before it lets go. */ shove: 0.4, crash: 18, burst: { speed: 10, secs: 0.25, every: 0.8 }, leap: { far: 11, up: 3, down: 10, cone: 0.785, v: 7 } },
  /** A press this long after a gust has died still counts as made on it. */
  lateGust: 0.2,
  sight: 15, fov: 1.0, hearing: 5, stagger: 1.7,
  /** The rhythm of a group: one blow or a pair `beat` apart, then a lull. Foes behind the player hold back for `behind` seconds. */
  rhythm: { first: 0.7, beat: 0.5, lull: 1.2, vary: 0.8, pairOf3: 0.5, pairOf2: 0.25, behind: 2, view: 1.9, wrath: 0.5, spread: 1.15 },
} as const;
