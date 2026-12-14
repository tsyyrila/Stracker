// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '../../src/db/types';

vi.mock('../../src/ui/stats/BigThree', () => ({
  BigThree: ({ onPick }: { onPick: (id: number) => void }) => (
    <button type="button" onClick={() => onPick(1)}>overview</button>
  ),
}));
vi.mock('../../src/ui/stats/E1rmResults', () => ({ E1rmResults: () => <div>results</div> }));

const { E1rmTab } = await import('../../src/ui/stats/E1rmTab');

afterEach(cleanup);

const EXERCISES = [{ id: 1, name: 'Squat', type: 'COMPOUND', archived: false }] as Exercise[];

function renderTab() {
  render(<E1rmTab unit="KG" exercises={EXERCISES} />);
  fireEvent.click(screen.getByText('overview'));
}

describe('E1rmTab', () => {
  it('returns to the overview from the clear button', () => {
    renderTab();
    expect(screen.getByText('results')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear exercise' }));
    expect(screen.getByText('overview')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear exercise' })).toBeNull();
  });

  it('returns to the overview from the picker row, and not by dismissing the picker', () => {
    renderTab();
    fireEvent.click(screen.getAllByText('Squat')[0]);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByText('results')).toBeTruthy();
    fireEvent.click(screen.getAllByText('Squat')[0]);
    fireEvent.click(screen.getByText('Big three (overview)'));
    expect(screen.getByText('overview')).toBeTruthy();
  });
});
