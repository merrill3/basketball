// Looks that are not in the game yet, for the owner to judge. Only the viewer knows them: `lesia/new` is Lesia with what stands under `new`.
import type { Look, Outfit } from '../../src/render/characters/shape/outfits.ts';

export const DRAFTS: Partial<Record<Look, Record<string, Partial<Outfit>>>> = {};
