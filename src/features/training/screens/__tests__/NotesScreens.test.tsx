import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('@/context', () => ({
  useAuth: () => ({ currentUser: null }),
  useGoals: () => ({ userGoals: { weightUnit: 'kg', name: 'Asha' } }),
}));
jest.mock('../../hooks/useTraining', () => ({
  useTraining: () => ({
    customExercises: [],
    settings: { weeklyWorkoutGoal: 4 },
    updateSettings: jest.fn(),
    activeGym: { equipment: [] },
    sessions: [
      { id: 's1', date: '2026-03-02', totalVolumeKg: 1200, durationSec: 3600, exercises: [] },
    ],
  }),
}));

import { NotesScreen } from '../NotesScreen';
import { NoteEditorScreen } from '../NoteEditorScreen';
import { journalStore } from '../../services/trainingLocal';

describe('Journal screens', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    journalStore.resetCache();
  });

  it('saves a note from the editor and lists it', async () => {
    const onBack = jest.fn();
    const editor = await render(<NoteEditorScreen onBack={onBack} />);
    await fireEvent.press(editor.getByTestId('note-save'));
    expect(journalStore.get('guest').notes).toHaveLength(0);
    await fireEvent.changeText(editor.getByTestId('note-text'), 'Squat felt heavy\nknee tight');
    await fireEvent.press(editor.getByTestId('note-save'));
    await waitFor(() => expect(journalStore.get('guest').notes).toHaveLength(1));
    expect(journalStore.get('guest').notes[0].text).toContain('Squat felt heavy');
    editor.unmount();
    const list = await render(<NotesScreen onBack={jest.fn()} onOpenEditor={jest.fn()} />);
    await waitFor(() => expect(list.getByText('Squat felt heavy')).toBeTruthy());
  });
});
