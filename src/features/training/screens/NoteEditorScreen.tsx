import React, { useState } from 'react';
import { SWITCH_WEB_THUMB } from '../components/ProfileKit';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/common/BottomSheet';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { PressableScale } from '@/components/motion';
import { HeaderIconButton, SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { toDateString } from '@/utils/dateUtils';
import { ExercisePick, useExerciseName } from '../components/ExercisePick';
import { PfButton, PfGroup, PfInput, PfLabel, PfPills, PfRow } from '../components/ProfileKit';
import { useLocalStore } from '../hooks/useLocalStore';
import { NOTE_KINDS, NOTE_MAX, isValidLinkUrl, shortDate } from '../services/journal';
import { addDays } from '../services/recoveryMath';
import {
  NoteKind,
  NoteLink,
  TrainingNote,
  journalStore,
  newLocalId,
} from '../services/trainingLocal';
import type { NoteEditorParams } from './NotesScreen';

export interface NoteEditorScreenProps extends NoteEditorParams {
  onBack: () => void;
  backLabel?: string;
}

/** Write or edit one journal note: type, text, day, exercise, folder, pin, links. */
export const NoteEditorScreen: React.FC<NoteEditorScreenProps> = ({
  noteId,
  date,
  folderId,
  exerciseId,
  onBack,
  backLabel = 'Back',
}) => {
  const { data, update } = useLocalStore(journalStore);
  const exName = useExerciseName();
  const existing = noteId ? data.notes.find(n => n.id === noteId) : undefined;
  const today = toDateString();

  const [kind, setKind] = useState<NoteKind>(existing?.kind ?? 'note');
  const [text, setText] = useState(existing?.text ?? '');
  const [day, setDay] = useState(existing?.date ?? date ?? today);
  const [exId, setExId] = useState<string | null>(existing?.exerciseId ?? exerciseId ?? null);
  const [folder, setFolder] = useState<string | null>(existing?.folderId ?? folderId ?? null);
  const [pin, setPin] = useState(existing?.pin ?? false);
  const [links, setLinks] = useState<NoteLink[]>(existing?.links ?? []);
  const [pickEx, setPickEx] = useState(false);
  const [linkSheet, setLinkSheet] = useState<{ name: string; url: string; err: boolean } | null>(
    null
  );
  const [confirmDel, setConfirmDel] = useState(false);

  const ok = text.trim().length > 0;

  const save = () => {
    if (!ok) return;
    const note: TrainingNote = {
      id: existing?.id ?? newLocalId('n'),
      kind,
      text: text.trim(),
      date: day,
      exerciseId: exId,
      folderId: folder,
      pin: Boolean(exId) && pin,
      links,
      ts: existing?.ts ?? Date.now(),
    };
    update(cur => ({
      ...cur,
      notes: existing ? cur.notes.map(n => (n.id === note.id ? note : n)) : [...cur.notes, note],
    }));
    onBack();
  };

  const addLink = () => {
    if (!linkSheet) return;
    if (!isValidLinkUrl(linkSheet.url)) {
      setLinkSheet({ ...linkSheet, err: true });
      return;
    }
    const url = linkSheet.url.trim();
    setLinks(l => [...l, { name: linkSheet.name.trim() || url, url }]);
    setLinkSheet(null);
  };

  return (
    <View style={styles.container} testID="note-editor-screen">
      <SubScreenHeader
        title={existing ? 'Edit note' : 'New note'}
        backLabel={backLabel}
        onBack={onBack}
        right={
          existing ? (
            <HeaderIconButton
              icon="trash-outline"
              label="Delete note"
              onPress={() => setConfirmDel(true)}
            />
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <PfLabel>TYPE</PfLabel>
        <View style={styles.kinds}>
          {(['note', 'plan', 'win', 'niggle'] as NoteKind[]).map(k => {
            const x = NOTE_KINDS[k];
            const on = kind === k;
            return (
              <PressableScale
                key={k}
                onPress={() => setKind(k)}
                style={[
                  styles.kind,
                  {
                    backgroundColor: on ? x.tint : Colors.card,
                    borderColor: on ? x.color : Colors.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={x.label}
                accessibilityState={{ selected: on }}
                testID={`kind-${k}`}
              >
                <Ionicons name={x.icon} size={18} color={x.color} />
                <Text style={[styles.kindText, { color: on ? x.color : Colors.textSecondary }]}>
                  {x.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>

        <PfLabel right={<Text style={styles.count}>{`${text.length}/${NOTE_MAX}`}</Text>}>
          NOTE
        </PfLabel>
        <PfInput
          label="Note text"
          placeholder="Cues, setup, how it felt..."
          value={text}
          onChangeText={setText}
          maxLength={NOTE_MAX}
          multiline
          testID="note-text"
        />

        <View style={styles.gap} />
        <PfGroup>
          <View style={styles.dateRow}>
            <Text style={styles.label}>Day</Text>
            <View style={styles.dateCtl}>
              <PressableScale
                onPress={() => setDay(d => addDays(d, -1))}
                style={styles.dateBtn}
                accessibilityRole="button"
                accessibilityLabel="Previous day"
              >
                <Ionicons name="chevron-back" size={18} color={Colors.textPrimary} />
              </PressableScale>
              <Text style={styles.dateText} testID="note-date">
                {day === today ? 'Today' : shortDate(day)}
              </Text>
              <PressableScale
                onPress={() => setDay(d => addDays(d, 1))}
                style={styles.dateBtn}
                accessibilityRole="button"
                accessibilityLabel="Next day"
              >
                <Ionicons name="chevron-forward" size={18} color={Colors.textPrimary} />
              </PressableScale>
            </View>
          </View>
          <PfRow
            label="Exercise"
            value={exId ? exName(exId) : 'No exercise'}
            chevron
            onPress={() => setPickEx(true)}
            testID="note-exercise"
          />
          {exId ? (
            <View style={styles.toggleRow}>
              <PfRow label="Show during workouts" hint="Appears in the session for this exercise" />
              <Switch
                accessibilityLabel="Show during workouts"
                value={pin}
                onValueChange={setPin}
                trackColor={{ false: Colors.borderSubtle, true: Colors.training }}
                thumbColor={Colors.onPrimary}
                {...SWITCH_WEB_THUMB}
              />
            </View>
          ) : null}
        </PfGroup>
        {exId ? (
          <PfButton
            label="Remove exercise"
            variant="ghost"
            onPress={() => {
              setExId(null);
              setPin(false);
            }}
            style={styles.mt}
          />
        ) : null}

        {data.folders.length ? (
          <>
            <PfLabel>FOLDER</PfLabel>
            <PfPills
              options={[
                { value: '', label: 'No folder' },
                ...data.folders.map(f => ({ value: f.id, label: f.name })),
              ]}
              value={folder ?? ''}
              onChange={v => setFolder(v || null)}
            />
          </>
        ) : null}

        <PfLabel>LINKS</PfLabel>
        {links.length ? (
          <PfGroup>
            {links.map((l, i) => (
              <PfRow
                key={l.url + i}
                label={l.name}
                hint={l.url}
                right={
                  <PressableScale
                    onPress={() => setLinks(x => x.filter((_, j) => j !== i))}
                    style={styles.dateBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove link ${l.name}`}
                  >
                    <Ionicons name="close" size={18} color={Colors.textSecondary} />
                  </PressableScale>
                }
              />
            ))}
          </PfGroup>
        ) : null}
        <PfButton
          label="Add link"
          icon="add"
          variant="ghost"
          onPress={() => setLinkSheet({ name: '', url: '', err: false })}
          style={styles.mt}
          testID="add-link"
        />

        <PfButton
          label="Save"
          onPress={save}
          disabled={!ok}
          style={styles.save}
          testID="note-save"
        />
      </ScrollView>

      <ExercisePick
        visible={pickEx}
        onClose={() => setPickEx(false)}
        onPick={ex => {
          setExId(ex.id);
          setPickEx(false);
        }}
      />

      <BottomSheet visible={Boolean(linkSheet)} onClose={() => setLinkSheet(null)} title="Add link">
        {linkSheet ? (
          <View style={styles.sheet}>
            <PfInput
              label="Link name"
              placeholder="Name"
              maxLength={40}
              value={linkSheet.name}
              onChangeText={t => setLinkSheet({ ...linkSheet, name: t })}
            />
            <PfInput
              label="Link address"
              placeholder="https://"
              keyboardType="url"
              autoCapitalize="none"
              value={linkSheet.url}
              onChangeText={t => setLinkSheet({ ...linkSheet, url: t, err: false })}
              testID="link-url"
            />
            {linkSheet.err ? (
              <Text style={styles.err}>That is not a web address (start with https://).</Text>
            ) : null}
            <PfButton label="Add link" onPress={addLink} testID="link-add" />
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationModal
        visible={confirmDel}
        title="Delete note"
        message="The note goes for good."
        confirmText="Delete"
        confirmStyle="destructive"
        iconName="trash-outline"
        onCancel={() => setConfirmDel(false)}
        onConfirm={() => {
          setConfirmDel(false);
          if (existing)
            update(cur => ({ ...cur, notes: cur.notes.filter(n => n.id !== existing.id) }));
          onBack();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },
  kinds: { flexDirection: 'row', gap: 8 },
  kind: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: ControlRadii.chip,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  kindText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13 },
  count: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textMuted },
  gap: { height: 14 },
  mt: { marginTop: 10 },
  save: { marginTop: 22 },
  dateRow: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  label: { fontFamily: Fonts.urbanist.semiBold, fontSize: 15, color: Colors.textPrimary },
  dateCtl: { flexDirection: 'row', alignItems: 'center' },
  dateBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dateText: {
    minWidth: 70,
    textAlign: 'center',
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    color: Colors.textPrimary,
  },
  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 14 },
  sheet: { gap: 12, paddingBottom: 16 },
  err: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.error },
});
