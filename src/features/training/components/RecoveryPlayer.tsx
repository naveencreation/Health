import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { Ionicons } from '@expo/vector-icons';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { PressableScale, fireHaptic } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { toDateString } from '@/utils/dateUtils';
import { usePhaseRun } from '../hooks/usePhaseRun';
import { clock } from '../services/circuitMath';
import {
  RECOVERY_KINDS,
  RecoverySetup,
  entryFromRun,
  minutesLabel,
  recoveryPhases,
} from '../services/recoveryMath';
import { RecoveryEntry, newLocalId } from '../services/trainingLocal';
import { FeelPicker } from './RecoverySetupSheet';
import { PfButton } from './ProfileKit';
import { PhaseRing } from './PhaseRing';

const TONE = {
  heat: { text: 'HEAT', color: Colors.primary },
  cold: { text: 'COLD', color: Colors.water },
  rest: { text: 'REST', color: Colors.textSecondary },
} as const;

export interface RecoveryPlayerProps {
  setup: RecoverySetup;
  onClose: () => void;
  /** Saves the finished entry (once) and returns nothing; feel can be patched afterwards. */
  onSaved: (entry: RecoveryEntry) => void;
  onFeel: (id: string, feel: number) => void;
}

/** Guided sauna / cold / contrast timer. Short runs (under 10 s) are not saved. */
export const RecoveryPlayer: React.FC<RecoveryPlayerProps> = ({
  setup,
  onClose,
  onSaved,
  onFeel,
}) => {
  useKeepAwake();
  const phases = useMemo(() => recoveryPhases(setup), [setup]);
  const specs = useMemo(
    () => phases.map(p => ({ durMs: p.durSec * 1000, open: p.open })),
    [phases]
  );
  const run = usePhaseRun(specs, true, (_i, done) => fireHaptic(done ? 'success' : 'medium'));
  const { clock: c } = run;
  const [stopAsk, setStopAsk] = useState(false);
  const [saved, setSaved] = useState<RecoveryEntry | null>(null);
  const [feel, setFeel] = useState(3);
  const savedOnce = useRef(false);
  const idRef = useRef(newLocalId('rc'));

  const finalize = () => {
    if (savedOnce.current) return;
    savedOnce.current = true;
    // The live clock, not the 1 Hz render state
    const live = run.getClock();
    const entry = entryFromRun(
      setup,
      phases,
      live.index,
      Math.round(live.leftMs / 1000),
      Math.round(live.extraMs / 1000),
      Math.round(live.elapsedMs / 1000),
      toDateString(),
      idRef.current
    );
    if (entry) {
      setSaved(entry);
      onSaved(entry);
    }
  };
  useEffect(() => {
    if (c.done) finalize();
    // the done flip is the only trigger
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c.done]);

  const k = RECOVERY_KINDS[setup.kind];
  const ph = phases[c.index];
  const tone = TONE[ph?.kind ?? 'heat'];
  const over = Boolean(ph?.open) && c.leftMs <= 0;
  const leftSec = Math.ceil(c.leftMs / 1000);
  const total = phases.reduce((a, p) => a + p.durSec, 0);
  const elapsedSec = Math.round(c.elapsedMs / 1000);
  const doneLines = [
    setup.kind !== 'cold' ? `Heat ${setup.heat}:00` : null,
    setup.kind !== 'sauna' ? `Cold ${minutesLabel(setup.cold)}` : null,
    setup.rounds > 1 ? `${setup.rounds} rounds` : null,
  ].filter(Boolean);

  const stopNow = () => {
    run.finish();
    finalize();
  };

  return (
    <Modal
      visible
      animationType="fade"
      onRequestClose={() => (c.done ? onClose() : setStopAsk(true))}
      statusBarTranslucent
    >
      <View style={styles.root} testID="recovery-player">
        {c.done ? (
          <View style={styles.done}>
            <View style={styles.badge}>
              <Ionicons name={k.icon} size={40} color={Colors.trainingDark} />
            </View>
            <Text style={styles.doneTitle}>Done</Text>
            <Text style={styles.doneSub}>
              {saved ? doneLines.join(' · ') : 'Too short to save (under 10 seconds)'}
            </Text>
            {saved ? (
              <View style={styles.feel}>
                <Text style={styles.feelLabel}>How did it feel?</Text>
                <FeelPicker
                  value={feel}
                  onChange={n => {
                    setFeel(n);
                    onFeel(saved.id, n);
                  }}
                />
              </View>
            ) : null}
            <PfButton
              label="DONE"
              onPress={onClose}
              style={styles.fullBtn}
              testID="recovery-done"
            />
          </View>
        ) : (
          <>
            <View style={styles.head}>
              <PressableScale
                onPress={() => setStopAsk(true)}
                style={styles.round}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={22} color={Colors.textPrimary} />
              </PressableScale>
              <Text style={styles.title}>{k.name}</Text>
            </View>
            <View style={styles.center}>
              <PhaseRing
                phaseKey={c.index}
                epoch={run.epoch}
                running={!run.paused && !c.done}
                durMs={specs[c.index]?.durMs ?? 0}
                open={Boolean(specs[c.index]?.open)}
                getLeftMs={() => run.getClock().leftMs}
                leftMs={c.leftMs}
                size={248}
                strokeWidth={14}
                color={tone.color}
                trackColor={Colors.trainingTrack}
                testID="recovery-ring"
              >
                <Text style={[styles.phase, { color: tone.color }]}>
                  {over ? 'EXTRA' : tone.text}
                </Text>
                <Text style={styles.time} testID="recovery-time">
                  {over ? `+${clock(Math.round(c.extraMs / 1000))}` : clock(leftSec)}
                </Text>
              </PhaseRing>
              {setup.rounds > 1 && ph ? (
                <Text style={styles.meta}>{`Round ${ph.round + 1} of ${setup.rounds}`}</Text>
              ) : null}
              <Text style={styles.metaSub}>{`${clock(elapsedSec)} / ${clock(total)}`}</Text>
            </View>
            <View style={styles.btns}>
              <PfButton
                label={run.paused ? 'Resume' : 'Pause'}
                variant="ghost"
                onPress={run.togglePause}
                style={styles.flex1}
                testID="recovery-pause"
              />
              <PfButton
                label="Next"
                variant="ghost"
                onPress={() => run.skip(1)}
                style={styles.flex1}
              />
              <PfButton
                label="Finish"
                onPress={stopNow}
                style={styles.flex1}
                testID="recovery-finish"
              />
            </View>
          </>
        )}
      </View>
      <ConfirmationModal
        visible={stopAsk}
        title="Stop the timer?"
        message="What you have done so far is saved if it was at least 10 seconds."
        confirmText="Stop"
        confirmStyle="destructive"
        iconName="stop-circle-outline"
        onCancel={() => setStopAsk(false)}
        onConfirm={() => {
          setStopAsk(false);
          stopNow();
          onClose();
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  phase: { fontFamily: Fonts.urbanist.extraBold, fontSize: 14, letterSpacing: 1.2 },
  time: { fontFamily: Fonts.urbanist.extraBold, fontSize: 56, color: Colors.textPrimary },
  meta: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary, marginTop: 12 },
  metaSub: { fontFamily: Fonts.urbanist.regular, fontSize: 14, color: Colors.textSecondary },
  btns: { flexDirection: 'row', gap: 10 },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  badge: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: Colors.trainingLight,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  doneTitle: { fontFamily: Fonts.urbanist.extraBold, fontSize: 30, color: Colors.textPrimary },
  doneSub: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 15,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  feel: { alignSelf: 'stretch', gap: 8, marginTop: 8 },
  feelLabel: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: Colors.textSecondary },
  fullBtn: { alignSelf: 'stretch', marginTop: 24 },
});
