import { describe, expect, it } from 'vitest';
import { contrastOn, formatHex, fromRgb, green, parseComponent, parseHex } from '../../src/domain/colors';

describe('colors', () => {
  it('parse and format hex', () => {
    expect(parseHex('#378ADD')).toBe(0x378add);
    expect(parseHex('378add')).toBe(0x378add);
    expect(parseHex('#378AD')).toBeNull();
    expect(parseHex('#GGGGGG')).toBeNull();
    expect(formatHex(0x378add)).toBe('#378ADD');
    expect(formatHex(0x00000a)).toBe('#00000A');
  });

  it('components', () => {
    const c = fromRgb(55, 138, 221)!;
    expect(c).toBe(0x378add);
    expect(green(c)).toBe(138);
    expect(fromRgb(256, 0, 0)).toBeNull();
    expect(parseComponent('-1')).toBeNull();
    expect(parseComponent(' 255 ')).toBe(255);
    expect(parseComponent('1.5')).toBeNull();
  });

  it('content color', () => {
    expect(contrastOn('#FFEB3B')).toBe('#000000');
    expect(contrastOn('#1A237E')).toBe('#FFFFFF');
    expect(contrastOn('nonsense')).toBe('#FFFFFF');
  });
});
