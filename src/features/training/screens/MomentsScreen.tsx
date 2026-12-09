import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { PressableScale, StaggerIn } from '@/components/motion';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/EmptyState';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useProgressData } from '../hooks/useProgressData';
import { usePhotoCapture } from '../hooks/usePhotoCapture';
import { MONTH_NAMES_LONG, monthKeyOf } from '../services/monthlyRecap';
import { diffDays } from '../services/progressMath';
import { addMoment, deleteMoments, setMomentNote, MomentPhoto } from '../services/progressStore';
import { formatSessionDate } from '../services/trainingFormat';
import { ConfirmSheet } from '../components/sheets/ConfirmSheet';
import { Hint, kit } from '../components/progress/ProgressKit';
import { PhotoSourceSheet } from '../components/progress/PhotoSourceSheet';
import { PhotoTile } from '../components/progress/PhotoTile';

function bucketOf(date: string, today: string): string {
  const n = diffDays(today, date);
  if (n === 0) return 'Today';
  if (n > 0 && n < 7) return 'This week';
  const month = MONTH_NAMES_LONG[Number(date.slice(5, 7)) - 1];
  return date.slice(0, 4) === today.slice(0, 4) ? month : `${month} ${date.slice(0, 4)}`;
}

/** "Your photos": gym, whiteboard, plate setup. On this phone only. */
export const MomentsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { store, todayKey } = useProgressData();
  const { capture, busy } = usePhotoCapture(store.uid);
  const [grouped, setGrouped] = useState(false);
  const [selection, setSelection] = useState<Set<string> | null>(null);
  const [source, setSource] = useState(false);
  const [open, setOpen] = useState<MomentPhoto | null>(null);
  const [caption, setCaption] = useState('');
  const [confirm, setConfirm] = useState(false);

  const list = [...store.moments].sort((a, b) => b.date.localeCompare(a.date));
  const month = monthKeyOf(todayKey);

  const add = async (s: 'camera' | 'library') => {
    setSource(false);
    const uri = await capture(s);
    if (uri) addMoment(store.uid, todayKey, uri);
  };
  const toggle = (id: string) =>
    setSelection(cur => {
      const next = new Set(cur ?? []);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const tile = (m: MomentPhoto) => (
    <PhotoTile
      key={m.id}
      uri={m.uri}
      caption={formatSessionDate(m.date).split(' ').slice(1, 3).join(' ')}
      blurred={store.prefs.hidePhotos}
      selected={selection?.has(m.id)}
      onPress={() => {
        if (selection) toggle(m.id);
        else {
          setOpen(m);
          setCaption(m.note);
        }
      }}
      onLongPress={() => (selection ? toggle(m.id) : setSelection(new Set([m.id])))}
      accessibilityLabel={`Photo from ${formatSessionDate(m.date)}${m.note ? `, note: ${m.note}` : ''}`}
      style={styles.tile}
    />
  );

  const groups = new Map<string, MomentPhoto[]>();
  if (grouped)
    for (const m of list)
      groups.set(bucketOf(m.date, todayKey), [
        ...(groups.get(bucketOf(m.date, todayKey)) ?? []),
        m,
      ]);

  const right = selection ? (
    <View style={{ flexDirection: 'row' }}>
      <PressableScale
        onPress={() => selection.size && setConfirm(true)}
        accessibilityRole="button"
        accessibilityLabel="Delete selected photos"
        style={kit.iconBtn}
      >
        <Ionicons name="trash-outline" size={20} color={Colors.dangerDark} />
      </PressableScale>
      <PressableScale
        onPress={() => setSelection(null)}
        accessibilityRole="button"
        accessibilityLabel="Cancel selection"
        style={kit.iconBtn}
      >
        <Ionicons name="close" size={20} color={Colors.textPrimary} />
      </PressableScale>
    </View>
  ) : (
    <View style={{ flexDirection: 'row' }}>
      <PressableScale
        onPress={() => setGrouped(g => !g)}
        accessibilityRole="button"
        accessibilityLabel={grouped ? 'Show as grid' : 'Group by date'}
        style={kit.iconBtn}
      >
        <Ionicons
          name={grouped ? 'grid-outline' : 'list-outline'}
          size={20}
          color={Colors.textPrimary}
        />
      </PressableScale>
      <PressableScale
        onPress={() => setSource(true)}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="Take one"
        style={kit.iconBtn}
        testID="moments-add"
      >
        <Ionicons name="camera-outline" size={20} color={Colors.textPrimary} />
      </PressableScale>
    </View>
  );

  return (
    <View style={kit.screen} testID="moments-screen">
      <SubScreenHeader
        title="Your photos"
        subtitle={selection ? `${selection.size} selected` : 'On this phone only'}
        backLabel="Back to progress"
        onBack={onBack}
        right={right}
      />
      {!list.length ? (
        <EmptyState
          icon="camera-outline"
          title="Nothing here yet"
          body="Snap the gym, the whiteboard, a plate setup. Anything you want to remember. They stay on the phone."
          actions={[{ label: 'Take one', onPress: () => setSource(true), variant: 'training' }]}
        />
      ) : (
        <ScrollView contentContainerStyle={kit.content}>
          <StaggerIn style={{ gap: 12 }}>
            <View style={styles.stats}>
              {[
                [String(list.length), 'Your photos'],
                [String(list.filter(m => monthKeyOf(m.date) === month).length), 'This month'],
                [String(new Set(list.map(m => m.date)).size), 'Days with a photo'],
              ].map(([n, l]) => (
                <View key={l} style={styles.stat}>
                  <Text style={styles.statN}>{n}</Text>
                  <Text style={kit.rowSub}>{l}</Text>
                </View>
              ))}
            </View>
            {!grouped ? (
              <View style={styles.grid}>{list.map(tile)}</View>
            ) : (
              [...groups.entries()].map(([label, items]) => (
                <View key={label} style={{ gap: 8 }}>
                  <Text style={kit.sectionTitle}>{label}</Text>
                  <View style={styles.grid}>{items.map(tile)}</View>
                </View>
              ))
            )}
            <Hint>Long press a photo to select several.</Hint>
          </StaggerIn>
        </ScrollView>
      )}

      <PhotoSourceSheet
        visible={source}
        title="Add a photo"
        onClose={() => setSource(false)}
        onPick={s => void add(s)}
      />

      <BottomSheet
        visible={open !== null}
        onClose={() => setOpen(null)}
        title={open ? formatSessionDate(open.date) : ''}
        testID="moments-view-sheet"
      >
        {open ? (
          <View style={{ gap: 12 }}>
            <Image
              source={{ uri: open.uri }}
              style={styles.big}
              contentFit="contain"
              accessibilityLabel="Photo"
            />
            <TextInput
              style={styles.input}
              value={caption}
              onChangeText={setCaption}
              placeholder="Add a note: pump, lighting, time of day..."
              placeholderTextColor={Colors.textMuted}
              maxLength={140}
              accessibilityLabel="Caption"
            />
            <Button
              label="Save note"
              onPress={() => {
                setMomentNote(store.uid, open.id, caption);
                setOpen(null);
              }}
              fullWidth
            />
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmSheet
        visible={confirm}
        title={
          selection && selection.size === 1
            ? 'Delete this photo?'
            : `Delete ${selection?.size ?? 0} photos?`
        }
        body="It goes for good."
        confirmLabel="Delete"
        cancelLabel="Keep"
        destructive
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          if (selection) deleteMoments(store.uid, [...selection]);
          setSelection(null);
          setConfirm(false);
        }}
        testID="moments-delete-sheet"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { width: '31.5%' },
  stats: { flexDirection: 'row', gap: 8 },
  stat: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 10,
    alignItems: 'center',
  },
  statN: { fontFamily: Fonts.urbanist.bold, fontSize: 20, color: Colors.training },
  big: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: 10,
    backgroundColor: Colors.trainingLight,
  },
  input: {
    minHeight: 48,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceInset,
    paddingHorizontal: 12,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 14,
    color: Colors.textPrimary,
  },
});
