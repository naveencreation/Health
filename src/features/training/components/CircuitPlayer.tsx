import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { Countdown, PressableScale, fireHaptic, useReducedMotionPref } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { MotionCurves, MotionDurations } from '@/theme/motion';
import { getCatalogExerciseById } from '../data/exerciseCatalog';
import { usePhaseRun } from '../hooks/usePhaseRun';
import { buildCircuitPhases, clock, phaseExerciseIndex } from '../services/circuitMath';
import type { Circuit } from '../services/trainingLocal';
import { ExerciseArt } from './ExerciseArt';
import { PfButton } from './ProfileKit';
import { PhaseRing } from './PhaseRing';

export const DIM_AFTER_MS = 4000;

const LABEL = {
  work: { text: 'WORK', color: Colors.training },
  rest: { text: 'REST', color: Colors.proteinDark },
  round: { text: 'REST BETWEEN ROUNDS', color: Colors.proteinDark },
  lead: { text: 'GET READY', color: Colors.textSecondary },
} as const;

export interface CircuitPlayerProps {
  circuit: Circuit;
  leadSec: number;
  dim: boolean;
  onClose: () => void;
  /** Called once when the circuit ends or is stopped, with the seconds done (>= 5). */
  onFinished: (sec: number) => void;
}

/** Full-screen interval player: keep-awake, a Countdown lead-in, a phase ring, dims after 4 s idle. */
export const CircuitPlayer: React.FC<CircuitPlayerProps> = ({
  circuit,
  leadSec,
  dim,
  onClose,
  onFinished,
}) => {
  useKeepAwake();
  const reduced = useReducedMotionPref();
  const phases = useMemo(() => buildCircuitPhases(circuit, 0), [circuit]);
  const specs = useMemo(() => phases.map(p => ({ durMs: p.durSec * 1000 })), [phases]);
  const [started, setStarted] = useState(leadSec <= 0);
  const [stopAsk, setStopAsk] = useState(false);
  const saved = useRef(false);

  const run = usePhaseRun(specs, started, (_i, done) => fireHaptic(done ? 'success' : 'medium'));
  const { clock: c } = run;
  const phase = phases[c.index];
  const sec = Math.round(c.elapsedMs / 1000);

  const finishOnce = () => {
    if (saved.current) return;
    saved.current = true;
    // The live clock, not the 1 Hz render state, so a stop mid-second counts the exact time
    const exactSec = Math.round(run.getClock().elapsedMs / 1000);
    if (exactSec >= 5) onFinished(exactSec);
  };
  useEffect(() => {
    if (c.done) finishOnce();
    // finishOnce reads the latest `sec`; the done flip is the only trigger
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.done]);

  // Idle dimming
  const dimV = useSharedValue(0);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wake = () => {
    dimV.value = withTiming(0, {
      duration: reduced ? 0 : MotionDurations.micro,
      easing: MotionCurves.easeOut,
    });
    if (idle.current) clearTimeout(idle.current);
    if (dim && started && !c.done) {
      idle.current = setTimeout(() => {
        dimV.value = withTiming(0.88, {
          duration: reduced ? 0 : MotionDurations.screen,
          easing: MotionCurves.easeOut,
        });
      }, DIM_AFTER_MS);
    }
  };
  useEffect(() => {
    wake();
    return () => {
      if (idle.current) clearTimeout(idle.current);
    };
    // re-arm when the phase changes or the run starts/pauses/ends
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.index, started, c.done, run.paused, dim]);
  const dimStyle = useAnimatedStyle(() => ({ opacity: dimV.value }));

  const stop = () => {
    finishOnce();
    onClose();
  };

  const showIdx = phase ? phaseExerciseIndex(circuit, phase) : 0;
  const showStep = circuit.steps[showIdx];
  const showEx = showStep?.exerciseId ? getCatalogExerciseById(showStep.exerciseId) : null;
  const nextStep = phase?.kind === 'work' ? circuit.steps[phase.step + 1] : undefined;
  const label = phase ? LABEL[phase.kind] : LABEL.work;
  const leftSec = Math.ceil(c.leftMs / 1000);

  return (
    <Modal
      visible
      animationType="fade"
      onRequestClose={() => (c.done ? onClose() : setStopAsk(true))}
      statusBarTranslucent
    >
      <View style={styles.root} onTouchStart={wake} testID="circuit-player">
        {c.done ? (
          <View style={styles.done}>
            <View style={styles.check}>
              <Ionicons name="checkmark" size={56} color={Colors.onPrimary} />
            </View>
            <Text style={styles.doneTitle}>Circuit done</Text>
            <Text style={styles.doneSub}>{`${clock(sec)} · saved to your history`}</Text>
            <Text style={styles.doneName}>{circuit.name}</Text>
            <PfButton label="DONE" onPress={onClose} style={styles.fullBtn} testID="circuit-done" />
          </View>
        ) : (
          <>
            <View style={styles.head}>
              <PressableScale
                onPress={() => setStopAsk(true)}
                style={styles.round}
                accessibilityRole="button"
                accessibilityLabel="Stop"
                testID="circuit-stop"
              >
                <Ionicons name="close" size={22} color={Colors.textPrimary} />
              </PressableScale>
              <Text style={styles.title} numberOfLines={1}>
                {circuit.name}
              </Text>
              <View style={styles.roundChip}>
                <Text style={styles.roundChipText}>
                  {`Round ${Math.min(circuit.rounds, (phase?.round ?? 0) + 1)} of ${circuit.rounds}`}
                </Text>
              </View>
            </View>

            {!started ? (
              <View style={styles.center}>
                <Text style={[styles.phase, { color: LABEL.lead.color }]}>GET READY</Text>
                <Countdown
                  from={leadSec}
                  active
                  onDone={() => setStarted(true)}
                  style={styles.count}
                  testID="circuit-countdown"
                />
              </View>
            ) : (
              <>
                <View style={styles.dots} accessibilityRole="progressbar">
                  {circuit.steps.map((_, i) => {
                    const cur = phase?.kind === 'work' && i === phase.step;
                    const past = phase
                      ? i < phase.step || (i === phase.step && phase.kind !== 'work')
                      : false;
                    return (
                      <View
                        key={i}
                        style={[styles.dot, past && styles.dotPast, cur && styles.dotCur]}
                      />
                    );
                  })}
                </View>
                <View style={styles.center}>
                  <PhaseRing
                    phaseKey={c.index}
                    epoch={run.epoch}
                    running={!run.paused && !c.done}
                    durMs={specs[c.index]?.durMs ?? 0}
                    getLeftMs={() => run.getClock().leftMs}
                    leftMs={c.leftMs}
                    size={240}
                    strokeWidth={14}
                    color={label.color}
                    trackColor={Colors.trainingTrack}
                    testID="circuit-ring"
                  >
                    <Text style={[styles.phase, { color: label.color }]}>{label.text}</Text>
                    <Text style={styles.time} testID="circuit-time">
                      {leftSec >= 60 ? clock(leftSec) : String(leftSec)}
                    </Text>
                  </PhaseRing>
                </View>
                <View style={styles.exCard}>
                  <ExerciseArt
                    slug={showEx?.slug}
                    equipment={showEx?.equipment}
                    size={56}
                    name={showStep?.name}
                  />
                  <View style={styles.flex1}>
                    {phase?.kind !== 'work' ? <Text style={styles.eyebrow}>UP NEXT</Text> : null}
                    <Text style={styles.exName} numberOfLines={2}>
                      {showStep?.name}
                    </Text>
                    {phase?.kind === 'work' ? (
                      <Text style={styles.exNext}>
                        {nextStep ? `Next: ${nextStep.name}` : 'Last one, then done'}
                      </Text>
                    ) : null}
                  </View>
                </View>
                <View style={styles.ctl}>
                  <PressableScale
                    onPress={() => run.skip(-1)}
                    style={styles.round}
                    accessibilityRole="button"
                    accessibilityLabel="Previous"
                  >
                    <Ionicons name="play-skip-back" size={22} color={Colors.textPrimary} />
                  </PressableScale>
                  <PressableScale
                    onPress={run.togglePause}
                    style={styles.pp}
                    accessibilityRole="button"
                    accessibilityLabel={run.paused ? 'Resume' : 'Pause'}
                    testID="circuit-pause"
                  >
                    <Ionicons
                      name={run.paused ? 'play' : 'pause'}
                      size={34}
                      color={Colors.onPrimary}
                    />
                  </PressableScale>
                  <PressableScale
                    onPress={() => run.skip(1)}
                    style={styles.round}
                    accessibilityRole="button"
                    accessibilityLabel="Next"
                  >
                    <Ionicons name="play-skip-forward" size={22} color={Colors.textPrimary} />
                  </PressableScale>
                </View>
              </>
            )}
            <Animated.View
              pointerEvents="none"
              style={[styles.dim, dimStyle]}
              testID="circuit-dim"
            />
          </>
        )}
      </View>
      <ConfirmationModal
        visible={stopAsk}
        title="Stop the circuit?"
        message="What you have done so far is saved to your history."
        confirmText="Stop"
        confirmStyle="destructive"
        iconName="stop-circle-outline"
        onCancel={() => setStopAsk(false)}
        onConfirm={() => {
          setStopAsk(false);
          stop();
        }}
      />
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingTop: 48,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  flex1: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1, fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Colors.textPrimary },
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
  roundChip: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.trainingLight,
    justifyContent: 'center',
  },
  roundChipText: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.trainingDark },
  dots: { flexDirection: 'row', gap: 6, marginTop: 14, justifyContent: 'center' },
  dot: { flex: 1, maxWidth: 40, height: 6, borderRadius: 3, backgroundColor: Colors.trainingTrack },
  dotPast: { backgroundColor: Colors.trainingBorder },
  dotCur: { backgroundColor: Colors.training },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  phase: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 14,
    letterSpacing: 1.2,
    textAlign: 'center',
  },
  time: { fontFamily: Fonts.urbanist.extraBold, fontSize: 64, color: Colors.textPrimary },
  count: { fontFamily: Fonts.urbanist.extraBold, fontSize: 96, color: Colors.textPrimary },
  exCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: Colors.textSecondary,
  },
  exName: { fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Colors.textPrimary },
  exNext: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Colors.textSecondary },
  ctl: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    marginTop: 18,
  },
  pp: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: Colors.training,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  check: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  doneTitle: { fontFamily: Fonts.urbanist.extraBold, fontSize: 30, color: Colors.textPrimary },
  doneSub: { fontFamily: Fonts.urbanist.regular, fontSize: 15, color: Colors.textSecondary },
  doneName: { fontFamily: Fonts.urbanist.bold, fontSize: 17, color: Colors.trainingDark },
  fullBtn: { alignSelf: 'stretch', marginTop: 24 },
  dim: { ...StyleSheet.absoluteFill, backgroundColor: Colors.textPrimary },
});
