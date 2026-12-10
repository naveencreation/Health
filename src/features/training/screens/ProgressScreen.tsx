import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CountUp, PressableScale, ProgressFill, StaggerIn } from '@/components/motion';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useAuth, useDailyLog } from '@/context';
import { latestWeighIn } from '@/services/domain/weight';
import { kgToDisplay } from '@/utils/units';
import { useProgressData } from '../hooks/useProgressData';
import { latestRows, lengthUnitFor } from '../services/measurementFormat';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { setPrefs } from '../services/progressStore';
import { computeMedals } from '../services/medals';
import {
  ALL_MUSCLES,
  addDaysKey,
  buildHeatGrid,
  diffDays,
  computeTotals,
  daysSinceTrained,
  exerciseSeries,
  personalRecords,
  radarFromSets,
  radarSummary,
  ratioToTier,
  recoveryByMuscle,
  setsByMuscle,
  strengthLevel,
  trackedExercises,
  trainedDaysThisWeek,
  volumeInWindow,
  volumeSpark,
  weekSetBars,
  weekStartKey,
} from '../services/progressMath';
import { formatDurationMin, formatSessionDate, formatVolume } from '../services/trainingFormat';
import { computeWeeklyTrainingStreak } from '../services/trainingAnalytics';
import { useShareStats } from '../hooks/useShareStats';
import { monthKeyOf, monthName } from '../services/monthlyRecap';
import { TrainingBarChart } from '../components/TrainingBarChart';
import { MuscleId } from '../types/training.types';
import {
  BigNumber,
  ChipRow,
  DeltaBadge,
  Eyebrow,
  Hint,
  ProgressCard,
  Sparkline,
  kit,
} from '../components/progress/ProgressKit';
import { HeatGrid } from '../components/progress/HeatGrid';
import { HeatLegend, MuscleFigures } from '../components/progress/MuscleFigures';
import { RadarChart } from '../components/progress/RadarChart';
import { PhotoTile } from '../components/progress/PhotoTile';
import { ShareProgressSheet } from '../components/progress/ShareProgressSheet';

export type ProgressTarget =
  | 'strengthAnalytics'
  | 'bodyweight'
  | 'timeline'
  | 'moments'
  | 'recap'
  | 'medals'
  | 'measurements'
  | 'history'
  | 'muscleHeatmap'
  | 'exerciseProgress';

export interface ProgressScreenProps {
  onBack: () => void;
  hideHeader?: boolean;
  onOpen: (target: ProgressTarget, exerciseId?: string) => void;
  /** Starts a workout (the empty-state check list) */
  onStartWorkout?: () => void;
}

type MapRange = 'week' | '30d';
type MapView = 'volume' | 'recovery' | 'untrained';
type MapMode = MapRange | 'recovery' | 'untrained';
const RANGE_OPTIONS: { value: MapRange; label: string }[] = [
  { value: 'week', label: 'Week' },
  { value: '30d', label: '30D' },
];
const VIEW_OPTIONS: { value: MapView; label: string }[] = [
  { value: 'volume', label: 'Volume' },
  { value: 'recovery', label: 'Recovery' },
  { value: 'untrained', label: 'Untrained' },
];
const TARGET_PRESETS = [6, 10, 12, 16, 20];
const SPEEDS: { label: string; value: number; hint: string }[] = [
  { label: 'Slower', value: 1.35, hint: 'Longer to bounce back (age, sleep debt, hard weeks)' },
  { label: 'Normal', value: 1, hint: 'Most people' },
  { label: 'Faster', value: 0.75, hint: 'Recover quickly between sessions' },
];
const muscleLabel = (m: MuscleId) => MUSCLE_METADATA.find(x => x.id === m)?.label ?? m;
const hoursText = (h: number) => (h < 48 ? `${h} h` : `${Math.round(h / 24)} days`);

export const ProgressScreen: React.FC<ProgressScreenProps> = ({
  onBack,
  hideHeader,
  onOpen,
  onStartWorkout,
}) => {
  const d = useProgressData();
  const { sessions, lookup, todayKey, unit, unitLabel, settings, store } = d;
  const [nowMs] = useState(() => Date.now());
  const [range, setRange] = useState<MapRange>('week');
  const [view, setView] = useState<MapView>('volume');
  const mode: MapMode = view === 'volume' ? range : view;
  const [sel, setSel] = useState<MuscleId | null>(null);
  const [setsOpen, setSetsOpen] = useState(false);
  const [radarSel, setRadarSel] = useState<number | null>(null);
  const [strengthId, setStrengthId] = useState<string | null>(null);
  const [prAll, setPrAll] = useState(false);
  const [prQuery, setPrQuery] = useState('');
  const [sheet, setSheet] = useState<null | 'share' | 'target' | 'speed' | 'pick' | 'day'>(null);
  const [dayKey, setDayKey] = useState<string | null>(null);

  const has = sessions.length > 0;
  const target = settings.muscleSetTarget ?? 10;
  const totals = useMemo(() => computeTotals(sessions), [sessions]);
  const weekGoal = Math.max(1, settings.weeklyWorkoutGoal || 3);
  const streak = useMemo(
    () => computeWeeklyTrainingStreak(sessions, weekGoal),
    [sessions, weekGoal]
  );
  const heat = useMemo(() => buildHeatGrid(sessions, todayKey, 12), [sessions, todayKey]);
  const weekDays = trainedDaysThisWeek(sessions, todayKey);

  const v30 = volumeInWindow(sessions, todayKey, 30);
  const vPrev = volumeInWindow(sessions, addDaysKey(todayKey, -30), 30);
  const volPct = vPrev > 0 && v30 > 0 ? Math.round((v30 / vPrev - 1) * 100) : null;
  const spark = useMemo(() => volumeSpark(sessions, todayKey), [sessions, todayKey]);
  const { dailyLogs } = useDailyLog();
  const { currentUser } = useAuth();
  const latestWeight = useMemo(() => latestWeighIn(dailyLogs), [dailyLogs]);

  // Muscle map
  const mapStart = mode === '30d' ? addDaysKey(todayKey, -29) : weekStartKey(todayKey);
  const mapTarget = mode === '30d' ? (target * 30) / 7 : target;
  const sets = useMemo(
    () => setsByMuscle(sessions, lookup, mapStart, todayKey),
    [sessions, lookup, mapStart, todayKey]
  );
  const recovery = useMemo(
    () => recoveryByMuscle(sessions, lookup, nowMs, store.prefs.recoverySpeed),
    [sessions, lookup, nowMs, store.prefs.recoverySpeed]
  );
  const since = useMemo(
    () => daysSinceTrained(sessions, lookup, todayKey),
    [sessions, lookup, todayKey]
  );

  const tiers = useMemo(() => {
    const out: Partial<Record<MuscleId, 0 | 1 | 2 | 3 | 4>> = {};
    for (const m of ALL_MUSCLES) {
      if (mode === 'recovery') out[m] = has ? ratioToTier(1 - recovery[m].pct) : 0;
      else if (mode === 'untrained') {
        const n = since[m];
        out[m] = n === null ? 0 : n <= 1 ? 4 : n <= 5 ? 3 : n <= 9 ? 2 : n <= 15 ? 1 : 0;
      } else out[m] = ratioToTier((sets[m] ?? 0) / mapTarget);
    }
    return out;
  }, [mode, has, recovery, since, sets, mapTarget]);

  const behind = ALL_MUSCLES.filter(m => (sets[m] ?? 0) < mapTarget / 3 && m !== 'adductors').slice(
    0,
    3
  );
  const onTarget = ALL_MUSCLES.filter(m => (sets[m] ?? 0) >= mapTarget).length;
  const avgRecovered = Math.round(
    (ALL_MUSCLES.reduce((n, m) => n + recovery[m].pct, 0) / ALL_MUSCLES.length) * 100
  );
  const stillRecovering = ALL_MUSCLES.filter(m => recovery[m].pct < 0.8).sort(
    (a, b) => recovery[a].pct - recovery[b].pct
  );
  const waiting = ALL_MUSCLES.filter(
    m => m !== 'adductors' && (since[m] === null || (since[m] as number) >= 7)
  )
    .sort(
      (a, b) =>
        (since[b] === null ? 999 : (since[b] as number)) -
        (since[a] === null ? 999 : (since[a] as number))
    )
    .slice(0, 3);

  let readout = '';
  let caption = '';
  if (!has) caption = 'Log a session and your body starts lighting up here.';
  else if (mode === 'week' || mode === '30d') {
    if (sel)
      readout = `${muscleLabel(sel)}: ${Math.round(sets[sel] ?? 0)} sets, ${Math.round(((sets[sel] ?? 0) / mapTarget) * 100)}% of target`;
    else
      caption =
        mode === 'week' && behind.length
          ? `Falling behind: ${behind.map(muscleLabel).join(', ')}`
          : 'Tap a muscle to see what it got.';
  } else if (mode === 'recovery') {
    if (sel) {
      const r = recovery[sel];
      readout = `${muscleLabel(sel)}: ${Math.round(r.pct * 100)}% recovered. ${r.pct >= 0.8 ? 'Ready to train it again' : `Recovering in ${hoursText(r.t50)}, ready in ${hoursText(r.t80)}`}`;
    } else
      caption = `Body ${avgRecovered}% recovered. ${stillRecovering.length ? `Still recovering: ${stillRecovering.slice(0, 3).map(muscleLabel).join(', ')}` : 'Everything is recovered. Good day to train anything.'}`;
  } else if (sel) {
    const n = since[sel];
    readout = `${muscleLabel(sel)}: ${n === null ? 'not trained yet' : n === 0 ? 'trained today' : n === 1 ? 'trained yesterday' : `trained ${n} days ago`}`;
  } else
    caption = waiting.length
      ? `Waiting the longest: ${waiting.map(muscleLabel).join(' · ')}`
      : 'Every muscle got work this week. Nice.';

  const radar = useMemo(
    () => radarFromSets(setsByMuscle(sessions, lookup, addDaysKey(todayKey, -29), todayKey)),
    [sessions, lookup, todayKey]
  );
  // Same threshold as radarSummary: below it there is no balance to draw yet
  const radarHasData = radar.reduce((n, a) => n + a.sets, 0) >= 12;
  const weekBars = useMemo(() => weekSetBars(sessions, todayKey), [sessions, todayKey]);
  const weekSets = weekBars.reduce((n, b) => n + b.sets, 0);

  // Strength
  const tracked = useMemo(() => trackedExercises(sessions), [sessions]);
  const exId = tracked.find(t => t.id === strengthId)?.id ?? tracked[0]?.id;
  const series = useMemo(
    () => (exId ? exerciseSeries(sessions, exId).slice(-24) : []),
    [sessions, exId]
  );
  const records = useMemo(() => personalRecords(sessions), [sessions]);
  const medals = useMemo(
    () => computeMedals({ sessions, routines: d.routines }),
    [sessions, d.routines]
  );
  const wonCount = medals.filter(m => m.won).length;
  const prList = prAll
    ? records.filter(
        r => !prQuery.trim() || r.name.toLowerCase().includes(prQuery.trim().toLowerCase())
      )
    : records.slice(0, 5);

  // Local extras
  const photos = store.photos;
  const photoDue = photos.length
    ? store.prefs.photoRemindDays - diffDays(todayKey, photos[photos.length - 1].date)
    : null;
  const measureRows = useMemo(
    () => latestRows(store.measurements, lengthUnitFor(d.heightUnit)),
    [store.measurements, d.heightUnit]
  );

  const shareStats = useShareStats();

  const setup = [
    { label: 'Log your first workout', done: has, onPress: onStartWorkout },
    {
      label: 'Write down your body weight',
      done: latestWeight !== null,
      onPress: () => onOpen('bodyweight'),
    },
    {
      label: 'Take your measurements',
      done: measureRows.length > 0,
      onPress: () => onOpen('measurements'),
    },
    {
      label: 'Take your first progress photo',
      done: photos.length > 0,
      onPress: () => onOpen('timeline'),
    },
  ];
  const setupOpen = setup.some(s => !s.done);
  const setupCard = setupOpen ? (
    <ProgressCard testID="progress-setup">
      <Text style={kit.headline}>Fill these in and the rest of the page fills itself</Text>
      <Hint>
        Every number here comes from what you log.{' '}
        {currentUser && !currentUser.isGuest ? 'Saved to your account.' : 'Saved on this phone.'}
      </Hint>
      {setup.map(s => (
        <PressableScale
          key={s.label}
          disabled={s.done || !s.onPress}
          onPress={s.onPress}
          accessibilityRole="button"
          accessibilityLabel={`${s.label}${s.done ? ', done' : ''}`}
          style={kit.rowBtn}
        >
          <View style={[styles.check, s.done && styles.checkDone]}>
            {s.done ? <Ionicons name="checkmark" size={15} color={Colors.onPrimary} /> : null}
          </View>
          <Text style={[kit.rowTitle, { flex: 1 }, s.done && { color: Colors.textMuted }]}>
            {s.label}
          </Text>
          {s.done ? null : <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />}
        </PressableScale>
      ))}
    </ProgressCard>
  ) : null;

  const daySessions = dayKey ? sessions.filter(s => s.date === dayKey) : [];
  const recapMonth = monthName(monthKeyOf(todayKey));

  return (
    <View style={kit.screen} testID="progress-screen">
      {!hideHeader ? (
        <SubScreenHeader title="Progress" backLabel="Back to training" onBack={onBack} />
      ) : null}
      <ScrollView contentContainerStyle={kit.content}>
        <StaggerIn style={styles.stack}>
          <View style={kit.row}>
            {hideHeader ? <Text style={styles.h1}>Progress</Text> : <View style={{ flex: 1 }} />}
            <View style={styles.pill} accessibilityRole="toolbar">
              {has ? (
                <PressableScale
                  onPress={() => onOpen('history')}
                  accessibilityRole="button"
                  accessibilityLabel="History"
                  style={styles.pillBtn}
                >
                  <Ionicons name="time-outline" size={20} color={Colors.textPrimary} />
                </PressableScale>
              ) : null}
              <PressableScale
                onPress={() => setSheet('share')}
                accessibilityRole="button"
                accessibilityLabel="Share"
                style={[styles.pillBtn, styles.pillAccent]}
                testID="progress-share-open"
              >
                <Ionicons name="share-outline" size={19} color={Colors.trainingDark} />
                <Text style={styles.pillText}>Share</Text>
              </PressableScale>
            </View>
          </View>

          {sessions.length < 3 ? setupCard : null}

          <View style={styles.tiles}>
            <ProgressCard style={styles.tile} testID="progress-volume-tile">
              <Eyebrow>Volume · 30D</Eyebrow>
              <BigNumber
                value={formatVolume(v30, unit).split(' ')[0]}
                unit={formatVolume(v30, unit).split(' ')[1]}
                color={Colors.training}
              />
              {volPct !== null ? (
                <DeltaBadge tone={volPct >= 0 ? 'up' : 'down'} text={`${Math.abs(volPct)}%`} />
              ) : null}
              <Sparkline
                values={has ? spark : []}
                width={130}
                height={44}
                accessibilityLabel="Volume over the last 30 days"
              />
            </ProgressCard>
            <ProgressCard
              style={styles.tile}
              onPress={() => onOpen('bodyweight')}
              accessibilityLabel={
                latestWeight
                  ? `Weight ${kgToDisplay(latestWeight.kg, unit)} ${unitLabel}, open bodyweight`
                  : 'Add your weight'
              }
              testID="progress-weight-tile"
            >
              <Eyebrow>Weight</Eyebrow>
              {latestWeight ? (
                <>
                  <BigNumber
                    value={String(kgToDisplay(latestWeight.kg, unit))}
                    unit={unitLabel}
                    color={Colors.weight}
                  />
                  <Hint>{formatSessionDate(latestWeight.date)}</Hint>
                </>
              ) : (
                <>
                  <BigNumber value="-" />
                  <Text style={[kit.rowTitle, { color: Colors.trainingDark }]}>Add yours</Text>
                </>
              )}
              <Sparkline
                values={d.weighIns.slice(-12).map(w => w.kg)}
                width={130}
                height={44}
                color={Colors.weight}
                accessibilityLabel="Weight trend"
              />
            </ProgressCard>
          </View>

          <ProgressCard testID="progress-consistency">
            <Eyebrow>Consistency</Eyebrow>
            <HeatGrid
              columns={heat}
              onPressDay={k => {
                setDayKey(k);
                setSheet('day');
              }}
            />
            <View style={kit.row}>
              <View style={styles.streakRow}>
                <Ionicons name="flame" size={16} color={Colors.training} />
                <Text style={kit.rowTitle}>Week streak: {streak}</Text>
              </View>
              <Text style={kit.rowSub}>
                {weekDays} of {weekGoal} workouts this week
              </Text>
            </View>
            <ProgressFill
              progress={Math.min(1, weekDays / weekGoal)}
              color={Colors.training}
              trackColor={Colors.trainingTrack}
            />
          </ProgressCard>

          <View style={styles.totals}>
            {[
              ['Sessions', String(totals.sessions)],
              ['Sets', String(totals.sets)],
              ['Time', formatDurationMin(totals.seconds)],
              ['Lifted', formatVolume(totals.volumeKg, unit)],
            ].map(([k, v]) => (
              <ProgressCard key={k} style={styles.total}>
                <Eyebrow>{k}</Eyebrow>
                {k === 'Sessions' || k === 'Sets' ? (
                  <CountUp to={Number(v)} style={styles.totalVal} />
                ) : (
                  <Text style={styles.totalVal}>{v}</Text>
                )}
              </ProgressCard>
            ))}
          </View>

          <ProgressCard
            onPress={() => onOpen('recap')}
            accessibilityLabel={`Your ${recapMonth} recap`}
            testID="progress-recap-banner"
          >
            <View style={kit.rowBtn}>
              <View style={kit.iconBox}>
                <Ionicons name="sparkles" size={20} color={Colors.training} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={kit.rowTitle}>Your {recapMonth} recap</Text>
                <Text style={kit.rowSub}>A short story of your month</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </View>
          </ProgressCard>

          <ProgressCard testID="progress-muscle-map">
            <ChipRow
              options={VIEW_OPTIONS}
              value={view}
              onChange={v => {
                setView(v as MapView);
                setSel(null);
              }}
              testID="map-view-control"
            />
            {view === 'volume' ? (
              <ChipRow
                options={RANGE_OPTIONS}
                value={range}
                onChange={v => {
                  setRange(v as MapRange);
                  setSel(null);
                }}
                testID="map-range-control"
              />
            ) : null}
            <View style={kit.row}>
              <Eyebrow>Muscle map</Eyebrow>
              {mode === 'week' || mode === '30d' ? (
                <PressableScale
                  onPress={() => setSheet('target')}
                  accessibilityRole="button"
                  accessibilityLabel="Weekly target"
                  style={styles.linkPill}
                >
                  <Text style={styles.linkText}>Goals</Text>
                </PressableScale>
              ) : mode === 'recovery' ? (
                <PressableScale
                  onPress={() => setSheet('speed')}
                  accessibilityRole="button"
                  accessibilityLabel="Recovery speed"
                  style={styles.linkPill}
                >
                  <Text style={styles.linkText}>Adjust</Text>
                </PressableScale>
              ) : null}
            </View>
            <MuscleFigures
              tiers={has ? tiers : {}}
              sex={settings.bodyMapSex}
              onSelect={m => setSel(sel === m ? null : m)}
            />
            {readout ? (
              <Text style={styles.readout} accessibilityLiveRegion="polite">
                {readout}
              </Text>
            ) : null}
            {caption ? <Text style={styles.caption}>{caption}</Text> : null}
            {mode === 'recovery' ? (
              <HeatLegend low="Fresh" high="Fatigued" />
            ) : mode === 'untrained' ? (
              <HeatLegend low="Long ago" high="Recent" />
            ) : (
              <HeatLegend low="Untouched" high="Full volume" />
            )}
            {mode === 'recovery' ? (
              <Hint>
                Tap a muscle to see how recovered it is. Recent sets weigh more, and so do hard
                ones.
              </Hint>
            ) : null}
            {has && (mode === 'week' || mode === '30d') ? (
              <>
                <PressableScale
                  onPress={() => setSetsOpen(o => !o)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: setsOpen }}
                  accessibilityLabel="Sets per muscle"
                  style={kit.rowBtn}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={kit.rowTitle}>Sets per muscle</Text>
                    <Text style={kit.rowSub}>
                      {onTarget} of {ALL_MUSCLES.length} muscles on target
                    </Text>
                  </View>
                  <Ionicons
                    name={setsOpen ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color={Colors.textMuted}
                  />
                </PressableScale>
                {setsOpen
                  ? ALL_MUSCLES.map(m => (
                      <View key={m} style={styles.setRow}>
                        <Text style={styles.setName}>{muscleLabel(m)}</Text>
                        <ProgressFill
                          progress={Math.min(1, (sets[m] ?? 0) / mapTarget)}
                          color={Colors.training}
                          trackColor={Colors.trainingTrack}
                          style={{ flex: 1 }}
                        />
                        <Text style={styles.setVal}>
                          {Math.round(sets[m] ?? 0)} / {Math.round(mapTarget)}
                        </Text>
                      </View>
                    ))
                  : null}
              </>
            ) : null}
          </ProgressCard>

          {has ? (
            <>
              <ProgressCard testID="progress-radar">
                <Eyebrow>Last 30 days</Eyebrow>
                <Hint>See which areas need more work</Hint>
                {radarHasData ? (
                  <>
                    <View style={{ alignItems: 'center' }}>
                      <RadarChart
                        axes={radar}
                        selected={radarSel}
                        onSelect={i => setRadarSel(radarSel === i ? null : i)}
                        accessibilityLabel={`Sets per muscle group over 30 days: ${radar.map(a => `${a.label} ${a.sets}`).join(', ')}`}
                      />
                    </View>
                    {radarSel !== null ? (
                      <Text style={styles.readout}>
                        {radar[radarSel].label}: {radar[radarSel].sets} sets
                      </Text>
                    ) : null}
                  </>
                ) : null}
                <Text style={styles.caption}>{radarSummary(radar)}</Text>
              </ProgressCard>

              <ProgressCard testID="progress-week">
                <View style={kit.row}>
                  <Eyebrow>This week</Eyebrow>
                  <Text style={kit.rowTitle}>{weekSets} sets</Text>
                </View>
                <TrainingBarChart
                  data={weekBars.map((b, i) => ({
                    key: b.date,
                    label: 'MTWTFSS'[i],
                    value: b.sets,
                    reachedGoal: b.date === todayKey,
                  }))}
                  height={110}
                  formatValue={v => String(Math.round(v))}
                  accessibilityLabel="Sets per day this week"
                />
              </ProgressCard>
            </>
          ) : null}

          <ProgressCard testID="progress-strength">
            <View style={kit.row}>
              <Eyebrow>Strength · est. 1RM</Eyebrow>
              {tracked.length > 1 ? (
                <PressableScale
                  onPress={() => setSheet('pick')}
                  accessibilityRole="button"
                  accessibilityLabel="Pick exercise"
                  style={styles.linkPill}
                >
                  <Text style={styles.linkText} numberOfLines={1}>
                    {tracked.find(t => t.id === exId)?.name}
                  </Text>
                  <Ionicons name="chevron-down" size={14} color={Colors.trainingDark} />
                </PressableScale>
              ) : null}
            </View>
            {series.length >= 2 && exId ? (
              <StrengthBody
                series={series}
                sessionsCount={exerciseSeries(sessions, exId).length}
                unit={unit}
                unitLabel={unitLabel}
                bodyKg={latestWeight?.kg ?? 0}
                onOpen={() => onOpen('exerciseProgress', exId)}
                name={tracked.find(t => t.id === exId)?.name ?? ''}
              />
            ) : (
              <Text style={styles.empty}>
                Log an exercise twice and its strength curve shows up here.
              </Text>
            )}
          </ProgressCard>

          {has && records.length ? (
            <ProgressCard testID="progress-records">
              <View style={kit.row}>
                <Eyebrow icon="trophy">Personal records</Eyebrow>
                <Text style={kit.rowTitle}>{records.length}</Text>
              </View>
              {prAll ? (
                <TextInput
                  style={styles.search}
                  value={prQuery}
                  onChangeText={setPrQuery}
                  placeholder="Search exercises"
                  placeholderTextColor={Colors.textMuted}
                  accessibilityLabel="Search exercises"
                />
              ) : null}
              {prList.length ? (
                prList.map((r, i) => (
                  <PressableScale
                    key={r.exerciseId}
                    onPress={() => onOpen('exerciseProgress', r.exerciseId)}
                    accessibilityRole="button"
                    accessibilityLabel={`${r.name}, ${kgToDisplay(r.weightKg, unit)} ${unitLabel}, estimated 1RM ${kgToDisplay(r.e1rmKg, unit)}`}
                    style={kit.rowBtn}
                  >
                    <View style={[styles.rank, i < 3 && !prAll && styles.rankTop]}>
                      <Text
                        style={[styles.rankText, i < 3 && !prAll && { color: Colors.onPrimary }]}
                      >
                        {records.indexOf(r) + 1}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={kit.rowTitle} numberOfLines={1}>
                        {r.name}
                      </Text>
                      <Text style={kit.rowSub}>
                        1RM est. {kgToDisplay(r.e1rmKg, unit)} {unitLabel}
                      </Text>
                    </View>
                    <Text style={kit.listValue}>
                      {kgToDisplay(r.weightKg, unit)} {unitLabel}
                    </Text>
                  </PressableScale>
                ))
              ) : (
                <Hint>No exercises match.</Hint>
              )}
              {records.length > 5 ? (
                <Button
                  variant="trainingTint"
                  size="md"
                  label={prAll ? 'Show less' : `+${records.length - 5} more`}
                  onPress={() => {
                    setPrAll(a => !a);
                    setPrQuery('');
                  }}
                />
              ) : null}
            </ProgressCard>
          ) : null}

          <ProgressCard
            onPress={() => onOpen('timeline')}
            accessibilityLabel="Timeline"
            testID="progress-timeline-card"
          >
            <View style={kit.row}>
              <Eyebrow icon="time-outline">Timeline</Eyebrow>
              {photoDue !== null ? (
                <Hint>
                  {photoDue <= 0 ? 'Photo due: grab it today' : `Next photo in ${photoDue} days`}
                </Hint>
              ) : null}
            </View>
            {photos.length ? (
              <View style={styles.ba}>
                <PhotoTile
                  uri={photos[0].poses.front ?? Object.values(photos[0].poses)[0]}
                  blurred={store.prefs.hidePhotos}
                  accessibilityLabel="First photo"
                  style={styles.baTile}
                />
                <Text style={styles.baGap}>
                  {diffDays(photos[photos.length - 1].date, photos[0].date)} days apart
                </Text>
                <PhotoTile
                  uri={
                    photos[photos.length - 1].poses.front ??
                    Object.values(photos[photos.length - 1].poses)[0]
                  }
                  blurred={store.prefs.hidePhotos}
                  accessibilityLabel="Latest photo"
                  style={styles.baTile}
                />
              </View>
            ) : (
              <Text style={styles.empty}>
                Same pose, same spot, same light. In a year you will not believe it.
              </Text>
            )}
          </ProgressCard>

          <ProgressCard
            onPress={() => onOpen('measurements')}
            accessibilityLabel="Measurements"
            testID="progress-measures-card"
          >
            <Eyebrow icon="body-outline">Measurements</Eyebrow>
            {measureRows.length ? (
              <View style={styles.chips}>
                {measureRows.slice(0, 6).map(r => (
                  <View key={r.key} style={styles.miniChip}>
                    <Text style={styles.miniChipText}>
                      {r.label} <Text style={{ fontFamily: Fonts.urbanist.bold }}>{r.text}</Text>
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.empty}>
                Neck to calf: watch your body change, not just the bar.
              </Text>
            )}
          </ProgressCard>

          <ProgressCard
            onPress={() => onOpen('medals')}
            accessibilityLabel={`Medals, ${wonCount} of ${medals.length} earned`}
            testID="progress-medals-card"
          >
            <View style={kit.rowBtn}>
              <View style={kit.iconBox}>
                <Ionicons name="medal-outline" size={20} color={Colors.training} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={kit.rowTitle}>Medals</Text>
                <Text style={kit.rowSub}>
                  {wonCount} of {medals.length} earned
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </View>
          </ProgressCard>

          <ProgressCard
            onPress={() => onOpen('moments')}
            accessibilityLabel="Your photos"
            testID="progress-moments-card"
          >
            <View style={kit.rowBtn}>
              <View style={kit.iconBox}>
                <Ionicons name="images-outline" size={20} color={Colors.training} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={kit.rowTitle}>Your photos</Text>
                <Text style={kit.rowSub}>
                  {store.moments.length
                    ? `${store.moments.length} saved on this phone`
                    : 'Gym, whiteboard, plate setup'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </View>
          </ProgressCard>

          <ProgressCard
            onPress={() => onOpen('strengthAnalytics')}
            accessibilityLabel="Strength progress"
            testID="progress-strength-analytics"
          >
            <View style={kit.rowBtn}>
              <View style={kit.iconBox}>
                <Ionicons name="bar-chart-outline" size={20} color={Colors.training} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={kit.rowTitle}>Strength progress</Text>
                <Text style={kit.rowSub}>Weekly and monthly charts, lift trends</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
            </View>
          </ProgressCard>

          {sessions.length >= 3 ? setupCard : null}
        </StaggerIn>
      </ScrollView>

      <ShareProgressSheet
        visible={sheet === 'share'}
        onClose={() => setSheet(null)}
        stats={shareStats}
        unit={unit}
      />

      <BottomSheet
        visible={sheet === 'target'}
        onClose={() => setSheet(null)}
        title="Weekly target"
        testID="progress-target-sheet"
      >
        <Hint>
          Sets per muscle each week. The map and the list use it. Primary muscles get full credit
          for each set, secondary muscles half.
        </Hint>
        <ChipRow
          options={TARGET_PRESETS.map(n => ({ value: String(n), label: `${n} sets` }))}
          value={String(target)}
          onChange={v => {
            d.updateSettings({ muscleSetTarget: Number(v) });
            setSheet(null);
          }}
        />
      </BottomSheet>

      <BottomSheet
        visible={sheet === 'speed'}
        onClose={() => setSheet(null)}
        title="Recovery speed"
        testID="progress-speed-sheet"
      >
        <Hint>Changes how quickly muscles count as ready.</Hint>
        {SPEEDS.map(s => (
          <PressableScale
            key={s.label}
            onPress={() => {
              setPrefs(store.uid, { recoverySpeed: s.value });
              setSheet(null);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: store.prefs.recoverySpeed === s.value }}
            accessibilityLabel={`${s.label}. ${s.hint}`}
            style={kit.rowBtn}
          >
            <View style={{ flex: 1 }}>
              <Text style={kit.rowTitle}>{s.label}</Text>
              <Text style={kit.rowSub}>{s.hint}</Text>
            </View>
            {store.prefs.recoverySpeed === s.value ? (
              <Ionicons name="checkmark" size={20} color={Colors.training} />
            ) : null}
          </PressableScale>
        ))}
      </BottomSheet>

      <BottomSheet
        visible={sheet === 'pick'}
        onClose={() => setSheet(null)}
        title="Pick a lift"
        testID="progress-pick-sheet"
      >
        {tracked.map(t => (
          <PressableScale
            key={t.id}
            onPress={() => {
              setStrengthId(t.id);
              setSheet(null);
            }}
            accessibilityRole="radio"
            accessibilityState={{ selected: t.id === exId }}
            accessibilityLabel={`${t.name}, ${t.days} sessions`}
            style={kit.rowBtn}
          >
            <View style={{ flex: 1 }}>
              <Text style={kit.rowTitle}>{t.name}</Text>
              <Text style={kit.rowSub}>{t.days} sessions</Text>
            </View>
            {t.id === exId ? <Ionicons name="checkmark" size={20} color={Colors.training} /> : null}
          </PressableScale>
        ))}
      </BottomSheet>

      <BottomSheet
        visible={sheet === 'day'}
        onClose={() => setSheet(null)}
        title={dayKey ? formatSessionDate(dayKey) : ''}
        testID="progress-day-sheet"
      >
        {daySessions.length ? (
          daySessions.map(s => (
            <View key={s.id} style={kit.rowBtn}>
              <View style={kit.iconBox}>
                <Ionicons name="barbell-outline" size={20} color={Colors.training} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={kit.rowTitle}>{s.name}</Text>
                <Text style={kit.rowSub}>
                  {s.completedSets} sets · {formatVolume(s.totalVolumeKg, unit)} ·{' '}
                  {formatDurationMin(s.durationSec)}
                </Text>
              </View>
            </View>
          ))
        ) : (
          <Hint>
            {dayKey && dayKey > todayKey
              ? 'Nothing planned for this day yet.'
              : 'No workout logged on this day.'}
          </Hint>
        )}
      </BottomSheet>
    </View>
  );
};

const StrengthBody: React.FC<{
  series: { date: string; e1rmKg: number }[];
  sessionsCount: number;
  unit: 'kg' | 'lbs';
  unitLabel: string;
  bodyKg: number;
  name: string;
  onOpen: () => void;
}> = ({ series, sessionsCount, unit, unitLabel, bodyKg, name, onOpen }) => {
  const cur = series[series.length - 1].e1rmKg;
  const dl = cur - series[0].e1rmKg;
  const lvl = strengthLevel(cur, bodyKg);
  return (
    <PressableScale
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`Open trend for ${name}`}
      style={{ gap: 10 }}
    >
      <View style={kit.bigRow}>
        <BigNumber
          value={String(kgToDisplay(cur, unit))}
          unit={unitLabel}
          color={Colors.training}
        />
        <DeltaBadge
          tone={dl >= 0 ? 'up' : 'down'}
          text={`${dl >= 0 ? '+' : ''}${kgToDisplay(dl, unit)} ${unitLabel}`}
        />
      </View>
      {bodyKg > 0 ? (
        <View style={styles.levelRow}>
          <Text style={kit.rowSub}>{lvl.ratio}x your bodyweight</Text>
          <View style={styles.dots}>
            {[0, 1, 2, 3, 4].map(i => (
              <View
                key={i}
                style={[styles.dot, i <= lvl.index && { backgroundColor: Colors.training }]}
              />
            ))}
          </View>
          <Text style={kit.rowTitle}>{lvl.label}</Text>
        </View>
      ) : null}
      <Sparkline
        values={series.map(p => p.e1rmKg)}
        width={300}
        height={72}
        accessibilityLabel={`${name} estimated 1RM over time`}
      />
      <View style={kit.row}>
        <Text style={kit.rowSub}>{formatSessionDate(series[0].date)}</Text>
        <Text style={kit.rowSub}>{sessionsCount} sessions</Text>
        <Text style={kit.rowSub}>{formatSessionDate(series[series.length - 1].date)}</Text>
      </View>
    </PressableScale>
  );
};

const styles = StyleSheet.create({
  stack: { gap: 12 },
  h1: { fontFamily: Fonts.urbanist.bold, fontSize: 26, color: Colors.textPrimary },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.card,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 4,
  },
  pillBtn: {
    minWidth: 44,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 8,
  },
  pillAccent: { backgroundColor: Colors.trainingLight, borderRadius: 18, height: 36, minWidth: 44 },
  pillText: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.trainingDark },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, minHeight: 150 },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  total: { width: '48%', flexGrow: 1, gap: 4 },
  totalVal: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 22,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  linkPill: {
    minHeight: 44,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    justifyContent: 'center',
    borderRadius: 14,
    maxWidth: 200,
  },
  linkText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.trainingDark,
    flexShrink: 1,
  },
  readout: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  caption: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  setName: {
    width: 84,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  setVal: {
    width: 52,
    textAlign: 'right',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.trainingBorder,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  checkDone: { backgroundColor: Colors.training, borderColor: Colors.training },
  empty: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  search: {
    minHeight: 44,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceInset,
    paddingHorizontal: 12,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  rank: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.trainingTrack,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  rankTop: { backgroundColor: Colors.training },
  rankText: { fontFamily: Fonts.urbanist.bold, fontSize: 12, color: Colors.trainingDark },
  ba: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  baTile: { width: 74 },
  baGap: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: Colors.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  miniChipText: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.trainingDark },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 14, height: 6, borderRadius: 3, backgroundColor: Colors.trainingTrack },
});
