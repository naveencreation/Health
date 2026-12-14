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
import { buildHydrationDetail } from '@/features/insights/services/hydrationDetail';
import {
  HYDRATION_CHART,
  showsAxisLabel,
  axisText,
} from '@/features/insights/services/detailShared';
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
  TileIcon,
} from '@/features/insights/components/detail/DetailParts';
import {
  DetailBarChart,
  type DetailBarData,
} from '@/features/insights/components/detail/DetailBarChart';
import { DrinkRing, GlassArt } from '@/features/insights/components/detail/HydrationParts';
import { DarkButton } from '@/features/insights/components/StateParts';

const H = InsightsCategoryColors.hydration;

export interface HydrationDetailProps {
  /** Periods back from the current one, taken from the Insights screen */
  initialPeriodOffset: number;
  /** The Insights screen's timeframe; the page opens on the same period */
  initialTimeframe?: ReportTimeframe;
  onClose: () => void;
}

/** The Hydration details page: hero, daily intake bars, drink mix and small facts. */
export const HydrationDetail: React.FC<HydrationDetailProps> = ({
  initialPeriodOffset,
  initialTimeframe = 'weekly',
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const overlay = useOptionalOverlayActions();
  const p = useDetailPeriod(initialPeriodOffset, initialTimeframe);
  const { range, prevRange, timeframe, dailyLogs, userGoals, todayStr } = p;

  const { detail } = useMemo(
    () => buildHydrationDetail({ timeframe, range, prevRange, dailyLogs, userGoals, todayStr }),
    [timeframe, range, prevRange, dailyLogs, userGoals, todayStr]
  );
  const { chart, mix } = detail;

  const bars: DetailBarData[] = chart.bars.map((b, i) => ({
    segments: b.logged
      ? [
          { value: b.waterMl, color: H.accent },
          { value: b.otherMl, color: P.waterOther },
        ]
      : [],
    started: b.started,
    axis: showsAxisLabel(range, i) ? axisText(range.days[i], timeframe) : null,
    label: b.readout,
  }));

  const selectedReadout = p.selected !== null ? chart.bars[p.selected]?.readout : null;
  const bucketNoun = timeframe === 'yearly' ? 'month' : 'day';

  return (
    <DetailThemeProvider category="hydration">
      <View style={styles.root} testID="hydration-detail">
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom + 16, 32) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <DetailHeader
            title="Hydration"
            subtitle="Make space for a refreshing habit."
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
                  eyebrow="YOUR HYDRATION AT A GLANCE"
                  tag={detail.hasData && detail.limited ? 'Limited data' : null}
                />
                <SpaceBetween>
                  <View style={styles.flex}>
                    <BigMetric value={detail.avgText} unit="L" />
                    <MutedText>Daily logged average</MutedText>
                  </View>
                  <GlassArt fraction={detail.goalFraction} />
                </SpaceBetween>
                <SpaceBetween style={styles.goalRow}>
                  <MutedText>Daily hydration goal</MutedText>
                  <Chip text={detail.goalText} />
                </SpaceBetween>
                <View style={styles.meter} accessibilityLabel={`${detail.percentText} of goal`}>
                  <View style={[styles.meterFill, { width: `${detail.goalFraction * 100}%` }]} />
                </View>
                <SpaceBetween style={styles.afterMeter}>
                  <MutedText small>Recorded average vs goal</MutedText>
                  <StrongSmall>{detail.hasData ? detail.percentText : '–'}</StrongSmall>
                </SpaceBetween>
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
                      label="Log water"
                      onPress={() => overlay.openModal({ type: 'waterTracker' })}
                      testID="detail-log-water"
                    />
                  </View>
                ) : null}
              </DetailHero>

              {detail.hasData ? (
                <>
                  <SectionHead
                    title="Your hydration rhythm"
                    subtitle="A closer look at your recorded drinks."
                  />
                  <DetailCard>
                    <CardTitleRow title={chart.title} unit={chart.unit} />
                    <DetailBarChart
                      view={HYDRATION_CHART}
                      axis={chart.axis}
                      goal={chart.goalMl}
                      goalLabel={`Goal · ${detail.goalText}`}
                      bars={bars}
                      selected={p.selected}
                      onSelect={i => {
                        haptics.selection();
                        p.setSelected(p.selected === i ? null : i);
                      }}
                      testID="hydration-chart"
                      accessibilityLabel={`Recorded hydration per ${bucketNoun}; missing entries shown separately`}
                    />
                    <Legend
                      items={[
                        { label: 'Water', kind: 'solid', color: H.accent },
                        { label: 'Other drinks', kind: 'solid', color: P.waterOther },
                        { label: 'Goal', kind: 'dashedLine' },
                        { label: 'No entry', kind: 'dashedBox' },
                      ]}
                    />
                    <SelectionBar
                      text={selectedReadout ?? chart.tapHint}
                      testID="detail-selection"
                    />
                    <SoftNote text={chart.note} />
                  </DetailCard>

                  {mix ? (
                    <>
                      <SectionHead
                        title="What's in your glass"
                        subtitle="Explore the drinks you've recorded."
                      />
                      <DetailCard testID="detail-drink-mix">
                        <CardTitleRow title="Drink breakdown" unit={detail.mixPeriod} />
                        <View style={styles.mixRow}>
                          <DrinkRing
                            totalText={mix.totalText}
                            waterShare={mix.waterPct / 100}
                            label={`${mix.waterPct} percent plain water`}
                          />
                          <View style={styles.flex}>
                            <Text style={styles.eyebrow}>PLAIN WATER</Text>
                            <BigMetric
                              value={String(mix.waterPct)}
                              unit="%"
                              size={29}
                              style={styles.mixMetric}
                            />
                            <MutedText small>Of your recorded drinks</MutedText>
                          </View>
                        </View>
                        <View style={styles.drinkRow}>
                          <View style={styles.drinkName}>
                            <TileIcon name="water-outline" />
                            <Text style={styles.name}>Plain water</Text>
                          </View>
                          <Text style={styles.value}>{mix.waterText}</Text>
                        </View>
                        <View style={[styles.drinkRow, styles.drinkRowLast]}>
                          <View style={styles.drinkName}>
                            <TileIcon name="cafe-outline" />
                            <View>
                              <Text style={styles.name}>Other drinks</Text>
                              {mix.topOther ? (
                                <Text
                                  style={styles.sub}
                                >{`Mostly ${mix.topOther.toLowerCase()}`}</Text>
                              ) : null}
                            </View>
                          </View>
                          <Text style={styles.value}>{mix.otherText}</Text>
                        </View>
                      </DetailCard>
                    </>
                  ) : null}

                  <SectionHead
                    title="A closer look"
                    subtitle="Small details behind your recorded habits."
                  />
                  <View style={styles.pair}>
                    <FactTile
                      label={detail.highestLabel}
                      value={detail.highest?.value ?? '—'}
                      unit="L"
                      caption={detail.highest?.caption ?? ''}
                      testID="detail-highest"
                    />
                    <FactTile
                      tint
                      label={detail.lowestLabel}
                      value={detail.lowest?.value ?? '—'}
                      unit="L"
                      caption={detail.lowest?.caption ?? 'Needs more records'}
                      testID="detail-lowest"
                    />
                  </View>
                  <DetailCard style={styles.full}>
                    <InsightRow
                      icon="calendar-outline"
                      title={detail.atGoalTitle}
                      caption="Based on logged days only"
                      value={detail.atGoal}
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
  goalRow: { marginTop: 9 },
  meter: {
    height: 7,
    borderRadius: 10,
    backgroundColor: H.soft,
    overflow: 'hidden',
    marginTop: 10,
  },
  meterFill: { height: '100%', borderRadius: 10, backgroundColor: H.accent },
  afterMeter: { marginTop: 6 },
  afterDots: { marginTop: 7 },
  action: { marginTop: 14 },
  eyebrow: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    letterSpacing: 1.2,
    color: H.strong,
  },
  mixRow: { flexDirection: 'row', alignItems: 'center', gap: 16, marginTop: 16, marginBottom: 6 },
  mixMetric: { marginTop: 4, marginBottom: 4 },
  drinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: P.line,
  },
  drinkRowLast: { borderBottomWidth: 0, paddingBottom: 0 },
  drinkName: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: P.textStrong },
  sub: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.muted },
  value: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: P.textStrong },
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
