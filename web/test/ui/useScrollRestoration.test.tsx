// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { back, navigate } from '../../src/router';
import { useScrollRestoration } from '../../src/useScrollRestoration';

// jsdom does no layout: scroll offset and content height are kept per element and set by the tests.
const tops = new WeakMap<HTMLElement, number>();
const heights = new WeakMap<HTMLElement, number>();

beforeAll(() => {
  Object.defineProperties(HTMLElement.prototype, {
    scrollTop: { configurable: true, get: function (this: HTMLElement) { return tops.get(this) ?? 0; }, set: function (this: HTMLElement, v: number) { tops.set(this, v); } },
    scrollHeight: { configurable: true, get: function (this: HTMLElement) { return heights.get(this) ?? 0; } },
    clientHeight: { configurable: true, get: () => 100 },
  });
});

afterEach(cleanup);

function Shell() {
  const main = useRef<HTMLElement>(null);
  const [loaded, setLoaded] = useState(true);
  useScrollRestoration(main);
  return (
    <main ref={main}>
      <div className="screen-body" data-testid="body">
        {loaded ? <p>{location.hash}</p> : <p>loading</p>}
      </div>
      <button onClick={() => setLoaded(!loaded)}>toggle</button>
    </main>
  );
}

const body = () => screen.getByTestId('body');

function scrollTo(top: number): void {
  heights.set(body(), 2000);
  act(() => {
    tops.set(body(), top);
    fireEvent.scroll(body());
  });
}

async function goBack(): Promise<void> {
  const popped = new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }));
  await act(async () => {
    back();
    await popped;
  });
}

describe('useScrollRestoration', () => {
  it('opens a pushed screen at the top and restores the offset when going back', async () => {
    navigate('/programs', { replace: true });
    render(<Shell />);
    navigate('/programs/program/1');
    scrollTo(700);

    act(() => navigate('/programs/day/5'));
    expect(body().scrollTop).toBe(0);

    await goBack();
    expect(location.hash).toBe('#/programs/program/1');
    expect(body().scrollTop).toBe(700);
  });

  it('waits for the content to be tall enough before restoring', async () => {
    navigate('/programs', { replace: true });
    render(<Shell />);
    act(() => navigate('/programs/program/2'));
    scrollTo(900);
    act(() => navigate('/programs/day/6'));

    heights.set(body(), 50);
    await goBack();
    expect(body().scrollTop).toBe(0);

    heights.set(body(), 2000);
    fireEvent.click(screen.getByText('toggle'));
    await waitFor(() => expect(body().scrollTop).toBe(900));
  });

  it('starts a screen pushed after going back at the top', async () => {
    navigate('/programs', { replace: true });
    render(<Shell />);
    act(() => navigate('/programs/program/3'));
    scrollTo(500);
    act(() => navigate('/programs/day/7'));
    await goBack();
    expect(body().scrollTop).toBe(500);

    act(() => navigate('/programs/day/8'));
    expect(body().scrollTop).toBe(0);
  });
});
