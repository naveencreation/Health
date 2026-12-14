import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import type { ReportTimeframe } from '@/services/insights/periodRange';
import { ControlRadii } from '@/theme/controls';
import { PressableScale, SegmentThumb } from '@/components/motion';

const TABS: { id: ReportTimeframe; label: string }[] = [
  { id: 'weekly', label: 'Week' },
  { id: 'monthly', label: 'Month' },
  { id: 'yearly', label: 'Year' },
];

const HIT = { top: 15, bottom: 15, left: 15, right: 15 };
/** The tabs are 40 tall inside a 4 px track padding: grow the tap area to 48 without overlapping */
const TAB_HIT = { top: 4, bottom: 4 };

export interface DetailHeaderProps {
  title: string;
  subtitle: string;
  timeframe: ReportTimeframe;
  isLocked: (tf: ReportTimeframe) => boolean;
  onTimeframe: (tf: ReportTimeframe) => void;
  /** 'week' | 'month' | 'year' */
  periodWord: string;
  periodLabel: string;
  isCurrent: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
}

/** Back circle, title, calendar circle, the Week / Month / Year tabs and the period navigator. */
export const DetailHeader: React.FC<DetailHeaderProps> = ({
  title,
  subtitle,
  timeframe,
  isLocked,
  onTimeframe,
  periodWord,
  periodLabel,
  isCurrent,
  canGoForward,
  onBack,
  onPrev,
  onNext,
  onToday,
}) => (
  <View>
    <View style={styles.header}>
      <PressableScale
        size="small"
        onPress={onBack}
        hitSlop={HIT}
        accessibilityRole="button"
        accessibilityLabel="Back"
        testID="detail-back"
        style={styles.back}
      >
        <Ionicons name="chevron-back" size={19} color={P.headerIcon} />
      </PressableScale>
      <View style={styles.titles}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <PressableScale
        size="small"
        onPress={onToday}
        accessibilityRole="button"
        accessibilityLabel={`Go to this ${periodWord}`}
        accessibilityState={{ disabled: isCurrent }}
        style={[styles.circle, isCurrent && styles.dim]}
        testID="detail-go-current"
      >
        <Ionicons name="calendar-outline" size={19} color={P.headerIcon} />
      </PressableScale>
    </View>

    <View style={styles.tabs} accessibilityRole="tablist">
      <SegmentThumb
        index={Math.max(
          0,
          TABS.findIndex(t => t.id === timeframe)
        )}
        count={TABS.length}
        inset={4}
        gap={4}
        style={styles.tabThumb}
      />
      {TABS.map(tab => {
        const active = tab.id === timeframe;
        const locked = isLocked(tab.id);
        return (
          <Pressable
            key={tab.id}
            onPress={() => onTimeframe(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={
              locked ? `${tab.label} timeframe (Nomzo Pro required)` : `${tab.label} timeframe`
            }
            hitSlop={TAB_HIT}
            style={styles.tab}
          >
            <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
            {locked ? <Ionicons name="lock-closed" size={10} color={P.tabText} /> : null}
          </Pressable>
        );
      })}
    </View>

    <View style={styles.period}>
      <PressableScale
        size="small"
        onPress={onPrev}
        hitSlop={HIT}
        accessibilityRole="button"
        accessibilityLabel={`Previous ${periodWord}`}
      >
        <Ionicons name="chevron-back" size={15} color={P.periodIcon} />
      </PressableScale>
      <Text style={styles.periodText} numberOfLines={1} testID="detail-period-label">
        {periodLabel}
      </Text>
      <PressableScale
        size="small"
        onPress={onNext}
        disabled={!canGoForward}
        hitSlop={HIT}
        accessibilityRole="button"
        accessibilityLabel={`Next ${periodWord}`}
        accessibilityState={{ disabled: !canGoForward }}
        style={!canGoForward && styles.dimmed}
      >
        <Ionicons name="chevron-forward" size={15} color={P.periodIcon} />
      </PressableScale>
    </View>
  </View>
);

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  back: {
    width: 39,
    height: 39,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: P.headerBorder,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  titles: { flex: 1, minWidth: 0 },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 30,
    lineHeight: 33,
    letterSpacing: -1.2,
    color: P.textTitle,
    includeFontPadding: false,
  },
  subtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: P.textSectionSub,
    marginTop: 5,
  },
  circle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: P.headerBorder,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  dim: { opacity: 0.5 },
  tabs: {
    marginTop: 24,
    flexDirection: 'row',
    backgroundColor: P.tabTrack,
    borderRadius: ControlRadii.segmentedTrack,
    borderCurve: 'continuous',
    padding: 4,
    gap: 4,
    position: 'relative',
  },
  tab: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ControlRadii.segmentedTab,
    borderCurve: 'continuous',
    elevation: 0,
  },
  tabThumb: {
    backgroundColor: P.card,
    borderRadius: ControlRadii.segmentedTab,
    borderCurve: 'continuous',
    shadowColor: P.tabShadow,
    shadowOpacity: 0.06,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  tabText: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: P.tabText },
  tabTextActive: { fontFamily: Fonts.urbanist.semiBold, color: P.tabActiveText },
  period: {
    marginVertical: 15,
    marginHorizontal: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  periodText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: P.period },
  dimmed: { opacity: 0.6 },
});
