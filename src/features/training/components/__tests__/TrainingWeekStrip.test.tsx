import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { TrainingWeekStrip } from '../TrainingWeekStrip';
import { parseDateString, SHORT_DAY_NAMES, toDateString } from '@/utils/dateUtils';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('@/navigation/OverlayContext', () => ({ useBackHandler: jest.fn() }));

const mockSetSelectedDate = jest.fn();
jest.mock('@/context', () => ({
  useDailyLog: () => ({ setSelectedDate: mockSetSelectedDate }),
}));

const dayOffset = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toDateString(d);
};

const label = (dateStr: string, selected = false) => {
  const d = parseDateString(dateStr);
  return `${selected ? 'Selected' : 'Select'} ${SHORT_DAY_NAMES[d.getDay()]} ${d.getDate()}`;
};

const session = (id: string, date: string, extra: object = {}) =>
  ({
    id,
    name: `Workout ${id}`,
    date,
    durationSec: 3120,
    totalVolumeKg: 10500,
    prCount: 0,
    deleted: false,
    ...extra,
  }) as any;

const setup = async (sessions: any[] = [], overrides: object = {}) => {
  const onOpenSession = jest.fn();
  const onLogPast = jest.fn();
  const utils = await render(
    <TrainingWeekStrip
      sessions={sessions}
      weightUnit="kg"
      onOpenSession={onOpenSession}
      onLogPast={onLogPast}
      {...overrides}
    />
  );
  return { ...utils, onOpenSession, onLogPast };
};

describe('TrainingWeekStrip', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows the week title and how many workouts fall in the visible week', async () => {
    const empty = await setup();
    expect(empty.getByText('This week')).toBeTruthy();
    expect(empty.getByText('0 workouts')).toBeTruthy();
    const one = await setup([session('a', toDateString())]);
    expect(one.getByText('1 workout')).toBeTruthy();
  });

  it('marks a day with a completed session and ignores deleted ones', async () => {
    const today = toDateString();
    const done = await setup([session('a', today)]);
    expect(done.getByLabelText(`${label(today, true)}, workout logged`)).toBeTruthy();
    const deleted = await setup([session('b', today, { deleted: true })]);
    expect(deleted.getAllByLabelText(label(today, true)).length).toBeGreaterThan(0);
    expect(deleted.queryAllByLabelText(/workout logged/)).toHaveLength(0);
  });

  it('lists the selected day sessions and opens one on press', async () => {
    const today = toDateString();
    const { getByText, getByLabelText, onOpenSession } = await setup([
      session('s1', today, { prCount: 2 }),
    ]);
    expect(getByText('Workout s1')).toBeTruthy();
    expect(getByText('52 min · 10.5 t')).toBeTruthy();
    expect(getByText('2 PR')).toBeTruthy();
    await fireEvent.press(getByLabelText(/^Workout s1/));
    expect(onOpenSession).toHaveBeenCalledWith('s1');
  });

  it('shows an empty line and Log workout for a past day with no session', async () => {
    const { getByText, getByLabelText, onLogPast } = await setup([session('s1', toDateString())]);
    await fireEvent.press(getByLabelText('Previous week'));
    // Pick a neighbouring day inside the same Monday-Sunday week as today - 7
    const base = parseDateString(dayOffset(-7));
    const neighbour = dayOffset(base.getDay() === 0 ? -8 : -6);
    await fireEvent.press(getByLabelText(label(neighbour)));
    const target = neighbour;
    expect(getByText('No workout logged')).toBeTruthy();
    await fireEvent.press(getByLabelText('Log workout'));
    expect(onLogPast).toHaveBeenCalledWith(target);
  });

  it('disables next week on the current week and moves back by 7 days', async () => {
    const { getByLabelText } = await setup();
    expect(getByLabelText('Next week').props.accessibilityState).toEqual({ disabled: true });
    await fireEvent.press(getByLabelText('Previous week'));
    expect(getByLabelText(label(dayOffset(-7), true))).toBeTruthy();
    expect(getByLabelText('Next week').props.accessibilityState).toEqual({ disabled: false });
    await fireEvent.press(getByLabelText('Return to today'));
    expect(getByLabelText(label(toDateString(), true))).toBeTruthy();
  });

  it('opens the month calendar and never touches the global selected date', async () => {
    const { getByLabelText, queryByTestId, findByLabelText } = await setup();
    await fireEvent.press(getByLabelText(/Change month/));
    expect(queryByTestId('calendar-panel')).toBeTruthy();
    expect((await findByLabelText('Next month')).props.accessibilityState).toEqual({
      disabled: true,
    });
    expect(mockSetSelectedDate).not.toHaveBeenCalled();
  });

  it('header follows the visible week', async () => {
    const { getByText, queryByText, getByLabelText } = await setup([
      session('old', dayOffset(-7)),
      session('old2', dayOffset(-7)),
    ]);
    expect(getByText('This week')).toBeTruthy();
    await fireEvent.press(getByLabelText('Previous week'));
    expect(getByText(/^Week of \d{1,2} [A-Z][a-z]{2}$/)).toBeTruthy();
    expect(queryByText('This week')).toBeNull();
    expect(getByText('2 workouts')).toBeTruthy();
  });
});
