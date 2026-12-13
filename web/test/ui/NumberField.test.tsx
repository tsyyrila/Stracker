// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NumberField } from '../../src/ui/common/NumberField';

afterEach(cleanup);

function input(): HTMLInputElement {
  return screen.getByRole('textbox') as HTMLInputElement;
}

function type(text: string): void {
  act(() => input().focus());
  fireEvent.change(input(), { target: { value: text } });
}

describe('NumberField', () => {
  it('commits typed text on blur', () => {
    const onChange = vi.fn();
    render(<NumberField value="10" onChange={onChange} />);
    type('12');
    expect(onChange).not.toHaveBeenCalled();
    act(() => input().blur());
    expect(onChange).toHaveBeenCalledExactlyOnceWith('12');
  });

  it('commits on Enter', () => {
    const onChange = vi.fn();
    render(<NumberField value="10" onChange={onChange} />);
    type('12');
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('12');
  });

  it('does not commit when the text is unchanged', () => {
    const onChange = vi.fn();
    render(<NumberField value="10" onChange={onChange} />);
    act(() => input().focus());
    act(() => input().blur());
    type('10');
    act(() => input().blur());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('resets to value when onChange rejects the text', () => {
    const onChange = vi.fn(() => false);
    render(<NumberField value="10" onChange={onChange} />);
    type('abc');
    act(() => input().blur());
    expect(onChange).toHaveBeenCalledWith('abc');
    expect(input().value).toBe('10');
  });

  it('does not overwrite the text while focused, then follows value after blur', () => {
    const { rerender } = render(<NumberField value="10" onChange={() => {}} />);
    type('12');
    rerender(<NumberField value="99" onChange={() => {}} />);
    expect(input().value).toBe('12');
    act(() => input().blur());
    rerender(<NumberField value="100" onChange={() => {}} />);
    expect(input().value).toBe('100');
  });

  it('follows value while not focused', () => {
    const { rerender } = render(<NumberField value="10" onChange={() => {}} />);
    rerender(<NumberField value="11" onChange={() => {}} />);
    expect(input().value).toBe('11');
  });

  it('commits on every step press', () => {
    const onChange = vi.fn();
    render(<NumberField value="10" step={2.5} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Increase'));
    expect(onChange).toHaveBeenLastCalledWith('12.5');
    expect(input().value).toBe('12.5');
    fireEvent.click(screen.getByLabelText('Decrease'));
    expect(onChange).toHaveBeenLastCalledWith('10');
  });

  it('stops stepping at min', () => {
    const onChange = vi.fn();
    render(<NumberField value="1" step={2} min={0} onChange={onChange} />);
    fireEvent.click(screen.getByLabelText('Decrease'));
    expect(onChange).toHaveBeenLastCalledWith('0');
  });

  it('commits a pending edit on unmount', () => {
    const onChange = vi.fn();
    const { unmount } = render(<NumberField value="10" onChange={onChange} />);
    type('7');
    unmount();
    expect(onChange).toHaveBeenCalledExactlyOnceWith('7');
  });

  it('commits a pending edit when the page is hidden', () => {
    const onChange = vi.fn();
    render(<NumberField value="10" onChange={onChange} />);
    type('8');
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(onChange).toHaveBeenCalledExactlyOnceWith('8');
  });

  it('calls the latest onChange from the unmount flush', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender, unmount } = render(<NumberField value="10" onChange={first} />);
    type('7');
    rerender(<NumberField value="10" onChange={second} />);
    unmount();
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledWith('7');
  });
});
