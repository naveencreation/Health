import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@/context';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { HoldToConfirm, PressableScale } from '@/components/motion';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { useBackHandler } from '@/navigation/OverlayContext';
import { deleteProgressImage } from '@/services/storage/progressMedia';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { formatRestClock } from '../services/trainingFormat';
import { NumberField, PfGroup, PfLabel, PfRow } from '../components/ProfileKit';
import { useLocalStore } from '../hooks/useLocalStore';
import { useTraining } from '../hooks/useTraining';
import { HELP, HelpTopic, normalizeSearch, searchHelp } from '../services/settingsHelp';
import {
  circuitStore,
  gymPassStore,
  journalStore,
  prefsStore,
  recoveryStore,
} from '../services/trainingLocal';
import type { TrainingHubRoute } from '../types/training.types';

export interface TrainingSettingsScreenProps {
  onBack: () => void;
  backLabel?: string;
  onOpenGymProfiles?: () => void;
  onOpenLicences?: () => void;
  onOpenRoute?: (route: TrainingHubRoute) => void;
  onReplayIntro?: () => void;
  hideHeader?: boolean;
}

type CatId = 'general' | 'training' | 'reminders' | 'home' | 'data' | 'support';

interface Row {
  id: string;
  label: string;
  render: () => React.ReactNode;
}
interface Category {
  id: CatId;
  label: string;
  group: 'YOUR APP' | 'HOME AND EXTRAS' | 'DATA AND HELP';
  icon: keyof typeof Ionicons.glyphMap;
  sections: { title?: string; rows: Row[] }[];
  extra?: React.ReactNode;
}

const GROUPS: Category['group'][] = ['YOUR APP', 'HOME AND EXTRAS', 'DATA AND HELP'];

export const TrainingSettingsScreen: React.FC<TrainingSettingsScreenProps> = ({
  onBack,
  onOpenGymProfiles,
  onOpenLicences,
  onOpenRoute,
  onReplayIntro,
  hideHeader = false,
  backLabel = 'Back to profile',
}) => {
  const { userGoals } = useGoals();
  const { settings, activeGym, updateSettings } = useTraining();
  const prefs = useLocalStore(prefsStore);
  const notes = useLocalStore(journalStore);
  const passes = useLocalStore(gymPassStore);
  const circuits = useLocalStore(circuitStore);
  const recovery = useLocalStore(recoveryStore);
  const isLbs = userGoals.weightUnit === 'lbs';

  const [cat, setCat] = useState<CatId | null>(null);
  const [query, setQuery] = useState('');
  const [hl, setHl] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [cleared, setCleared] = useState<string | null>(null);

  const setPref = (patch: Partial<typeof prefs.data>) =>
    prefs.update(cur => ({ ...cur, ...patch }));

  const toggle = (
    id: string,
    label: string,
    hint: string,
    value: boolean,
    set: (v: boolean) => void,
    testID?: string,
    tag?: string
  ): Row => ({
    id,
    label,
    render: () => (
      <View style={styles.toggleRow}>
        <PfRow label={label} hint={hint} tag={tag} />
        <Switch
          accessibilityLabel={label}
          value={value}
          onValueChange={set}
          trackColor={{ false: Colors.borderSubtle, true: Colors.training }}
          thumbColor={Colors.onPrimary}
          testID={testID}
        />
      </View>
    ),
  });
  const step = (
    id: string,
    label: string,
    hint: string,
    value: number,
    min: number,
    max: number,
    s: number,
    set: (v: number) => void,
    format?: (v: number) => string
  ): Row => ({
    id,
    label,
    render: () => (
      <NumberField
        label={label}
        hint={hint}
        value={value}
        min={min}
        max={max}
        step={s}
        format={format}
        onChange={set}
      />
    ),
  });
  const seg = (
    id: string,
    label: string,
    hint: string | undefined,
    node: React.ReactNode
  ): Row => ({
    id,
    label,
    render: () => (
      <View style={styles.segRow}>
        <Text style={styles.segLabel}>{label}</Text>
        {hint ? <Text style={styles.segHint}>{hint}</Text> : null}
        {node}
      </View>
    ),
  });
  const link = (
    id: string,
    label: string,
    hint: string | undefined,
    onPress?: () => void,
    value?: string,
    icon?: keyof typeof Ionicons.glyphMap,
    testID?: string
  ): Row => ({
    id,
    label,
    render: () => (
      <PfRow
        label={label}
        hint={hint}
        value={value}
        icon={icon}
        chevron
        onPress={onPress}
        testID={testID}
      />
    ),
  });

  const clearLocal = (what: string, run: () => void) => {
    run();
    setCleared(what);
  };

  const categories: Category[] = [
    {
      id: 'general',
      label: 'General',
      group: 'YOUR APP',
      icon: 'options-outline',
      sections: [
        {
          rows: [
            {
              id: 'units',
              label: 'Weight unit',
              render: () => (
                <PfRow
                  label="Weight unit"
                  hint="Change it in your Calorify profile"
                  value={isLbs ? 'lb' : 'kg'}
                  testID="training-units-value"
                />
              ),
            },
            seg(
              'bodyMap',
              'Body map silhouette',
              undefined,
              <SegmentedControl
                value={settings.bodyMapSex}
                onChange={v => updateSettings({ bodyMapSex: v as 'male' | 'female' })}
                options={[
                  { value: 'male', label: 'Male' },
                  { value: 'female', label: 'Female' },
                ]}
              />
            ),
            link(
              'profile',
              'Training profile',
              'Your numbers, totals and gym pass',
              () => onOpenRoute?.('profile'),
              undefined,
              'person-circle-outline'
            ),
            ...(onReplayIntro
              ? [
                  link(
                    'intro',
                    'Replay the intro',
                    'The first-run questions again',
                    onReplayIntro,
                    undefined,
                    'refresh-outline'
                  ),
                ]
              : []),
          ],
        },
      ],
    },
    {
      id: 'training',
      label: 'Training',
      group: 'YOUR APP',
      icon: 'barbell-outline',
      sections: [
        {
          title: 'REST',
          rows: [
            step(
              'restCompound',
              'Compound lifts',
              'Bench, squat, deadlift, rows (default 2:00)',
              settings.defaultRestCompoundSec,
              30,
              600,
              15,
              v => updateSettings({ defaultRestCompoundSec: v }),
              formatRestClock
            ),
            step(
              'restIsolation',
              'Isolation lifts',
              'Curls, raises, triceps, calves (default 1:30)',
              settings.defaultRestIsolationSec,
              15,
              480,
              15,
              v => updateSettings({ defaultRestIsolationSec: v }),
              formatRestClock
            ),
          ],
        },
        {
          title: 'WHILE YOU TRAIN',
          rows: [
            seg(
              'weightStep',
              'Weight step',
              'What the minus and plus buttons add',
              isLbs ? (
                <SegmentedControl
                  value={String(settings.weightStepLb ?? 5)}
                  onChange={v => updateSettings({ weightStepLb: parseFloat(v) || 5 })}
                  options={[
                    { value: '2.5', label: '2.5 lb' },
                    { value: '5', label: '5 lb' },
                    { value: '10', label: '10 lb' },
                  ]}
                />
              ) : (
                <SegmentedControl
                  value={String(settings.weightStepKg)}
                  onChange={v => updateSettings({ weightStepKg: parseFloat(v) || 2.5 })}
                  options={[
                    { value: '1.25', label: '1.25 kg' },
                    { value: '2.5', label: '2.5 kg' },
                    { value: '5', label: '5 kg' },
                  ]}
                />
              )
            ),
            seg(
              'effort',
              'Log effort per set',
              'RPE 10 means nothing left; 8 means two reps spare.',
              <SegmentedControl
                value={settings.rpeMode}
                onChange={v => updateSettings({ rpeMode: v as 'off' | 'rpe' | 'rir' })}
                options={[
                  { value: 'off', label: 'Off' },
                  { value: 'rpe', label: 'RPE (6-10)' },
                  { value: 'rir', label: 'RIR (0-4)' },
                ]}
              />
            ),
            toggle(
              'keepAwake',
              'Keep the screen on while training',
              'Active only while the live session is open',
              settings.keepScreenOn,
              v => updateSettings({ keepScreenOn: v })
            ),
            step(
              'weeklyGoal',
              'Weekly workout goal',
              'Target sessions per week',
              settings.weeklyWorkoutGoal,
              1,
              7,
              1,
              v => updateSettings({ weeklyWorkoutGoal: v })
            ),
            step(
              'muscleTarget',
              'Weekly muscle set target',
              'Working sets per muscle per week (default 10)',
              settings.muscleSetTarget ?? 10,
              6,
              20,
              1,
              v => updateSettings({ muscleSetTarget: v }),
              v => `${v} sets`
            ),
          ],
        },
        {
          title: 'TIMED CIRCUITS',
          rows: [
            step(
              'circuitLead',
              'Get-ready countdown',
              'Seconds before a circuit starts',
              prefs.data.circuitLeadSec,
              0,
              10,
              1,
              v => setPref({ circuitLeadSec: v }),
              v => (v ? `${v} s` : 'Off')
            ),
            toggle(
              'circuitDim',
              'Dim the screen while a circuit runs',
              'Goes dark after 4 seconds without a touch; a tap wakes it',
              prefs.data.circuitDim,
              v => setPref({ circuitDim: v })
            ),
          ],
        },
        {
          title: 'CALORIES',
          rows: [
            toggle(
              'addBack',
              "Add workout burn to Today's budget",
              "Adds the calories a workout burns to that day's food budget. Leave off if your activity level already counts regular training.",
              settings.addWorkoutKcalToBudget,
              v => updateSettings({ addWorkoutKcalToBudget: v }),
              'c2-addback-switch'
            ),
          ],
        },
        {
          title: 'PLACES',
          rows: [
            link(
              'places',
              'My places',
              `Active: ${activeGym.name}`,
              onOpenGymProfiles,
              undefined,
              'location-outline',
              'open-gyms-btn'
            ),
          ],
        },
      ],
    },
    {
      id: 'reminders',
      label: 'Reminders and alarm',
      group: 'YOUR APP',
      icon: 'notifications-outline',
      sections: [
        {
          rows: [
            toggle(
              'restNotif',
              'Rest timer notification',
              'Fires a background alert when rest finishes',
              settings.restNotificationEnabled,
              v => updateSettings({ restNotificationEnabled: v })
            ),
            toggle(
              'vibrate',
              'Vibrate at rest end',
              'A haptic cue when the timer hits 0:00',
              settings.vibrateAtRestEnd,
              v => updateSettings({ vibrateAtRestEnd: v })
            ),
          ],
        },
      ],
    },
    {
      id: 'home',
      label: 'Home and extras',
      group: 'HOME AND EXTRAS',
      icon: 'home-outline',
      sections: [
        {
          rows: [
            toggle(
              'gymPass',
              'Gym pass',
              'Show your gym card on your Training profile',
              prefs.data.showGymPass,
              v => setPref({ showGymPass: v })
            ),
            toggle(
              'recovery',
              'Recovery',
              'Sauna, cold and breathing, kept apart from your lifting',
              prefs.data.recoveryEnabled,
              v => setPref({ recoveryEnabled: v }),
              undefined,
              'BETA'
            ),
            ...(prefs.data.recoveryEnabled
              ? [
                  link(
                    'openRecovery',
                    'Open Recovery',
                    undefined,
                    () => onOpenRoute?.('recovery'),
                    undefined,
                    'snow-outline'
                  ),
                ]
              : []),
          ],
        },
      ],
    },
    {
      id: 'data',
      label: 'Data',
      group: 'DATA AND HELP',
      icon: 'cloud-upload-outline',
      sections: [
        {
          title: 'ON THIS PHONE ONLY',
          rows: [
            {
              id: 'wipe',
              label: 'Delete notes, passes, circuits and recovery',
              render: () => (
                <View style={styles.wipe}>
                  <Text style={styles.segLabel}>Delete my local Training extras</Text>
                  <Text style={styles.segHint}>
                    Journal notes and folders, gym passes, timed circuits and recovery history. They
                    never left this phone, so they cannot be restored. Your workouts are not
                    touched.
                  </Text>
                  <HoldToConfirm
                    label="Hold to delete"
                    color={Colors.danger}
                    testID="wipe-local"
                    onConfirm={() =>
                      clearLocal('local', () => {
                        passes.data.passes.forEach(p => void deleteProgressImage(p.photoUri));
                        notes.update(() => ({ notes: [], folders: [] }));
                        passes.update(() => ({ passes: [] }));
                        circuits.update(() => ({ circuits: [], log: [] }));
                        recovery.update(cur => ({ ...cur, log: [] }));
                      })
                    }
                  />
                  {cleared === 'local' ? (
                    <Text style={styles.done}>Deleted from this phone.</Text>
                  ) : null}
                </View>
              ),
            },
          ],
        },
        {
          rows: [
            ...(onOpenLicences
              ? [
                  link(
                    'licences',
                    'Exercise art and licences',
                    'Workout Guide (CC BY-SA 4.0) and body map (MIT)',
                    onOpenLicences,
                    undefined,
                    'document-text-outline'
                  ),
                ]
              : []),
          ],
        },
      ],
    },
    {
      id: 'support',
      label: 'Help topics',
      group: 'DATA AND HELP',
      icon: 'help-circle-outline',
      sections: [],
    },
  ];

  const catById = (id: CatId) => categories.find(c => c.id === id)!;
  const current = cat ? catById(cat) : null;
  const q = query.trim();

  useBackHandler(Boolean(cat || q), () => {
    if (q) setQuery('');
    else setCat(null);
    return true;
  });

  const hits = useMemo(() => {
    const nq = normalizeSearch(q);
    if (!nq) return { rows: [] as { c: Category; r: Row }[], help: [] as HelpTopic[] };
    const rows: { c: Category; r: Row }[] = [];
    for (const c of categories)
      for (const sec of c.sections)
        for (const r of sec.rows)
          if (normalizeSearch(r.label).includes(nq) || normalizeSearch(c.label).includes(nq))
            rows.push({ c, r });
    return { rows, help: searchHelp(q) };
    // categories is rebuilt every render; only the query decides the hits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, isLbs, activeGym.name, prefs.data.recoveryEnabled]);

  const helpList = (items: HelpTopic[]) => (
    <PfGroup>
      {items.map(h => (
        <View key={h.q}>
          <PfRow
            label={h.q}
            right={
              <Ionicons
                name={open === h.q ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={Colors.textMuted}
              />
            }
            onPress={() => setOpen(open === h.q ? null : h.q)}
            accessibilityLabel={h.q}
          />
          {open === h.q ? (
            <View style={styles.answer}>
              <Text style={styles.answerText}>{h.a}</Text>
              {h.cat ? (
                <PressableScale
                  onPress={() => {
                    setQuery('');
                    setCat(h.cat as CatId);
                  }}
                  style={styles.showMe}
                  accessibilityRole="button"
                  accessibilityLabel={`Show me ${catById(h.cat as CatId).label}`}
                >
                  <Text style={styles.showMeText}>Show me</Text>
                </PressableScale>
              ) : null}
            </View>
          ) : null}
        </View>
      ))}
    </PfGroup>
  );

  const header = hideHeader ? null : (
    <SubScreenHeader
      title={current ? current.label : 'Settings'}
      subtitle={current ? 'Training settings' : undefined}
      backLabel={current ? 'Back to settings' : backLabel}
      onBack={() => (current ? setCat(null) : onBack())}
    />
  );

  let content: React.ReactNode;
  if (current && current.id === 'support') {
    content = (
      <>
        <PfLabel>COMMON QUESTIONS</PfLabel>
        {helpList(HELP)}
      </>
    );
  } else if (current) {
    content = (
      <>
        {current.sections.map((sec, i) => (
          <View key={i}>
            {sec.title ? <PfLabel>{sec.title}</PfLabel> : null}
            <PfGroup>
              {sec.rows.map(r => (
                <View key={r.id} style={hl === r.id ? styles.flash : undefined}>
                  {r.render()}
                </View>
              ))}
            </PfGroup>
          </View>
        ))}
      </>
    );
  } else if (q) {
    content = (
      <>
        {hits.rows.length ? (
          <>
            <PfLabel>SETTINGS</PfLabel>
            <PfGroup>
              {hits.rows.map(({ c, r }) => (
                <PfRow
                  key={`${c.id}.${r.id}`}
                  icon={c.icon}
                  label={r.label}
                  hint={c.label}
                  chevron
                  onPress={() => {
                    setQuery('');
                    setHl(r.id);
                    setCat(c.id);
                  }}
                />
              ))}
            </PfGroup>
          </>
        ) : null}
        {hits.help.length ? (
          <>
            <PfLabel>QUESTIONS</PfLabel>
            {helpList(hits.help)}
          </>
        ) : null}
        {!hits.rows.length && !hits.help.length ? (
          <View style={styles.none} testID="settings-no-results">
            <Text style={styles.strong}>Nothing matches that</Text>
            <Text style={styles.segHint}>Try another word.</Text>
          </View>
        ) : null}
      </>
    );
  } else {
    content = (
      <>
        {GROUPS.map(g => (
          <View key={g}>
            <PfLabel>{g}</PfLabel>
            <PfGroup>
              {categories
                .filter(c => c.group === g)
                .map(c => (
                  <PfRow
                    key={c.id}
                    icon={c.icon}
                    label={c.label}
                    chevron
                    onPress={() => {
                      setHl(null);
                      setCat(c.id);
                    }}
                    testID={`settings-cat-${c.id}`}
                  />
                ))}
            </PfGroup>
          </View>
        ))}
        <PfLabel>COMMON QUESTIONS</PfLabel>
        {helpList(HELP.filter(h => h.common).slice(0, 4))}
      </>
    );
  }

  return (
    <View style={styles.container} testID="training-settings-screen">
      {header}
      {!current ? (
        <View style={styles.searchWrap}>
          <Ionicons name="search" size={18} color={Colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search settings or ask"
            placeholderTextColor={Colors.textMuted}
            accessibilityLabel="Search settings or ask"
            style={styles.search}
            autoCorrect={false}
            testID="settings-search"
          />
        </View>
      ) : null}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {content}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },
  searchWrap: {
    marginHorizontal: 16,
    marginTop: 4,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: ControlRadii.input,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  search: {
    flex: 1,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    color: Colors.textPrimary,
    minHeight: 44,
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 14 },
  segRow: { padding: 14, gap: 8 },
  segLabel: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textPrimary },
  segHint: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  flash: { backgroundColor: Colors.trainingLight },
  wipe: { padding: 14, gap: 10 },
  done: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.success },
  answer: { paddingHorizontal: 14, paddingBottom: 12, gap: 8 },
  answerText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
  },
  showMe: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: ControlRadii.chip,
    backgroundColor: Colors.trainingLight,
  },
  showMeText: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.trainingDark },
  none: { alignItems: 'center', padding: 32, gap: 4 },
  strong: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
});
