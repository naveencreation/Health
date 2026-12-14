import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { currentWeightKg as resolveCurrentWeightKg } from '@/services/domain/weight';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { Enter, Exit, Layout, MotionDurations } from '@/theme/motion';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { NumberRoll } from '@/components/motion/NumberRoll';
import { PressableScale } from '@/components/motion/PressableScale';
import { SegmentThumb } from '@/components/motion/SegmentThumb';
import { fireHaptic } from '@/components/motion/haptic';
import { useShake } from '@/components/motion/useShake';
import { Ionicons } from '@expo/vector-icons';
import { IconSizes, ActionIcons } from '@/theme/icons';
import { useDailyLog, useGoals } from '@/context';
import {
  MONTH_NAMES,
  WEEKDAY_INITIALS,
  dateKey,
  parseDateString,
  toDateString,
} from '@/utils/dateUtils';
import { displayToKg, kgToDisplay } from '@/utils/units';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';

export interface LogWeightScreenProps {
  initialWeight?: number; // in kg
  initialNote?: string;
  targetDate?: string;
  targetEntryId?: string;
  onDelete?: () => void;
  onClose: () => void;
}

/** Chips are 36 px tall; 4 px above and below makes the 44 px target */
const CHIP_HIT_SLOP = { top: 4, bottom: 4, left: 0, right: 0 };

const QUICK_TAGS = ['Morning fasted', 'Post workout', 'Pre meal', 'Evening'];

export const LogWeightScreen: React.FC<LogWeightScreenProps> = ({
  initialWeight,
  initialNote,
  targetDate,
  targetEntryId,
  onDelete,
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const { style: shakeStyle, shake } = useShake();
  const reducedMotion = useReducedMotionPref();
  const {
    dailyLogs,
    selectedDate,
    logWeight,
    updateWeightEntry,
    deleteWeightEntry,
    currentLog,
    todayStr,
  } = useDailyLog();
  const { userGoals } = useGoals();

  const yesterdayStr = useMemo(() => {
    const d = parseDateString(todayStr);
    d.setDate(d.getDate() - 1);
    return toDateString(d);
  }, [todayStr]);

  const [activeDate, setActiveDate] = useState<string>(() => targetDate || selectedDate);

  const [isDatePickerOpen, setIsDatePickerOpen] = useState(false);
  const [calendarYear, setCalendarYear] = useState<number>(() => new Date().getFullYear());
  const [calendarMonth, setCalendarMonth] = useState<number>(() => new Date().getMonth());

  const [unit, setUnit] = useState<'kg' | 'lbs'>(userGoals.weightUnit || 'kg');
  const [weightKg, setWeightKg] = useState<number>(() => {
    return initialWeight ?? currentLog?.weightKg ?? resolveCurrentWeightKg(dailyLogs, userGoals);
  });

  const [selectedTag, setSelectedTag] = useState<string>('');
  const [customNote, setCustomNote] = useState<string>('');
  const [isManualInput, setIsManualInput] = useState<boolean>(false);
  const [manualText, setManualText] = useState<string>('');
  const [weightError, setWeightError] = useState('');
  const [isKeyboardOpen, setIsKeyboardOpen] = useState<boolean>(false);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardOpen(false));

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleDateSelect = useCallback(
    (newDate: string) => {
      setActiveDate(newDate);
      if (!targetEntryId) {
        const existingLog = dailyLogs[newDate];
        if (existingLog && typeof existingLog.weightKg === 'number' && existingLog.weightKg > 0) {
          setWeightKg(existingLog.weightKg);
          const latestEntry = existingLog.weightEntries?.[0];
          const existingNote = latestEntry?.note || '';
          if (existingNote) {
            const matchingTag = QUICK_TAGS.find(tag => existingNote.startsWith(tag));
            if (matchingTag) {
              setSelectedTag(matchingTag);
              const rest = existingNote
                .replace(matchingTag, '')
                .replace(/^[ •\-]+/, '')
                .trim();
              setCustomNote(rest);
            } else {
              setSelectedTag('');
              setCustomNote(existingNote);
            }
          } else {
            setSelectedTag('');
            setCustomNote('');
          }
        } else {
          const fallbackKg = currentLog?.weightKg ?? resolveCurrentWeightKg(dailyLogs, userGoals);
          setWeightKg(fallbackKg);
          setSelectedTag('');
          setCustomNote('');
        }
        setIsManualInput(false);
        setManualText('');
      }
    },
    [targetEntryId, dailyLogs, currentLog?.weightKg, userGoals.currentWeightKg]
  );

  useEffect(() => {
    const startingKg =
      initialWeight ?? currentLog?.weightKg ?? resolveCurrentWeightKg(dailyLogs, userGoals);
    setWeightKg(startingKg);
    setUnit(userGoals.weightUnit || 'kg');

    const initialDate = targetDate || selectedDate;
    setActiveDate(initialDate);

    const initial = parseDateString(initialDate);
    setCalendarYear(initial.getFullYear());
    setCalendarMonth(initial.getMonth());

    if (initialNote) {
      const matchingTag = QUICK_TAGS.find(tag => initialNote.startsWith(tag));
      if (matchingTag) {
        setSelectedTag(matchingTag);
        const rest = initialNote
          .replace(matchingTag, '')
          .replace(/^[ •\-]+/, '')
          .trim();
        setCustomNote(rest);
      } else {
        setSelectedTag('');
        setCustomNote(initialNote);
      }
    } else {
      setSelectedTag('');
      setCustomNote('');
    }

    setIsManualInput(false);
    setManualText('');
  }, [
    initialWeight,
    initialNote,
    targetDate,
    selectedDate,
    currentLog?.weightKg,
    userGoals.currentWeightKg,
  ]);

  const prevMonth = () => {
    if (calendarMonth === 0) {
      setCalendarMonth(11);
      setCalendarYear(y => y - 1);
    } else {
      setCalendarMonth(m => m - 1);
    }
  };

  const isCurrentOrFutureMonth = useMemo(() => {
    const now = new Date();
    return (
      calendarYear > now.getFullYear() ||
      (calendarYear === now.getFullYear() && calendarMonth >= now.getMonth())
    );
  }, [calendarYear, calendarMonth]);

  const nextMonth = () => {
    if (isCurrentOrFutureMonth) return;
    if (calendarMonth === 11) {
      setCalendarMonth(0);
      setCalendarYear(y => y + 1);
    } else {
      setCalendarMonth(m => m + 1);
    }
  };

  const monthGrid = useMemo(() => {
    const firstDayOfWeek = new Date(calendarYear, calendarMonth, 1).getDay();
    const daysInMonth = new Date(calendarYear, calendarMonth + 1, 0).getDate();
    const cells: Array<{
      dayNum: number | null;
      dateStr: string | null;
      isToday: boolean;
      isSelected: boolean;
      isFuture: boolean;
      hasLoggedWeight: boolean;
    }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({
        dayNum: null,
        dateStr: null,
        isToday: false,
        isSelected: false,
        isFuture: false,
        hasLoggedWeight: false,
      });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dStr = dateKey(calendarYear, calendarMonth, d);
      const log = dailyLogs[dStr];
      const hasLoggedWeight = Boolean(
        (log && typeof log.weightKg === 'number' && log.weightKg > 0) ||
        (log && log.weightEntries && log.weightEntries.length > 0)
      );
      const isFuture = dStr > todayStr;

      cells.push({
        dayNum: d,
        dateStr: dStr,
        isToday: dStr === todayStr,
        isSelected: dStr === activeDate,
        isFuture,
        hasLoggedWeight,
      });
    }

    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const trailingCount = 7 - remainder;
      for (let i = 0; i < trailingCount; i++) {
        cells.push({
          dayNum: null,
          dateStr: null,
          isToday: false,
          isSelected: false,
          isFuture: false,
          hasLoggedWeight: false,
        });
      }
    }

    return cells;
  }, [calendarYear, calendarMonth, todayStr, activeDate, dailyLogs]);

  const displayWeight = kgToDisplay(weightKg, unit);
  const formattedDisplay = displayWeight.toFixed(1);

  const handleStep = useCallback(
    (deltaInCurrentUnit: number) => {
      setIsManualInput(false);
      // A step that would go past the limit does nothing but shake the number
      const minKg = 20;
      const maxKg = 300;
      const atLimit =
        deltaInCurrentUnit > 0
          ? (unit === 'kg' ? weightKg : kgToDisplay(weightKg, 'lbs')) >=
            (unit === 'kg' ? maxKg : 660)
          : (unit === 'kg' ? weightKg : kgToDisplay(weightKg, 'lbs')) <=
            (unit === 'kg' ? minKg : 44);
      if (atLimit) {
        shake();
        return;
      }
      fireHaptic('light');
      if (unit === 'kg') {
        setWeightKg(prev =>
          Math.max(minKg, Math.min(maxKg, Math.round((prev + deltaInCurrentUnit) * 10) / 10))
        );
      } else {
        setWeightKg(prev => {
          const currentLbs = kgToDisplay(prev, 'lbs');
          const nextLbs = Math.max(44, Math.min(660, currentLbs + deltaInCurrentUnit));
          // 2-decimal kg precision so that +/- 0.1 lbs (~0.045 kg) increments cleanly without quantization lock
          return displayToKg(nextLbs, 'lbs');
        });
      }
    },
    [unit, weightKg, shake]
  );

  const handleToggleUnit = (newUnit: 'kg' | 'lbs') => {
    if (newUnit === unit) return;
    if (isManualInput && !finishManualInput()) return;
    fireHaptic('selection');
    setUnit(newUnit);
    setIsManualInput(false);
    // Display-only: the saved unit preference changes in weight settings, not here
  };

  const validManualWeight = (text: string): number | null => {
    if (!/^\d+(?:\.\d)?$/.test(text.trim())) return null;
    const value = Number(text);
    const kg = unit === 'kg' ? value : displayToKg(value, 'lbs');
    return kg >= 20 && kg <= 300 ? kg : null;
  };

  const handleManualTextChange = (text: string) => {
    setManualText(text);
    setWeightError('');
    const kg = validManualWeight(text);
    if (kg !== null) setWeightKg(kg);
  };

  const finishManualInput = () => {
    if (validManualWeight(manualText) === null) {
      setWeightError(
        unit === 'kg'
          ? 'Enter a weight between 20 and 300 kg.'
          : 'Enter a weight between 44.1 and 661.4 lbs.'
      );
      return false;
    }
    setWeightError('');
    setIsManualInput(false);
    Keyboard.dismiss();
    return true;
  };

  const handleClose = () => {
    Keyboard.dismiss();
    onClose();
  };

  const handleSave = () => {
    if (isManualInput && !finishManualInput()) return;
    Keyboard.dismiss();
    fireHaptic('success');
    const finalNote = selectedTag
      ? customNote
        ? `${selectedTag} • ${customNote}`
        : selectedTag
      : customNote;

    const roundedKg =
      unit === 'lbs' ? Math.round(weightKg * 100) / 100 : Math.round(weightKg * 10) / 10;

    if (targetEntryId) {
      updateWeightEntry(
        targetEntryId,
        { weightKg: roundedKg, note: finalNote || undefined },
        targetDate,
        activeDate
      );
    } else {
      logWeight(roundedKg, activeDate, finalNote || undefined);
    }
    onClose();
  };

  const handleDeleteEntry = () => {
    Keyboard.dismiss();
    if (targetEntryId) {
      if (onDelete) onDelete();
      else deleteWeightEntry(targetEntryId, targetDate);
      onClose();
    }
  };

  const dateLabel = useMemo(() => {
    if (!activeDate) return 'Today';
    if (activeDate === todayStr) return 'Today';
    if (activeDate === yesterdayStr) return 'Yesterday';

    try {
      const dateObj = parseDateString(activeDate);
      return dateObj.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return activeDate;
    }
  }, [activeDate, todayStr, yesterdayStr]);

  const isCustomDate = activeDate !== todayStr && activeDate !== yesterdayStr;
  const customDateChipLabel = useMemo(() => {
    if (!isCustomDate) return 'Pick Date';
    try {
      const dateObj = parseDateString(activeDate);
      return dateObj.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
    } catch {
      return 'Pick Date';
    }
  }, [activeDate, isCustomDate]);

  const goalDiffHint = useMemo(() => {
    if (!userGoals.targetWeightKg) return null;
    const target = userGoals.targetWeightKg;
    const isGain = userGoals.startWeightKg ? target > userGoals.startWeightKg : false;

    if (Math.abs(weightKg - target) < 0.05) {
      return 'Goal reached! 🎉';
    }

    if (isGain) {
      if (weightKg >= target) return 'Goal reached! 🎉';
      const remainingKg = Math.round((target - weightKg) * 10) / 10;
      const display = kgToDisplay(remainingKg, unit).toFixed(1);
      return `${display} ${unit} to goal`;
    } else {
      if (weightKg <= target) return 'Goal reached! 🎉';
      const remainingKg = Math.round((weightKg - target) * 10) / 10;
      const display = kgToDisplay(remainingKg, unit).toFixed(1);
      return `${display} ${unit} to goal`;
    }
  }, [weightKg, userGoals.targetWeightKg, userGoals.startWeightKg, unit]);

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View
        style={[
          styles.rootContainer,
          { paddingTop: Math.max(insets.top, 12), paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <KeyboardAvoidingView
          style={styles.keyboardContainer}
          behavior="padding"
          keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
        >
          <View style={styles.headerBar}>
            <Pressable
              style={({ pressed }) => [styles.headerCircleBtn, pressed && styles.btnPressed]}
              onPress={handleClose}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons
                name={ActionIcons.close}
                size={IconSizes.standard}
                color={Colors.textPrimary}
              />
            </Pressable>

            <View style={styles.headerTitleCenter}>
              <Text style={styles.headerTitleText}>
                {targetEntryId ? 'Edit Weigh-In' : 'Log Weigh-In'}
              </Text>
              <Text style={styles.headerSubtitleText}>{dateLabel}</Text>
            </View>

            {targetEntryId ? (
              <Pressable
                style={({ pressed }) => [styles.headerDeleteBtn, pressed && styles.btnPressed]}
                onPress={handleDeleteEntry}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityRole="button"
                accessibilityLabel="Delete entry"
              >
                <Ionicons name="trash-outline" size={20} color={Colors.danger} />
              </Pressable>
            ) : (
              <View style={styles.headerRightSpacer} />
            )}
          </View>

          <ScrollView
            style={styles.flexSpacer}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View
              style={[styles.dateRibbonRow, isKeyboardOpen && styles.dateRibbonRowCompact]}
              layout={reducedMotion ? undefined : Layout.reflow()}
            >
              <Pressable
                style={[styles.dateChip, activeDate === todayStr && styles.dateChipActive]}
                hitSlop={CHIP_HIT_SLOP}
                onPress={() => handleDateSelect(todayStr)}
                accessibilityRole="button"
                accessibilityState={{ selected: activeDate === todayStr }}
              >
                <Text
                  style={[
                    styles.dateChipText,
                    activeDate === todayStr && styles.dateChipTextActive,
                  ]}
                >
                  Today
                </Text>
              </Pressable>

              <Pressable
                style={[styles.dateChip, activeDate === yesterdayStr && styles.dateChipActive]}
                hitSlop={CHIP_HIT_SLOP}
                onPress={() => handleDateSelect(yesterdayStr)}
                accessibilityRole="button"
                accessibilityState={{ selected: activeDate === yesterdayStr }}
              >
                <Text
                  style={[
                    styles.dateChipText,
                    activeDate === yesterdayStr && styles.dateChipTextActive,
                  ]}
                >
                  Yesterday
                </Text>
              </Pressable>

              <Pressable
                style={[styles.dateChip, isCustomDate && styles.dateChipActive]}
                hitSlop={CHIP_HIT_SLOP}
                onPress={() => setIsDatePickerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Pick another date, ${customDateChipLabel}`}
                accessibilityState={{ selected: isCustomDate }}
              >
                <Ionicons
                  name={ActionIcons.calendar}
                  size={IconSizes.compact}
                  color={isCustomDate ? Colors.weight : Colors.textSecondary}
                  style={{ marginRight: 5 }}
                />
                <Text style={[styles.dateChipText, isCustomDate && styles.dateChipTextActive]}>
                  {customDateChipLabel}
                </Text>
              </Pressable>
            </Animated.View>

            <Animated.View
              style={[styles.heroCard, isKeyboardOpen && styles.heroCardCompact]}
              layout={reducedMotion ? undefined : Layout.reflow()}
            >
              <View
                style={[
                  styles.unitPillContainer,
                  isKeyboardOpen && styles.unitPillContainerCompact,
                ]}
              >
                <SegmentThumb index={unit === 'kg' ? 0 : 1} count={2} style={styles.unitThumb} />
                <Pressable
                  style={styles.unitTab}
                  hitSlop={CHIP_HIT_SLOP}
                  onPress={() => handleToggleUnit('kg')}
                  accessibilityRole="tab"
                  accessibilityLabel="Kilograms"
                  accessibilityState={{ selected: unit === 'kg' }}
                >
                  <Text style={[styles.unitTabText, unit === 'kg' && styles.unitTabTextActive]}>
                    kg
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.unitTab}
                  hitSlop={CHIP_HIT_SLOP}
                  onPress={() => handleToggleUnit('lbs')}
                  accessibilityRole="tab"
                  accessibilityLabel="Pounds"
                  accessibilityState={{ selected: unit === 'lbs' }}
                >
                  <Text style={[styles.unitTabText, unit === 'lbs' && styles.unitTabTextActive]}>
                    lbs
                  </Text>
                </Pressable>
              </View>

              {isManualInput ? (
                <View style={styles.manualInputRow}>
                  <TextInput
                    style={[styles.manualInput, isKeyboardOpen && styles.manualInputCompact]}
                    accessibilityLabel={`Weight in ${unit}`}
                    value={manualText}
                    onChangeText={handleManualTextChange}
                    keyboardType="decimal-pad"
                    autoFocus
                    placeholder={formattedDisplay}
                    placeholderTextColor={Colors.textMuted}
                    selectTextOnFocus
                  />
                  <Text
                    style={[styles.heroUnitLabel, isKeyboardOpen && styles.heroUnitLabelCompact]}
                  >
                    {unit}
                  </Text>
                  <Pressable
                    style={styles.manualDoneBtn}
                    onPress={finishManualInput}
                    accessibilityRole="button"
                    accessibilityLabel="Done typing weight"
                  >
                    <Ionicons name="checkmark" size={18} color={Colors.onPrimary} />
                  </Pressable>
                </View>
              ) : (
                <Animated.View style={shakeStyle}>
                  <Pressable
                    style={styles.heroDisplayRow}
                    onPress={() => {
                      setManualText(formattedDisplay);
                      setIsManualInput(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Tap to type weight numerically"
                  >
                    <NumberRoll
                      value={formattedDisplay}
                      style={[
                        styles.heroNumberText,
                        isKeyboardOpen && styles.heroNumberTextCompact,
                      ]}
                    />
                    <Text
                      style={[styles.heroUnitLabel, isKeyboardOpen && styles.heroUnitLabelCompact]}
                    >
                      {unit}
                    </Text>
                    <View style={styles.editPencilBadge}>
                      <Ionicons
                        name={ActionIcons.edit}
                        size={IconSizes.compact}
                        color={Colors.textMuted}
                      />
                    </View>
                  </Pressable>
                </Animated.View>
              )}

              {goalDiffHint && (
                <View style={styles.goalHintContainer}>
                  <Ionicons
                    name="flag-outline"
                    size={IconSizes.compact}
                    color={Colors.weightDark}
                    style={{ marginRight: 4 }}
                  />
                  <Text style={styles.goalHintText}>{goalDiffHint}</Text>
                </View>
              )}

              {/* Micro Steppers Bar (Hidden when keyboard is active to prevent squishing) */}
              {!isKeyboardOpen && (
                <Animated.View
                  style={styles.steppersContainer}
                  entering={reducedMotion ? undefined : Enter.fade(MotionDurations.micro)}
                  exiting={reducedMotion ? undefined : Exit.fade(MotionDurations.micro)}
                >
                  <View style={styles.stepperGroup}>
                    <PressableScale
                      size="small"
                      style={styles.stepperBtn}
                      onPress={() => handleStep(-1.0)}
                      accessibilityRole="button"
                      accessibilityLabel={`Decrease by 1 ${unit}`}
                    >
                      <Text style={styles.stepperBtnLabel}>-1.0</Text>
                    </PressableScale>
                    <PressableScale
                      size="small"
                      style={styles.stepperBtn}
                      onPress={() => handleStep(-0.1)}
                      accessibilityRole="button"
                      accessibilityLabel={`Decrease by 0.1 ${unit}`}
                    >
                      <Text style={styles.stepperBtnLabel}>-0.1</Text>
                    </PressableScale>
                  </View>

                  <View style={styles.stepperDivider} />

                  <View style={styles.stepperGroup}>
                    <PressableScale
                      size="small"
                      style={styles.stepperBtn}
                      onPress={() => handleStep(0.1)}
                      accessibilityRole="button"
                      accessibilityLabel={`Increase by 0.1 ${unit}`}
                    >
                      <Text style={styles.stepperBtnLabel}>+0.1</Text>
                    </PressableScale>
                    <PressableScale
                      size="small"
                      style={styles.stepperBtn}
                      onPress={() => handleStep(1.0)}
                      accessibilityRole="button"
                      accessibilityLabel={`Increase by 1 ${unit}`}
                    >
                      <Text style={styles.stepperBtnLabel}>+1.0</Text>
                    </PressableScale>
                  </View>
                </Animated.View>
              )}
            </Animated.View>

            <Animated.View
              style={[styles.contextCard, isKeyboardOpen && styles.contextCardCompact]}
              layout={reducedMotion ? undefined : Layout.reflow()}
            >
              <Text style={styles.contextLabel}>CONTEXT (OPTIONAL)</Text>
              <Animated.View
                style={[styles.tagsGrid, isKeyboardOpen && styles.tagsGridCompact]}
                layout={reducedMotion ? undefined : Layout.reflow()}
              >
                {QUICK_TAGS.map(tag => {
                  const isSelected = selectedTag === tag;
                  return (
                    <Pressable
                      key={tag}
                      style={[styles.tagPill, isSelected && styles.tagPillActive]}
                      hitSlop={CHIP_HIT_SLOP}
                      onPress={() => setSelectedTag(isSelected ? '' : tag)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <Text style={[styles.tagPillText, isSelected && styles.tagPillTextActive]}>
                        {tag}
                      </Text>
                    </Pressable>
                  );
                })}
              </Animated.View>

              <View style={styles.noteInputRow}>
                <Ionicons
                  name={ActionIcons.edit}
                  size={IconSizes.secondary}
                  color={Colors.textMuted}
                  style={{ marginRight: 8 }}
                />
                <TextInput
                  style={styles.noteTextInput}
                  accessibilityLabel="Personal note"
                  placeholder="Add personal note (e.g. after morning run)..."
                  placeholderTextColor={Colors.textMuted}
                  value={customNote}
                  onChangeText={setCustomNote}
                  maxLength={100}
                  returnKeyType="done"
                  onSubmitEditing={Keyboard.dismiss}
                />
              </View>
            </Animated.View>
          </ScrollView>

          {weightError ? (
            <Text
              accessibilityLiveRegion="polite"
              style={{ color: Colors.danger, textAlign: 'center' }}
            >
              {weightError}
            </Text>
          ) : null}
          <Animated.View
            style={[styles.bottomCtaContainer, isKeyboardOpen && styles.bottomCtaContainerCompact]}

            layout={reducedMotion ? undefined : Layout.reflow()}
          >
            <PressableScale
              size="large"
              style={[styles.saveCtaBtn, isKeyboardOpen && styles.saveCtaBtnCompact]}
              onPress={handleSave}
              accessibilityRole="button"
              accessibilityLabel="Save Weigh-In"
            >
              <Text style={styles.saveCtaBtnText}>
                {targetEntryId ? 'Update Weigh-In' : 'Save Weigh-In'}
              </Text>
            </PressableScale>
          </Animated.View>
        </KeyboardAvoidingView>

        <Modal
          visible={isDatePickerOpen}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setIsDatePickerOpen(false)}
        >
          <Pressable style={styles.pickerOverlay} onPress={() => setIsDatePickerOpen(false)}>
            <Pressable style={styles.pickerCard} onPress={e => e.stopPropagation()}>
              <View style={styles.pickerHeader}>
                <Pressable
                  style={({ pressed }) => [styles.pickerNavBtn, pressed && styles.btnPressed]}
                  onPress={prevMonth}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Previous month"
                >
                  <Ionicons name="chevron-back" size={18} color={Colors.textPrimary} />
                </Pressable>
                <Text style={styles.pickerMonthTitle}>
                  {MONTH_NAMES[calendarMonth]} {calendarYear}
                </Text>
                <Pressable
                  style={({ pressed }) => [
                    styles.pickerNavBtn,
                    isCurrentOrFutureMonth && styles.pickerNavBtnDisabled,
                    pressed && !isCurrentOrFutureMonth && styles.btnPressed,
                  ]}
                  onPress={nextMonth}
                  disabled={isCurrentOrFutureMonth}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                  accessibilityState={{ disabled: isCurrentOrFutureMonth }}
                >
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={isCurrentOrFutureMonth ? Colors.textLight : Colors.textPrimary}
                  />
                </Pressable>
              </View>

              <View style={styles.pickerWeekdaysRow}>
                {WEEKDAY_INITIALS.map((init, i) => (
                  <Text key={i} style={styles.pickerWeekdayText}>
                    {init}
                  </Text>
                ))}
              </View>

              <View style={styles.pickerGrid}>
                {monthGrid.map((cell, idx) => {
                  if (!cell.dayNum || !cell.dateStr) {
                    return <View key={`empty-${idx}`} style={styles.pickerEmptyCell} />;
                  }

                  return (
                    <Pressable
                      key={cell.dateStr}
                      style={[
                        styles.pickerDayCell,
                        cell.isSelected && styles.pickerDayCellSelected,
                        cell.isToday && !cell.isSelected && styles.pickerDayCellToday,
                        cell.isFuture && styles.pickerDayCellDisabled,
                      ]}
                      disabled={cell.isFuture}
                      accessibilityRole="button"
                      accessibilityLabel={`${MONTH_NAMES[calendarMonth]} ${cell.dayNum}, ${calendarYear}${cell.isToday ? ', today' : ''}${cell.hasLoggedWeight ? ', weight logged' : ''}`}
                      accessibilityState={{ selected: cell.isSelected, disabled: cell.isFuture }}
                      onPress={() => {
                        if (cell.dateStr) {
                          handleDateSelect(cell.dateStr);
                          setIsDatePickerOpen(false);
                        }
                      }}
                    >
                      <Text
                        style={[
                          styles.pickerDayText,
                          cell.isSelected && styles.pickerDayTextSelected,
                          cell.isToday && !cell.isSelected && styles.pickerDayTextToday,
                          cell.isFuture && styles.pickerDayTextDisabled,
                        ]}
                      >
                        {cell.dayNum}
                      </Text>
                      {cell.hasLoggedWeight && !cell.isSelected && (
                        <View style={styles.pickerLogDot} />
                      )}
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                style={styles.pickerCloseBtn}
                onPress={() => setIsDatePickerOpen(false)}
                accessibilityRole="button"
              >
                <Text style={styles.pickerCloseBtnText}>Close</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      </View>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  keyboardContainer: {
    flex: 1,
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 20,
  },

  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    marginBottom: 12,
  },
  headerCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  headerTitleText: {
    fontSize: 18,
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  headerSubtitleText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  headerDeleteBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRightSpacer: {
    width: 38,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },

  dateRibbonRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  dateChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderInset,
  },
  dateChipActive: {
    backgroundColor: Colors.weightLight,
    borderColor: Colors.weight,
  },
  dateChipText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
  },
  dateChipTextActive: {
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.weight,
  },

  heroCard: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingVertical: 20,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    marginBottom: 16,
  },
  unitPillContainer: {
    position: 'relative',
    flexDirection: 'row',
    backgroundColor: Colors.surfaceInset,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 3,
    marginBottom: 12,
  },
  unitTab: {
    width: 64,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  unitThumb: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    borderRadius: 8,
  },
  unitTabText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSecondary,
  },
  unitTabTextActive: {
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.textPrimary,
  },
  heroDisplayRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    marginVertical: 4,
  },
  heroNumberText: {
    fontSize: 54,
    fontFamily: Fonts.urbanist.bold,
    color: Colors.weight,
    letterSpacing: -1.5,
  },
  heroUnitLabel: {
    fontSize: 22,
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.weight,
    marginLeft: 6,
  },
  editPencilBadge: {
    marginLeft: 8,
    padding: 6,
    borderRadius: 8,
    backgroundColor: Colors.surfaceLow,
  },
  manualInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 4,
  },
  manualInput: {
    fontSize: 54,
    fontFamily: Fonts.urbanist.bold,
    color: Colors.weight,
    textAlign: 'center',
    minWidth: 140,
    padding: 0,
    margin: 0,
  },
  manualDoneBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.weight,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  goalHintContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: Colors.weightLight,
    borderRadius: 8,
  },
  goalHintText: {
    fontSize: 12,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.weightDark,
  },
  steppersContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 6,
  },
  stepperGroup: {
    flexDirection: 'row',
    gap: 8,
    flex: 1,
  },
  stepperDivider: {
    width: 1,
    height: 24,
    backgroundColor: Colors.borderInset,
    marginHorizontal: 10,
  },
  stepperBtn: {
    flex: 1,
    backgroundColor: Colors.surfaceLow,
    borderWidth: 1,
    borderColor: Colors.borderInset,
    borderRadius: 10,
    borderCurve: 'continuous',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnLabel: {
    fontSize: 14,
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.textSlate700,
  },

  contextCard: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    marginBottom: 12,
  },
  contextLabel: {
    fontSize: 11,
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.textMuted,
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  tagsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  tagPill: {
    paddingHorizontal: 12,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderCurve: 'continuous',
    backgroundColor: Colors.surfaceLow,
    borderWidth: 1,
    borderColor: Colors.borderInset,
  },
  tagPillActive: {
    backgroundColor: Colors.weightLight,
    borderColor: Colors.weight,
  },
  tagPillText: {
    fontSize: 12,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSlate600,
  },
  tagPillTextActive: {
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.weight,
  },
  noteInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceLow,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderInset,
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 48,
  },
  noteTextInput: {
    flex: 1,
    minHeight: 24,
    fontSize: 14,
    fontFamily: Fonts.urbanist.regular,
    color: Colors.textPrimary,
    padding: 0,
    margin: 0,
  },

  flexSpacer: {
    flex: 1,
    minHeight: 12,
  },

  bottomCtaContainer: {
    width: '100%',
    paddingTop: 6,
  },
  saveCtaBtn: {
    backgroundColor: Colors.weight,
    borderRadius: 10,
    borderCurve: 'continuous',
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveCtaBtnText: {
    fontSize: 16,
    fontFamily: Fonts.urbanist.bold,
    color: Colors.onPrimary,
    letterSpacing: 0.3,
  },

  dateRibbonRowCompact: {
    marginBottom: 8,
  },
  heroCardCompact: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  unitPillContainerCompact: {
    marginBottom: 6,
  },
  heroNumberTextCompact: {
    fontSize: 38,
    letterSpacing: -1,
  },
  manualInputCompact: {
    fontSize: 38,
  },
  heroUnitLabelCompact: {
    fontSize: 17,
  },
  contextCardCompact: {
    padding: 12,
    marginBottom: 8,
  },
  tagsGridCompact: {
    marginBottom: 8,
  },
  bottomCtaContainerCompact: {
    paddingTop: 2,
  },
  saveCtaBtnCompact: {
    height: 44,
  },

  pickerOverlay: {
    flex: 1,
    backgroundColor: Colors.overlayScrim,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  pickerCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderCurve: 'continuous',
    padding: 18,
    shadowColor: Colors.shadowColor,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 10,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  pickerNavBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceLow,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.borderInset,
  },
  pickerNavBtnDisabled: {
    opacity: 0.3,
  },
  pickerMonthTitle: {
    fontSize: 15,
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.textPrimary,
  },
  pickerWeekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  pickerWeekdayText: {
    fontSize: 12,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textMuted,
    width: 32,
    textAlign: 'center',
  },
  pickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
  },
  pickerEmptyCell: {
    width: 32,
    height: 32,
    marginVertical: 3,
  },
  pickerDayCell: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 3,
  },
  pickerDayCellSelected: {
    backgroundColor: Colors.weight,
  },
  pickerDayCellToday: {
    borderWidth: 1.5,
    borderColor: Colors.weight,
  },
  pickerDayCellDisabled: {
    opacity: 0.25,
  },
  pickerDayText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: Colors.textSlate700,
  },
  pickerDayTextSelected: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.onPrimary,
  },
  pickerDayTextToday: {
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.weight,
  },
  pickerDayTextDisabled: {
    color: Colors.textLight,
  },
  pickerLogDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.weight,
    position: 'absolute',
    bottom: 2,
  },
  pickerCloseBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    marginTop: 14,
    borderRadius: 10,
    backgroundColor: Colors.surfaceInset,
  },
  pickerCloseBtnText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.textSlate600,
  },
});
