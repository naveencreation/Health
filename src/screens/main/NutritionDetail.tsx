import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { haptics } from '@/utils/haptics';
import { useOptionalOverlayActions } from '@/navigation/OverlayContext';
import { ProPaywallModal } from '@/features/subscription';
import type { ReportTimeframe } from '@/services/insights/periodRange';
import { useDetailPeriod } from '@/features/insights/hooks/useDetailPeriod';
import {
  buildNutritionDetail,
  NUTRITION_CHART,
} from '@/features/insights/services/nutritionDetail';
import { showsAxisLabel, axisText } from '@/features/insights/services/detailShared';
import { DetailHeader } from '@/features/insights/components/detail/DetailHeader';
import { CrossFade } from '@/components/motion';
import Animated from 'react-native-reanimated';
import { Layout } from '@/theme/motion';
import { DetailThemeProvider } from '@/features/insights/components/detail/DetailTheme';
import {
  BigMetric,
  CardTitleRow,
  Chip,
  CoverageSegments,
  DetailCard,
  DetailHero,
  FactTile,
  HeroDivider,
  HeroHeadline,
  HeroTop,
  InsightRow,
  Legend,
  MutedText,
  SectionHead,
  SelectionBar,
  SoftNote,
  SpaceBetween,
  StrongSmall,
} from '@/features/insights/components/detail/DetailParts';
import {
  DetailBarChart,
  type DetailBarData,
} from '@/features/insights/components/detail/DetailBarChart';
import {
  BowlArt,
  MacroBar,
  MacroRowView,
} from '@/features/insights/components/detail/NutritionParts';
import { DarkButton } from '@/features/insights/components/StateParts';

export interface NutritionDetailProps {
  /** Periods back from the current one, taken from the Insights screen */
  initialPeriodOffset: number;
  /** The Insights screen's timeframe; the page opens on the same period */
  initialTimeframe?: ReportTimeframe;
  onClose: () => void;
}

/** A recorded 0 kcal still draws a short solid bar instead of the dashed "no entry" stub. */
const RECORDED_ZERO = 0.001;

const N = InsightsCategoryColors.nutrition;

/** The Nutrition details page: hero, daily calorie bars with the goal zone, macros and facts. */
export const NutritionDetail: React.FC<NutritionDetailProps> = ({
  initialPeriodOffset,
  initialTimeframe = 'weekly',
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const overlay = useOptionalOverlayActions();
  const p = useDetailPeriod(initialPeriodOffset, initialTimeframe);
  const { range, prevRange, timeframe, dailyLogs, userGoals, todayStr } = p;

  const detail = useMemo(
    () => buildNutritionDetail({ timeframe, range, prevRange, dailyLogs, userGoals, todayStr }),
    [timeframe, range, prevRange, dailyLogs, userGoals, todayStr]
  );
  const { chart, macros } = detail;

  const bars: DetailBarData[] = chart.bars.map((b, i) => ({
    segments: b.logged ? [{ value: Math.max(b.kcal ?? 0, RECORDED_ZERO), color: N.accent }] : [],
    started: b.started,
    axis: showsAxisLabel(range, i) ? axisText(range.days[i], timeframe) : null,
    label: b.readout,
  }));

  const selectedReadout = p.selected !== null ? chart.bars[p.selected]?.readout : null;
  const bucketNoun = timeframe === 'yearly' ? 'month' : 'day';

  return (
    <DetailThemeProvider category="nutrition">
      <View style={styles.root} testID="nutrition-detail">
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom + 16, 32) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <DetailHeader
            title="Nutrition"
            subtitle="Understand your eating patterns."
            timeframe={timeframe}
            isLocked={p.gate.isTimeframeLocked}
            onTimeframe={p.changeTimeframe}
            periodWord={p.periodWord}
            periodLabel={p.periodLabel}
            isCurrent={p.isCurrent}
            canGoForward={range.canGoForward}
            onBack={onClose}
            onPrev={p.prev}
            onNext={p.next}
            onToday={p.goToCurrent}
          />

          <Animated.View layout={Layout.reflow()}>
            <CrossFade transitionKey={`${p.timeframe}-${p.periodOffset}`}>
              <DetailHero testID="detail-hero">
                <HeroTop
                  eyebrow="YOUR NUTRITION AT A GLANCE"
                  tag={detail.hasData && detail.limited ? 'Limited data' : null}
                />
                <SpaceBetween>
                  <View style={styles.flex}>
                    <BigMetric value={detail.avgText} unit="kcal" />
                    <MutedText>Daily logged average</MutedText>
                  </View>
                  <BowlArt />
                </SpaceBetween>
                {detail.goalText ? (
                  <SpaceBetween style={styles.goalRow}>
                    <MutedText>Daily calorie goal</MutedText>
                    <Chip text={detail.goalText} />
                  </SpaceBetween>
                ) : null}
                <HeroDivider />
                <HeroHeadline headline={detail.headline} body={detail.body} />
                {detail.hasData ? (
                  <>
                    <CoverageSegments flags={detail.coverage.flags} />
                    <SpaceBetween style={styles.afterDots}>
                      <MutedText small>Logging coverage</MutedText>
                      <StrongSmall>{detail.coverage.text}</StrongSmall>
                    </SpaceBetween>
                  </>
                ) : p.isCurrent && overlay ? (
                  <View style={styles.action}>
                    <DarkButton
                      label="Log a meal"
                      onPress={() => overlay.openModal({ type: 'foodLog' })}
                      testID="detail-log-meal"
                    />
                  </View>
                ) : null}
              </DetailHero>

              {detail.hasData ? (
                <>
                  <SectionHead
                    title="Your calorie pattern"
                    subtitle="See what you recorded, day by day."
                  />
                  <DetailCard>
                    <CardTitleRow title={chart.title} unit={chart.unit} />
                    {chart.zoneText ? <Text style={styles.zone}>{chart.zoneText}</Text> : null}
                    <DetailBarChart
                      view={NUTRITION_CHART}
                      axis={chart.axis}
                      goal={detail.goal ?? 0}
                      goalLabel={detail.goal ? 'Goal zone' : undefined}
                      goalBand={chart.band}
                      bars={bars}
                      selected={p.selected}
                      onSelect={i => {
                        haptics.selection();
                        p.setSelected(p.selected === i ? null : i);
                      }}
                      testID="nutrition-chart"
                      accessibilityLabel={`Recorded calories per ${bucketNoun}; missing entries shown separately`}
                    />
                    <Legend
                      items={[
                        { label: 'Recorded', kind: 'solid', color: N.accent },
                        ...(chart.band
                          ? [{ label: 'Goal zone', kind: 'solid' as const, color: N.soft }]
                          : []),
                        { label: 'No entry', kind: 'dashedBox' },
                      ]}
                    />
                    <SelectionBar
                      text={selectedReadout ?? chart.tapHint}
                      testID="detail-selection"
                    />
                    <SoftNote text={chart.note} />
                  </DetailCard>

                  <SectionHead
                    title="What's on your plate"
                    subtitle="Average macros across logged days."
                  />
                  <DetailCard testID="detail-macros">
                    <CardTitleRow
                      title="Macronutrient balance"
                      unit={macros.shares ? 'Energy share' : undefined}
                    />
                    {macros.hasMacros ? (
                      <>
                        {macros.shares ? <MacroBar rows={macros.rows} /> : null}
                        <View style={styles.rule} />
                        {macros.rows.map((r, i) => (
                          <MacroRowView key={r.key} row={r} last={i === macros.rows.length - 1} />
                        ))}
                        <SoftNote text="Macro targets are shown for reference. Incomplete entries can make these averages unreliable." />
                      </>
                    ) : (
                      <SoftNote text="No macronutrients were recorded with these entries, so there is no balance to show." />
                    )}
                  </DetailCard>

                  <SectionHead
                    title="A closer look"
                    subtitle="The story behind your recorded numbers."
                  />
                  <View style={styles.pair}>
                    <FactTile
                      label={detail.highestLabel}
                      value={detail.highest?.value ?? '—'}
                      unit="kcal"
                      caption={detail.highest?.caption ?? ''}
                      testID="detail-highest"
                    />
                    <FactTile
                      tint
                      label={detail.lowestLabel}
                      value={detail.lowest?.value ?? '—'}
                      unit="kcal"
                      caption={detail.lowest?.caption ?? 'Needs more records'}
                      testID="detail-lowest"
                    />
                  </View>
                  <DetailCard style={styles.full}>
                    {detail.zone ? (
                      <InsightRow
                        icon="calendar-outline"
                        title="Recorded days in goal zone"
                        caption="Not a measure of actual intake"
                        value={detail.zone.text}
                        testID="detail-zone"
                      />
                    ) : null}
                    <InsightRow
                      icon="trending-up-outline"
                      title={detail.comparisonTitle}
                      caption={detail.comparison.caption}
                      value={detail.comparison.value}
                      last
                      testID="detail-comparison"
                    />
                  </DetailCard>
                </>
              ) : null}

              <Text style={styles.endnote}>Progress, not perfection.</Text>
            </CrossFade>
          </Animated.View>
        </ScrollView>

        <ProPaywallModal
          visible={p.gate.paywallVisible}
          onClose={p.gate.closePaywall}
          highlightFeature="Deep Monthly & Annual Trends"
        />
      </View>
    </DetailThemeProvider>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: P.pageBg },
  content: { paddingHorizontal: 20, paddingTop: 14 },
  flex: { flex: 1, minWidth: 0 },
  goalRow: { marginTop: 9 },
  afterDots: { marginTop: 7 },
  action: { marginTop: 14 },
  zone: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16,
    color: P.muted,
    marginTop: 4,
  },
  rule: { height: 1, backgroundColor: P.line, marginTop: 13 },
  pair: { flexDirection: 'row', gap: 10 },
  full: { marginTop: 10 },
  endnote: {
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontStyle: 'italic',
    fontSize: 11,
    color: P.endnote,
    marginTop: 18,
    marginBottom: 16,
  },
});
