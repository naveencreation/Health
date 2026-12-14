import React, { useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InsightsPalette as P, InsightsCategoryColors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { haptics } from '@/utils/haptics';
import { useOptionalOverlayActions } from '@/navigation/OverlayContext';
import { ProPaywallModal } from '@/features/subscription';
import type { ReportTimeframe } from '@/services/insights/periodRange';
import { useDetailPeriod } from '@/features/insights/hooks/useDetailPeriod';
import { buildBodyDetail } from '@/features/insights/services/bodyDetail';
import { DetailHeader } from '@/features/insights/components/detail/DetailHeader';
import { CrossFade } from '@/components/motion';
import Animated from 'react-native-reanimated';
import { Layout } from '@/theme/motion';
import { DetailThemeProvider } from '@/features/insights/components/detail/DetailTheme';
import {
  BigMetric,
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
  StrongSmall,
  TileIcon,
} from '@/features/insights/components/detail/DetailParts';
import {
  BmiBand,
  BodyLink,
  DatePill,
  HeroTimeLine,
  JournalRow,
  JourneyTrackView,
  RangeBadge,
  ScaleArt,
  WeightLineChart,
} from '@/features/insights/components/detail/BodyParts';
import { DarkButton } from '@/features/insights/components/StateParts';

const B = InsightsCategoryColors.body;

export interface BodyDetailProps {
  /** Periods back from the current one, taken from the Insights screen */
  initialPeriodOffset: number;
  /** The Insights screen's timeframe; the page opens on the same period */
  initialTimeframe?: ReportTimeframe;
  onClose: () => void;
}

/** The Body & weight details page: the latest reading, weight history, journey, BMI and journal. */
export const BodyDetail: React.FC<BodyDetailProps> = ({
  initialPeriodOffset,
  initialTimeframe = 'weekly',
  onClose,
}) => {
  const insets = useSafeAreaInsets();
  const overlay = useOptionalOverlayActions();
  const p = useDetailPeriod(initialPeriodOffset, initialTimeframe);
  const { range, timeframe, dailyLogs, userGoals, todayStr } = p;
  const unit = userGoals.weightUnit === 'lbs' ? 'lbs' : 'kg';

  const detail = useMemo(
    () => buildBodyDetail({ timeframe, range, dailyLogs, userGoals, todayStr, unit }),
    [timeframe, range, dailyLogs, userGoals, todayStr, unit]
  );
  const { hero, chart, journey, closer, bmi, journal } = detail;

  const selected = p.selected !== null ? chart.points[p.selected] : undefined;
  const logWeighIn = overlay ? () => overlay.openModal({ type: 'weightTracker' }) : null;
  const openGoals = overlay ? () => overlay.openModal({ type: 'goals' }) : null;
  const openBmi = overlay ? () => overlay.openModal({ type: 'bmi' }) : null;

  return (
    <DetailThemeProvider category="body">
      <View style={styles.root} testID="body-detail">
        <ScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom + 16, 32) },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <DetailHeader
            title="Body & weight"
            subtitle="Your journey, at your own pace."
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
                <HeroTop eyebrow="YOUR BODY AT A GLANCE" tag={hero.countTag} />
                <SpaceBetween>
                  <View style={styles.flex}>
                    <BigMetric
                      value={hero.valueText ?? '–'}
                      unit={hero.unit}
                      size={48}
                      unitSize={16}
                    />
                    <MutedText>{hero.caption}</MutedText>
                    {hero.dateText ? <HeroTimeLine text={hero.dateText} /> : null}
                  </View>
                  <ScaleArt />
                </SpaceBetween>
                <HeroDivider />
                {hero.delta ? (
                  <SpaceBetween style={styles.afterDivider}>
                    <MutedText>{hero.delta.caption}</MutedText>
                    <Chip text={hero.delta.text} />
                  </SpaceBetween>
                ) : null}
                <HeroHeadline headline={hero.headline} body={hero.body} />
              </DetailHero>

              <SectionHead
                title="Your weight trend"
                subtitle="Recorded measurements, not daily fluctuations guessed."
              />
              <DetailCard>
                <SpaceBetween>
                  <Text style={styles.cardTitle}>{chart.title}</Text>
                  <DatePill text={chart.tag} />
                </SpaceBetween>
                {chart.mode === 'empty' ? (
                  <View testID="body-chart-empty">
                    <Text style={styles.emptyText}>{chart.emptyText}</Text>
                    {logWeighIn ? (
                      <View style={styles.action}>
                        <DarkButton
                          label="Log a weigh-in"
                          onPress={logWeighIn}
                          testID="body-log-weighin-empty"
                          variant="banner"
                        />
                      </View>
                    ) : null}
                  </View>
                ) : (
                  <>
                    <WeightLineChart
                      points={chart.points}
                      axis={chart.axis}
                      goal={chart.goal}
                      axisLabels={chart.axisLabels}
                      sparse={chart.sparse}
                      showValues={chart.showValues}
                      selected={p.selected}
                      onSelect={i => {
                        haptics.selection();
                        p.setSelected(p.selected === i ? null : i);
                      }}
                      testID="body-chart"
                      accessibilityLabel={chart.summary}
                    />
                    <Legend
                      items={[
                        { label: 'Weigh-in', kind: 'solid', color: B.accent },
                        ...(chart.goal
                          ? [{ label: 'Goal weight', kind: 'dashedLine' as const }]
                          : []),
                      ]}
                    />
                    <SelectionBar
                      text={selected?.label ?? chart.tapHint}
                      testID="detail-selection"
                    />
                    <Text style={styles.periodNote}>{chart.note}</Text>
                  </>
                )}
              </DetailCard>

              {journey ? (
                <>
                  <SectionHead
                    title="Your longer journey"
                    subtitle="From where you began to your latest record."
                  />
                  <DetailCard style={styles.bodyCard} testID="body-journey">
                    <SpaceBetween>
                      <View style={styles.titleRow}>
                        <TileIcon name="scale-outline" tint />
                        <Text style={styles.cardHead}>Weight journey</Text>
                      </View>
                      {journey.badge ? (
                        <RangeBadge text={journey.badge} onBody testID="body-badge" />
                      ) : null}
                    </SpaceBetween>
                    <View style={styles.journeyTop}>
                      <View>
                        <BigMetric
                          value={journey.changeValue}
                          unit={journey.unit}
                          size={37}
                          style={styles.noMargin}
                        />
                        <MutedText small>{journey.changeCaption}</MutedText>
                      </View>
                      {journey.progressText ? (
                        <View style={styles.right}>
                          <Text style={styles.delta}>{journey.progressText}</Text>
                          <MutedText small>Goal progress</MutedText>
                        </View>
                      ) : null}
                    </View>
                    <JourneyTrackView
                      points={journey.track.points}
                      solidEnd={journey.track.solidEnd}
                      accessibilityLabel={journey.track.points
                        .map(pt => `${pt.caption} ${pt.label}`)
                        .join(', ')}
                      testID="body-journey-track"
                    />
                    <View style={styles.bodyLine} />
                    <SpaceBetween>
                      <View style={styles.flex}>
                        <MutedText>{journey.statusText}</MutedText>
                        {!p.isCurrent ? <MutedText small>{journey.asOf}</MutedText> : null}
                      </View>
                      {openGoals ? (
                        <BodyLink
                          label={journey.goalLinkLabel}
                          onPress={openGoals}
                          testID="body-goal-link"
                        />
                      ) : null}
                    </SpaceBetween>
                    <SoftNote text={journey.note} />
                  </DetailCard>
                </>
              ) : null}

              {closer ? (
                <>
                  <SectionHead
                    title="A closer look"
                    subtitle={`What your selected ${detail.words.period} actually contains.`}
                  />
                  <View style={styles.pair}>
                    <FactTile
                      label="Lowest recorded weight"
                      value={closer.lowest.value}
                      unit={unit}
                      caption={closer.lowest.caption}
                      testID="detail-lowest"
                    />
                    <FactTile
                      tint
                      label="Highest recorded weight"
                      value={closer.highest.value}
                      unit={unit}
                      caption={closer.highest.caption}
                      testID="detail-highest"
                    />
                  </View>
                  <DetailCard style={styles.full}>
                    <InsightRow
                      icon="calendar-outline"
                      title="Recorded weigh-ins"
                      caption="Selected period"
                      value={closer.countText}
                    />
                    <InsightRow
                      icon="trending-up-outline"
                      title="Change across period"
                      caption={closer.changeCaption}
                      value={closer.changeText}
                      last
                      testID="detail-change"
                    />
                  </DetailCard>
                </>
              ) : null}

              {bmi ? (
                <>
                  <SectionHead
                    title="Understanding your BMI"
                    subtitle="One general reference, not the whole story."
                  />
                  <DetailCard testID="body-bmi">
                    {bmi.state === 'ready' ? (
                      <>
                        <SpaceBetween>
                          <Text style={styles.cardTitle}>Body mass index</Text>
                          <DatePill text={bmi.basedOn} />
                        </SpaceBetween>
                        <View style={styles.bmiTop}>
                          <View>
                            <BigMetric value={bmi.valueText} size={39} style={styles.noMargin} />
                            <MutedText>BMI</MutedText>
                          </View>
                          <RangeBadge text={bmi.rangeLabel} testID="body-bmi-range" />
                        </View>
                        <BmiBand
                          markerFraction={bmi.markerFraction}
                          bandLabels={bmi.bandLabels}
                          accessibilityLabel={bmi.summary}
                        />
                        <View style={styles.line} />
                        <SpaceBetween>
                          <MutedText>Height used</MutedText>
                          <StrongSmall>{bmi.heightText}</StrongSmall>
                        </SpaceBetween>
                        <SoftNote text="BMI is a screening measure. It does not directly measure body fat, muscle mass or overall health." />
                        {openBmi ? (
                          <View style={styles.linkRow}>
                            <BodyLink
                              label="Explore BMI"
                              onPress={openBmi}
                              testID="body-bmi-link"
                            />
                          </View>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <Text style={styles.cardTitle}>Body mass index</Text>
                        <Text style={styles.emptyText}>{bmi.text}</Text>
                        {openBmi ? (
                          <Pressable
                            onPress={openBmi}
                            accessibilityRole="button"
                            accessibilityLabel="Add your height"
                            hitSlop={{ top: 8, bottom: 8 }}
                            testID="body-add-height"
                            style={styles.addHeight}
                          >
                            <Text style={styles.addHeightText}>Add your height</Text>
                          </Pressable>
                        ) : null}
                      </>
                    )}
                  </DetailCard>
                </>
              ) : null}

              {journal.entries.length > 0 ? (
                <>
                  <SectionHead
                    title="Your weigh-in journal"
                    subtitle="Every entry helps build a clearer picture."
                  />
                  <DetailCard testID="body-journal">
                    <SpaceBetween>
                      <Text style={styles.cardTitle}>Recorded entries</Text>
                      <DatePill text={journal.countTag} />
                    </SpaceBetween>
                    {journal.entries.map((e, i) => (
                      <JournalRow
                        key={e.key}
                        title={e.title}
                        time={e.time}
                        value={e.valueText}
                        unit={e.unit}
                        delta={e.deltaText}
                        last={i === journal.entries.length - 1}
                      />
                    ))}
                    {logWeighIn ? (
                      <View style={styles.action}>
                        <DarkButton
                          label="Log a new weigh-in"
                          onPress={logWeighIn}
                          testID="body-log-weighin"
                          variant="banner"
                        />
                      </View>
                    ) : null}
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
  afterDivider: { marginBottom: 2 },
  cardTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: P.textStrong },
  cardHead: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: P.textHead },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  emptyText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 18,
    color: P.muted,
    marginTop: 12,
  },
  periodNote: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16,
    color: P.goalMuted,
    marginTop: 10,
  },
  action: { marginTop: 14 },
  bodyCard: { backgroundColor: B.tint, borderColor: B.tint },
  journeyTop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  noMargin: { marginTop: 0, marginBottom: 0 },
  right: { alignItems: 'flex-end' },
  delta: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 24,
    letterSpacing: -0.6,
    color: P.delta,
    fontVariant: ['tabular-nums'],
  },
  bodyLine: { height: 1, backgroundColor: B.line, marginVertical: 13 },
  line: { height: 1, backgroundColor: P.line, marginVertical: 13 },
  pair: { flexDirection: 'row', gap: 10 },
  full: { marginTop: 10 },
  bmiTop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  linkRow: { marginTop: 13, flexDirection: 'row' },
  addHeight: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  addHeightText: { fontFamily: Fonts.urbanist.bold, fontSize: 12, color: B.strong },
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
