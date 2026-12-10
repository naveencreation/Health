import React, { useCallback, useMemo, useState } from 'react';
import { PanResponder, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CountUp, PressableScale, StaggerIn } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { dateKey, toDateString } from '@/utils/dateUtils';
import { WeightUnit } from '@/utils/units';
import { CalendarMonth, MonthCalendar } from '../components/MonthCalendar';
import { useTraining } from '../hooks/useTraining';
import { useOptionalStartWorkout } from '../hooks/useStartWorkout';
import { defaultBackdatedTime } from '../services/backdate';
import { sessionDurationSec } from '@/services/domain/trainingMath';
import { formatSessionDate, formatTimedSet, formatVolume } from '../services/trainingFormat';
import { SessionExercise, WorkoutSession } from '../types/training.types';

export interface WorkoutHistoryScreenProps {
  onBack: () => void;
  onSelectSession: (sessionId: string) => void;
  hideHeader?: boolean;
  backLabel?: string;
}

/** Visible exercise lines on a workout card before "+N more". */
const CARD_LINES = 4;

const inMonth = (sessions: WorkoutSession[], c: CalendarMonth) => {
  const prefix = dateKey(c.year, c.month, 1).slice(0, 7);
  return sessions
    .filter(s => s.date.slice(0, 7) === prefix)
    .sort((a, b) => (Date.parse(b.startedAt) || 0) - (Date.parse(a.startedAt) || 0));
};

const totals = (list: WorkoutSession[]) => ({
  n: list.length,
  sec: list.reduce((a, s) => a + sessionDurationSec(s.durationSec || 0, s.exercises), 0),
  sets: list.reduce((a, s) => a + (s.completedSets || 0), 0),
  volumeKg: list.reduce((a, s) => a + (Number(s.totalVolumeKg) || 0), 0),
});

/** "1h 05", "45m". */
export function formatTotalTime(sec: number): string {
  const m = Math.max(0, Math.round(sec / 60));
  const h = Math.floor(m / 60);
  return h ? `${h}h ${String(m % 60).padStart(2, '0')}` : `${m}m`;
}

const workingSets = (ex: SessionExercise) => ex.sets.filter(s => s.done && s.kind !== 'W');

function topSetText(ex: SessionExercise, unit: WeightUnit): string {
  let best: SessionExercise['sets'][number] | null = null;
  for (const s of workingSets(ex)) {
    if (
      !best ||
      (s.weightKg ?? 0) > (best.weightKg ?? 0) ||
      ((s.weightKg ?? 0) === (best.weightKg ?? 0) && (s.reps ?? 0) > (best.reps ?? 0))
    ) {
      best = s;
    }
  }
  if (!best) return '';
  if (best.durationSec && !best.reps) return formatTimedSet(best);
  if (best.weightKg) {
    const w = unit === 'lbs' ? best.weightKg * 2.20462 : best.weightKg;
    return `${+w.toFixed(1)} ${unit === 'lbs' ? 'lb' : 'kg'} × ${best.reps ?? 0}`;
  }
  return `${best.reps ?? 0} reps`;
}

export const WorkoutHistoryScreen: React.FC<WorkoutHistoryScreenProps> = ({
  onBack,
  onSelectSession,
  hideHeader = false,
  backLabel = 'Back to training',
}) => {
  const { userGoals } = useGoals();
  const { sessions } = useTraining();
  const { start } = useOptionalStartWorkout();
  const [nowMs] = useState(() => Date.now());
  const todayKey = toDateString(new Date(nowMs));
  const currentMonthKey = todayKey.slice(0, 7);
  const [cursor, setCursor] = useState<CalendarMonth>(() => {
    const d = new Date(nowMs);
    return { year: d.getFullYear(), month: d.getMonth() };
  });
  const [dayOpen, setDayOpen] = useState<string | null>(null);

  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const activeSessions = useMemo(() => sessions.filter(s => !s.deleted), [sessions]);

  const monthList = useMemo(() => inMonth(activeSessions, cursor), [activeSessions, cursor]);
  const prevList = useMemo(() => {
    const p = new Date(cursor.year, cursor.month - 1, 1);
    return inMonth(activeSessions, { year: p.getFullYear(), month: p.getMonth() });
  }, [activeSessions, cursor]);
  const t = totals(monthList);
  const delta = t.n - prevList.length;

  const atCurrent = dateKey(cursor.year, cursor.month, 1).slice(0, 7) >= currentMonthKey;
  const stepMonth = useCallback(
    (d: number) => {
      setCursor(prev => {
        const next = new Date(prev.year, prev.month + d, 1);
        const key = dateKey(next.getFullYear(), next.getMonth(), 1).slice(0, 7);
        if (key > currentMonthKey) return prev;
        return { year: next.getFullYear(), month: next.getMonth() };
      });
    },
    [currentMonthKey]
  );
  // Horizontal swipe changes month; a mostly-vertical drag stays with the scroll view
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > 60 && Math.abs(g.vx) > 0.3) stepMonth(g.dx < 0 ? 1 : -1);
        },
      }),
    [stepMonth]
  );

  const daySessions = useMemo(
    () => (dayOpen ? activeSessions.filter(s => s.date === dayOpen) : []),
    [activeSessions, dayOpen]
  );
  const dayTotals = totals(daySessions);
  const dayExercises = daySessions.reduce((a, s) => a + s.exercises.length, 0);

  const openSession = (id: string) => {
    setDayOpen(null);
    onSelectSession(id);
  };

  const renderCard = (s: WorkoutSession) => {
    const d = new Date(`${s.date}T12:00:00`);
    const lines = s.exercises.slice(0, CARD_LINES);
    const more = s.exercises.length - lines.length;
    const dayName = formatSessionDate(s.date).slice(0, 3).toUpperCase();
    const meta = `${s.exercises.length} ${s.exercises.length === 1 ? 'exercise' : 'exercises'} · ${s.completedSets} sets · ${formatVolume(s.totalVolumeKg, weightUnit)}`;
    return (
      <PressableScale
        key={s.id}
        size="large"
        onPress={() => onSelectSession(s.id)}
        style={styles.wcard}
        accessibilityRole="button"
        accessibilityLabel={`${s.name}, ${formatSessionDate(s.date)}, ${meta}${
          s.prCount > 0 ? `, ${s.prCount} personal ${s.prCount === 1 ? 'record' : 'records'}` : ''
        }${s.backdated ? ', backdated' : ''}`}
        testID={`history-item-${s.id}`}
      >
        <View style={styles.wdate}>
          <Text style={styles.wdateDow}>{dayName}</Text>
          <Text style={styles.wdateNum}>{d.getDate()}</Text>
        </View>
        <View style={styles.wbody}>
          <View style={styles.wtitleRow}>
            <Text style={styles.wname} numberOfLines={1}>
              {s.name}
            </Text>
            {s.backdated ? <Text style={styles.tag}>Backdated</Text> : null}
            {s.prCount > 0 ? (
              <View style={styles.prChip}>
                <Ionicons name="trophy" size={12} color={Colors.warningDark} />
                <Text style={styles.prChipText}>{s.prCount}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.wmeta}>{meta}</Text>
          <View style={styles.wtime}>
            <Ionicons name="time-outline" size={13} color={Colors.textMuted} />
            <Text style={styles.wmeta}>
              {Math.round(sessionDurationSec(s.durationSec, s.exercises) / 60)} min
            </Text>
          </View>
          <View style={styles.wlines}>
            {lines.map(ex => {
              const isPr = (s.prRecords ?? []).some(p => p.exerciseId === ex.exerciseId);
              return (
                <View key={ex.uid} style={styles.wline}>
                  <Text style={styles.wlineCount}>{workingSets(ex).length}×</Text>
                  <Text style={styles.wlineName} numberOfLines={1}>
                    {ex.name}
                  </Text>
                  {isPr ? (
                    <View style={styles.prBadge}>
                      <Text style={styles.prBadgeText}>PR</Text>
                    </View>
                  ) : null}
                  <Text style={styles.wlineTop}>{topSetText(ex, weightUnit)}</Text>
                </View>
              );
            })}
            {more > 0 ? <Text style={styles.wmore}>+{more} more</Text> : null}
          </View>
        </View>
      </PressableScale>
    );
  };

  const vol = formatVolume(t.volumeKg, weightUnit);

  return (
    <View style={styles.container} testID="workout-history-screen">
      {!hideHeader ? (
        <SubScreenHeader title="History" backLabel={backLabel} onBack={onBack} />
      ) : null}

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        {...pan.panHandlers}
      >
        <MonthCalendar
          sessions={activeSessions}
          cursor={cursor}
          onCursorChange={setCursor}
          onSelectDate={setDayOpen}
          todayKey={todayKey}
        >
          <View style={styles.stats} testID="history-month-stats">
            <Stat label="WORKOUTS">
              <View style={styles.statInline}>
                <CountUp to={t.n} style={styles.statVal} />
                {prevList.length > 0 || t.n > 0 ? (
                  <View style={styles.delta}>
                    <Ionicons
                      name={delta >= 0 ? 'arrow-up' : 'arrow-down'}
                      size={11}
                      color={delta >= 0 ? Colors.successDark : Colors.errorDark}
                    />
                    <Text
                      style={[
                        styles.deltaText,
                        { color: delta >= 0 ? Colors.successDark : Colors.errorDark },
                      ]}
                    >
                      {Math.abs(delta)}
                    </Text>
                  </View>
                ) : null}
              </View>
            </Stat>
            <Stat label="TIME">
              <Text style={styles.statVal}>{t.sec ? formatTotalTime(t.sec) : '0m'}</Text>
            </Stat>
            <Stat label="SETS">
              <CountUp to={t.sets} style={styles.statVal} />
            </Stat>
            <Stat label="VOLUME">
              <Text style={styles.statVal} numberOfLines={1}>
                {vol}
              </Text>
            </Stat>
          </View>
        </MonthCalendar>

        {monthList.length ? (
          <>
            <Text style={styles.sectionLabel} accessibilityRole="header">
              {monthList.length} {monthList.length === 1 ? 'WORKOUT' : 'WORKOUTS'}
            </Text>
            <StaggerIn key={`${cursor.year}-${cursor.month}`} style={styles.cards}>
              {monthList.map(renderCard)}
            </StaggerIn>
          </>
        ) : sessions.length === 0 || activeSessions.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title="No workouts yet"
            body="Finish a workout and it will show up here with your totals."
            actions={[{ label: 'Start a workout', onPress: () => start({ kind: 'empty' }) }]}
            testID="history-empty"
          />
        ) : (
          <EmptyState
            icon="calendar-outline"
            title="No workouts this month"
            body={
              atCurrent
                ? 'Your next workout will show up here.'
                : 'Swipe sideways or use the arrows to see other months.'
            }
            testID="history-empty"
          />
        )}
      </ScrollView>

      <BottomSheet
        visible={dayOpen !== null}
        onClose={() => setDayOpen(null)}
        title={dayOpen ? formatSessionDate(dayOpen) : ''}
        testID="history-day-sheet"
      >
        <View style={styles.dayTiles}>
          <Tile label="EXERCISES" value={String(dayExercises)} />
          <Tile label="SETS" value={String(dayTotals.sets)} />
          <Tile label="VOLUME" value={formatVolume(dayTotals.volumeKg, weightUnit)} />
          <Tile label="TIME" value={`${Math.round(dayTotals.sec / 60)}m`} />
        </View>
        {daySessions.length ? (
          <>
            <Text style={styles.dayHint}>Tap an exercise to fix its sets.</Text>
            {daySessions.map(s => (
              <View key={s.id} style={styles.daySession}>
                <PressableScale
                  onPress={() => openSession(s.id)}
                  style={styles.dayHead}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${s.name}`}
                  testID={`day-open-${s.id}`}
                >
                  <Text style={styles.dayName} numberOfLines={1}>
                    {s.name}
                  </Text>
                  <Ionicons name="expand-outline" size={18} color={Colors.textSecondary} />
                </PressableScale>
                {s.exercises.map(ex => (
                  <PressableScale
                    key={ex.uid}
                    onPress={() => openSession(s.id)}
                    style={styles.dayEx}
                    accessibilityRole="button"
                    accessibilityLabel={`${ex.name}, fix its sets`}
                  >
                    <View style={styles.flex1}>
                      <Text style={styles.dayExName} numberOfLines={1}>
                        {ex.name}
                      </Text>
                      <Text style={styles.wmeta}>
                        {workingSets(ex).length} sets · {topSetText(ex, weightUnit)}
                      </Text>
                    </View>
                    <Ionicons name="create-outline" size={18} color={Colors.textMuted} />
                  </PressableScale>
                ))}
              </View>
            ))}
          </>
        ) : (
          <Text style={styles.dayRest}>Rest day, nothing logged.</Text>
        )}
        {dayOpen && dayOpen <= todayKey ? (
          <View style={styles.dayFoot}>
            <Button
              label="Log a workout"
              variant="secondary"
              onPress={() => {
                const dateStr = dayOpen;
                setDayOpen(null);
                start({ kind: 'backdated', dateStr, timeStr: defaultBackdatedTime() });
              }}
              testID="history-day-log"
            />
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
};

const Stat: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <View style={styles.stat}>
    <Text style={styles.statKey}>{label}</Text>
    {children}
  </View>
);

const Tile: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.tile}>
    <Text style={styles.statKey}>{label}</Text>
    <Text style={styles.statVal} numberOfLines={1}>
      {value}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  flex1: { flex: 1 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, minWidth: 0 },
  statInline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statKey: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  statVal: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  delta: { flexDirection: 'row', alignItems: 'center' },
  deltaText: { fontFamily: Fonts.urbanist.bold, fontSize: 11 },
  sectionLabel: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.6,
    color: Colors.textSecondary,
    marginTop: 8,
  },
  cards: { gap: 10 },
  wcard: {
    flexDirection: 'row',
    gap: 12,
    padding: 14,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  wdate: { width: 40, alignItems: 'center' },
  wdateDow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: Colors.textSecondary,
  },
  wdateNum: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    color: Colors.trainingDark,
    fontVariant: ['tabular-nums'],
  },
  wbody: { flex: 1, minWidth: 0, gap: 2 },
  wtitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  wname: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  tag: { fontFamily: Fonts.urbanist.semiBold, fontSize: 11, color: Colors.textMuted },
  wmeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  wtime: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  prChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: ControlRadii.pill,
    borderCurve: 'continuous',
    backgroundColor: Colors.warningLight,
  },
  prChipText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    color: Colors.warningDark,
    fontVariant: ['tabular-nums'],
  },
  wlines: { marginTop: 8, gap: 4 },
  wline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wlineCount: {
    width: 26,
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  wlineName: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12.5,
    color: Colors.textPrimary,
  },
  wlineTop: {
    marginLeft: 'auto',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  wmore: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: Colors.textMuted },
  prBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
    borderCurve: 'continuous',
    backgroundColor: Colors.warningLight,
  },
  prBadgeText: { fontFamily: Fonts.urbanist.bold, fontSize: 10, color: Colors.warningDark },
  dayTiles: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    minWidth: 0,
    padding: 10,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceContainer,
  },
  dayHint: {
    marginTop: 12,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  daySession: {
    marginTop: 10,
    padding: 12,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  dayHead: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dayName: { flex: 1, fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  dayEx: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayExName: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13.5, color: Colors.textPrimary },
  dayRest: {
    marginTop: 16,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textSecondary,
  },
  dayFoot: { marginTop: 14 },
});
