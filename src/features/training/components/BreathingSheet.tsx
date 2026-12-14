import React, { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale, fireHaptic, useReducedMotionPref } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { MotionCurves } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { toDateString } from '@/utils/dateUtils';
import { clock } from '../services/circuitMath';
import { BREATH_PATTERNS, BreathPatternName, breathStepAt } from '../services/recoveryMath';
import { RecoveryEntry, newLocalId } from '../services/trainingLocal';
import { FeelPicker } from './RecoverySetupSheet';
import { PfButton, PfPills } from './ProfileKit';

export interface BreathingSheetProps {
  visible: boolean;
  onClose: () => void;
  onSaved: (entry: RecoveryEntry) => void;
  onFeel: (id: string, feel: number) => void;
}

const MINS = [2, 5, 10];
const MIN_SAVE_SEC = 30;

/** Guided breathing: a circle that grows and shrinks with the pattern, a timer and a feel check. */
export const BreathingSheet: React.FC<BreathingSheetProps> = props =>
  props.visible ? <BreathingBody {...props} /> : null;

const BreathingBody: React.FC<BreathingSheetProps> = ({ onClose, onSaved, onFeel }) => {
  useKeepAwake();
  const reduced = useReducedMotionPref();
  const [pattern, setPattern] = useState<BreathPatternName>('Box');
  const [mins, setMins] = useState(5);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState<RecoveryEntry | null>(null);
  const [feel, setFeel] = useState(3);
  const scale = useSharedValue(0.5);
  const lastIndex = useRef(-1);
  const startedAt = useRef(0);

  const finish = (secs: number) => {
    setRunning(false);
    setDone(true);
    if (secs >= MIN_SAVE_SEC) {
      const entry: RecoveryEntry = {
        id: newLocalId('rb'),
        kind: 'breath',
        date: toDateString(),
        min: Math.max(1, Math.round(secs / 60)),
        pattern,
        feel: 3,
      };
      setSaved(entry);
      setFeel(3);
      onSaved(entry);
    }
    fireHaptic('success');
  };

  const lastWhole = useRef(-1);
  useEffect(() => {
    if (!running) return;
    lastWhole.current = -1;
    startedAt.current = Date.now() - elapsed * 1000;
    const id = setInterval(() => {
      const secs = (Date.now() - startedAt.current) / 1000;
      // Steps and the countdown change on whole seconds: re-render at 1 Hz, not 5
      const whole = Math.floor(secs);
      if (whole !== lastWhole.current) {
        lastWhole.current = whole;
        setElapsed(secs);
      }
      if (secs >= mins * 60) {
        clearInterval(id);
        finish(mins * 60);
      }
    }, 200);
    return () => clearInterval(id);
    // elapsed is read once at start; the interval owns it afterwards
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, mins, pattern]);

  const { index, step, leftSec } = breathStepAt(pattern, elapsed);
  useEffect(() => {
    if (!running || index === lastIndex.current) return;
    lastIndex.current = index;
    fireHaptic('light');
    if (step.word !== 'Hold') {
      scale.set(
        withTiming(step.scale, {
          duration: reduced ? 0 : step.sec * 1000,
          easing: MotionCurves.easeInOut,
        })
      );
    }
  }, [running, index, step, reduced, scale]);

  const circle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const remaining = Math.max(0, mins * 60 - elapsed);

  return (
    <Modal
      visible
      animationType={reduced ? 'none' : 'slide'}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root} testID="breathing-sheet">
        <View style={styles.head}>
          <PressableScale
            onPress={() => (running ? finish(Math.round(elapsed)) : onClose())}
            style={styles.round}
            accessibilityRole="button"
            accessibilityLabel={running ? 'Finish' : 'Close'}
            testID="breath-close"
          >
            <Ionicons name="close" size={22} color={Colors.textPrimary} />
          </PressableScale>
          <View style={styles.flex1}>
            <Text style={styles.title}>Breathing</Text>
            <Text style={styles.sub}>Sit or lie down, never in water or while driving.</Text>
          </View>
        </View>

        {done ? (
          <View style={styles.doneWrap}>
            <Text style={styles.doneTitle}>Done</Text>
            <Text style={styles.sub}>
              {saved
                ? `${Math.round(elapsed / 6) / 10} min · ${pattern}`
                : 'Too short to save (under 30 seconds)'}
            </Text>
            {saved ? (
              <FeelPicker
                value={feel}
                onChange={n => {
                  setFeel(n);
                  onFeel(saved.id, n);
                }}
              />
            ) : null}
            <PfButton label="DONE" onPress={onClose} style={styles.fullBtn} testID="breath-done" />
          </View>
        ) : (
          <>
            <View style={styles.opts}>
              <PfPills
                options={(Object.keys(BREATH_PATTERNS) as BreathPatternName[]).map(p => ({
                  value: p,
                  label: BREATH_PATTERNS[p].label,
                }))}
                value={pattern}
                onChange={v => !running && setPattern(v as BreathPatternName)}
              />
              <PfPills
                options={MINS.map(m => ({ value: String(m), label: `${m} min` }))}
                value={String(mins)}
                onChange={v => !running && setMins(Number(v))}
              />
            </View>
            <View style={styles.stage}>
              <Animated.View style={[styles.circle, circle]} />
              <View style={styles.stageText}>
                <Text style={styles.word} testID="breath-word">
                  {running ? step.word : 'Ready'}
                </Text>
                <Text style={styles.secs}>{running ? `${Math.ceil(leftSec)}s` : ''}</Text>
              </View>
            </View>
            <Text style={styles.remaining}>{`${clock(remaining)} left`}</Text>
            <View style={styles.btns}>
              {running ? (
                <PfButton
                  label="Finish"
                  variant="ghost"
                  onPress={() => finish(Math.round(elapsed))}
                  style={styles.flex1}
                  testID="breath-finish"
                />
              ) : (
                <PfButton
                  label="Start"
                  onPress={() => {
                    setElapsed(0);
                    lastIndex.current = -1;
                    setRunning(true);
                  }}
                  style={styles.flex1}
                  testID="breath-start"
                />
              )}
            </View>
          </>
        )}
      </View>
    </Modal>
  );
};

const SIZE = 240;
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingTop: 48,
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 14,
  },
  flex1: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Colors.textPrimary },
  sub: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Colors.textSecondary },
  opts: { gap: 10 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: Colors.trainingTrack,
    borderWidth: 2,
    borderColor: Colors.training,
    position: 'absolute',
    elevation: 0,
  },
  stageText: { alignItems: 'center' },
  word: { fontFamily: Fonts.urbanist.extraBold, fontSize: 24, color: Colors.trainingDark },
  secs: { fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Colors.textSecondary },
  remaining: {
    textAlign: 'center',
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  btns: { flexDirection: 'row', gap: 10 },
  doneWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  doneTitle: { fontFamily: Fonts.urbanist.extraBold, fontSize: 30, color: Colors.textPrimary },
  fullBtn: { alignSelf: 'stretch', marginTop: 20 },
});
