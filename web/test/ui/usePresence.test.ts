// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePresence } from '../../src/ui/common/usePresence';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('usePresence', () => {
  it('starts unmounted when closed', () => {
    const { result } = renderHook(({ open }) => usePresence(open, 200), { initialProps: { open: false } });
    expect(result.current).toMatchObject({ mounted: false, leaving: false });
  });

  it('mounts immediately on open and not leaving', () => {
    const { result, rerender } = renderHook(({ open }) => usePresence(open, 200), { initialProps: { open: false } });
    rerender({ open: true });
    expect(result.current).toMatchObject({ mounted: true, leaving: false });
  });

  it('keeps mounted and leaving for the duration after close', () => {
    const { result, rerender } = renderHook(({ open }) => usePresence(open, 200), { initialProps: { open: true } });
    rerender({ open: false });
    expect(result.current).toMatchObject({ mounted: true, leaving: true });
    act(() => vi.advanceTimersByTime(199));
    expect(result.current.mounted).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toMatchObject({ mounted: false, leaving: false });
  });

  it('cancels the exit when reopened during it', () => {
    const { result, rerender } = renderHook(({ open }) => usePresence(open, 200), { initialProps: { open: true } });
    rerender({ open: false });
    act(() => vi.advanceTimersByTime(100));
    rerender({ open: true });
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toMatchObject({ mounted: true, leaving: false });
  });

  it('counts each open, including a reopen during the exit, so content can be keyed fresh', () => {
    const { result, rerender } = renderHook(({ open }) => usePresence(open, 200), { initialProps: { open: false } });
    expect(result.current.openCount).toBe(0);
    rerender({ open: true });
    expect(result.current.openCount).toBe(1);
    rerender({ open: false });
    expect(result.current.openCount).toBe(1);
    act(() => vi.advanceTimersByTime(100));
    rerender({ open: true });
    expect(result.current).toMatchObject({ mounted: true, leaving: false, openCount: 2 });
  });
});
