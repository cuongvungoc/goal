export const normalizeSeed = (seed: number): number => (seed >>> 0) || 0x6d2b79f5;
export function next(state: number): [number,number] {
 let x = state | 0; x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
 const s = x >>> 0; return [s, s / 4294967296];
}
export class RNG {
 state: number;
 constructor(seed: number) { this.state = normalizeSeed(seed); }
 float(): number { const [state,value] = next(this.state); this.state = state; return value; }
}
