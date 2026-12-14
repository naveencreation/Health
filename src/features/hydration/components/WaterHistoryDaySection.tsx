import React from 'react';
import { StyleSheet, View, Text, GestureResponderEvent } from 'react-native';
import Svg, { Path, Rect, G } from 'react-native-svg';
import Animated from 'react-native-reanimated';
import { Exit, Layout } from '@/theme/motion';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { WaterLogEntry } from '@/types';
import { fmtInt } from '@/utils/format';
import { WaterTimelineRow, timelinePosition } from './WaterTimelineRow';

const EmptyClipboardIllustration: React.FC = () => (
  <View style={styles.emptyContainer}>
    <Svg width={90} height={75} viewBox="0 0 100 85" fill="none">
      <G transform="rotate(-9 35 42)">
        <Rect
          x="12"
          y="14"
          width="46"
          height="58"
          rx="6"
          fill="#FFFFFF"
          stroke="#E2E8F0"
          strokeWidth="1.5"
        />
        <Rect x="25" y="8" width="20" height="9" rx="2" fill="#0284C7" />
      </G>
      <G>
        <Rect
          x="38"
          y="16"
          width="48"
          height="62"
          rx="6"
          fill="#FFFFFF"
          stroke="#E2E8F0"
          strokeWidth="1.5"
        />
        <Rect x="48" y="36" width="28" height="3" rx="1.5" fill="#E2E8F0" />
        <Rect x="48" y="45" width="22" height="3" rx="1.5" fill="#E2E8F0" />
        <Rect x="48" y="54" width="16" height="3" rx="1.5" fill="#E2E8F0" />
        <Rect x="52" y="10" width="20" height="9" rx="2.5" fill="#0284C7" />
        <Path
          d="M 57 10 L 57 6 C 57 4.8 58.5 3.8 62 3.8 C 65.5 3.8 67 4.8 67 6 L 67 10"
          stroke="#38BDF8"
          strokeWidth={1.6}
          fill="none"
          strokeLinecap="round"
        />
      </G>
    </Svg>
    <Text style={styles.emptyTitle}>No records logged</Text>
  </View>
);

export interface WaterHistoryDaySectionProps {
  dateStr: string;
  /** Formatted day label, e.g. "Wed, 2 Dec". */
  dayLabel: string;
  /** Water that counted toward the day's goal. */
  totalMl: number;
  entries: WaterLogEntry[];
  onEdit: (entry: WaterLogEntry, dateStr: string) => void;
  onOpenMenu: (entry: WaterLogEntry, dateStr: string, e: GestureResponderEvent) => void;
}

const WaterHistoryDaySectionBase: React.FC<WaterHistoryDaySectionProps> = ({
  dateStr,
  dayLabel,
  totalMl,
  entries,
  onEdit,
  onOpenMenu,
}) => (
  <View style={styles.daySection}>
    <View style={styles.dayHeaderRow}>
      <Text style={styles.dayHeaderTitle}>{dayLabel}</Text>
      <Text style={styles.dayHeaderTotal}>{`${fmtInt(totalMl)} mL`}</Text>
    </View>
    <Text style={styles.dayMeta}>
      {`${entries.length} ${entries.length === 1 ? 'drink' : 'drinks'}`}
    </Text>

    <View style={styles.dayCard}>
      {entries.length === 0 ? (
        <EmptyClipboardIllustration />
      ) : (
        entries.map((entry, index) => (
          <Animated.View
            key={entry.id || `entry_${dateStr}_${index}`}
            layout={Layout.reflow()}
            exiting={Exit.fade()}
          >
            <WaterTimelineRow
              entry={entry}
              position={timelinePosition(index, entries.length)}
              onPressEdit={() => onEdit(entry, dateStr)}
              onPressDelete={e => onOpenMenu(entry, dateStr, e)}
            />
          </Animated.View>
        ))
      )}
    </View>
  </View>
);

export const WaterHistoryDaySection = React.memo(WaterHistoryDaySectionBase);

const styles = StyleSheet.create({
  daySection: {
    marginBottom: 28,
  },
  dayHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: 4,
  },
  dayHeaderTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  dayHeaderTotal: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  dayMeta: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
    marginBottom: 10,
    paddingHorizontal: 4,
  },
  dayCard: {
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    elevation: 0,
    overflow: 'hidden',
    paddingVertical: 6,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
  },
  emptyTitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: 8,
  },
});
