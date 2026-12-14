import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { CenteredHero } from './CenteredHero';
import { CalendarIllustration } from './StateIllustrations';
import { CoachInfoCard, DarkButton } from './StateParts';
import { SectionTitle } from './OverviewParts';
import { ControlRadii } from '@/theme/controls';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface EmptyPeriodSectionsProps {
  /** 'week' | 'month' | 'year' */
  periodWord: string;
  /** 'within 23–29 November' */
  within: string;
  /** The Training row shows only when the training module exists */
  hasTraining: boolean;
  /** Null hides the button: no earlier period has records */
  onViewLatest: (() => void) | null;
  /** Null hides the link: the current period is already showing */
  onChooseDate: (() => void) | null;
  onOpenPast?: () => void;
}

const ROWS: { key: string; icon: IconName; title: string; sub: string }[] = [
  { key: 'nutrition', icon: 'restaurant-outline', title: 'Nutrition', sub: 'No meals logged' },
  { key: 'hydration', icon: 'water-outline', title: 'Hydration', sub: 'No drinks logged' },
  { key: 'movement', icon: 'footsteps-outline', title: 'Movement', sub: 'No step records' },
  { key: 'training', icon: 'barbell-outline', title: 'Training', sub: 'No workouts logged' },
  { key: 'body', icon: 'scale-outline', title: 'Body', sub: 'No weigh-ins' },
];

/** The viewed period holds no records, though other periods do. */
export const EmptyPeriodSections: React.FC<EmptyPeriodSectionsProps> = ({
  periodWord,
  within,
  hasTraining,
  onViewLatest,
  onChooseDate,
  onOpenPast,
}) => {
  const rows = ROWS.filter(r => hasTraining || r.key !== 'training');
  return (
    <>
      <CenteredHero
        tight
        eyebrow={`Your selected ${periodWord}`}
        eyebrowIcon="calendar-outline"
        art={<CalendarIllustration />}
        headline="A quiet chapter."
        body={`There are no recorded entries for this ${periodWord}. Your insights from other ${periodWord}s are still here whenever you need them.`}
      >
        {onViewLatest ? (
          <DarkButton
            label={`View latest recorded ${periodWord}`}
            onPress={onViewLatest}
            testID="insights-view-latest"
          />
        ) : null}
        {onChooseDate ? (
          <Pressable
            onPress={onChooseDate}
            accessibilityRole="button"
            accessibilityLabel="Choose another date"
            testID="insights-choose-date"
            style={styles.secondary}
          >
            <Ionicons name="calendar-outline" size={15} color={P.secondaryButton} />
            <Text style={styles.secondaryText}>Choose another date</Text>
          </Pressable>
        ) : null}
      </CenteredHero>

      <View style={styles.note} testID="insights-period-note">
        <Ionicons name="time-outline" size={15} color={P.periodNote} />
        <Text style={styles.noteText}>{`Only records ${within} are included here.`}</Text>
      </View>

      <SectionTitle
        title={`This ${periodWord}'s overview`}
        subtitle="No records for the selected dates."
        tight={{ top: 23, bottom: 10, size: 20 }}
      />
      <View style={styles.list} testID="insights-empty-overview">
        {rows.map((r, i) => (
          <View
            key={r.key}
            style={[styles.row, i === rows.length - 1 && styles.rowLast]}
            testID={`insights-empty-row-${r.key}`}
          >
            <View style={styles.tile}>
              <Ionicons name={r.icon} size={15} color={P.tileIcon} />
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{r.title}</Text>
              <Text style={styles.rowSub}>{r.sub}</Text>
            </View>
            <Text style={styles.pill}>No data</Text>
          </View>
        ))}
      </View>

      <Pressable
        onPress={onOpenPast}
        disabled={!onOpenPast}
        accessibilityRole="button"
        accessibilityLabel="Your past entries"
        testID="insights-past-entries"
        style={styles.history}
      >
        <View style={styles.historyTile}>
          <Ionicons name="book-outline" size={19} color={P.tileIcon} />
        </View>
        <View style={styles.rowText}>
          <Text style={styles.historyTitle}>Your past entries</Text>
          <Text style={styles.historyBody}>Explore your recorded habits day by day.</Text>
        </View>
        <Ionicons name="chevron-forward" size={15} color={P.arrow} />
      </Pressable>

      <CoachInfoCard
        title="A moment with Nomzo"
        body="Reflections appear when there is enough recorded data for your selected period."
      />
    </>
  );
};

const styles = StyleSheet.create({
  secondary: {
    minHeight: 44,
    paddingTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: P.secondaryButton },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingTop: 10,
    paddingHorizontal: 3,
  },
  noteText: {
    flexShrink: 1,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: P.periodNote,
  },
  list: {
    paddingVertical: 4,
    paddingHorizontal: 14,
    backgroundColor: P.card,
    borderWidth: 1,
    borderColor: P.cardBorder,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: P.rowDivider,
  },
  rowLast: { borderBottomWidth: 0 },
  tile: {
    width: 32,
    height: 32,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: P.tile,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: P.textSection },
  rowSub: { fontFamily: Fonts.urbanist.regular, fontSize: 11, lineHeight: 16, color: P.muted },
  pill: {
    overflow: 'hidden',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 20,
    backgroundColor: P.pillBg,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: P.muted,
  },
  history: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 13,
    padding: 15,
    backgroundColor: P.quiet,
    borderWidth: 1,
    borderColor: P.quiet,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  historyTile: {
    width: 38,
    height: 38,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: P.historyTile,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  historyTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: P.historyTitle },
  historyBody: {
    marginTop: 3,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16,
    color: P.historyBody,
  },
});
