// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { applyTheme } from '../../src/ui/common/theme';

const root = document.documentElement;
const get = (name: string) => root.style.getPropertyValue(name);

describe('applyTheme', () => {
  beforeEach(() => {
    root.removeAttribute('style');
    delete root.dataset.finish;
  });

  it('derives the accent from the highlight color on the default theme', () => {
    applyTheme('#ff0000');
    expect(get('--accent')).toBe('#ff0000');
    expect(get('--bg')).toBe('');
    expect(get('--accent-fill')).toBe('var(--accent)');
    expect(root.dataset.finish).toBeUndefined();
  });

  it('terminal overrides the accent and surfaces', () => {
    applyTheme('#ff0000', 'terminal');
    expect(get('--accent')).toBe('#22c55e');
    expect(get('--bg')).toBe('#050806');
    expect(get('--surface')).toBe('#0b130d');
    expect(get('--on-surface')).toBe('#d1fadf');
  });

  it('amoled keeps the user accent', () => {
    applyTheme('#ff0000', 'amoled');
    expect(get('--accent')).toBe('#ff0000');
    expect(get('--bg')).toBe('#000000');
    expect(get('--surface-variant')).toBe('#1a1a1a');
  });

  it('gold forces the gold accent', () => {
    applyTheme('#ff0000', 'gold');
    expect(get('--accent')).toBe('#f2c14e');
    expect(get('--on-surface')).toBe('#f5e9c8');
  });

  it('switching back to default clears theme variables', () => {
    applyTheme('#378add', 'terminal');
    applyTheme('#378add', 'default');
    expect(get('--bg')).toBe('');
    expect(get('--on-surface')).toBe('');
  });

  it('a finish sets a gradient fill and data-finish', () => {
    applyTheme('#378add', 'default', 'bronze');
    expect(get('--accent-fill')).toContain('linear-gradient');
    expect(get('--accent-fill')).toContain('#cd7f32');
    expect(root.dataset.finish).toBe('bronze');
    applyTheme('#378add', 'default', null);
    expect(get('--accent-fill')).toBe('var(--accent)');
    expect(root.dataset.finish).toBeUndefined();
  });
});
