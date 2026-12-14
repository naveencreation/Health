import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { haptics } from '@/utils/haptics';
import { useOptionalOverlayActions } from '@/navigation/OverlayContext';
import { ProPaywallModal } from '@/features/subscription';
import type { ReportTimeframe } from '@/services/insights/periodRange';
import { useDetailPeriod } from '@/features/insights/hooks/useDetailPeriod';
import { buildMovementDetail } from '@/features/insights/services/movementDetail';
import {
  MOVEMENT_CHART,
  showsAxisLabel,
  axisText,
} from '@/features/insights/services/detailShared';
import { fmtInt } from '@/utils/format';
import { DetailHeader } from '@/features/insights/components/detail/DetailHeader';
import { CrossFade } from '@/components/motion';
import Animated from 'react-native-reanimated';
import { Layout } from '@/theme/motion';
import { DetailThemeProvider } from '@/features/insights/components/detail/DetailTheme';
import {
  BigMetric,
  CardTitleRow,
  Chip,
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
  TileIcon,
} from '@/features/insights/components/detail/DetailParts';
import {
  DetailBarChart,
  type DetailBarData,
} from '@/features/insights/components/detail/DetailBarChart';
import { GoalDays, GoalRing, TrailArt } from '@/features/insights/components/detail/MovementParts';
import { DarkButton } from '@/features/insights/components/StateParts';

const M = InsightsCategoryColors.movement;

export interface MovementDetailProps {
  /** Periods back from the current one, taken from the Insights screen */
  initialPeriodOffset: number;
  /** The Insights screen's timeframe; the page opens on the same period */
  initialTimeframe?: ReportTimeframe;
  onClose: () => void;
}

/** The Movement details page: steps only. Workouts live in the training module. */
export const MovementDetail: React.FC<MovementDetailProps> = ({
  initialPeriodOffset,
  initialTimeframe = 'weekly',
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const overlay = useOptionalOverlayActions();
  const p = useDetailPeriod(initialPeriodOffset, initialTimeframe);
  const { range, prevRange, timeframe, dailyLogs, userGoals, todayStr } = p;

  const { detail } = useMemo(
    () => buildMovementDetail({ timeframe, range, prevRange, dailyLogs, userGoals, todayStr }),
    [timeframe, range, prevRange, dailyLogs, userGoals, todayStr]
  );
  const { chart, consistency, totals, delta } = detail;
  const periodWord = p.periodWord;
  const bucketNoun = timeframe === 'yearly' ? 'month' : 'day';

  const bars: DetailBarData[] = chart.bars.map((b, i) => ({
    segments:
      b.status === 'none' || !b.steps
        ? []
        : [{ value: b.steps, color: b.status === 'hit' ? M.accent : M.line }],
    started: b.started,
    axis: showsAxisLabel(range, i) ? axisText(range.days[i], timeframe) : null,
    label: b.readout,
  }));

  const selectedReadout = p.selected !== null ? chart.bars[p.selected]?.readout : null;

  return (
    <DetailThemeProvider category="movement">
      <View style={styles.root} testID="movement-detail">
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom + 16, 32) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <DetailHeader
            title="Movement"
            subtitle="Every step is part of your journey."
            timeframe={timeframe}
            isLocked={p.gate.isTimeframeLocked}
            onTimeframe={p.changeTimeframe}
            periodWord={periodWord}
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
                  eyebrow="YOUR MOVEMENT AT A GLANCE"
                  tag={detail.hasData ? detail.pill : null}
                />
                <SpaceBetween>
                  <View style={styles.flex}>
                    <BigMetric value={detail.avgText} size={46} />
                    <MutedText>Average daily steps</MutedText>
                    {delta ? (
                      <View style={styles.positive} testID="detail-goal-delta">
                        <Ionicons
                          name={
                            delta.direction === 'below'
                              ? 'arrow-down-outline'
                              : delta.direction === 'on'
                                ? 'arrow-forward-outline'
                                : 'arrow-up-outline'
                          }
                          size={13}
                          color={P.positive}
                          style={
                            delta.direction === 'on'
                              ? undefined
                              : {
                                  transform: [
                                    { rotate: delta.direction === 'below' ? '-45deg' : '45deg' },
                                  ],
                                }
                          }
                        />
                        <Text style={styles.positiveText}>{delta.text}</Text>
                      </View>
                    ) : null}
                  </View>
                  <TrailArt />
                </SpaceBetween>
                <HeroDivider />
                <SpaceBetween>
                  <MutedText>Daily step goal</MutedText>
                  <Chip text={detail.goalText} />
                </SpaceBetween>
                <HeroHeadline headline={detail.headline} body={detail.body} />
                {!detail.hasData && p.isCurrent && overlay ? (
                  <View style={styles.action}>
                    <DarkButton
                      label="Add steps"
                      onPress={() => overlay.openModal({ type: 'stepTracker' })}
                      testID="detail-add-steps"
                    />
                  </View>
                ) : null}
              </DetailHero>

              {detail.hasData ? (
                <>
                  <SectionHead
                    title="Your daily rhythm"
                    subtitle={`See how your movement changes throughout the ${periodWord}.`}
                  />
                  <DetailCard>
                    <CardTitleRow
                      title={timeframe === 'yearly' ? 'Average daily steps' : 'Daily steps'}
                      unit="Steps"
                    />
                    <DetailBarChart
                      view={MOVEMENT_CHART}
                      axis={chart.axis}
                      goal={chart.goal}
                      bars={bars}
                      selected={p.selected}
                      onSelect={i => {
                        haptics.selection();
                        p.setSelected(p.selected === i ? null : i);
                      }}
                      testID="movement-chart"
                      accessibilityLabel={`Steps per ${bucketNoun} with a ${chart.goal} step target`}
                    />
                    <Legend
                      items={[
                        { label: 'Goal reached', kind: 'solid', color: M.accent },
                        { label: 'Below goal', kind: 'solid', color: M.line },
                        { label: `${fmtInt(chart.goal)} goal`, kind: 'dashedLine' },
                      ]}
                    />
                    <SelectionBar
                      text={selectedReadout ?? `Tap a ${bucketNoun} to explore its recorded steps`}
                      testID="detail-selection"
                    />
                  </DetailCard>

                  <SectionHead
                    title="Consistency over perfection"
                    subtitle="Celebrate showing up, not just hitting a number."
                  />
                  <DetailCard testID="detail-consistency">
                    <View style={styles.consistencyRow}>
                      <View style={styles.flex}>
                        <Text style={styles.eyebrow}>GOAL DAYS</Text>
                        <BigMetric
                          value={consistency.countText}
                          unit={consistency.ofText}
                          size={35}
                          style={styles.countMetric}
                        />
                        <MutedText>{consistency.shareText}</MutedText>
                      </View>
                      <GoalRing
                        fraction={
                          consistency.logged > 0 ? consistency.hits / consistency.logged : 0
                        }
                        percent={consistency.percent}
                        caption={consistency.ringCaption}
                        label={`${consistency.hits} of ${consistency.logged} ${consistency.ringCaption.toLowerCase()}`}
                      />
                    </View>
                    {consistency.strip !== 'none' ? (
                      <>
                        <View style={styles.line} />
                        <GoalDays
                          kind={consistency.strip}
                          cells={consistency.cells}
                          leadingBlanks={consistency.leadingBlanks}
                        />
                        <Legend
                          items={[
                            { label: 'Goal reached', kind: 'solid', color: M.accent },
                            { label: 'Below goal', kind: 'outlined', color: P.calTrack },
                          ]}
                        />
                      </>
                    ) : null}
                  </DetailCard>

                  <SectionHead
                    title="All the little steps"
                    subtitle={`Your movement, added up over the ${periodWord}.`}
                  />
                  <DetailCard tint testID="detail-total-steps">
                    <View style={styles.totalHead}>
                      <View style={styles.totalTitle}>
                        <TileIcon name="footsteps-outline" tint />
                        <Text style={styles.cardHead}>Total steps</Text>
                      </View>
                      <View style={styles.subtleTag}>
                        <Text style={styles.subtleTagText}>{totals.periodTag}</Text>
                      </View>
                    </View>
                    <BigMetric value={totals.stepsText} size={38} style={styles.totalMetric} />
                    <MutedText>Every recorded step counts.</MutedText>
                  </DetailCard>
                  <View style={[styles.pair, styles.pairGap]}>
                    <DetailCard style={[styles.flex, styles.tileCard]}>
                      <TileIcon name="trending-up-outline" />
                      <BigMetric
                        value={totals.distanceText}
                        unit="km"
                        size={27}
                        style={styles.tileMetric}
                      />
                      <MutedText small>Estimated distance</MutedText>
                    </DetailCard>
                    <DetailCard style={[styles.flex, styles.tileCard]}>
                      <TileIcon name="flame-outline" />
                      <BigMetric
                        value={totals.kcalText}
                        unit="kcal"
                        size={27}
                        style={styles.tileMetric}
                      />
                      <MutedText small>Estimated step energy</MutedText>
                    </DetailCard>
                  </View>
                  <SoftNote text="Distance and energy are estimates derived from your recorded steps, not direct measurements." />

                  <SectionHead
                    title="A closer look"
                    subtitle="The range of your recorded movement."
                  />
                  <View style={styles.pair}>
                    <FactTile
                      label={detail.mostLabel}
                      value={detail.most?.value ?? '—'}
                      caption={detail.most?.caption ?? ''}
                      testID="detail-most"
                    />
                    <FactTile
                      tint
                      label={detail.fewestLabel}
                      value={detail.fewest?.value ?? '—'}
                      caption={detail.fewest?.caption ?? 'Needs more records'}
                      testID="detail-fewest"
                    />
                  </View>
                  <DetailCard style={styles.full}>
                    <InsightRow
                      icon="calendar-outline"
                      title={detail.coverageTitle}
                      caption="Logging coverage"
                      value={detail.coverageValue}
                    />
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
  positive: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 7 },
  positiveText: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.positive },
  action: { marginTop: 14 },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: M.strong,
  },
  consistencyRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  countMetric: { marginTop: 8, marginBottom: 3 },
  line: { height: 1, backgroundColor: P.line, marginVertical: 13 },
  totalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  totalTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardHead: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: P.textHead },
  subtleTag: {
    backgroundColor: M.soft,
    borderRadius: 100,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  subtleTagText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 10, color: M.strong },
  totalMetric: { marginTop: 12, marginBottom: 3 },
  pair: { flexDirection: 'row', gap: 10 },
  pairGap: { marginTop: 10 },
  tileCard: { padding: 14 },
  tileMetric: { marginTop: 8, marginBottom: 3 },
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
