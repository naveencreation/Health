import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Confetti,
  PressableScale,
  ProgressFill,
  ProgressRing,
  StaggerIn,
} from '@/components/motion';
import { BottomSheet } from '@/components/common/BottomSheet';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useProgressData } from '../hooks/useProgressData';
import { MedalState, computeMedals, medalProgress, unseenMedals } from '../services/medals';
import { setMedalsSeen } from '../services/progressStore';
import { formatSessionDate } from '../services/trainingFormat';
import { Eyebrow, Hint, ProgressCard, kit } from '../components/progress/ProgressKit';

const Medal: React.FC<{ m: MedalState; size: number }> = ({ m, size }) => (
  <View
    style={[
      styles.medal,
      { width: size, height: size, borderRadius: size / 2 },
      m.won && styles.medalWon,
    ]}
  >
    <Ionicons
      name={m.won ? m.icon : 'lock-closed'}
      size={size * 0.44}
      color={m.won ? Colors.onPrimary : Colors.textMuted}
    />
  </View>
);

/** Medals are derived from history; only the "already celebrated" ids are stored (on the phone). */
export const MedalsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const d = useProgressData();
  const { store } = d;
  const medals = useMemo(
    () => computeMedals({ sessions: d.sessions, routines: d.routines }),
    [d.sessions, d.routines]
  );
  const won = medals.filter(m => m.won);
  const locked = medals.filter(m => !m.won);
  const [open, setOpen] = useState<MedalState | null>(null);
  const [burst, setBurst] = useState(0);
  const celebrated = useRef(false);

  useEffect(() => {
    if (!store.loaded || celebrated.current) return;
    celebrated.current = true;
    const earnedIds = won.map(m => m.id);
    if (store.medalsSeen === null) {
      // First visit: medals earned earlier are not new, so no celebration
      setMedalsSeen(store.uid, earnedIds);
      return;
    }
    if (unseenMedals(medals, store.medalsSeen).length) {
      setMedalsSeen(store.uid, earnedIds);
      // Next tick: celebrate after the grid has painted
      setTimeout(() => setBurst(1), 0);
    }
  }, [store.loaded, store.medalsSeen, store.uid, medals, won]);

  const card = (m: MedalState) => (
    <PressableScale
      key={m.id}
      onPress={() => setOpen(m)}
      accessibilityRole="button"
      accessibilityLabel={`${m.name}, ${m.won ? 'earned' : 'locked'}`}
      style={[styles.card, !m.won && { opacity: 0.8 }]}
    >
      <Medal m={m} size={56} />
      <Text style={styles.name} numberOfLines={2}>
        {m.name}
      </Text>
      <Text style={kit.rowSub} numberOfLines={1}>
        {m.won ? formatSessionDate(m.won) : medalProgress(m).caption}
      </Text>
    </PressableScale>
  );

  return (
    <View style={kit.screen} testID="medals-screen">
      <SubScreenHeader
        title="Medals"
        subtitle="Profile"
        backLabel="Back to progress"
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={kit.content}>
        <StaggerIn style={{ gap: 12 }}>
          <ProgressCard>
            <View style={kit.rowBtn}>
              <ProgressRing
                progress={won.length / medals.length}
                size={64}
                color={Colors.training}
                trackColor={Colors.trainingTrack}
              >
                <Ionicons name="medal" size={22} color={Colors.training} />
              </ProgressRing>
              <View style={{ flex: 1 }}>
                <Text style={styles.count}>
                  {won.length} / {medals.length}
                </Text>
                <Eyebrow>Earned</Eyebrow>
              </View>
              <Text style={kit.listValue}>{Math.round((won.length / medals.length) * 100)}%</Text>
            </View>
          </ProgressCard>
          {won.length ? (
            <>
              <View style={kit.row}>
                <Eyebrow>Earned</Eyebrow>
                <Hint>{won.length}</Hint>
              </View>
              <View style={styles.grid}>{won.map(card)}</View>
            </>
          ) : (
            <Hint>Your first workout earns the first medal.</Hint>
          )}
          <View style={kit.row}>
            <Eyebrow>Locked</Eyebrow>
            <Hint>{locked.length}</Hint>
          </View>
          <View style={styles.grid}>{locked.map(card)}</View>
        </StaggerIn>
      </ScrollView>
      <Confetti trigger={burst} />
      <BottomSheet
        visible={open !== null}
        onClose={() => setOpen(null)}
        title={open?.name ?? ''}
        testID="medal-sheet"
      >
        {open ? (
          <View style={{ alignItems: 'center', gap: 12, paddingBottom: 8 }}>
            <Medal m={open} size={104} />
            <Text style={[kit.headline, { textAlign: 'center' }]}>{open.line}</Text>
            {open.won ? (
              <Hint>Earned {formatSessionDate(open.won)}</Hint>
            ) : (
              <>
                <ProgressFill
                  progress={medalProgress(open).pct / 100}
                  color={Colors.training}
                  trackColor={Colors.trainingTrack}
                  style={{ alignSelf: 'stretch' }}
                />
                <Hint>{medalProgress(open).caption}</Hint>
              </>
            )}
          </View>
        ) : null}
      </BottomSheet>
    </View>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    width: '31%',
    flexGrow: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    minHeight: 44,
  },
  medal: {
    backgroundColor: Colors.surfaceInset,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  medalWon: { backgroundColor: Colors.training },
  name: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    textAlign: 'center',
    color: Colors.textPrimary,
  },
  count: { fontFamily: Fonts.urbanist.bold, fontSize: 24, color: Colors.textPrimary },
});
