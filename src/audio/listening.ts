/** Personal mix, applied on top of authored levels and scene automation. */
export const channels = ['voice', 'music', 'effects', 'amb'] as const;
export type Channel = typeof channels[number];
export type Listening = Partial<Record<Channel, number>> & { focus?: boolean; night?: boolean };

export function listening(raw: unknown): Listening {
  const out: Listening = {};
  if (!raw || typeof raw !== 'object') return out;
  const input = raw as Record<string, unknown>;
  for (const key of channels) {
    const v = input[key];
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = Math.max(0, Math.min(1, v));
  }
  if (input.focus === true) out.focus = true;
  if (input.night === true) out.night = true;
  return out;
}

export function trimDb(mix: Listening, bus: Channel | 'blow' | 'foley' | 'sfx', speaking: boolean) {
  const channel = bus === 'blow' || bus === 'foley' || bus === 'sfx' ? 'effects' : bus;
  const level = mix[channel] ?? 1;
  const stepBack = speaking && mix.focus && mix.voice !== 0 && channel !== 'voice' ? 9 : 0;
  return 32 * Math.log10(level) - stepBack;
}
