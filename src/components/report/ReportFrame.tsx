import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, StyleProp, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ReportTimeframe } from '@/services/insights/periodRange';
import type { ReportPeriod } from '@/hooks/useReportPeriod';
import { useProGate, ProPaywallModal } from '@/features/subscription';
import { haptics } from '@/utils/haptics';

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };
const TIMEFRAMES: ReportTimeframe[] = ['weekly', 'monthly', 'yearly'];
const DEFAULT_DISABLED_ARROW_OPACITY = 0.35;

/** Per-report spacing: the three tracker reports differ slightly and keep their own values */
export interface ReportFrameLayout {
  headerStyle?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  dateNavStyle?: StyleProp<ViewStyle>;
  /** Opacity of the next-period arrow when there is no later period */
  disabledArrowOpacity?: number;
  /** Centre the report in a column of this width (web phone frame) */
  maxWidth?: number;
}

export interface ReportFrameProps {
  title: string;
  backLabel: string;
  onBack: () => void;
  timeframe: ReportTimeframe;
  /** Called once the Pro gate passed and the timeframe really changes */
  onTimeframeChange: (timeframe: ReportTimeframe) => void;
  period: ReportPeriod;
  layout?: ReportFrameLayout;
  children: React.ReactNode;
}

/** The shared shell of the Water, Steps and Weight reports: header, timeframe tabs, period row. */
export const ReportFrame: React.FC<ReportFrameProps> = ({
  title,
  backLabel,
  onBack,
  timeframe,
  onTimeframeChange,
  period,
  layout = {},
  children,
}) => {
  const insets = useSafeAreaInsets();
  const { isTimeframeLocked, guardTimeframe, paywallVisible, closePaywall } = useProGate();
  const centered = layout.maxWidth !== undefined;

  const handleChangeTimeframe = async (next: ReportTimeframe) => {
    if (!(await guardTimeframe(next))) return;
    await haptics.selection();
    if (next !== timeframe) onTimeframeChange(next);
  };

  return (
    <View style={[styles.rootContainer, centered && styles.rootCentered, { paddingTop: 6 }]}>
      <View style={[styles.column, centered && { maxWidth: layout.maxWidth }]}>
        <View style={[styles.headerRow, layout.headerStyle]}>
          <Pressable
            style={({ pressed }) => [styles.navCircleBtn, pressed && styles.btnPressed]}
            onPress={onBack}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel={backLabel}
          >
            <Ionicons name="chevron-back" size={20} color={Colors.iconNavy} />
          </Pressable>

          <Text style={styles.headerTitle}>{title}</Text>

          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={[
            styles.scrollContent,
            layout.contentStyle,
            { paddingBottom: Math.max(insets.bottom, 24) + 16 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.timeframeSegmentContainer}>
            {TIMEFRAMES.map(tab => {
              const isActive = timeframe === tab;
              const isLocked = isTimeframeLocked(tab);
              const displayLabel = tab.charAt(0).toUpperCase() + tab.slice(1);
              return (
                <Pressable
                  key={tab}
                  style={[styles.timeframeTab, isActive && styles.timeframeTabActive]}
                  onPress={() => handleChangeTimeframe(tab)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isLocked
                      ? `${displayLabel} timeframe (Nomzo Pro required)`
                      : `${displayLabel} timeframe`
                  }
                >
                  <View style={styles.tabContentRow}>
                    <Text
                      style={[styles.timeframeTabText, isActive && styles.timeframeTabTextActive]}
                    >
                      {displayLabel}
                    </Text>
                    {isLocked && (
                      <Ionicons
                        name="lock-closed"
                        size={10}
                        color={Colors.textMuted}
                        style={{ marginLeft: 3 }}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.dateNavRow, layout.dateNavStyle]}>
            <Pressable
              style={({ pressed }) => [styles.dateNavArrowBtn, pressed && styles.btnPressed]}
              onPress={period.goPrev}
              hitSlop={HIT_SLOP_10}
              accessibilityRole="button"
              accessibilityLabel="Previous period"
            >
              <Ionicons name="chevron-back" size={18} color={Colors.textSecondary} />
            </Pressable>

            <Text style={styles.dateRangeText}>{period.label}</Text>

            <Pressable
              style={({ pressed }) => [
                styles.dateNavArrowBtn,
                !period.canGoForward && {
                  opacity: layout.disabledArrowOpacity ?? DEFAULT_DISABLED_ARROW_OPACITY,
                },
                pressed && period.canGoForward && styles.btnPressed,
              ]}
              onPress={period.goNext}
              disabled={!period.canGoForward}
              hitSlop={HIT_SLOP_10}
              accessibilityRole="button"
              accessibilityLabel="Next period"
            >
              <Ionicons
                name="chevron-forward"
                size={18}
                color={period.canGoForward ? Colors.textSecondary : Colors.textLight}
              />
            </Pressable>
          </View>

          {children}
        </ScrollView>
      </View>

      <ProPaywallModal visible={paywallVisible} onClose={closePaywall} />
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  rootCentered: {
    alignItems: 'center',
  },
  column: {
    flex: 1,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  navCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  // Same width as the back button so the title stays centred
  headerSpacer: {
    width: 38,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  timeframeSegmentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 12,
    borderCurve: 'continuous',
    padding: 2.5,
    marginBottom: 16,
  },
  timeframeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeframeTabActive: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderWhisper,
    shadowOpacity: 0,
    elevation: 0,
  },
  timeframeTabText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textSecondary,
  },
  timeframeTabTextActive: {
    color: Colors.textPrimary,
    fontFamily: Fonts.urbanist.bold,
  },
  dateNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    marginBottom: 18,
  },
  dateNavArrowBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  dateRangeText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
});
