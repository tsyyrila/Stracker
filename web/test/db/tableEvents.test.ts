import { describe, expect, it, vi } from 'vitest';
import { createTableEvents } from '../../src/db/tableEvents';

describe('table events', () => {
  it('tells every listener which tables were written', () => {
    const events = createTableEvents();
    const first = vi.fn();
    const second = vi.fn();
    events.subscribe(first);
    events.subscribe(second);
    events.notify(['exercise', 'exercise_muscle']);
    expect(first).toHaveBeenCalledWith(['exercise', 'exercise_muscle']);
    expect(second).toHaveBeenCalledWith(['exercise', 'exercise_muscle']);
  });

  it('stays silent when nothing was written', () => {
    const events = createTableEvents();
    const listener = vi.fn();
    events.subscribe(listener);
    events.notify([]);
    expect(listener).not.toHaveBeenCalled();
  });

  it('stops calling a listener after it unsubscribes', () => {
    const events = createTableEvents();
    const listener = vi.fn();
    const unsubscribe = events.subscribe(listener);
    unsubscribe();
    events.notify(['setting']);
    expect(listener).not.toHaveBeenCalled();
  });

  it('lets a listener unsubscribe another during a notification', () => {
    const events = createTableEvents();
    const second = vi.fn();
    let unsubscribeSecond = () => {};
    events.subscribe(() => unsubscribeSecond());
    unsubscribeSecond = events.subscribe(second);
    events.notify(['setting']);
    expect(second).toHaveBeenCalledTimes(1);
    events.notify(['setting']);
    expect(second).toHaveBeenCalledTimes(1);
  });
});
