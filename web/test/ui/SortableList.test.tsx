// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SortableList } from '../../src/ui/program/SortableList';

afterEach(cleanup);

interface Item { id: number }

const items: Item[] = [{ id: 1 }, { id: 2 }, { id: 3 }];

function renderList(onReorder: (ids: number[]) => void, list: Item[] = items) {
  return (
    <SortableList
      items={list}
      getKey={(item) => item.id}
      onReorder={onReorder}
      renderRow={(item) => (
        <div>
          <button type="button" data-grip aria-label={`grip ${item.id}`} />
          <span>row {item.id}</span>
        </div>
      )}
    />
  );
}

function grip(id: number): HTMLElement {
  return screen.getByLabelText(`grip ${id}`);
}

function rowLabels(): string[] {
  return screen.getAllByText(/^row /).map((el) => el.textContent ?? '');
}

describe('SortableList keyboard reordering', () => {
  it('moves a row down and reports the new order', () => {
    const onReorder = vi.fn();
    render(renderList(onReorder));
    act(() => grip(1).focus());
    fireEvent.keyDown(grip(1), { key: 'ArrowDown' });
    expect(onReorder).toHaveBeenCalledExactlyOnceWith([2, 1, 3]);
    expect(rowLabels()).toEqual(['row 2', 'row 1', 'row 3']);
  });

  it('moves a row up and reports the new order', () => {
    const onReorder = vi.fn();
    render(renderList(onReorder));
    fireEvent.keyDown(grip(3), { key: 'ArrowUp' });
    expect(onReorder).toHaveBeenCalledExactlyOnceWith([1, 3, 2]);
  });

  it('keeps focus on the moved row\'s grip', () => {
    render(renderList(vi.fn()));
    act(() => grip(1).focus());
    fireEvent.keyDown(grip(1), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(grip(1));
  });

  it('does nothing at the ends of the list', () => {
    const onReorder = vi.fn();
    render(renderList(onReorder));
    fireEvent.keyDown(grip(1), { key: 'ArrowUp' });
    fireEvent.keyDown(grip(3), { key: 'ArrowDown' });
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('ignores arrow keys that do not come from a grip', () => {
    const onReorder = vi.fn();
    render(renderList(onReorder));
    fireEvent.keyDown(screen.getByText('row 1'), { key: 'ArrowDown' });
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('follows a new items prop after a move', () => {
    const { rerender } = render(renderList(vi.fn()));
    fireEvent.keyDown(grip(1), { key: 'ArrowDown' });
    rerender(renderList(vi.fn(), [{ id: 3 }, { id: 2 }, { id: 1 }]));
    expect(rowLabels()).toEqual(['row 3', 'row 2', 'row 1']);
  });
});
