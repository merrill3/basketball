import { man } from '../../src/render/characters/shape/man.ts';
const clothes: any = { bra: { low: 1.03, neck: 1.5, side: 1.4, strap: 0.09 }, jersey: { loose: 0.006, trim: 0xe9dfc8, armholes: true }, shorts: { waist: 1.06, hem: 0.645, ease: 0.003, flare: 0.032 }, soft: 0.6 };
const base = { back: 0.196, waist: 0.146, hips: 0.176, chest: 1, seat: 1, cap: 1, arm: 1, forearm: 1, thigh: 1, calf: 1, neck: 1, cut: 1 };
export const DRAFTS: any = { marko: {
  a: { figure: man({ ...base, back: 0.216, waist: 0.142, hips: 0.171, chest: 1.7, cap: 1.11, arm: 1.18, forearm: 1.09, thigh: 0.97, neck: 1.08 }, clothes) },
  b: { figure: man({ ...base, back: 0.193, waist: 0.142, hips: 0.181, chest: 1.05, seat: 1.18, cap: 1, arm: 1, thigh: 1.17, calf: 1.05, neck: 1 }, { ...clothes, shorts: { ...clothes.shorts, hem: 0.71 } }) },
  c: { figure: man({ ...base, back: 0.218, waist: 0.172, hips: 0.182, chest: 1.6, seat: 1.06, cap: 1.09, arm: 1.13, forearm: 1.16, thigh: 1.1, calf: 1.03, neck: 1.145 }, clothes) },
} };
