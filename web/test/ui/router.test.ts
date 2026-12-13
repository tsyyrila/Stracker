// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { back, navigate } from '../../src/router';

describe('router', () => {
  it('parses segments and query from the hash', () => {
    navigate('/history/session/7?tab=sets&x=a%20b', { replace: true });
    expect(location.hash).toBe('#/history/session/7?tab=sets&x=a%20b');
  });

  it('push increments history.state.idx and replace keeps it', () => {
    navigate('/workout', { replace: true });
    const start: number = history.state.idx;
    navigate('/history');
    expect(history.state.idx).toBe(start + 1);
    navigate('/stats', { replace: true });
    expect(history.state.idx).toBe(start + 1);
    expect(location.hash).toBe('#/stats');
  });

  it('back goes to the fallback by replacing when there is no in-app entry', () => {
    history.replaceState({ idx: 0 }, '');
    back('/programs');
    expect(location.hash).toBe('#/programs');
    expect(history.state.idx).toBe(0);
  });

  it('back calls history.back when an in-app entry exists', async () => {
    navigate('/workout', { replace: true });
    navigate('/history');
    const popped = new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }));
    back();
    await popped;
    expect(location.hash).toBe('#/workout');
  });
});
