/** Replayable PRNG. Its entire state fits in the run's JSON data. */
export type RandomState = { rng: number };

export function roll(state: RandomState, bound: number): number {
  state.rng = (state.rng + 0x6d2b79f5) >>> 0;
  let value = state.rng;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return Math.floor((((value ^ (value >>> 14)) >>> 0) / 4294967296) * bound);
}

export function pick<T>(state: RandomState, options: readonly T[]): T {
  return options[roll(state, options.length)]!;
}

export function shuffle<T>(state: RandomState, options: T[]): T[] {
  for (let i = options.length - 1; i > 0; i--) {
    const j = roll(state, i + 1);
    [options[i], options[j]] = [options[j]!, options[i]!];
  }
  return options;
}
