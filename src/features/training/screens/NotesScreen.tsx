import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/common/BottomSheet';
import { Chip } from '@/components/common/Chip';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { PressableScale, StaggerIn } from '@/components/motion';
import { HeaderIconButton, SubScreenHeader } from '@/components/profile/ProfileUI';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { toDateString } from '@/utils/dateUtils';
import { useExerciseName } from '../components/ExercisePick';
import { MonthGrid, shiftMonth } from '../components/MonthGrid';
import { PfButton, PfEmpty, PfInput } from '../components/ProfileKit';
import { useLocalStore } from '../hooks/useLocalStore';
import {
  FOLDER_COLORS,
  NOTE_KINDS,
  dayHeading,
  filterByKind,
  groupByDay,
  noteBody,
  noteTitle,
  scopeNotes,
  shortDate,
} from '../services/journal';
import {
  NoteFolder,
  NoteKind,
  TrainingNote,
  journalStore,
  newLocalId,
} from '../services/trainingLocal';

export interface NoteEditorParams {
  noteId?: string;
  date?: string;
  folderId?: string;
  exerciseId?: string;
}
export interface NotesScreenProps {
  onBack: () => void;
  backLabel?: string;
  /** Scope to one exercise or folder */
  exerciseId?: string;
  folderId?: string;
  onOpenEditor: (params: NoteEditorParams) => void;
  onOpenFolder?: (folderId: string) => void;
}

type FilterKind = NoteKind | 'all';

/** The journal: folders, filter chips, day-grouped note cards, a month calendar and a viewer sheet. */
export const NotesScreen: React.FC<NotesScreenProps> = ({
  onBack,
  backLabel = 'Back',
  exerciseId,
  folderId,
  onOpenEditor,
  onOpenFolder,
}) => {
  const { data, update } = useLocalStore(journalStore);
  const exName = useExerciseName();
  const today = toDateString();
  const [mode, setMode] = useState<'all' | 'cal'>('all');
  const [filter, setFilter] = useState<FilterKind>('all');
  const [month, setMonth] = useState(today.slice(0, 7));
  const [sel, setSel] = useState<string | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [folderSheet, setFolderSheet] = useState<{
    id: string | null;
    name: string;
    color: string;
  } | null>(null);
  const [folderMenu, setFolderMenu] = useState(false);
  const [confirmFolder, setConfirmFolder] = useState(false);

  const folder = folderId ? data.folders.find(f => f.id === folderId) : undefined;
  const all = useMemo(
    () => scopeNotes(data.notes, { exerciseId, folderId }),
    [data.notes, exerciseId, folderId]
  );
  const list = filterByKind(all, filter);
  const viewing = viewId ? data.notes.find(n => n.id === viewId) : undefined;
  const title = exerciseId ? exName(exerciseId) : folder ? folder.name : 'Journal';

  const marks = useMemo(() => {
    const m: Record<string, string[]> = {};
    for (const n of all) (m[n.date] = m[n.date] ?? []).push(NOTE_KINDS[n.kind].color);
    return m;
  }, [all]);

  const saveFolder = () => {
    if (!folderSheet || !folderSheet.name.trim()) return;
    const f: NoteFolder = {
      id: folderSheet.id ?? newLocalId('fo'),
      name: folderSheet.name.trim().slice(0, 30),
      color: folderSheet.color,
    };
    update(cur => ({
      ...cur,
      folders: folderSheet.id ? cur.folders.map(x => (x.id === f.id ? f : x)) : [...cur.folders, f],
    }));
    setFolderSheet(null);
  };

  const noteCard = (n: TrainingNote) => {
    const k = NOTE_KINDS[n.kind];
    const body = noteBody(n);
    return (
      <PressableScale
        key={n.id}
        onPress={() => setViewId(n.id)}
        size="large"
        style={styles.noteCard}
        accessibilityRole="button"
        accessibilityLabel={`${k.label}: ${noteTitle(n)}`}
        testID={`note-${n.id}`}
      >
        <View style={[styles.kindBar, { backgroundColor: k.color }]} />
        <View style={styles.noteBody}>
          <View style={styles.noteHead}>
            <View style={[styles.kind, { backgroundColor: k.tint }]}>
              <Ionicons name={k.icon} size={12} color={k.color} />
              <Text style={[styles.kindText, { color: k.color }]}>{k.label.toUpperCase()}</Text>
            </View>
            {n.exerciseId ? (
              <Text style={styles.exName} numberOfLines={1}>
                {exName(n.exerciseId)}
              </Text>
            ) : null}
            {n.pin ? <Ionicons name="pin" size={13} color={Colors.textSecondary} /> : null}
          </View>
          <Text style={styles.noteTitle} numberOfLines={2}>
            {noteTitle(n)}
          </Text>
          {body ? (
            <Text style={styles.noteText} numberOfLines={2}>
              {body}
            </Text>
          ) : null}
          {n.links.length ? (
            <View style={styles.linkRow}>
              {n.links.slice(0, 2).map(l => (
                <View key={l.url} style={styles.linkChip}>
                  <Ionicons name="link-outline" size={11} color={Colors.textSecondary} />
                  <Text style={styles.linkText} numberOfLines={1}>
                    {l.name}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
          <Text style={styles.noteDate}>{shortDate(n.date)}</Text>
        </View>
      </PressableScale>
    );
  };

  const newNote = (date?: string) => onOpenEditor({ date, folderId, exerciseId });

  return (
    <View style={styles.container} testID="notes-screen">
      <SubScreenHeader
        title={title}
        subtitle={
          mode === 'cal' ? undefined : `${all.length} ${all.length === 1 ? 'note' : 'notes'}`
        }
        backLabel={backLabel}
        onBack={onBack}
        right={
          <View style={styles.actions}>
            <HeaderIconButton
              icon="add"
              label="Add note"
              onPress={() => newNote(mode === 'cal' ? (sel ?? undefined) : undefined)}
            />
            {folder ? (
              <HeaderIconButton
                icon="ellipsis-horizontal"
                label="Folder options"
                onPress={() => setFolderMenu(true)}
              />
            ) : (
              <HeaderIconButton
                icon="calendar-outline"
                label={mode === 'cal' ? 'All notes' : 'Calendar'}
                onPress={() => {
                  setMode(m => (m === 'cal' ? 'all' : 'cal'));
                  setSel(s => s ?? today);
                }}
              />
            )}
          </View>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {!folder && !exerciseId ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.folders}
          >
            {data.folders.map(f => {
              const ns = data.notes.filter(n => n.folderId === f.id);
              return (
                <PressableScale
                  key={f.id}
                  onPress={() => onOpenFolder?.(f.id)}
                  style={[styles.folder, { borderTopColor: f.color }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Folder ${f.name}, ${ns.length} notes`}
                >
                  <Text style={styles.folderName} numberOfLines={1}>
                    {f.name}
                  </Text>
                  <Text
                    style={styles.folderMeta}
                  >{`${ns.length} ${ns.length === 1 ? 'note' : 'notes'}`}</Text>
                </PressableScale>
              );
            })}
            <PressableScale
              onPress={() =>
                setFolderSheet({
                  id: null,
                  name: '',
                  color: FOLDER_COLORS[data.folders.length % FOLDER_COLORS.length],
                })
              }
              style={[styles.folder, styles.folderNew]}
              accessibilityRole="button"
              accessibilityLabel="New folder"
              testID="new-folder"
            >
              <Ionicons name="add" size={20} color={Colors.trainingDark} />
              <Text style={styles.folderName}>New folder</Text>
            </PressableScale>
          </ScrollView>
        ) : null}

        {mode === 'cal' && !folder ? (
          <View style={styles.block}>
            <MonthGrid
              month={month}
              marks={marks}
              selected={sel}
              today={today}
              onSelect={setSel}
              onMonth={d => setMonth(m => shiftMonth(m, d))}
            />
            {sel ? (
              <>
                <Text style={styles.dayHead}>{dayHeading(sel, today)}</Text>
                {all.filter(n => n.date === sel).map(noteCard)}
                {!all.some(n => n.date === sel) ? (
                  <Text style={styles.none}>Nothing written on this day</Text>
                ) : null}
                <PfButton label="Note on this day" variant="ghost" onPress={() => newNote(sel)} />
              </>
            ) : null}
          </View>
        ) : !all.length ? (
          <PfEmpty
            icon="journal-outline"
            title={exerciseId ? 'No notes on this exercise yet.' : 'Nothing written down yet'}
            body="Cues, plans for next time, how a session felt."
            action={{ label: 'Write a note', onPress: () => newNote() }}
          />
        ) : (
          <View style={styles.block}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              {(['all', 'note', 'win', 'niggle', 'plan'] as FilterKind[]).map(f => {
                const n = f === 'all' ? all.length : all.filter(x => x.kind === f).length;
                return (
                  <Chip
                    key={f}
                    label={f === 'all' ? 'All' : `${NOTE_KINDS[f].label} ${n}`}
                    selected={filter === f}
                    tone="training"
                    hitTarget
                    onPress={() => setFilter(f)}
                    testID={`filter-${f}`}
                  />
                );
              })}
            </ScrollView>
            <StaggerIn style={styles.block}>
              {groupByDay(list).map(g => (
                <View key={g.date} style={styles.block}>
                  <View style={styles.dayRow}>
                    <Text style={styles.dayHead}>{dayHeading(g.date, today)}</Text>
                    <Text style={styles.daySub}>{shortDate(g.date)}</Text>
                  </View>
                  {g.notes.map(noteCard)}
                </View>
              ))}
            </StaggerIn>
            {!list.length ? <Text style={styles.none}>No notes of this kind.</Text> : null}
          </View>
        )}
      </ScrollView>

      <BottomSheet
        visible={Boolean(viewing)}
        onClose={() => setViewId(null)}
        title={viewing ? noteTitle(viewing) : ''}
      >
        {viewing ? (
          <View style={styles.viewer}>
            <Text style={styles.viewMeta}>
              {`${NOTE_KINDS[viewing.kind].label} · ${shortDate(viewing.date)}${
                viewing.exerciseId ? ` · ${exName(viewing.exerciseId)}` : ''
              }${data.folders.find(f => f.id === viewing.folderId) ? ` · ${data.folders.find(f => f.id === viewing.folderId)!.name}` : ''}`}
            </Text>
            <Text style={styles.viewText}>{noteBody(viewing) || '(No more text)'}</Text>
            {viewing.links.map(l => (
              <View key={l.url} style={styles.linkLine}>
                <Ionicons name="link-outline" size={18} color={Colors.textSecondary} />
                <View style={styles.flex1}>
                  <Text style={styles.strong}>{l.name}</Text>
                  <Text style={styles.noteText}>{l.url}</Text>
                </View>
              </View>
            ))}
            {viewing.pin ? (
              <Text style={styles.noteText}>Shown during workouts for this exercise.</Text>
            ) : null}
            <PfButton
              label="Edit"
              icon="create-outline"
              onPress={() => {
                const id = viewing.id;
                setViewId(null);
                onOpenEditor({ noteId: id });
              }}
              testID="note-edit"
            />
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={Boolean(folderSheet)}
        onClose={() => setFolderSheet(null)}
        title={folderSheet?.id ? 'Edit folder' : 'New folder'}
      >
        {folderSheet ? (
          <View style={styles.viewer}>
            <PfInput
              label="Folder name"
              placeholder="Folder name"
              value={folderSheet.name}
              maxLength={30}
              onChangeText={t => setFolderSheet({ ...folderSheet, name: t })}
              testID="folder-name"
            />
            <View style={styles.colors}>
              {FOLDER_COLORS.map(c => (
                <PressableScale
                  key={c}
                  onPress={() => setFolderSheet({ ...folderSheet, color: c })}
                  style={[
                    styles.colorDot,
                    { backgroundColor: c },
                    folderSheet.color === c && styles.colorOn,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Folder colour"
                  accessibilityState={{ selected: folderSheet.color === c }}
                />
              ))}
            </View>
            <PfButton
              label="Save"
              onPress={saveFolder}
              disabled={!folderSheet.name.trim()}
              testID="folder-save"
            />
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet visible={folderMenu} onClose={() => setFolderMenu(false)} title="Folder">
        <View style={styles.viewer}>
          <PfButton
            label="Edit folder"
            icon="create-outline"
            variant="ghost"
            onPress={() => {
              setFolderMenu(false);
              if (folder) setFolderSheet({ id: folder.id, name: folder.name, color: folder.color });
            }}
          />
          <PfButton
            label="Delete"
            icon="trash-outline"
            variant="danger"
            onPress={() => {
              setFolderMenu(false);
              setConfirmFolder(true);
            }}
          />
        </View>
      </BottomSheet>

      <ConfirmationModal
        visible={confirmFolder}
        title="Delete the folder?"
        message="Notes are kept: they just leave the folder."
        confirmText="Delete"
        confirmStyle="destructive"
        iconName="trash-outline"
        onCancel={() => setConfirmFolder(false)}
        onConfirm={() => {
          setConfirmFolder(false);
          if (!folder) return;
          update(cur => ({
            folders: cur.folders.filter(f => f.id !== folder.id),
            notes: cur.notes.map(n => (n.folderId === folder.id ? { ...n, folderId: null } : n)),
          }));
          onBack();
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  actions: { flexDirection: 'row', gap: 8 },
  flex1: { flex: 1 },
  block: { gap: 10 },
  folders: { gap: 10, paddingRight: 8 },
  folder: {
    width: 150,
    minHeight: 72,
    padding: 12,
    justifyContent: 'center',
    gap: 2,
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopWidth: 4,
  },
  folderNew: {
    borderTopWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    borderColor: Colors.trainingBorder,
    backgroundColor: Colors.trainingLight,
  },
  folderName: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.textPrimary },
  folderMeta: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textSecondary },
  chips: { gap: 8, paddingBottom: 2 },
  dayRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  dayHead: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: Colors.textSecondary,
  },
  daySub: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textMuted },
  none: {
    textAlign: 'center',
    fontFamily: Fonts.urbanist.regular,
    fontSize: 14,
    color: Colors.textSecondary,
    padding: 12,
  },
  noteCard: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  kindBar: { width: 4 },
  noteBody: { flex: 1, padding: 12, gap: 4 },
  noteHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  kind: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: ControlRadii.pill,
  },
  kindText: { fontFamily: Fonts.urbanist.bold, fontSize: 10, letterSpacing: 0.6 },
  exName: {
    flex: 1,
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.textSecondary,
  },
  noteTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Colors.textPrimary },
  noteText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
  noteDate: { fontFamily: Fonts.urbanist.medium, fontSize: 12, color: Colors.textMuted },
  linkRow: { flexDirection: 'row', gap: 6 },
  linkChip: { flexDirection: 'row', alignItems: 'center', gap: 3, maxWidth: 140 },
  linkText: { fontFamily: Fonts.urbanist.medium, fontSize: 11, color: Colors.textSecondary },
  viewer: { gap: 12, paddingBottom: 16 },
  viewMeta: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: Colors.textSecondary },
  viewText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 16,
    lineHeight: 24,
    color: Colors.textPrimary,
  },
  linkLine: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  strong: { fontFamily: Fonts.urbanist.bold, fontSize: 15, color: Colors.textPrimary },
  colors: { flexDirection: 'row', gap: 12, justifyContent: 'center' },
  colorDot: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: 'transparent' },
  colorOn: { borderColor: Colors.textPrimary },
});
