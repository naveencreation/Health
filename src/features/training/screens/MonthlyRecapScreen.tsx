import React, { useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CountUp, PressableScale, useReducedMotionPref } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useProgressData } from '../hooks/useProgressData';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  MONTH_NAMES_LONG,
  Recap,
  RecapPage,
  buildRecap,
  defaultRecapMonth,
  monthKeyOf,
  daysInMonth,
} from '../services/monthlyRecap';
import { computeMedals } from '../services/medals';
import { buildRecapShareText } from '../services/shareText';
import { MUSCLE_METADATA } from '../services/muscleAnalytics';
import { formatDurationMin, formatSessionDate, formatVolume } from '../services/trainingFormat';
import { parseDateString } from '@/utils/dateUtils';
import type { WeightUnit } from '@/utils/units';

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const clock = (h: number): string => {
  const H = Math.floor(h);
  const M = Math.round((h - H) * 60);
  return `${((H + 11) % 12) + 1}:${String(M).padStart(2, '0')} ${H >= 12 ? 'pm' : 'am'}`;
};
const versus = (n: number, prev: number, prevName: string, fmt: (x: number) => string) => {
  if (!(prev > 0)) return null;
  const d = n - prev;
  if (d === 0) return `Same as in ${prevName}`;
  return `${fmt(Math.abs(d))} ${d > 0 ? 'more' : 'less'} than in ${prevName}`;
};

const K = ({ children }: { children: string }) => <Text style={styles.k}>{children}</Text>;
const T = ({ children }: { children: React.ReactNode }) => (
  <Text style={styles.t} accessibilityRole="header">
    {children}
  </Text>
);
const Pp = ({ children }: { children: React.ReactNode }) => (
  <Text style={styles.p}>{children}</Text>
);
const Btn = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <PressableScale
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    style={styles.btn}
  >
    <Text style={styles.btnText}>{label}</Text>
  </PressableScale>
);

const Page: React.FC<{
  r: Recap;
  p: RecapPage;
  unit: WeightUnit;
  onNext: () => void;
  onClose: () => void;
  onShare: () => void;
}> = ({ r, p, unit, onNext, onClose, onShare }) => {
  switch (p.t) {
    case 'empty':
      return (
        <>
          <K>{r.name}</K>
          <T>{`No workouts in ${r.name} yet.`}</T>
          <Pp>Your first one opens this up.</Pp>
          <Btn label="Close" onPress={onClose} />
        </>
      );
    case 'hello':
      return (
        <>
          <Ionicons name="sparkles" size={44} color={Colors.onPrimary} />
          <T>{`Your ${r.name}`}</T>
          <Pp>Shall we see what you did?</Pp>
          <Btn label="Let's go" onPress={onNext} />
        </>
      );
    case 'count': {
      const lead = (parseDateString(`${r.month}-01`).getDay() + 6) % 7;
      const cells: React.ReactNode[] = Array.from({ length: lead }, (_, i) => (
        <View key={`l${i}`} style={styles.cal} />
      ));
      for (let d = 1; d <= daysInMonth(r.month); d++) {
        const k = `${r.month}-${String(d).padStart(2, '0')}`;
        const on = p.trainedDays.includes(k);
        cells.push(
          <View key={k} style={[styles.cal, on && styles.calOn]}>
            <Text style={[styles.calText, on && { color: Colors.training }]}>{d}</Text>
          </View>
        );
      }
      const vs = versus(r.count, r.prevCount, r.prevName, x => String(x));
      return (
        <>
          <K>This month you trained</K>
          <View style={styles.huge}>
            <CountUp to={r.count} style={styles.hugeNum} />
            <Text style={styles.hugeUnit}>{r.count === 1 ? 'workout' : 'workouts'}</Text>
          </View>
          {vs ? <Pp>{vs}</Pp> : null}
          <View style={styles.calGrid} accessibilityLabel="Calendar of trained days">
            {cells}
          </View>
          {p.longestRun >= 2 ? (
            <Pp>{`${p.longestRun} days in a row, your longest chain`}</Pp>
          ) : null}
        </>
      );
    }
    case 'time': {
      const vs = versus(p.seconds, p.prevSeconds, r.prevName, x => formatDurationMin(x));
      return (
        <>
          <K>Time under the bar</K>
          <T>{formatDurationMin(p.seconds)}</T>
          {vs ? <Pp>{vs}</Pp> : null}
          {p.longest ? (
            <Pp>{`Longest: ${p.longest.name}, ${formatDurationMin(p.longest.seconds)}`}</Pp>
          ) : null}
        </>
      );
    }
    case 'vol': {
      const vs = versus(p.volumeKg, p.prevVolumeKg, r.prevName, x => formatVolume(x, unit));
      return (
        <>
          <K>You lifted</K>
          <T>{formatVolume(p.volumeKg, unit)}</T>
          {vs ? <Pp>{vs}</Pp> : null}
          {p.top ? <Pp>{`Most load: ${p.top.name}`}</Pp> : null}
        </>
      );
    }
    case 'peak':
      return (
        <>
          <K>Your biggest day</K>
          <T>{p.name}</T>
          <Pp>{`${formatSessionDate(p.date)}, ${formatVolume(p.volumeKg, unit)} lifted`}</Pp>
        </>
      );
    case 'fresh':
      return (
        <>
          <K>New this month</K>
          <T>{p.names.length === 1 ? p.names[0] : `${p.names.length} new exercises`}</T>
          <Pp>{p.names.slice(0, 4).join(', ')}</Pp>
        </>
      );
    case 'lift':
      return (
        <>
          <K>Your lifts</K>
          {p.list.map(e => (
            <Text key={e.id} style={styles.line}>{`${e.name}: ${e.sets} sets`}</Text>
          ))}
        </>
      );
    case 'muscle': {
      const name = MUSCLE_METADATA.find(m => m.id === p.muscle)?.label ?? p.muscle;
      const dropped = p.dropped ? MUSCLE_METADATA.find(m => m.id === p.dropped)?.label : null;
      return (
        <>
          <K>Most worked</K>
          <T>{name}</T>
          <Pp>{`${p.sets} sets this month`}</Pp>
          {dropped ? <Pp>{`${dropped} got less attention than last month.`}</Pp> : null}
        </>
      );
    }
    case 'records':
      return (
        <>
          <K>Records</K>
          <T>
            {p.list.length
              ? `${p.list.length} new best${p.list.length === 1 ? '' : 's'}`
              : `${p.sets} sets in the bank`}
          </T>
          {p.list.slice(0, 4).map(x => (
            <Text
              key={x.exerciseId}
              style={styles.line}
            >{`${x.name}: ${x.weightKg} x ${x.reps}`}</Text>
          ))}
        </>
      );
    case 'medals':
      return (
        <>
          <K>Medals</K>
          <T>{`${p.list.length} earned`}</T>
          {p.list.map(m => (
            <Text key={m.id} style={styles.line}>
              {m.name}
            </Text>
          ))}
        </>
      );
    case 'habit': {
      const best = p.weekdays.indexOf(Math.max(...p.weekdays));
      return (
        <>
          <K>Your habit</K>
          <T>{`${DAY[best]}s`}</T>
          <Pp>{`Your usual start: around ${clock(p.avgHour)}`}</Pp>
        </>
      );
    }
    case 'share':
      return (
        <>
          <K>{`That was ${r.name}`}</K>
          <T>See you next month</T>
          <Btn label="Share" onPress={onShare} />
        </>
      );
  }
};

/** Monthly story: paged full-bleed cards. Tap the right or left half to move; reduced motion skips counting. */
export const MonthlyRecapScreen: React.FC<{ onBack: () => void; initialMonth?: string }> = ({
  onBack,
  initialMonth,
}) => {
  const d = useProgressData();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const [month, setMonth] = useState(
    () => initialMonth ?? defaultRecapMonth(d.sessions, d.todayKey)
  );
  const [page, setPage] = useState(0);
  const medals = useMemo(
    () => computeMedals({ sessions: d.sessions, routines: d.routines }),
    [d.sessions, d.routines]
  );
  const recap = useMemo(
    () => buildRecap(d.sessions, month, d.lookup, medals),
    [d.sessions, month, d.lookup, medals]
  );
  const last = recap.pages.length - 1;
  const cur = recap.pages[Math.min(page, last)];
  const months = useMemo(
    () => [...new Set(d.sessions.map(s => monthKeyOf(s.date)))].sort().reverse().slice(0, 6),
    [d.sessions]
  );
  const next = () => setPage(p => Math.min(last, p + 1));
  const prev = () => setPage(p => Math.max(0, p - 1));
  const share = () => {
    void Share.share({
      message: buildRecapShareText(recap.name, recap.count, recap.seconds, recap.volumeKg, d.unit),
    }).catch(() => {});
  };
  void reduced;

  return (
    <View
      style={[styles.screen, { paddingTop: 8, paddingBottom: insets.bottom + 16 }]}
      testID="recap-screen"
    >
      <View style={styles.bars} accessibilityLabel={`Page ${page + 1} of ${recap.pages.length}`}>
        {recap.pages.map((_, i) => (
          <View key={i} style={[styles.seg, i <= page && styles.segOn]} />
        ))}
      </View>
      <View style={styles.top}>
        <PressableScale
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Close recap"
          style={styles.close}
        >
          <Ionicons name="close" size={24} color={Colors.onPrimary} />
        </PressableScale>
        {months.length > 1 ? (
          <View style={styles.months}>
            {months.map(m => (
              <PressableScale
                key={m}
                onPress={() => {
                  setMonth(m);
                  setPage(0);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: m === month }}
                accessibilityLabel={MONTH_NAMES_LONG[Number(m.slice(5, 7)) - 1]}
                style={[styles.mChip, m === month && styles.mChipOn]}
              >
                <Text style={[styles.mText, m === month && { color: Colors.training }]}>
                  {MONTH_NAMES_LONG[Number(m.slice(5, 7)) - 1].slice(0, 3)}
                </Text>
              </PressableScale>
            ))}
          </View>
        ) : null}
      </View>
      <View style={styles.body} key={`${month}-${page}`}>
        <Page r={recap} p={cur} unit={d.unit} onNext={next} onClose={onBack} onShare={share} />
      </View>
      <View style={styles.zones} pointerEvents="box-none">
        <Pressable
          style={styles.zoneL}
          onPress={prev}
          accessibilityRole="button"
          accessibilityLabel="Previous page"
          disabled={page === 0}
        />
        <Pressable
          style={styles.zoneR}
          onPress={next}
          accessibilityRole="button"
          accessibilityLabel="Next page"
          disabled={page === last}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.training, paddingHorizontal: 20 },
  bars: { flexDirection: 'row', gap: 4 },
  seg: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' },
  segOn: { backgroundColor: Colors.onPrimary },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    zIndex: 3,
  },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  months: { flexDirection: 'row', gap: 6 },
  mChip: { minHeight: 44, paddingHorizontal: 10, justifyContent: 'center', borderRadius: 10 },
  mChipOn: { backgroundColor: Colors.onPrimary },
  mText: { fontFamily: Fonts.urbanist.bold, fontSize: 12, color: Colors.onPrimary },
  body: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 8,
    zIndex: 2,
  },
  k: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: Colors.trainingBorder,
    textAlign: 'center',
  },
  t: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 38,
    lineHeight: 44,
    color: Colors.onPrimary,
    textAlign: 'center',
  },
  p: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 16,
    lineHeight: 22,
    color: Colors.trainingBorder,
    textAlign: 'center',
  },
  line: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 17,
    color: Colors.onPrimary,
    textAlign: 'center',
  },
  huge: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  hugeNum: { fontFamily: Fonts.urbanist.extraBold, fontSize: 72, color: Colors.onPrimary },
  hugeUnit: { fontFamily: Fonts.urbanist.semiBold, fontSize: 20, color: Colors.trainingBorder },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', width: 7 * 38, justifyContent: 'flex-start' },
  cal: { width: 38, height: 34, alignItems: 'center', justifyContent: 'center' },
  calOn: { backgroundColor: Colors.onPrimary, borderRadius: 17 },
  calText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: Colors.trainingBorder },
  btn: {
    minHeight: 52,
    paddingHorizontal: 28,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.onPrimary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    zIndex: 4,
  },
  btnText: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.training },
  zones: { ...(StyleSheet.absoluteFill as object), flexDirection: 'row', top: 120, zIndex: 1 },
  zoneL: { flex: 1 },
  zoneR: { flex: 2 },
});
