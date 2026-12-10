import React, { useMemo, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableScale, StaggerIn } from '@/components/motion';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Ionicons } from '@expo/vector-icons';
import { useDailyLog, useGoals } from '@/context';
import { resolveGoals } from '@/services/domain/goals';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { EmptyState } from '@/components/common/EmptyState';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import {
  calculateSessionVolumeKg,
  estimateWorkoutCalories,
  sessionDurationSec,
  totalCardioSec,
} from '@/services/domain/trainingMath';
import { toDateString } from '@/utils/dateUtils';
import { displayToKg, kgToDisplay, WeightUnit } from '@/utils/units';
import { getCatalogExerciseById, getExerciseCatalog } from '../data/exerciseCatalog';
import { ExerciseArt } from '../components/ExerciseArt';
import { OverflowAction, OverflowMenu } from '../components/OverflowMenu';
import { KcalExplainerSheet } from '../components/KcalExplainerSheet';
import { useTraining } from '../hooks/useTraining';
import { useStartWorkout } from '../hooks/useStartWorkout';
import { detectSessionPrs } from '../services/prDetector';
import {
  formatDurationMin,
  formatSessionDate,
  formatTimedSet,
  formatVolume,
} from '../services/trainingFormat';
import { SessionExercise, SetKind } from '../types/training.types';

const KIND_BADGE: Partial<Record<SetKind, string>> = {
  W: 'Warm-up',
  D: 'Drop set',
  F: 'Failure',
};

export interface SessionDetailScreenProps {
  sessionId: string;
  onBack: () => void;
  backLabel?: string;
}

export const SessionDetailScreen: React.FC<SessionDetailScreenProps> = ({
  sessionId,
  onBack,
  backLabel = 'Back to history',
}) => {
  const { userGoals } = useGoals();
  const { dailyLogs } = useDailyLog();
  const { sessions, customExercises, settings, saveSession, deleteSession } = useTraining();
  const { start } = useStartWorkout();

  const session = useMemo(() => sessions.find(s => s.id === sessionId), [sessionId, sessions]);
  const weightUnit: WeightUnit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';
  const bodyWeightKg = resolveGoals(userGoals).currentWeightKg;

  const [editing, setEditing] = useState(false);
  const [nameDraft, setNameDraft] = useState(session?.name ?? '');
  const [noteDraft, setNoteDraft] = useState(session?.note ?? '');
  const [exDraft, setExDraft] = useState<SessionExercise[]>(session?.exercises ?? []);
  const [rawInputs, setRawInputs] = useState<Record<string, string>>({});
  const [explainerVisible, setExplainerVisible] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const catalog = useMemo(
    () => [...getExerciseCatalog(), ...customExercises.filter(c => !c.deleted)],
    [customExercises]
  );

  // Older sessions saved before cardio time counted: show the logged cardio length and re-estimate
  const shownDurationSec = session ? sessionDurationSec(session.durationSec, session.exercises) : 0;
  const legacyCardio = Boolean(session) && shownDurationSec > (session?.durationSec ?? 0);
  const shownKcal = useMemo(() => {
    if (!session) return 0;
    if (!legacyCardio) return session.estimatedNetKcal;
    const metMap: Record<string, number> = {};
    for (const c of catalog) metMap[c.id] = c.met;
    return estimateWorkoutCalories({
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      durationSec: shownDurationSec,
      exercises: session.exercises,
      bodyWeightKg: session.bodyWeightKg ?? bodyWeightKg,
      metByExerciseId: metMap,
    }).estimatedNetKcal;
  }, [session, legacyCardio, catalog, shownDurationSec, bodyWeightKg]);
  const cardioSec = session ? totalCardioSec(session.exercises) : 0;

  if (!session) {
    return (
      <View style={styles.container}>
        <SubScreenHeader title="Workout" backLabel={backLabel} onBack={onBack} />
        <View style={styles.emptyWrap}>
          <EmptyState
            icon="alert-circle-outline"
            title="Session not found"
            body="This workout may have been removed."
          />
        </View>
      </View>
    );
  }

  const updateSetField = (
    exUid: string,
    setId: string,
    field: 'weight' | 'reps' | 'duration' | 'distance',
    raw: string
  ) => {
    setRawInputs(prev => ({ ...prev, [`${exUid}:${setId}:${field}`]: raw }));
    if (raw.trim() === '') {
      setExDraft(prev =>
        prev.map(ex =>
          ex.uid !== exUid
            ? ex
            : {
                ...ex,
                sets: ex.sets.map(s =>
                  s.id !== setId
                    ? s
                    : field === 'weight'
                      ? { ...s, weightKg: undefined }
                      : field === 'reps'
                        ? { ...s, reps: undefined }
                        : field === 'duration'
                          ? { ...s, durationSec: undefined }
                          : { ...s, distanceKm: undefined }
                ),
              }
        )
      );
      return;
    }
    const val = parseFloat(raw);
    const safe = Number.isFinite(val) && val >= 0 ? val : 0;
    setExDraft(prev =>
      prev.map(ex =>
        ex.uid !== exUid
          ? ex
          : {
              ...ex,
              sets: ex.sets.map(s =>
                s.id !== setId
                  ? s
                  : field === 'weight'
                    ? { ...s, weightKg: displayToKg(safe, weightUnit) }
                    : field === 'reps'
                      ? { ...s, reps: Math.round(safe) }
                      : field === 'duration'
                        ? { ...s, durationSec: Math.round(safe) }
                        : { ...s, distanceKm: Math.round(safe * 100) / 100 }
              ),
            }
      )
    );
  };

  const handleSaveEdits = () => {
    const bwMap: Record<string, number> = {};
    const metMap: Record<string, number> = {};
    for (const c of catalog) {
      if (c.bwFactor != null) bwMap[c.id] = c.bwFactor;
      metMap[c.id] = c.met;
    }

    const sessionBw =
      session.bodyWeightKg != null && session.bodyWeightKg > 0
        ? session.bodyWeightKg
        : bodyWeightKg;

    const totalVolumeKg = calculateSessionVolumeKg(exDraft, sessionBw, bwMap);
    const completedSets = exDraft.reduce((s, e) => s + e.sets.filter(x => x.done).length, 0);
    const endMs = Date.parse(session.endedAt);
    const endDate = Number.isFinite(endMs) ? toDateString(new Date(endMs)) : session.date;
    const kcal = estimateWorkoutCalories({
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      durationSec: sessionDurationSec(session.durationSec, exDraft),
      exercises: exDraft,
      bodyWeightKg: sessionBw,
      metByExerciseId: metMap,
      // A workout that crosses midnight overlaps step buckets stored under both days
      stepEntries: [
        ...(dailyLogs[session.date]?.stepEntries ?? []),
        ...(endDate !== session.date ? (dailyLogs[endDate]?.stepEntries ?? []) : []),
      ],
    });

    const candidate = {
      ...session,
      name: (nameDraft.trim() || session.name).slice(0, 150),
      note: noteDraft.trim() || undefined,
      durationSec: sessionDurationSec(session.durationSec, exDraft),
      exercises: exDraft,
      totalVolumeKg,
      completedSets,
      estimatedGrossKcal: kcal.estimatedGrossKcal,
      estimatedNetKcal: kcal.estimatedNetKcal,
      overlapStepsKcal: kcal.overlapStepsKcal,
      countedKcal: kcal.countedKcal,
    };
    const prs = detectSessionPrs(candidate, sessions, sessionBw, bwMap);
    saveSession({ ...candidate, prCount: prs.length, prRecords: prs });
    setEditing(false);
  };

  const beginEdit = () => {
    setNameDraft(session.name);
    setNoteDraft(session.note ?? '');
    setExDraft(session.exercises);
    setRawInputs({});
    setEditing(true);
  };

  const copyAsText = () => {
    const lines = [`${session.name} · ${formatSessionDate(session.date)}`];
    for (const ex of session.exercises) {
      const sets = ex.sets
        .filter(x => x.done)
        .map(x =>
          ex.exerciseType === 'duration' || ex.exerciseType === 'distance_duration'
            ? formatTimedSet(x)
            : x.weightKg != null
              ? `${+kgToDisplay(x.weightKg, weightUnit).toFixed(1)} ${weightUnit} × ${x.reps ?? 0}`
              : `${x.reps ?? x.durationSec ?? 0}`
        );
      lines.push(`${ex.name}: ${sets.join(', ')}`);
    }
    Share.share({ message: lines.join('\n') }).catch(() => {});
  };

  const displayedExercises = editing ? exDraft : session.exercises;

  const handleRepeatWorkout = () => {
    start({
      kind: 'routine',
      routine: {
        id: session.routineId ?? `repeat_${session.id}`,
        name: session.name,
        archived: false,
        exercises: session.exercises.map(ex => ({
          exerciseId: ex.exerciseId,
          sets: Math.max(1, ex.sets.length),
          repMin: ex.sets.find(s => typeof s.reps === 'number')?.reps ?? 8,
          repMax: ex.sets.find(s => typeof s.reps === 'number')?.reps ?? 12,
          restSec: ex.restSec,
          notes: ex.notes,
        })),
        updatedAt: new Date().toISOString(),
      },
    });
  };

  const prSetIds = new Set((session.prRecords ?? []).map(pr => pr.setId));
  const prExerciseIds = new Set((session.prRecords ?? []).map(pr => pr.exerciseId));

  const menuActions: OverflowAction[] = editing
    ? []
    : [
        {
          label: 'Repeat workout',
          icon: 'repeat-outline',
          onPress: handleRepeatWorkout,
          testID: 'session-menu-repeat',
        },
        {
          label: 'Rename',
          icon: 'create-outline',
          onPress: beginEdit,
          testID: 'session-menu-rename',
        },
        {
          label: 'Copy as text',
          icon: 'copy-outline',
          onPress: copyAsText,
          testID: 'session-menu-copy',
        },
        {
          label: 'Delete workout',
          icon: 'trash-outline',
          destructive: true,
          onPress: () => setConfirmDelete(true),
          testID: 'session-menu-delete',
        },
      ];
  const exerciseVolumeKg = (ex: SessionExercise) =>
    ex.sets.reduce(
      (a, x) => a + (x.done && x.kind !== 'W' ? (x.weightKg ?? 0) * (x.reps ?? 0) : 0),
      0
    );

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      <SubScreenHeader
        title={session.name}
        backLabel={backLabel}
        onBack={onBack}
        right={
          menuActions.length ? (
            <OverflowMenu
              label="Workout options"
              title={session.name}
              actions={menuActions}
              testID="session-overflow-btn"
            />
          ) : undefined
        }
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={styles.summaryCard}>
          <View style={styles.summaryTopRow}>
            <Text style={styles.dateText}>
              {formatSessionDate(session.date)} · {formatDurationMin(shownDurationSec)}
            </Text>
            {session.prCount > 0 ? (
              <View style={styles.prPill}>
                <Ionicons name="trophy" size={16} color={Colors.warningDark} />
                <Text style={styles.prPillText}>
                  {session.prCount} {session.prCount === 1 ? 'PR' : 'PRs'}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.metricsRow}>
            <Metric label="EXERCISES" value={String(session.exercises.length)} />
            <Metric label="SETS" value={String(session.completedSets)} />
            {session.totalVolumeKg > 0 || cardioSec === 0 ? (
              <Metric label="VOLUME" value={formatVolume(session.totalVolumeKg, weightUnit)} />
            ) : (
              <Metric label="CARDIO" value={formatDurationMin(cardioSec)} />
            )}
            <Metric label="TIME" value={`${Math.round(shownDurationSec / 60)}m`} />
          </View>
          <View style={styles.metricsRow}>
            <Metric label="Est. burned" value={`~${shownKcal} kcal`} valueColor={Colors.primary} />
          </View>
          <PressableScale
            onPress={() => setExplainerVisible(true)}
            style={styles.linkBtn}
            accessibilityRole="button"
            accessibilityLabel="How workout calories are calculated"
          >
            <Text style={styles.linkText}>How workout calories are calculated</Text>
          </PressableScale>
          {!editing ? (
            <Button
              variant="training"
              icon="repeat-outline"
              label="Repeat workout"
              onPress={handleRepeatWorkout}
              testID="repeat-workout-btn"
            />
          ) : null}
        </View>

        <View style={styles.actionBar}>
          <View style={styles.flex1}>
            <Button
              variant={editing ? 'training' : 'secondary'}
              icon={editing ? 'checkmark' : 'create-outline'}
              label={editing ? 'Save changes' : 'Edit workout'}
              onPress={() => {
                if (editing) {
                  handleSaveEdits();
                } else {
                  beginEdit();
                }
              }}
              testID="session-edit-save-btn"
            />
          </View>
          {editing ? (
            <View style={styles.flex1}>
              <Button
                variant="ghost"
                label="Cancel"
                onPress={() => setEditing(false)}
                testID="session-cancel-edit-btn"
              />
            </View>
          ) : null}
        </View>

        {editing ? (
          <View style={styles.editMetaCard}>
            <TextInput
              value={nameDraft}
              maxLength={150}
              onChangeText={setNameDraft}
              placeholder="Workout name"
              placeholderTextColor={Colors.textMuted}
              accessibilityLabel="Workout name"
              style={styles.input}
            />
            <TextInput
              value={noteDraft}
              onChangeText={setNoteDraft}
              placeholder="Session note"
              placeholderTextColor={Colors.textMuted}
              accessibilityLabel="Session note"
              style={styles.input}
              multiline
            />
          </View>
        ) : session.note ? (
          <View style={styles.noteCard}>
            <Text style={styles.noteText}>{session.note}</Text>
          </View>
        ) : null}

        {!editing && session.prCount > 0 ? (
          <View style={styles.prBanner} testID="session-pr-banner">
            <Ionicons name="trophy" size={16} color={Colors.warningDark} />
            <Text style={styles.prBannerText}>
              {session.prCount} personal {session.prCount === 1 ? 'record' : 'records'} in this
              workout
            </Text>
          </View>
        ) : null}

        {!editing && session.exercises.length > 0 ? (
          <Text style={styles.fixHint}>Tap an exercise to fix its sets.</Text>
        ) : null}

        <StaggerIn style={styles.exList}>
          {displayedExercises.map(ex => {
            const def = getCatalogExerciseById(ex.exerciseId, customExercises);
            let workingNo = 0;
            return (
              <View key={ex.uid} style={styles.exCard}>
                <PressableScale
                  onPress={editing ? undefined : beginEdit}
                  disabled={editing}
                  style={styles.exHead}
                  accessibilityRole="button"
                  accessibilityLabel={editing ? ex.name : `Edit ${ex.name}`}
                  testID={`session-ex-${ex.uid}`}
                >
                  <ExerciseArt
                    slug={def?.slug}
                    equipment={def?.equipment}
                    name={ex.name}
                    size={40}
                  />
                  <View style={styles.exHeadText}>
                    <Text style={styles.exTitle} numberOfLines={1}>
                      {ex.name}
                    </Text>
                    <Text style={styles.exSub}>
                      {ex.sets.filter(x => x.done && x.kind !== 'W').length} sets
                      {exerciseVolumeKg(ex) > 0
                        ? ` · ${formatVolume(exerciseVolumeKg(ex), weightUnit)}`
                        : ''}
                    </Text>
                  </View>
                  {prExerciseIds.has(ex.exerciseId) && !editing ? (
                    <View style={styles.prPill}>
                      <Ionicons name="trophy" size={12} color={Colors.warningDark} />
                      <Text style={styles.prPillText}>PR</Text>
                    </View>
                  ) : null}
                  {!editing ? (
                    <Ionicons name="create-outline" size={18} color={Colors.textMuted} />
                  ) : null}
                </PressableScale>
                {ex.sets.map((s, idx) => (
                  <View key={s.id} style={styles.setRow}>
                    <View style={styles.setIdxWrap}>
                      <View style={[styles.bubble, s.kind !== 'N' && styles.bubbleKind]}>
                        <Text style={styles.bubbleText}>
                          {s.kind === 'N' ? ++workingNo : s.kind}
                        </Text>
                      </View>
                      <Text style={styles.setIdx} accessibilityLabel={`Set ${idx + 1}`}>
                        Set {idx + 1}
                      </Text>
                      {KIND_BADGE[s.kind] ? (
                        <View style={styles.kindBadge}>
                          <Text style={styles.kindBadgeText}>{KIND_BADGE[s.kind]}</Text>
                        </View>
                      ) : null}
                      {prSetIds.has(s.id) ? (
                        <View style={styles.prBadge} accessibilityLabel="Personal record">
                          <Ionicons name="trophy" size={16} color={Colors.warningDark} />
                          <Text style={styles.prBadgeText}>PR</Text>
                        </View>
                      ) : null}
                    </View>
                    {editing ? (
                      ex.exerciseType === 'duration' ? (
                        <View style={styles.editInputs}>
                          <TextInput
                            keyboardType="number-pad"
                            value={
                              rawInputs[`${ex.uid}:${s.id}:duration`] ??
                              (s.durationSec != null ? String(s.durationSec) : '')
                            }
                            onChangeText={v => updateSetField(ex.uid, s.id, 'duration', v)}
                            placeholder="sec"
                            placeholderTextColor={Colors.textMuted}
                            style={styles.smallInput}
                          />
                        </View>
                      ) : ex.exerciseType === 'distance_duration' ? (
                        <View style={styles.editInputs}>
                          <TextInput
                            keyboardType="decimal-pad"
                            value={
                              rawInputs[`${ex.uid}:${s.id}:distance`] ??
                              (s.distanceKm != null ? String(s.distanceKm) : '')
                            }
                            onChangeText={v => updateSetField(ex.uid, s.id, 'distance', v)}
                            placeholder="km"
                            placeholderTextColor={Colors.textMuted}
                            style={styles.smallInput}
                          />
                          <Text style={styles.xText}>·</Text>
                          <TextInput
                            keyboardType="number-pad"
                            value={
                              rawInputs[`${ex.uid}:${s.id}:duration`] ??
                              (s.durationSec != null ? String(s.durationSec) : '')
                            }
                            onChangeText={v => updateSetField(ex.uid, s.id, 'duration', v)}
                            placeholder="sec"
                            placeholderTextColor={Colors.textMuted}
                            style={styles.smallInput}
                          />
                        </View>
                      ) : (
                        <View style={styles.editInputs}>
                          <TextInput
                            keyboardType="decimal-pad"
                            value={
                              rawInputs[`${ex.uid}:${s.id}:weight`] ??
                              (s.weightKg != null
                                ? String(
                                    ex.exerciseType === 'assisted'
                                      ? Math.abs(kgToDisplay(s.weightKg, weightUnit))
                                      : kgToDisplay(s.weightKg, weightUnit)
                                  )
                                : '')
                            }
                            onChangeText={v => updateSetField(ex.uid, s.id, 'weight', v)}
                            placeholder={
                              ex.exerciseType === 'assisted' ? `-${weightUnit}` : weightUnit
                            }
                            placeholderTextColor={Colors.textMuted}
                            style={styles.smallInput}
                          />
                          <Text style={styles.xText}>×</Text>
                          <TextInput
                            keyboardType="number-pad"
                            value={
                              rawInputs[`${ex.uid}:${s.id}:reps`] ??
                              (s.reps != null ? String(s.reps) : '')
                            }
                            onChangeText={v => updateSetField(ex.uid, s.id, 'reps', v)}
                            placeholder="reps"
                            placeholderTextColor={Colors.textMuted}
                            style={styles.smallInput}
                          />
                        </View>
                      )
                    ) : (
                      <Text style={styles.setVal}>
                        {ex.exerciseType === 'duration' || ex.exerciseType === 'distance_duration'
                          ? formatTimedSet(s)
                          : ex.exerciseType === 'bodyweight_reps'
                            ? Number(s.weightKg) > 0
                              ? `+${kgToDisplay(s.weightKg!, weightUnit)} ${weightUnit} × ${s.reps ?? 0} reps`
                              : `BW × ${s.reps ?? 0} reps`
                            : ex.exerciseType === 'assisted'
                              ? `−${kgToDisplay(Math.abs(s.weightKg ?? 0), weightUnit)} ${weightUnit} assisted × ${s.reps ?? 0} reps`
                              : `${s.weightKg != null ? `${kgToDisplay(s.weightKg, weightUnit)} ${weightUnit}` : 'BW'} × ${
                                  s.reps ?? s.durationSec ?? 0
                                } ${s.durationSec && !s.reps ? 'sec' : 'reps'}`}
                      </Text>
                    )}
                  </View>
                ))}
              </View>
            );
          })}
        </StaggerIn>

        {!editing ? (
          <PressableScale
            onPress={() => setConfirmDelete(true)}
            style={styles.deleteBtn}
            accessibilityRole="button"
            accessibilityLabel="Delete workout"
            testID="session-delete-btn"
          >
            <Ionicons name="trash-outline" size={18} color={Colors.errorDark} />
            <Text style={styles.deleteText}>Delete workout</Text>
          </PressableScale>
        ) : null}
      </ScrollView>

      <ConfirmationModal
        visible={confirmDelete}
        title="Delete this workout?"
        message={`"${session.name}" from ${formatSessionDate(session.date)} will be removed from your history and its calories taken off that day.`}
        confirmText="Delete workout"
        confirmStyle="destructive"
        iconName="trash-outline"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          deleteSession(session.id);
          onBack();
        }}
      />

      <KcalExplainerSheet
        visible={explainerVisible}
        session={session}
        addWorkoutKcalToBudget={settings.addWorkoutKcalToBudget}
        onClose={() => setExplainerVisible(false)}
      />
    </KeyboardAvoidingView>
  );
};

const Metric: React.FC<{ label: string; value: string; valueColor?: string }> = ({
  label,
  value,
  valueColor,
}) => (
  <View style={styles.metricTile}>
    <Text style={[styles.metricVal, valueColor ? { color: valueColor } : null]}>{value}</Text>
    <Text style={styles.metricLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex1: { flex: 1 },
  emptyWrap: {
    flex: 1,
    padding: 16,
  },
  content: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  summaryCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 10,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  prPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: ControlRadii.pill,
    borderCurve: 'continuous',
    backgroundColor: Colors.warningLight,
  },
  prPillText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.warningDark,
  },
  setIdxWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  kindBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceInset,
  },
  kindBadgeText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 11, color: Colors.textSecondary },
  prBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    borderCurve: 'continuous',
    backgroundColor: Colors.warningLight,
  },
  prBadgeText: { fontFamily: Fonts.urbanist.bold, fontSize: 11, color: Colors.warningDark },
  linkBtn: { minHeight: 44, justifyContent: 'center' },
  deleteBtn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  deleteText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.errorDark },
  metricsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  metricTile: {
    flex: 1,
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 10,
  },
  metricVal: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  metricLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textSecondary,
  },
  linkText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.training,
  },
  actionBar: {
    flexDirection: 'row',
    gap: 10,
  },
  editMetaCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    padding: 12,
    gap: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 10,
    borderCurve: 'continuous',
    minHeight: 44,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  noteCard: {
    backgroundColor: Colors.trainingLight,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    padding: 12,
  },
  noteText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.trainingDark,
  },
  exCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 6,
  },
  exList: { gap: 12 },
  exHead: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  exHeadText: { flex: 1, minWidth: 0 },
  exTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  exSub: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  bubble: {
    width: 24,
    height: 24,
    borderRadius: 12,
    elevation: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.trainingLight,
  },
  bubbleKind: { backgroundColor: Colors.surfaceInset },
  bubbleText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    color: Colors.trainingDark,
    fontVariant: ['tabular-nums'],
  },
  prBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.warningLight,
  },
  prBannerText: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.warningDark,
  },
  fixHint: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  setRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  setIdx: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  setVal: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  editInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallInput: {
    width: 64,
    minHeight: 44,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  xText: {
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
  },
});
