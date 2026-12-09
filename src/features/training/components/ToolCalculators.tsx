import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { NumberRoll, ProgressFill } from '@/components/motion';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { calculateBmr } from '@/services/domain/plan';
import { computeBmi } from '@/services/domain/bmi';
import { calculateE1rm, calculateTargetLoadFromRpe } from '@/services/domain/trainingMath';
import { useTraining } from '../hooks/useTraining';
import { useTrainingProfile, useUnitFmt } from '../hooks/useTrainingProfile';
import { useProgressStore } from '../hooks/useProgressStore';
import { calculateBarbellPlates } from '../services/plateCalculator';
import { calculateWarmupRamp } from '../services/warmupCalculator';
import { exerciseSeries } from '../services/progressMath';
import {
  bmiLabel,
  dotsScore,
  ffmi,
  macroSplit,
  navyBodyFat,
  ProteinGoal,
  proteinRange,
  strengthLevel,
  ToolSex,
  waterLitres,
  wilksScore,
} from '../services/toolsMath';
import type { ToolId } from '../services/toolsCatalog';
import { NumberField, PfCard, PfGroup, PfLabel, PfPills } from './ProfileKit';

interface ToolState {
  weightKg: number;
  reps: number;
  pct: number;
  heightCm: number;
  bodyKg: number;
  sex: ToolSex;
  age: number;
  act: number;
  neckCm: number;
  waistCm: number;
  hipCm: number;
  bodyFat: number;
  targetKg: number;
  barKg: number;
  rpe: number;
  tReps: number;
  tRpe: number;
  squatKg: number;
  benchKg: number;
  deadKg: number;
  goal: ProteinGoal;
  minutes: number;
}

const ACTIVITY = [
  { value: '1.2', label: 'Sedentary' },
  { value: '1.375', label: 'Light' },
  { value: '1.55', label: 'Moderate' },
  { value: '1.725', label: 'Active' },
];

const nfmt = (n: number): string => String(Math.round(n * 100) / 100);

export const ToolCalculator: React.FC<{ toolId: ToolId }> = ({ toolId }) => {
  const { activeGym, settings, sessions } = useTraining();
  const { profile, unit } = useTrainingProfile();
  const f = useUnitFmt(unit);
  const { measurements } = useProgressStore();
  const lbs = unit === 'lbs';
  const stepW = lbs ? (settings.weightStepLb ?? 5) : settings.weightStepKg;
  const loadStepKg = f.fromW(stepW);

  const lastReading = (key: string): number | undefined => {
    const l = measurements.readings[key];
    return l && l.length ? l[l.length - 1].value : undefined;
  };
  const best = (id: string, fb: number): number => {
    const top = Math.max(0, ...exerciseSeries(sessions, id).map(p => p.e1rmKg));
    return top > 0 ? Math.round(top / 2.5) * 2.5 : fb;
  };

  const [s, setS] = useState<ToolState>(() => ({
    weightKg: toolId === 'warm' ? 100 : 80,
    reps: 5,
    pct: 80,
    heightCm: profile.heightCm,
    bodyKg: profile.weightKg,
    sex: profile.sex,
    age: profile.age,
    act: profile.activity,
    neckCm: lastReading('neck') ?? 38,
    waistCm: lastReading('waist') ?? 85,
    hipCm: lastReading('hips') ?? 98,
    bodyFat: 18,
    targetKg: 100,
    barKg: activeGym.barKg || 20,
    rpe: 8,
    tReps: 5,
    tRpe: 9,
    squatKg: best('squat', 100),
    benchKg: best('bench-press', 80),
    deadKg: best('deadlift', 120),
    goal: 'hold',
    minutes: 60,
  }));
  const set = (patch: Partial<ToolState>) => setS(cur => ({ ...cur, ...patch }));

  const lift = (key: keyof ToolState, label: string, max = 600) => (
    <NumberField
      label={label}
      value={f.toW(s[key] as number)}
      min={0}
      max={Math.round(f.toW(max))}
      step={stepW}
      format={v => `${nfmt(v)} ${f.wLabel}`}
      onChange={v => set({ [key]: f.fromW(v) } as Partial<ToolState>)}
      testID={`tool-${String(key)}`}
    />
  );
  const body = (key: keyof ToolState, label: string, min = 30, max = 250) => (
    <NumberField
      label={label}
      value={f.toW(s[key] as number)}
      min={Math.round(f.toW(min))}
      max={Math.round(f.toW(max))}
      step={lbs ? 1 : 0.5}
      format={v => `${nfmt(v)} ${f.wLabel}`}
      onChange={v => set({ [key]: f.fromW(v) } as Partial<ToolState>)}
      testID={`tool-${String(key)}`}
    />
  );
  const len = (key: keyof ToolState, label: string, min: number, max: number) => (
    <NumberField
      label={label}
      value={f.toL(s[key] as number)}
      min={f.toL(min)}
      max={f.toL(max)}
      step={1}
      format={v => `${v} ${f.lLabel}`}
      onChange={v => set({ [key]: f.fromL(v) } as Partial<ToolState>)}
      testID={`tool-${String(key)}`}
    />
  );
  const count = (
    key: keyof ToolState,
    label: string,
    min: number,
    max: number,
    step: number,
    suffix = ''
  ) => (
    <NumberField
      label={label}
      value={s[key] as number}
      min={min}
      max={max}
      step={step}
      format={v => `${nfmt(v)}${suffix}`}
      onChange={v => set({ [key]: v } as Partial<ToolState>)}
      testID={`tool-${String(key)}`}
    />
  );
  const sexPills = (
    <View style={styles.pad}>
      <PfPills
        options={[
          { value: 'male', label: 'Male' },
          { value: 'female', label: 'Female' },
        ]}
        value={s.sex}
        onChange={v => set({ sex: v as ToolSex })}
      />
    </View>
  );

  const view = (() => {
    switch (toolId) {
      case 'rm': {
        const rm = calculateE1rm(s.weightKg, s.reps);
        const load = (rm * s.pct) / 100;
        const plates = calculateBarbellPlates(load, activeGym);
        const shownKg = load <= plates.barKg ? load : plates.loadedKg;
        return {
          res: `${nfmt(f.toW(rm))} ${f.wLabel}`,
          hint: 'Estimated 1-rep max (Epley formula)',
          inputs: [
            lift('weightKg', 'Weight lifted'),
            count('reps', 'Reps performed', 1, 20, 1),
            count('pct', 'Percentage', 30, 100, 5, '%'),
          ],
          extra: (
            <>
              <PfCard style={styles.pctCard}>
                <View style={styles.flex1}>
                  <Text style={styles.strong}>{s.pct}% of your max</Text>
                  <Text style={styles.sub}>
                    {plates.perSide.length
                      ? plates.perSide
                          .map(p => `${nfmt(f.toW(p.kg))}${p.count > 1 ? `×${p.count}` : ''}`)
                          .join(' · ') + ' per side'
                      : 'Just the bar'}
                  </Text>
                </View>
                <Text style={styles.big}>{`${nfmt(f.toW(shownKg))} ${f.wLabel}`}</Text>
              </PfCard>
              <ProgressFill progress={s.pct / 100} height={10} testID="tool-pct-gauge" />
            </>
          ),
        };
      }
      case 'bmi': {
        const b = computeBmi(s.bodyKg, s.heightCm) ?? 0;
        return {
          res: String(b),
          hint: bmiLabel(b),
          inputs: [len('heightCm', 'Height', 100, 250), body('bodyKg', 'Weight')],
          note: 'Under 18.5 underweight, under 25 normal, under 30 overweight, otherwise obese. It ignores muscle, so read it as a rough guide.',
        };
      }
      case 'cal': {
        const bmr = calculateBmr({
          weightKg: s.bodyKg,
          heightCm: s.heightCm,
          age: s.age,
          gender: s.sex,
        });
        const k = Math.round(bmr * s.act);
        const m = macroSplit(k);
        return {
          res: `${k.toLocaleString('en-US')} kcal`,
          hint: 'Estimated daily maintenance',
          inputs: [
            sexPills,
            count('age', 'Age', 10, 90, 1),
            len('heightCm', 'Height', 100, 250),
            body('bodyKg', 'Weight'),
            <View key="act" style={styles.padV}>
              <Text style={styles.strong}>Activity level</Text>
              <PfPills
                options={ACTIVITY}
                value={String(s.act)}
                onChange={v => set({ act: Number(v) })}
              />
            </View>,
          ],
          extra: (
            <View style={styles.macros}>
              {(
                [
                  ['Protein', m.protein, '30%'],
                  ['Carbs', m.carbs, '40%'],
                  ['Fat', m.fat, '30%'],
                ] as const
              ).map(([n, g, p]) => (
                <PfCard key={n} style={styles.macro}>
                  <Text style={styles.sub}>{n}</Text>
                  <Text style={styles.strong}>{g} g</Text>
                  <Text style={styles.sub}>{p}</Text>
                </PfCard>
              ))}
            </View>
          ),
          note: 'Mifflin-St Jeor resting rate times your activity factor. The split is 30% protein, 40% carbs, 30% fat.',
        };
      }
      case 'bf': {
        const fem = s.sex === 'female';
        const v = navyBodyFat(s.sex, s.heightCm, s.neckCm, s.waistCm, s.hipCm);
        return {
          res: v === null ? '-' : `${v} %`,
          hint:
            v === null
              ? 'Check the girths: the waist must be larger than the neck'
              : 'US Navy method estimate',
          inputs: [
            sexPills,
            len('heightCm', 'Height', 100, 250),
            len('neckCm', "Neck (below the Adam's apple)", 20, 60),
            len('waistCm', fem ? 'Waist (narrowest point)' : 'Abdomen (at the navel)', 40, 200),
            ...(fem ? [len('hipCm', 'Hip (widest point)', 40, 200)] : []),
          ],
          note: lastReading('neck')
            ? 'Girths start from your latest logged measurements.'
            : 'Log your girths under Measurements and they fill in here.',
        };
      }
      case 'ffmi': {
        const r = ffmi(s.sex, s.bodyKg, s.heightCm, s.bodyFat);
        return {
          res: String(r.ffmi),
          hint: `${r.level} · Lean mass: ${f.fmtW(r.leanKg)}`,
          inputs: [
            sexPills,
            len('heightCm', 'Height', 100, 250),
            body('bodyKg', 'Weight', 30, 300),
            count('bodyFat', 'Body fat', 3, 60, 0.5, ' %'),
          ],
          note: 'Fat-free mass index, adjusted for height. Under 18 below average, 20 average, 22 above average, 25 excellent. For women the score is read three points higher.',
        };
      }
      case 'plates': {
        const r = calculateBarbellPlates(s.targetKg, {
          barKg: s.barKg,
          platesPairs: activeGym.platesPairs,
        });
        const bars = Array.from(
          new Set(
            [...(activeGym.availableBarsKg ?? []), activeGym.barKg, 20, 15, 10].filter(x => x > 0)
          )
        );
        return {
          res: `${nfmt(f.toW(s.targetKg))} ${f.wLabel}`,
          hint: 'Total barbell weight',
          inputs: [
            lift('targetKg', 'Target weight'),
            <View key="bar" style={styles.padV}>
              <Text style={styles.strong}>Bar weight</Text>
              <PfPills
                options={bars.map(b => ({
                  value: String(b),
                  label: `${nfmt(f.toW(b))} ${f.wLabel}`,
                }))}
                value={String(s.barKg)}
                onChange={v => set({ barKg: Number(v) })}
              />
              <Text style={styles.sub}>Plate stock from {activeGym.name}</Text>
            </View>,
          ],
          extra: (
            <>
              <PfLabel>PER SIDE</PfLabel>
              <PfCard>
                {r.perSide.length === 0 ? (
                  <Text style={styles.sub}>
                    {s.targetKg <= s.barKg ? 'Just the bar.' : 'Nothing fits.'}
                  </Text>
                ) : (
                  r.perSide.map(p => (
                    <View key={p.kg} style={styles.plateRow}>
                      <Text style={styles.strong}>{`${nfmt(f.toW(p.kg))} ${f.wLabel}`}</Text>
                      <Text style={styles.sub}>{`× ${p.count} per side`}</Text>
                    </View>
                  ))
                )}
                {!r.exact && s.targetKg > s.barKg ? (
                  <Text
                    style={styles.closest}
                  >{`Closest you can load: ${nfmt(f.toW(r.loadedKg))} ${f.wLabel}`}</Text>
                ) : null}
              </PfCard>
            </>
          ),
        };
      }
      case 'warm': {
        const ramp = calculateWarmupRamp(s.weightKg, activeGym);
        return {
          res: `${nfmt(f.toW(s.weightKg))} ${f.wLabel}`,
          hint: 'Working weight target',
          inputs: [lift('weightKg', 'Working weight')],
          extra: (
            <>
              <PfLabel>RAMP-UP</PfLabel>
              <PfCard>
                {ramp.length === 0 ? (
                  <Text style={styles.sub}>
                    Nothing to ramp up to: the weight is at or under the bar.
                  </Text>
                ) : (
                  ramp.map(r => (
                    <View key={r.pct} style={styles.plateRow}>
                      <Text style={styles.sub}>{`${r.pct}% · ${r.reps} reps`}</Text>
                      <Text style={styles.strong}>{`${nfmt(f.toW(r.weightKg))} ${f.wLabel}`}</Text>
                    </View>
                  ))
                )}
              </PfCard>
            </>
          ),
        };
      }
      case 'rpe': {
        const oneRm = calculateE1rm(s.weightKg, s.reps, s.rpe);
        const load = calculateTargetLoadFromRpe(oneRm, s.tReps, s.tRpe, loadStepKg);
        return {
          res: `${nfmt(f.toW(load))} ${f.wLabel}`,
          hint: `For ${s.tReps} reps at RPE ${nfmt(s.tRpe)}`,
          inputs: [
            <Text key="a" style={[styles.sub, styles.padV]}>
              A set you just did
            </Text>,
            lift('weightKg', 'Weight lifted'),
            count('reps', 'Reps performed', 1, 12, 1),
            count('rpe', 'Effort (RPE)', 6.5, 10, 0.5),
            <Text key="b" style={[styles.sub, styles.padV]}>
              What you want to do
            </Text>,
            count('tReps', 'Reps', 1, 12, 1),
            count('tRpe', 'Effort (RPE)', 6.5, 10, 0.5),
          ],
          note: `Estimated 1RM: ${f.fmtW(oneRm)}. RPE 10 means you could not do one more; 8 means you had two left. The percentages come from a generic RPE chart.`,
        };
      }
      case 'dots':
      case 'wilks': {
        const total = s.squatKg + s.benchKg + s.deadKg;
        const v =
          toolId === 'dots'
            ? dotsScore(s.sex, s.bodyKg, total)
            : wilksScore(s.sex, s.bodyKg, total);
        return {
          res: String(v),
          hint: strengthLevel(v),
          inputs: [
            sexPills,
            body('bodyKg', 'Bodyweight'),
            <Text key="a" style={[styles.sub, styles.padV]}>
              Your best lifts
            </Text>,
            lift('squatKg', 'Squat'),
            lift('benchKg', 'Bench press', 500),
            lift('deadKg', 'Deadlift'),
          ],
          note: `Total: ${f.fmtW(total)}. Beginner under 250, intermediate 325, advanced 400, very advanced 475, then elite. ${
            toolId === 'dots'
              ? 'The Dots score replaced Wilks in 2020 and compares lifters across body weights.'
              : 'DOTS replaced it in 2020, but many meets still use Wilks.'
          }`,
        };
      }
      case 'protein': {
        const [lo, hi] = proteinRange(s.goal, s.bodyKg);
        return {
          res: `${lo}-${hi} g`,
          hint: 'Grams a day, spread over your meals',
          inputs: [
            <View key="g" style={styles.padV}>
              <Text style={styles.strong}>Goal</Text>
              <PfPills
                options={[
                  { value: 'lose', label: 'Lose' },
                  { value: 'hold', label: 'Hold' },
                  { value: 'gain', label: 'Gain' },
                ]}
                value={s.goal}
                onChange={v => set({ goal: v as ProteinGoal })}
              />
            </View>,
            body('bodyKg', 'Weight'),
          ],
          note: 'Lose 1.8 to 2.2, hold 1.4 to 1.8, gain 1.6 to 2.2 grams per kilogram of bodyweight, rounded to 5 g.',
        };
      }
      default: {
        const l = waterLitres(s.bodyKg, s.minutes);
        return {
          res: `${l} L`,
          hint: 'Litres a day, food included',
          inputs: [
            body('bodyKg', 'Weight'),
            count('minutes', 'Training a day', 0, 300, 15, ' min'),
          ],
          note: 'About 35 ml per kg of bodyweight plus 12 ml for each minute of training.',
        };
      }
    }
  })();

  const inputs = useMemo(
    () => view.inputs.map((n, i) => <React.Fragment key={i}>{n}</React.Fragment>),
    [view.inputs]
  );

  return (
    <View testID={`tool-${toolId}`}>
      <PfCard style={styles.result}>
        <Text style={styles.resultKey}>RESULT</Text>
        <NumberRoll value={view.res} style={styles.resultValue} minChars={4} testID="tool-result" />
        <Text style={styles.sub} testID="tool-hint">
          {view.hint}
        </Text>
      </PfCard>
      <View style={styles.gap} />
      <PfGroup>{inputs}</PfGroup>
      {'extra' in view && view.extra ? <View style={styles.extra}>{view.extra}</View> : null}
      {'note' in view && view.note ? <Text style={styles.note}>{view.note}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  result: { alignItems: 'center', gap: 4, paddingVertical: 20 },
  resultKey: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    letterSpacing: 1,
    color: Colors.textSecondary,
  },
  resultValue: { fontFamily: Fonts.urbanist.extraBold, fontSize: 40, color: Colors.trainingDark },
  gap: { height: 12 },
  flex1: { flex: 1 },
  pad: { padding: 14 },
  padV: { paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  strong: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  sub: { fontFamily: Fonts.urbanist.regular, fontSize: 13, color: Colors.textSecondary },
  big: { fontFamily: Fonts.urbanist.extraBold, fontSize: 20, color: Colors.trainingDark },
  extra: { marginTop: 12, gap: 8 },
  pctCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  macros: { flexDirection: 'row', gap: 8 },
  macro: { flex: 1, alignItems: 'center', gap: 2 },
  plateRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 36,
  },
  closest: {
    marginTop: 8,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.warningDark,
    backgroundColor: Colors.warningLight,
    padding: 10,
    borderRadius: ControlRadii.chip,
    overflow: 'hidden',
  },
  note: {
    marginTop: 14,
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 18,
    color: Colors.textSecondary,
    paddingHorizontal: 2,
  },
});
