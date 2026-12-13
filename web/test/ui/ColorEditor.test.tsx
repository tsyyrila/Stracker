// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ColorEditor } from '../../src/ui/settings/ColorEditor';

afterEach(cleanup);

const PRESET = '#378ADD';
const CUSTOM = '#123456';

function hexField(): HTMLInputElement {
  return screen.getByLabelText('Hex color') as HTMLInputElement;
}

function channel(label: string): HTMLInputElement {
  return screen.getByLabelText(`${label} 0 to 255`) as HTMLInputElement;
}

function openCustom(): void {
  fireEvent.click(screen.getByRole('button', { name: 'Custom…' }));
}

describe('ColorEditor', () => {
  it('keeps a partial hex while typing and does not apply it', () => {
    const onChange = vi.fn();
    render(<ColorEditor value={PRESET} onChange={onChange} />);
    openCustom();
    fireEvent.change(hexField(), { target: { value: '#12' } });
    expect(hexField().value).toBe('#12');
    expect(screen.getByText('Use #RRGGBB')).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('applies a complete hex and keeps the typed text after the value follows', () => {
    const onChange = vi.fn();
    const { rerender } = render(<ColorEditor value={PRESET} onChange={onChange} />);
    openCustom();
    fireEvent.change(hexField(), { target: { value: '#abcdef' } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('#ABCDEF');
    rerender(<ColorEditor value="#ABCDEF" onChange={onChange} />);
    expect(hexField().value).toBe('#abcdef');
    expect(channel('R').value).toBe('171');
  });

  it('updates the fields when value changes', () => {
    const { rerender } = render(<ColorEditor value={CUSTOM} onChange={() => {}} />);
    rerender(<ColorEditor value="#FF0080" onChange={() => {}} />);
    expect(hexField().value).toBe('#FF0080');
    expect([channel('R').value, channel('G').value, channel('B').value]).toEqual(['255', '0', '128']);
  });

  it('applies valid R, G, B input and flags an out-of-range value', () => {
    const onChange = vi.fn();
    render(<ColorEditor value={CUSTOM} onChange={onChange} />);
    fireEvent.change(channel('R'), { target: { value: '255' } });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('#FF3456');
    fireEvent.change(channel('G'), { target: { value: '300' } });
    expect(screen.getByText('Each value must be 0–255')).toBeTruthy();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('opens and closes the custom fields with Custom…', () => {
    render(<ColorEditor value={PRESET} onChange={() => {}} />);
    expect(screen.queryByLabelText('Hex color')).toBeNull();
    openCustom();
    expect(hexField()).toBeTruthy();
    openCustom();
    expect(screen.queryByLabelText('Hex color')).toBeNull();
  });

  it('starts with the custom fields open for a non-preset color', () => {
    render(<ColorEditor value={CUSTOM} onChange={() => {}} />);
    expect(hexField().value).toBe(CUSTOM);
  });

  it('applies a preset swatch', () => {
    const onChange = vi.fn();
    render(<ColorEditor value={PRESET} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Use #1D9E75'));
    expect(onChange).toHaveBeenCalledExactlyOnceWith('#1D9E75');
  });
});
