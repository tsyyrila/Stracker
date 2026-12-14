// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { TemplateExerciseDetail } from '../../src/repo/templates';
import { ExerciseBlock } from '../../src/ui/program/ExerciseBlock';

const setNotes = vi.hoisted(() => vi.fn());
vi.mock('../../src/db/client', () => ({ api: { templates: { setExerciseNotes: setNotes } } }));

afterEach(cleanup);

function detail(notes: string): TemplateExerciseDetail {
  return {
    templateExercise: { id: 1, templateId: 1, exerciseId: 1, position: 0, restSeconds: null, notes },
    exercise: { id: 1, name: 'Curl', type: 'ISOLATION' },
    sets: [],
    plannedMaxKg: null,
  } as unknown as TemplateExerciseDetail;
}

// Stands in for the live query: a saved note flows back into the props.
function Harness({ initial }: { initial: string }) {
  const [notes, setNotesState] = useState(initial);
  setNotes.mockImplementation((_id: number, text: string) => {
    setNotesState(text.trim());
    return Promise.resolve();
  });
  return (
    <ExerciseBlock te={detail(notes)} unit="KG" trainingMaxPercent={null} expanded={false} onToggle={() => {}} onReplace={() => {}} onRemove={() => {}} />
  );
}

describe('exercise notes in the template editor', () => {
  it('shows no notes box without a note, only the add-note button', () => {
    render(<Harness initial="" />);
    expect(screen.queryByRole('button', { name: 'Exercise notes, open' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add note' })).toBeTruthy();
  });

  it('adds a note through the sheet and removes it again by clearing', async () => {
    render(<Harness initial="" />);
    fireEvent.click(screen.getByRole('button', { name: 'Add note' }));
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: 'Pause at the bottom' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Exercise notes, open' })).toBeTruthy());
    expect(screen.queryByRole('button', { name: 'Add note' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Notes'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Exercise notes, open' })).toBeNull());
    expect(screen.getByRole('button', { name: 'Add note' })).toBeTruthy();
  });
});
