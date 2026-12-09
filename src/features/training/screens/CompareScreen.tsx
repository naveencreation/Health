import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale, StaggerIn } from '@/components/motion';
import { EmptyState } from '@/components/common/EmptyState';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { kgToDisplay } from '@/utils/units';
import { useProgressData } from '../hooks/useProgressData';
import { diffDays } from '../services/progressMath';
import { POSES, Pose } from '../services/progressStore';
import { formatSessionDate } from '../services/trainingFormat';
import { useShareStats } from '../hooks/useShareStats';
import { ChipRow, Hint, kit } from '../components/progress/ProgressKit';
import { PhotoTile } from '../components/progress/PhotoTile';
import { ShareProgressSheet } from '../components/progress/ShareProgressSheet';

/** Two photo days side by side. Defaults to oldest vs newest; only poses both days have. */
export const CompareScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { store, unit, unitLabel } = useProgressData();
  const shareStats = useShareStats();
  const photos = store.photos;
  const [from, setFrom] = useState(0);
  const [to, setTo] = useState(Math.max(0, photos.length - 1));
  const [poseSel, setPoseSel] = useState<Pose>('front');
  const [share, setShare] = useState(false);

  const a = photos[Math.min(from, photos.length - 1)];
  const b = photos[Math.min(to, photos.length - 1)];
  const shared = useMemo(() => (a && b ? POSES.filter(p => a.poses[p] && b.poses[p]) : []), [a, b]);
  const pose = shared.includes(poseSel) ? poseSel : (shared[0] ?? 'front');

  if (photos.length < 2) {
    return (
      <View style={kit.screen} testID="compare-screen">
        <SubScreenHeader title="Compare" backLabel="Back" onBack={onBack} />
        <EmptyState
          icon="images-outline"
          title="Needs two days of photos"
          body="Take photos on two different days to compare them side by side."
        />
      </View>
    );
  }
  const gap = Math.abs(diffDays(b.date, a.date));
  const dk =
    a.weightKg != null && b.weightKg != null
      ? Math.round((kgToDisplay(b.weightKg, unit) - kgToDisplay(a.weightKg, unit)) * 10) / 10
      : null;
  const dayChips = photos.map((p, i) => ({
    value: String(i),
    label: formatSessionDate(p.date).split(' ').slice(1, 3).join(' '),
  }));

  return (
    <View style={kit.screen} testID="compare-screen">
      <SubScreenHeader
        title="Compare"
        backLabel="Back"
        onBack={onBack}
        right={
          <PressableScale
            onPress={() => setShare(true)}
            accessibilityRole="button"
            accessibilityLabel="Share comparison"
            style={kit.iconBtn}
          >
            <Ionicons name="share-outline" size={20} color={Colors.textPrimary} />
          </PressableScale>
        }
      />
      <ScrollView contentContainerStyle={kit.content}>
        <StaggerIn style={styles.stack}>
          {shared.length > 1 ? (
            <ChipRow
              options={shared.map(p => ({ value: p, label: `${p[0].toUpperCase()}${p.slice(1)}` }))}
              value={pose}
              onChange={v => setPoseSel(v as Pose)}
            />
          ) : null}
          {shared.length === 0 ? (
            <Hint>These two days have no pose in common. Pick other days.</Hint>
          ) : null}
          <View style={styles.pair}>
            <View style={styles.col}>
              <PhotoTile
                uri={a.poses[pose]}
                label={pose}
                blurred={store.prefs.hidePhotos}
                accessibilityLabel={`${pose} photo, ${formatSessionDate(a.date)}`}
              />
              <Text style={kit.rowSub}>{formatSessionDate(a.date)}</Text>
            </View>
            <View style={styles.col}>
              <PhotoTile
                uri={b.poses[pose]}
                label={pose}
                blurred={store.prefs.hidePhotos}
                accessibilityLabel={`${pose} photo, ${formatSessionDate(b.date)}`}
              />
              <Text style={[kit.rowSub, { color: Colors.trainingDark }]}>
                {formatSessionDate(b.date)}
              </Text>
            </View>
          </View>
          <View style={kit.row}>
            <Text style={kit.rowTitle}>{gap ? `${gap} days apart` : 'Same day'}</Text>
            {dk !== null ? (
              <Text style={styles.delta}>
                {dk > 0 ? '+' : ''}
                {dk} {unitLabel}
              </Text>
            ) : null}
          </View>
          <Text style={kit.sectionTitle}>From</Text>
          <ChipRow options={dayChips} value={String(from)} onChange={v => setFrom(Number(v))} />
          <Text style={kit.sectionTitle}>To</Text>
          <ChipRow options={dayChips} value={String(to)} onChange={v => setTo(Number(v))} />
        </StaggerIn>
      </ScrollView>
      <ShareProgressSheet
        visible={share}
        onClose={() => setShare(false)}
        stats={{
          ...shareStats,
          ba: {
            daysApart: gap,
            deltaKg:
              a.weightKg != null && b.weightKg != null
                ? Math.round((b.weightKg - a.weightKg) * 10) / 10
                : null,
          },
        }}
        unit={unit}
        initialKind="ba"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  stack: { gap: 12 },
  pair: { flexDirection: 'row', gap: 12 },
  col: { flex: 1, gap: 6, alignItems: 'center' },
  delta: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.trainingDark },
});
