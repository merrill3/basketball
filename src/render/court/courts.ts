/** What the ground inside the fence is painted like. It makes no difference in play. */
export interface CourtLook {
  /** The court, the key, and the ground where the paint is gone and around the court. */
  court: number;
  key: number;
  bare: number;
  /** The painted lines, and where they are worn. */
  lines: number;
  lineWear: number;
}

export const COURTS = {
  /**
   * The first version's court, and the basic one. Its only light was a lamp so warm that gray-green paint looked olive
   * and asphalt brown. The light has the color of the hour now, so that warmth is in the paint.
   */
  olive: { court: 0x696c4b, key: 0x4e553a, bare: 0x534232, lines: 0xf0e0c3, lineWear: 0xc6b591 },
  /** Nobody can choose it yet. */
  teal: { court: 0x54807b, key: 0x305654, bare: 0x5d5b5d, lines: 0xfbf5e8, lineWear: 0xe0d8c4 },
} as const satisfies Record<string, CourtLook>;
