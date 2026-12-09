import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale, StaggerIn } from '@/components/motion';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { kgToDisplay } from '@/utils/units';
import { useProgressData } from '../hooks/useProgressData';
import { usePhotoCapture } from '../hooks/usePhotoCapture';
import {
  ALL_MUSCLES,
  addDaysKey,
  diffDays,
  ratioToTier,
  setsByMuscle,
} from '../services/progressMath';
import {
  POSES,
  Pose,
  addPoseToDay,
  deletePhotoDay,
  deletePose,
  setPrefs,
} from '../services/progressStore';
import { formatSessionDate } from '../services/trainingFormat';
import { MuscleId } from '../types/training.types';
import { ConfirmSheet } from '../components/sheets/ConfirmSheet';
import { SheetRow } from '../components/sheets/SheetRow';
import { ChipRow, Hint, ProgressCard, kit } from '../components/progress/ProgressKit';
import { HeatLegend, MuscleFigures } from '../components/progress/MuscleFigures';
import { PhotoSourceSheet } from '../components/progress/PhotoSourceSheet';
import { PhotoTile } from '../components/progress/PhotoTile';

export interface TimelineScreenProps {
  onBack: () => void;
  onCompare: () => void;
  initialMode?: 'photos' | 'muscle';
}

const WINDOWS = [15, 30, 60, 90];
const REMIND = [
  { value: '0', label: 'Never' },
  { value: '15', label: '15' },
  { value: '30', label: '30' },
  { value: '60', label: '60' },
  { value: '90', label: '90' },
];

/** Timeline: progress photos (front / side / back per day) or the muscle map over time. */
export const TimelineScreen: React.FC<TimelineScreenProps> = ({
  onBack,
  onCompare,
  initialMode = 'photos',
}) => {
  const d = useProgressData();
  const { sessions, lookup, todayKey, unit, unitLabel, store, settings } = d;
  const { capture, busy } = usePhotoCapture(store.uid);
  const [mode, setMode] = useState<'photos' | 'muscle'>(initialMode);
  const [win, setWin] = useState(30);
  const [sheet, setSheet] = useState<null | 'pose' | 'source' | 'view'>(null);
  const [target, setTarget] = useState<{ date: string; pose: Pose } | null>(null);
  const [viewing, setViewing] = useState<{ id: string; pose: Pose } | null>(null);
  const [delDay, setDelDay] = useState<string | null>(null);

  const photos = store.photos;
  const latestKg = d.weighIns[d.weighIns.length - 1]?.kg;
  const lastPhoto = photos[photos.length - 1];
  const remind = store.prefs.photoRemindDays;
  const due = remind && lastPhoto ? remind - diffDays(todayKey, lastPhoto.date) : null;
  const target10 = settings.muscleSetTarget ?? 10;

  const windows = useMemo(() => {
    const out: { from: string; to: string; count: number }[] = [];
    if (!sessions.length) return out;
    const first = sessions[0].date;
    let end = todayKey;
    for (let i = 0; i < 12; i++) {
      const from = addDaysKey(end, -(win - 1));
      const count = sessions.filter(s => s.date >= from && s.date <= end).length;
      if (count || i === 0) out.push({ from, to: end, count });
      if (from <= first) break;
      end = addDaysKey(from, -1);
    }
    return out;
  }, [sessions, win, todayKey]);

  const startAdd = (date: string, pose: Pose) => {
    setTarget({ date, pose });
    setSheet('source');
  };
  const onPick = async (source: 'camera' | 'library') => {
    const t = target;
    setSheet(null);
    if (!t) return;
    const uri = await capture(source);
    if (uri) addPoseToDay(store.uid, t.date, t.pose, uri, latestKg);
  };

  const first = photos[0];
  const viewDay = viewing ? photos.find(p => p.id === viewing.id) : null;
  const heroUri = (day?: (typeof photos)[number]) =>
    day?.poses.front ?? (day ? Object.values(day.poses)[0] : undefined);

  return (
    <View style={kit.screen} testID="timeline-screen">
      <SubScreenHeader
        title="Timeline"
        subtitle={
          mode === 'photos'
            ? photos.length
              ? `${photos.length} photo days`
              : 'No photos yet'
            : `${sessions.length} sessions logged`
        }
        backLabel="Back to progress"
        onBack={onBack}
      />
      <ScrollView
        contentContainerStyle={[kit.content, { paddingBottom: mode === 'photos' ? 100 : 40 }]}
      >
        <StaggerIn style={styles.stack}>
          <SegmentedControl
            value={mode}
            onChange={setMode}
            options={[
              { value: 'photos', label: 'Photos', icon: 'images-outline' },
              { value: 'muscle', label: 'Muscle map', icon: 'body-outline' },
            ]}
            testID="timeline-mode"
          />

          {mode === 'muscle' ? (
            <>
              <Hint>Built from your own sets, nothing to upload.</Hint>
              <Text style={kit.sectionTitle}>Group every (days)</Text>
              <ChipRow
                options={WINDOWS.map(w => ({ value: String(w), label: String(w) }))}
                value={String(win)}
                onChange={v => setWin(Number(v))}
              />
              <HeatLegend low="Untouched" high="Full volume" />
              {!sessions.length ? (
                <ProgressCard>
                  <Text style={styles.empty}>
                    Log a session and your muscle map starts filling in here, no photos needed.
                  </Text>
                </ProgressCard>
              ) : (
                windows.map((w, k) => {
                  const sets = setsByMuscle(sessions, lookup, w.from, w.to);
                  const tg = (target10 * win) / 7;
                  const tiers: Partial<Record<MuscleId, 0 | 1 | 2 | 3 | 4>> = {};
                  for (const m of ALL_MUSCLES) tiers[m] = ratioToTier((sets[m] ?? 0) / tg);
                  return (
                    <View key={w.from} style={styles.win}>
                      <View style={kit.row}>
                        <Text style={kit.rowTitle}>
                          {formatSessionDate(w.from)} to {formatSessionDate(w.to)}
                        </Text>
                        <Text style={kit.rowSub}>{w.count} sessions</Text>
                      </View>
                      <ProgressCard>
                        <MuscleFigures tiers={tiers} sex={settings.bodyMapSex} height={170} />
                      </ProgressCard>
                      {k < windows.length - 1 ? <Text style={styles.gap}>{win} days</Text> : null}
                    </View>
                  );
                })
              )}
            </>
          ) : !photos.length ? (
            <ProgressCard>
              <Text style={kit.headline}>Your first photo starts the clock</Text>
              <Text style={styles.empty}>
                Same pose, same spot, same light. In a year you will not believe it.
              </Text>
              <View style={styles.poses}>
                {POSES.map(p => (
                  <PhotoTile
                    key={p}
                    label={p}
                    accessibilityLabel={`${p} pose placeholder`}
                    style={styles.pose}
                  />
                ))}
              </View>
            </ProgressCard>
          ) : (
            <>
              <ProgressCard>
                {photos.length < 2 ? (
                  <Hint>Your next photo will show the before and after here.</Hint>
                ) : (
                  <>
                    <View style={styles.ba}>
                      <PhotoTile
                        uri={heroUri(first)}
                        blurred={store.prefs.hidePhotos}
                        accessibilityLabel={`First photo, ${formatSessionDate(first.date)}`}
                        style={styles.baTile}
                      />
                      <Text style={styles.baGap}>
                        {diffDays(lastPhoto.date, first.date)} days apart
                      </Text>
                      <PhotoTile
                        uri={heroUri(lastPhoto)}
                        blurred={store.prefs.hidePhotos}
                        accessibilityLabel={`Latest photo, ${formatSessionDate(lastPhoto.date)}`}
                        style={styles.baTile}
                      />
                    </View>
                    <View style={kit.row}>
                      <Hint>
                        {first.weightKg != null && lastPhoto.weightKg != null
                          ? `${lastPhoto.weightKg - first.weightKg > 0 ? '+' : ''}${Math.round((kgToDisplay(lastPhoto.weightKg, unit) - kgToDisplay(first.weightKg, unit)) * 10) / 10} ${unitLabel}`
                          : ''}
                      </Hint>
                      <Button
                        variant="trainingTint"
                        size="md"
                        label="Compare"
                        onPress={onCompare}
                        testID="timeline-compare"
                      />
                    </View>
                  </>
                )}
              </ProgressCard>
              <Text style={kit.sectionTitle}>Remind me (days)</Text>
              <ChipRow
                options={REMIND}
                value={String(remind)}
                onChange={v => setPrefs(store.uid, { photoRemindDays: Number(v) })}
              />
              {due !== null ? (
                <Text style={[styles.due, due <= 0 && styles.dueNow]}>
                  {due <= 0 ? 'Photo due: grab it today' : `Next photo in ${due} days`}
                </Text>
              ) : null}
              <Hint>Hide photos on this screen from over-the-shoulder looks.</Hint>
              <PressableScale
                onPress={() => setPrefs(store.uid, { hidePhotos: !store.prefs.hidePhotos })}
                accessibilityRole="switch"
                accessibilityState={{ checked: store.prefs.hidePhotos }}
                accessibilityLabel="Blur my photos"
                style={kit.rowBtn}
              >
                <Ionicons
                  name={store.prefs.hidePhotos ? 'eye-off-outline' : 'eye-outline'}
                  size={20}
                  color={Colors.textSecondary}
                />
                <Text style={[kit.rowTitle, { flex: 1 }]}>
                  {store.prefs.hidePhotos ? 'Photos are blurred' : 'Blur my photos'}
                </Text>
              </PressableScale>
              {[...photos].reverse().map((day, k, arr) => {
                const prev = k < arr.length - 1 ? arr[k + 1] : null;
                return (
                  <View key={day.id} style={styles.win}>
                    <View style={kit.row}>
                      <View style={{ flex: 1 }}>
                        <Text style={kit.rowTitle}>{formatSessionDate(day.date)}</Text>
                        <Text style={kit.rowSub}>
                          Day {diffDays(day.date, first.date) + 1}
                          {day.weightKg != null
                            ? ` · ${kgToDisplay(day.weightKg, unit)} ${unitLabel}`
                            : ''}
                        </Text>
                      </View>
                      <PressableScale
                        onPress={() => setDelDay(day.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${formatSessionDate(day.date)}`}
                        style={kit.iconBtn}
                      >
                        <Ionicons name="trash-outline" size={18} color={Colors.textSecondary} />
                      </PressableScale>
                    </View>
                    <View style={styles.poses}>
                      {POSES.map(p =>
                        day.poses[p] ? (
                          <PhotoTile
                            key={p}
                            uri={day.poses[p]}
                            label={p}
                            blurred={store.prefs.hidePhotos}
                            accessibilityLabel={`${p} photo, ${formatSessionDate(day.date)}`}
                            onPress={() => {
                              setViewing({ id: day.id, pose: p });
                              setSheet('view');
                            }}
                            style={styles.pose}
                          />
                        ) : (
                          <PhotoTile
                            key={p}
                            addable
                            label={p}
                            accessibilityLabel={`Add ${p} photo`}
                            onPress={() => startAdd(day.date, p)}
                            style={styles.pose}
                          />
                        )
                      )}
                    </View>
                    {prev ? <Text style={styles.gap}>{diffDays(day.date, prev.date)}d</Text> : null}
                  </View>
                );
              })}
            </>
          )}
        </StaggerIn>
      </ScrollView>

      {mode === 'photos' ? (
        <View style={styles.sticky}>
          <Button
            label="Add today's photos"
            icon="camera-outline"
            onPress={() => setSheet('pose')}
            fullWidth
            disabled={busy}
            testID="timeline-add"
          />
        </View>
      ) : null}

      <BottomSheet
        visible={sheet === 'pose'}
        onClose={() => setSheet(null)}
        title="Add today's photos"
        testID="timeline-pose-sheet"
      >
        <Hint>Pick the pose to shoot first.</Hint>
        {POSES.map(p => (
          <SheetRow
            key={p}
            icon="camera-outline"
            label={`${p[0].toUpperCase()}${p.slice(1)} photo`}
            onPress={() => startAdd(todayKey, p)}
          />
        ))}
      </BottomSheet>

      <PhotoSourceSheet
        visible={sheet === 'source'}
        title="Add a photo"
        onClose={() => setSheet(null)}
        onPick={s => void onPick(s)}
      />

      <BottomSheet
        visible={sheet === 'view' && !!viewDay}
        onClose={() => setSheet(null)}
        title={viewDay ? formatSessionDate(viewDay.date) : ''}
        testID="timeline-view-sheet"
      >
        {viewDay && viewing ? (
          <View style={{ gap: 12 }}>
            <Hint>
              {viewing.pose}
              {viewDay.weightKg != null
                ? ` · ${kgToDisplay(viewDay.weightKg, unit)} ${unitLabel}`
                : ''}
            </Hint>
            <Image
              source={{ uri: viewDay.poses[viewing.pose] }}
              style={styles.big}
              contentFit="contain"
              accessibilityLabel={`${viewing.pose} photo`}
            />
            <Button
              variant="danger"
              label="Delete this photo"
              onPress={() => {
                deletePose(store.uid, viewDay.id, viewing.pose);
                setSheet(null);
              }}
              fullWidth
            />
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmSheet
        visible={delDay !== null}
        title="Delete this day?"
        body="Its photos go with it, for good."
        confirmLabel="Delete"
        cancelLabel="Keep"
        destructive
        onCancel={() => setDelDay(null)}
        onConfirm={() => {
          if (delDay) deletePhotoDay(store.uid, delDay);
          setDelDay(null);
        }}
        testID="timeline-delete-sheet"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  stack: { gap: 12 },
  empty: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 19,
    color: Colors.textSecondary,
  },
  win: { gap: 8 },
  gap: {
    alignSelf: 'center',
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.textMuted,
  },
  poses: { flexDirection: 'row', gap: 8 },
  pose: { flex: 1 },
  ba: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  baTile: { width: 90 },
  baGap: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: Colors.textSecondary },
  due: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  dueNow: { color: Colors.trainingDark },
  sticky: { position: 'absolute', left: 16, right: 16, bottom: 16 },
  big: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: 10,
    backgroundColor: Colors.trainingLight,
  },
});
