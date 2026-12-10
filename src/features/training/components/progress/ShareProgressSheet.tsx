import React, { useMemo, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import type { WeightUnit } from '@/utils/units';
import { formatVolume } from '../../services/trainingFormat';
import { buildShareText, ShareKind, ShareStats } from '../../services/shareText';
import { ChipRow, Hint } from './ProgressKit';

const KIND_LABEL: Record<ShareKind, string> = {
  streak: 'Streak and consistency',
  muscles: 'Muscles worked',
  ba: 'Before and after',
};

/**
 * Pick a card, see it on screen, share it as text through the system share sheet. The card is
 * built on the phone and nothing leaves until the user picks where it goes (an image card would
 * need a capture dependency the app does not ship).
 */
export const ShareProgressSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  stats: ShareStats;
  unit: WeightUnit;
  initialKind?: ShareKind;
}> = ({ visible, onClose, stats, unit, initialKind = 'streak' }) => {
  const kinds = useMemo<ShareKind[]>(
    () => (stats.ba ? ['streak', 'muscles', 'ba'] : ['streak', 'muscles']),
    [stats.ba]
  );
  const [picked, setPicked] = useState<ShareKind>(initialKind);
  const kind = kinds.includes(picked) ? picked : 'streak';
  const message = buildShareText(kind, stats, unit);

  const share = async () => {
    try {
      await Share.share({ message });
      onClose();
    } catch {
      // The user dismissed the system sheet or sharing is unavailable
    }
  };

  const numbers: [string, string][] =
    kind === 'streak'
      ? [
          [String(stats.streak), 'week streak'],
          [String(stats.sessions), 'sessions'],
          [formatVolume(stats.volumeKg, unit), 'lifted'],
        ]
      : kind === 'muscles'
        ? [
            [String(stats.weekSessions), 'sessions'],
            [String(stats.weekSets), 'sets'],
            [String(stats.streak), 'week streak'],
          ]
        : [
            [String(stats.ba?.daysApart ?? 0), 'days apart'],
            [
              stats.ba?.deltaKg == null
                ? '-'
                : `${stats.ba.deltaKg > 0 ? '+' : ''}${stats.ba.deltaKg}`,
              unit === 'lbs' ? 'lb' : 'kg',
            ],
          ];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="What do you want to show?"
      testID="progress-share-sheet"
    >
      <View style={styles.body}>
        <ChipRow
          options={kinds.map(k => ({ value: k, label: KIND_LABEL[k] }))}
          value={kind}
          onChange={v => setPicked(v as ShareKind)}
        />
        <View
          style={styles.card}
          accessible
          accessibilityLabel={message}
          testID="progress-share-card"
        >
          <View style={styles.cardHead}>
            <Text style={styles.cardTitle}>{KIND_LABEL[kind].toUpperCase()}</Text>
            <Text style={styles.brand}>Nomzo</Text>
          </View>
          <View style={styles.numbers}>
            {numbers.map(([n, l]) => (
              <View key={l} style={styles.num}>
                <Text style={styles.numValue}>{n}</Text>
                <Text style={styles.numLabel}>{l}</Text>
              </View>
            ))}
          </View>
          {kind === 'muscles' && stats.topMuscles.length ? (
            <Text style={styles.muscles}>{stats.topMuscles.slice(0, 3).join(' · ')}</Text>
          ) : null}
        </View>
        <Hint>The card is built on your phone. Nothing leaves until you pick where it goes.</Hint>
        <Button
          label="Share"
          icon="share-outline"
          onPress={() => void share()}
          fullWidth
          testID="progress-share-go"
        />
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  body: { gap: 14, paddingBottom: 8 },
  card: {
    backgroundColor: Colors.trainingLight,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.trainingBorder,
    padding: 16,
    gap: 14,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: Colors.trainingDark,
  },
  brand: { fontFamily: Fonts.urbanist.semiBold, fontSize: 11, color: Colors.textSecondary },
  numbers: { flexDirection: 'row', justifyContent: 'space-between' },
  num: { flex: 1, alignItems: 'center' },
  numValue: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 24,
    color: Colors.training,
    fontVariant: ['tabular-nums'],
  },
  numLabel: { fontFamily: Fonts.urbanist.medium, fontSize: 11, color: Colors.textSecondary },
  muscles: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.trainingDark,
    textAlign: 'center',
  },
});
