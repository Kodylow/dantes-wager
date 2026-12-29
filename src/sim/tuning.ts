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
  attack: [{ dur: 0.44, hit: 0.15, dmg: 14, cancel: 0.25 }, { dur: 0.44, hit: 0.15, dmg: 16, cancel: 0.25 }, { dur: 0.66, hit: 0.26, dmg: 30, cancel: 0.46 }],
  reach: 2.3, lunge: 4.2, takedownRange: 2.3,
  hp: 100, regenDelay: 5, regen: 9, senseR: 40,
  ire: { swing: 5, hurt: 12, parry: 55, idle: 5, sullen: 15, low: 35, high: 78, wrathDur: 5 },
  enemy: {
    umbra: { hp: 52, r: 0.4, speed: 4.4, reach: 2.0, dmg: 14, windup: 0.62, recover: 0.7, unblockable: false },
    brute: { hp: 150, r: 0.65, speed: 3.1, reach: 2.9, dmg: 30, windup: 0.95, recover: 1.1, unblockable: true },
  },
  sight: 15, fov: 1.0, hearing: 5, tokens: 1, tokenGap: 0.7, stagger: 1.7,
} as const;
