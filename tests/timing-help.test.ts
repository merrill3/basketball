import { describe, expect, it } from 'vitest';
import { TimingHelp } from '../src/ui/timing-help.ts';

const perfect = { word: 'Perfect', slight: false } as const;
const early = { word: 'Early', slight: false } as const;
const nearly = { word: 'Late', slight: true } as const;

describe('the circle for the timing', () => {
  it('starts in full, also when what was stored makes no sense', () => {
    for (const stored of [null, '', 'x', '7', '-1']) expect(new TimingHelp(stored).strength).toBe(1);
    expect(new TimingHelp('0').strength).toBe(0);
    expect(new TimingHelp('0.4').strength).toBe(0.4);
  });

  it('fades with every perfect shot until it is gone', () => {
    const help = new TimingHelp(null);
    let last = 1;
    for (let i = 0; i < 7; i++) {
      help.saw(perfect);
      expect(help.strength).toBeLessThan(last);
      last = help.strength;
    }
    expect(last).toBe(0);
    help.saw(perfect);
    expect(help.strength).toBe(0);
  });

  it('comes back after three bad ones in a row, and a touch off does not count', () => {
    const help = new TimingHelp('0');
    for (const shot of [early, early, perfect, early, nearly, early]) help.saw(shot);
    expect(help.strength).toBe(0);
    help.saw(early);
    expect(help.strength).toBeGreaterThan(0.3);
    for (let i = 0; i < 9; i++) help.saw(early);
    expect(help.strength).toBe(1);
  });
});
