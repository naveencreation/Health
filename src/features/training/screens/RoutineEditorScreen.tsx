import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PressableScale } from '@/components/motion';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';
import { Button } from '@/components/common/Button';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { Stepper } from '@/components/common/Stepper';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { useBackHandler } from '@/navigation/OverlayContext';
import { useUndoToast } from '@/hooks/useUndoToast';
import { haptics } from '@/utils/haptics';
import { getCatalogExerciseById, getExerciseCatalog } from '../data/exerciseCatalog';
import { applyExerciseVisibility, searchExercises } from '../services/exerciseSearch';
import { estimateRoutineMinutes } from '../services/routineEstimate';
import { UndoToast } from '../components/UndoToast';
import { useTraining } from '../hooks/useTraining';
import { Routine, RoutineExercise } from '../types/training.types';

const MAX_ROUTINE_EXERCISES = 40;

/** A routine exercise plus a stable id, so reordering and removing never remount other rows. */
type EditorRow = RoutineExercise & { rowId: string };

let rowSeq = 0;
const nextRowId = () => `row_${++rowSeq}`;

const stripRowId = ({ rowId: _rowId, ...rest }: EditorRow): RoutineExercise => rest;

export interface RoutineEditorScreenProps {
  routineId?: string;
  initialExerciseId?: string;
  backLabel?: string;
  onBack: () => void;
}

export const RoutineEditorScreen: React.FC<RoutineEditorScreenProps> = ({
  routineId,
  initialExerciseId,
  backLabel = 'Back',
  onBack,
}) => {
  const { routines, customExercises, exerciseOverrides, saveRoutine, deleteRoutine } =
    useTraining();
  const existing = useMemo(
    () => (routineId ? routines.find(r => r.id === routineId) : undefined),
    [routineId, routines]
  );

  const [initialRows] = useState<EditorRow[]>(() => {
    if (existing?.exercises) return existing.exercises.map(ex => ({ ...ex, rowId: nextRowId() }));
    if (initialExerciseId) {
      const def = getCatalogExerciseById(initialExerciseId, customExercises);
      return [
        {
          rowId: nextRowId(),
          exerciseId: initialExerciseId,
          sets: 3,
          repMin: 8,
          repMax: 12,
          restSec: def?.defaultRestSec ?? (def?.isCompound ? 120 : 90),
          supersetGroup: null,
        },
      ];
    }
    return [];
  });
  const [name, setName] = useState(existing?.name ?? '');
  const [exercises, setExercises] = useState<EditorRow[]>(initialRows);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const removedToast = useUndoToast<{ row: EditorRow; index: number; label: string }>();

  // What was loaded, so Back can tell whether anything changed
  const [baseline] = useState(() =>
    JSON.stringify({ name: (existing?.name ?? '').trim(), exercises: initialRows.map(stripRowId) })
  );
  const dirty =
    JSON.stringify({ name: name.trim(), exercises: exercises.map(stripRowId) }) !== baseline;
  const savedRef = useRef(false);

  const requestBack = useCallback(() => {
    if (dirty && !savedRef.current) setDiscardOpen(true);
    else onBack();
  }, [dirty, onBack]);

  // Back while the picker is open closes the picker; with unsaved edits it asks first
  useBackHandler(pickerOpen, () => {
    setPickerOpen(false);
    return true;
  });
  useBackHandler(dirty, () => {
    requestBack();
    return true;
  });

  const catalog = useMemo(
    () =>
      applyExerciseVisibility(
        [...getExerciseCatalog(), ...customExercises.filter(c => !c.deleted)],
        exerciseOverrides
      ),
    [customExercises, exerciseOverrides]
  );
  const filteredCatalog = useMemo(
    () => searchExercises({ exercises: catalog, query }).slice(0, 60),
    [catalog, query]
  );

  const openPicker = () => {
    setQuery('');
    setPickedIds([]);
    setPickerOpen(true);
  };

  const togglePicked = useCallback((exId: string) => {
    setPickedIds(prev => (prev.includes(exId) ? prev.filter(x => x !== exId) : [...prev, exId]));
  }, []);

  const addPicked = () => {
    const room = MAX_ROUTINE_EXERCISES - exercises.length;
    const ids = pickedIds.slice(0, Math.max(0, room));
    setExercises(prev => [
      ...prev,
      ...ids.map(exId => {
        const def = getCatalogExerciseById(exId, customExercises);
        return {
          rowId: nextRowId(),
          exerciseId: exId,
          sets: 3,
          repMin: 8,
          repMax: 12,
          restSec: def?.defaultRestSec ?? (def?.isCompound ? 120 : 90),
          supersetGroup: null,
        } as EditorRow;
      }),
    ]);
    setError(
      pickedIds.length > ids.length
        ? `Routines support up to ${MAX_ROUTINE_EXERCISES} exercises.`
        : null
    );
    setPickerOpen(false);
  };

  const updateRow = (rowId: string, patch: Partial<RoutineExercise>) => {
    setExercises(prev => prev.map(item => (item.rowId === rowId ? { ...item, ...patch } : item)));
  };

  const moveRow = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= exercises.length) return;
    setExercises(prev => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const removeRow = (idx: number) => {
    const row = exercises[idx];
    if (!row) return;
    const def = getCatalogExerciseById(row.exerciseId, customExercises);
    haptics.impactLight();
    setExercises(prev => prev.filter(item => item.rowId !== row.rowId));
    removedToast.show({ row, index: idx, label: def?.name ?? row.exerciseId });
  };

  const undoRemove = () => {
    const removed = removedToast.toast;
    if (!removed) return;
    setExercises(prev => {
      const next = [...prev];
      next.splice(Math.min(removed.index, next.length), 0, removed.row);
      return next;
    });
    removedToast.dismiss();
  };

  const toggleSupersetNext = (idx: number) => {
    if (idx >= exercises.length - 1) return;
    setExercises(prev => {
      const next = [...prev];
      const a = next[idx];
      const b = next[idx + 1];
      if (a.supersetGroup && a.supersetGroup === b.supersetGroup) {
        next[idx] = { ...a, supersetGroup: null };
        next[idx + 1] = { ...b, supersetGroup: null };
      } else {
        const letter = a.supersetGroup || 'A';
        next[idx] = { ...a, supersetGroup: letter };
        next[idx + 1] = { ...b, supersetGroup: letter };
      }
      return next;
    });
  };

  const handleSave = () => {
    if (!name.trim()) {
      haptics.error();
      setError('Enter a routine name.');
      return;
    }
    if (exercises.length === 0) {
      haptics.error();
      setError('Add at least one exercise.');
      return;
    }
    const routine: Routine = {
      id: existing?.id ?? `rtn_${Date.now().toString(36)}`,
      name: name.trim().slice(0, 150),
      archived: existing?.archived ?? false,
      exercises: exercises.map(ex => {
        const clean = stripRowId(ex);
        return { ...clean, notes: clean.notes?.trim() ? clean.notes.trim() : undefined };
      }),
      lastDoneAt: existing?.lastDoneAt,
      updatedAt: new Date().toISOString(),
    };
    savedRef.current = true;
    saveRoutine(routine);
    onBack();
  };

  const estimatedMin = estimateRoutineMinutes(exercises);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <SubScreenHeader
        title={existing ? 'Edit routine' : 'New routine'}
        onBack={requestBack}
        backLabel={backLabel}
      />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>Routine name</Text>
        <TextInput
          value={name}
          maxLength={150}
          onChangeText={t => {
            setName(t);
            setError(null);
          }}
          placeholder="e.g. Upper push, Leg day A"
          placeholderTextColor={Colors.textMuted}
          style={styles.input}
          accessibilityLabel="Routine name"
          testID="routine-name-input"
        />

        {error ? (
          <Text style={styles.errorText} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Exercises ({exercises.length}/{MAX_ROUTINE_EXERCISES})
          </Text>
          <PressableScale
            onPress={openPicker}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel="Add exercises"
            testID="routine-add-exercise-btn"
          >
            <Ionicons name="add" size={16} color={Colors.training} />
            <Text style={styles.addBtnText}>Add exercises</Text>
          </PressableScale>
        </View>

        <View style={styles.list}>
          {exercises.map((item, idx) => {
            const def = getCatalogExerciseById(item.exerciseId, customExercises);
            const exName = def?.name ?? item.exerciseId;
            const linkedNext = Boolean(
              item.supersetGroup && exercises[idx + 1]?.supersetGroup === item.supersetGroup
            );
            return (
              <View key={item.rowId} style={styles.exCard}>
                <Text style={styles.exName} numberOfLines={2}>
                  {idx + 1}. {exName}
                </Text>

                <View style={styles.exActions}>
                  {idx < exercises.length - 1 ? (
                    <PressableScale
                      onPress={() => toggleSupersetNext(idx)}
                      style={styles.ssLinkBtn}
                      accessibilityRole="button"
                      accessibilityLabel={
                        linkedNext
                          ? `Unlink superset ${item.supersetGroup}`
                          : `Superset ${exName} with next`
                      }
                    >
                      <Text style={styles.ssLinkText}>
                        {linkedNext ? `Superset ${item.supersetGroup} · Unlink` : 'Superset next'}
                      </Text>
                    </PressableScale>
                  ) : (
                    <View style={styles.flex1} />
                  )}
                  <View style={styles.exIcons}>
                    <PressableScale
                      onPress={() => moveRow(idx, -1)}
                      disabled={idx === 0}
                      style={styles.iconBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${exName} up`}
                      accessibilityState={{ disabled: idx === 0 }}
                      testID={`routine-ex-up-${idx}`}
                    >
                      <Ionicons
                        name="arrow-up"
                        size={20}
                        color={idx === 0 ? Colors.textMuted : Colors.textSecondary}
                      />
                    </PressableScale>
                    <PressableScale
                      onPress={() => moveRow(idx, 1)}
                      disabled={idx === exercises.length - 1}
                      style={styles.iconBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Move ${exName} down`}
                      accessibilityState={{ disabled: idx === exercises.length - 1 }}
                      testID={`routine-ex-down-${idx}`}
                    >
                      <Ionicons
                        name="arrow-down"
                        size={20}
                        color={
                          idx === exercises.length - 1 ? Colors.textMuted : Colors.textSecondary
                        }
                      />
                    </PressableScale>
                    <PressableScale
                      onPress={() => removeRow(idx)}
                      style={styles.iconBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${exName}`}
                      testID={`routine-ex-remove-${idx}`}
                    >
                      <Ionicons name="trash-outline" size={20} color={Colors.danger} />
                    </PressableScale>
                  </View>
                </View>

                <View style={styles.controlRow}>
                  <Text style={styles.controlLabel}>Sets</Text>
                  <Stepper
                    value={item.sets}
                    min={1}
                    max={12}
                    accessibilityLabel={`${exName} target sets`}
                    onChange={v => updateRow(item.rowId, { sets: v })}
                  />
                </View>
                <View style={styles.controlRow}>
                  <Text style={styles.controlLabel}>Min reps</Text>
                  <Stepper
                    value={item.repMin}
                    min={1}
                    max={50}
                    accessibilityLabel={`${exName} minimum target reps`}
                    onChange={v =>
                      updateRow(item.rowId, { repMin: v, repMax: Math.max(v, item.repMax) })
                    }
                  />
                </View>
                <View style={styles.controlRow}>
                  <Text style={styles.controlLabel}>Max reps</Text>
                  <Stepper
                    value={item.repMax}
                    min={item.repMin}
                    max={50}
                    accessibilityLabel={`${exName} maximum target reps`}
                    onChange={v => updateRow(item.rowId, { repMax: Math.max(item.repMin, v) })}
                  />
                </View>
                <View style={styles.controlRow}>
                  <Text style={styles.controlLabel}>Rest (sec)</Text>
                  <Stepper
                    value={item.restSec ?? 90}
                    min={15}
                    max={600}
                    step={15}
                    accessibilityLabel={`${exName} rest seconds`}
                    onChange={v => updateRow(item.rowId, { restSec: v })}
                  />
                </View>

                <TextInput
                  value={item.notes ?? ''}
                  onChangeText={text => updateRow(item.rowId, { notes: text })}
                  placeholder="Optional notes (tempo, bench angle, cues)"
                  placeholderTextColor={Colors.textMuted}
                  style={styles.noteInput}
                  accessibilityLabel={`${exName} notes`}
                  testID={`routine-ex-note-${idx}`}
                />
              </View>
            );
          })}
        </View>

        {existing ? (
          <Button
            variant="danger"
            label="Delete routine"
            onPress={() => setDeleteOpen(true)}
            testID="routine-delete-btn"
          />
        ) : null}
      </ScrollView>

      {removedToast.toast ? (
        <UndoToast
          message={`Removed ${removedToast.toast.label}`}
          onUndo={undoRemove}
          bottomOffset={92}
        />
      ) : null}

      <View style={styles.footer}>
        <View style={styles.flex1}>
          <Text style={styles.footerTitle}>
            {exercises.length} exercise{exercises.length === 1 ? '' : 's'}
          </Text>
          <Text style={styles.footerSub} testID="routine-estimate">
            {estimatedMin > 0 ? `About ${estimatedMin} min` : 'Add exercises to see the time'}
          </Text>
        </View>
        <View style={styles.footerBtn}>
          <Button
            variant="training"
            label="Save routine"
            onPress={handleSave}
            fullWidth
            testID="routine-save-btn"
          />
        </View>
      </View>

      {pickerOpen ? (
        <View style={styles.pickerLayer} testID="routine-picker">
          <SubScreenHeader
            title="Add exercises"
            onBack={() => setPickerOpen(false)}
            backLabel="Back to routine"
          />
          <View style={styles.pickerSearch}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search exercise name or alias"
              placeholderTextColor={Colors.textMuted}
              style={styles.input}
              accessibilityLabel="Search exercises"
              testID="routine-picker-search"
            />
          </View>
          <FlatList
            data={filteredCatalog}
            keyExtractor={it => it.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            style={styles.flex1}
            contentContainerStyle={styles.pickerList}
            renderItem={({ item }) => {
              const picked = pickedIds.includes(item.id);
              return (
                <PressableScale
                  onPress={() => togglePicked(item.id)}
                  style={styles.pickerRow}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: picked }}
                  accessibilityLabel={`${item.name}, ${item.equipment}`}
                  testID={`pick-ex-${item.id}`}
                >
                  <View style={styles.flex1}>
                    <Text style={styles.pickerName}>{item.name}</Text>
                    <Text style={styles.pickerMeta}>
                      {item.equipment} · {item.primaryMuscle}
                    </Text>
                  </View>
                  <View style={[styles.checkCircle, picked && styles.checkSelected]}>
                    {picked ? (
                      <Ionicons name="checkmark" size={16} color={Colors.onPrimary} />
                    ) : null}
                  </View>
                </PressableScale>
              );
            }}
          />
          <View style={styles.pickerFooter}>
            <Button
              variant="training"
              fullWidth
              disabled={pickedIds.length === 0}
              label={
                pickedIds.length === 0
                  ? 'Select exercises'
                  : `Add ${pickedIds.length} exercise${pickedIds.length === 1 ? '' : 's'}`
              }
              onPress={addPicked}
              testID="routine-picker-confirm"
            />
          </View>
        </View>
      ) : null}

      <ConfirmationModal
        visible={discardOpen}
        title="Discard changes?"
        message="Your edits to this routine have not been saved."
        confirmText="Discard"
        cancelText="Keep editing"
        confirmStyle="destructive"
        iconName="alert-circle-outline"
        onCancel={() => setDiscardOpen(false)}
        onConfirm={() => {
          setDiscardOpen(false);
          savedRef.current = true;
          onBack();
        }}
      />
      <ConfirmationModal
        visible={deleteOpen}
        title="Delete routine?"
        message="This routine will be removed. Past workouts stay in your history."
        confirmText="Delete"
        confirmStyle="destructive"
        iconName="trash-outline"
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => {
          setDeleteOpen(false);
          if (existing) deleteRoutine(existing.id, false);
          savedRef.current = true;
          onBack();
        }}
      />
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    gap: 12,
    paddingBottom: 24,
  },
  label: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: ControlRadii.card,
    backgroundColor: Colors.card,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  errorText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.danger,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  sectionTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.trainingLight,
  },
  addBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.training,
  },
  list: {
    gap: 10,
  },
  exCard: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderCurve: 'continuous',
    padding: 12,
    gap: 8,
  },
  exName: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  exIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  flex1: { flex: 1 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  footerTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  footerSub: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textSecondary },
  footerBtn: { width: 148 },
  pickerLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 60,
    backgroundColor: Colors.background,
  },
  pickerSearch: { paddingHorizontal: 16, paddingBottom: 8 },
  pickerList: { paddingHorizontal: 16, paddingBottom: 16 },
  pickerFooter: {
    padding: 12,
    backgroundColor: Colors.card,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: Colors.borderMedium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkSelected: { backgroundColor: Colors.training, borderColor: Colors.training },
  controlLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  ssLinkBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.trainingLight,
  },
  ssLinkText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.training,
  },
  noteInput: {
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: ControlRadii.card,
    backgroundColor: Colors.surfaceContainer,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  pickerRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  pickerName: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  pickerMeta: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
  },
});
