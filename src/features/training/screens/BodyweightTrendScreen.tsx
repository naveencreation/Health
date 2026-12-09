import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale, StaggerIn } from '@/components/motion';
import { EmptyState } from '@/components/common/EmptyState';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { kgToDisplay } from '@/utils/units';
import { useProgressData } from '../hooks/useProgressData';
import {
  BW_RANGES,
  BwRange,
  autoRange,
  roundTo,
  summariseTrend,
} from '../services/bodyweightStats';
import { formatSessionDate } from '../services/trainingFormat';
import { TrainingLineChart } from '../components/TrainingLineChart';
import {
  BigNumber,
  ChipRow,
  DeltaBadge,
  Hint,
  ProgressCard,
  kit,
} from '../components/progress/ProgressKit';

/** Weight over time: readout, tap-to-read line chart, range, trend sentence, summary, history. */
export const BodyweightTrendScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { weighIns, todayKey, unit, unitLabel } = useProgressData();
  const [wanted, setWanted] = useState<BwRange>('90D');
  const [focus, setFocus] = useState<number | null>(null);

  const { range, list } = useMemo(
    () => autoRange(weighIns, wanted, todayKey),
    [weighIns, wanted, todayKey]
  );
  const disp = (kg: number) => kgToDisplay(kg, unit);
  const fi = focus === null || focus >= list.length ? list.length - 1 : focus;
  const cur = list[fi];
  const summary = useMemo(
    () =>
      summariseTrend(
        list.map(x => ({ date: x.date, v: kgToDisplay(x.kg, unit) })),
        unitLabel
      ),
    [list, unit, unitLabel]
  );
  const widened = range !== wanted;

  if (list.length < 2) {
    return (
      <View style={kit.screen} testID="bodyweight-trend-screen">
        <SubScreenHeader title="Trend" subtitle="Bodyweight" backLabel="Back" onBack={onBack} />
        <EmptyState
          icon="trending-up"
          title="Not enough weigh-ins"
          body="Log it a couple more times in this period to see a trend."
        />
      </View>
    );
  }
  const delta = disp(list[list.length - 1].kg) - disp(list[0].kg);
  const trendText =
    summary.perWeek === null
      ? '-'
      : summary.perWeek === 0
        ? 'Steady'
        : `${summary.perWeek > 0 ? '+' : ''}${roundTo(summary.perWeek, 2)} ${unitLabel}/wk`;

  return (
    <View style={kit.screen} testID="bodyweight-trend-screen">
      <SubScreenHeader title="Trend" subtitle="Bodyweight" backLabel="Back" onBack={onBack} />
      <ScrollView contentContainerStyle={kit.content}>
        <StaggerIn style={styles.stack}>
          <View style={kit.bigRow}>
            <BigNumber
              value={String(disp(cur.kg))}
              unit={unitLabel}
              color={Colors.weight}
              size={34}
            />
            <DeltaBadge
              tone="flat"
              text={`${delta >= 0 ? '+' : ''}${roundTo(delta, 1)} ${unitLabel}`}
            />
            <Hint>{focus === null ? range : formatSessionDate(cur.date)}</Hint>
          </View>
          <ProgressCard style={{ padding: 8 }}>
            <TrainingLineChart
              points={list.map(x => ({
                key: x.date,
                label: formatSessionDate(x.date).split(' ').slice(1, 3).join(' '),
                value: disp(x.kg),
              }))}
              selectedIndex={fi}
              onSelect={setFocus}
              formatValue={v => `${roundTo(v, 1)}`}
              height={200}
              accessibilityLabel={`Weight over time, ${list.length} entries`}
              testID="bodyweight-trend-chart"
            />
          </ProgressCard>
          <ChipRow
            options={BW_RANGES.map(r => ({ value: r, label: r }))}
            value={range}
            onChange={v => {
              setWanted(v as BwRange);
              setFocus(null);
            }}
          />
          {widened ? (
            <Hint>
              Showing {range}: fewer than 3 weigh-ins in {wanted}.
            </Hint>
          ) : null}
          <Text style={kit.headline}>{summary.sentence}</Text>
          <ProgressCard>
            {[
              ['Trend', trendText],
              [
                'Change in this period',
                `${delta >= 0 ? '+' : ''}${roundTo(delta, 1)} ${unitLabel}`,
              ],
              ['Highest', `${roundTo(summary.highest, 1)} ${unitLabel}`],
              ['Lowest', `${roundTo(summary.lowest, 1)} ${unitLabel}`],
              ['Average', `${roundTo(summary.average, 1)} ${unitLabel}`],
              ['Entries', String(list.length)],
            ].map(([k, v], i) => (
              <View key={k} style={[kit.listRow, i === 0 && { borderTopWidth: 0 }]}>
                <Text style={kit.listLabel}>{k}</Text>
                <Text style={kit.listValue}>{v}</Text>
              </View>
            ))}
          </ProgressCard>
          <Hint>
            Weight is not judged good or bad here. Tap a point on the chart or a row below to see
            each day.
          </Hint>
          <Text style={kit.sectionTitle}>History</Text>
          <ProgressCard>
            {[...list]
              .reverse()
              .slice(0, 120)
              .map((x, k) => {
                const i = list.length - 1 - k;
                const prev = i > 0 ? list[i - 1] : null;
                const dd = prev ? roundTo(disp(x.kg) - disp(prev.kg), 1) : null;
                return (
                  <PressableScale
                    key={x.date}
                    onPress={() => setFocus(i)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: i === fi }}
                    accessibilityLabel={`${formatSessionDate(x.date)}, ${disp(x.kg)} ${unitLabel}`}
                    style={[kit.listRow, i === fi && styles.rowOn]}
                  >
                    <Text style={[kit.listLabel, { flex: 1 }]}>{formatSessionDate(x.date)}</Text>
                    <Text style={kit.listValue}>
                      {disp(x.kg)} {unitLabel}
                    </Text>
                    <Text style={styles.dd}>{dd === null ? '' : `${dd > 0 ? '+' : ''}${dd}`}</Text>
                  </PressableScale>
                );
              })}
          </ProgressCard>
        </StaggerIn>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  stack: { gap: 12 },
  rowOn: { backgroundColor: Colors.trainingLight },
  dd: {
    width: 44,
    textAlign: 'right',
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
});
