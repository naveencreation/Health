import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '@/components/common/BottomSheet';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { PressableScale } from '@/components/motion';
import { SubScreenHeader } from '@/components/profile/ProfileUI';
import {
  deleteProgressImage,
  pickProgressPhoto,
  saveProgressImage,
} from '@/services/storage/progressMedia';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { Fonts } from '@/theme/typography';
import { BarcodeView } from '../components/BarcodeView';
import {
  PfButton,
  PfEmpty,
  PfGroup,
  PfInput,
  PfLabel,
  PfPills,
  PfRow,
} from '../components/ProfileKit';
import { useLocalStore } from '../hooks/useLocalStore';
import { FOLDER_COLORS } from '../services/journal';
import { isValidPassCode, normalizeEan13 } from '../services/passCodes';
import { GymPass, PassType, gymPassStore, newLocalId } from '../services/trainingLocal';

export interface GymPassScreenProps {
  onBack: () => void;
  backLabel?: string;
}

const TYPES: { value: PassType; label: string }[] = [
  { value: 'EAN-13', label: 'EAN-13' },
  { value: 'Code 39', label: 'Code 39' },
  { value: 'Photo', label: 'Photo of the code' },
];

/** The gym card kept on the phone: typed barcodes drawn for real, or a photo of a QR code. */
export const GymPassScreen: React.FC<GymPassScreenProps> = ({ onBack, backLabel = 'Back' }) => {
  const { uid, data, update } = useLocalStore(gymPassStore);
  const { width } = useWindowDimensions();
  const [showId, setShowId] = useState<string | null>(null);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [draft, setDraft] = useState<GymPass | null>(null);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const passes = data.passes;
  const showing = passes.find(p => p.id === showId);
  const menuPass = passes.find(p => p.id === menuId);
  const valid = draft
    ? isValidPassCode(draft.type, draft.code) && (draft.type !== 'Photo' || Boolean(draft.photoUri))
    : false;

  const blank = (type: PassType): GymPass => ({
    id: '',
    gym: 'My gym',
    code: '',
    type,
    color: FOLDER_COLORS[passes.length % FOLDER_COLORS.length],
    member: '',
  });

  const pickPhoto = async (source: 'camera' | 'library') => {
    setAddOpen(false);
    const r = await pickProgressPhoto(source);
    if (r.status === 'denied')
      return setPhotoErr(
        'Camera access is off. Allow it in system settings, or pick from your gallery.'
      );
    if (r.status !== 'ok') return;
    try {
      const id = newLocalId('gp');
      const uri = await saveProgressImage(uid, r.uri, id);
      setPhotoErr(null);
      setDraft({ ...blank('Photo'), photoUri: uri });
    } catch {
      setPhotoErr('Could not save that photo.');
    }
  };

  const savePass = () => {
    if (!draft || !valid) return;
    const code =
      draft.type === 'EAN-13'
        ? normalizeEan13(draft.code.trim())
        : draft.type === 'Code 39'
          ? draft.code.trim().toUpperCase()
          : '';
    const pass: GymPass = {
      ...draft,
      id: draft.id || newLocalId('gp'),
      gym: draft.gym.trim() || 'My gym',
      code,
    };
    update(cur => ({
      passes: draft.id ? cur.passes.map(p => (p.id === pass.id ? pass : p)) : [pass, ...cur.passes],
    }));
    setDraft(null);
  };

  const move = (id: string, d: number) =>
    update(cur => {
      const i = cur.passes.findIndex(p => p.id === id);
      const j = i + d;
      if (i < 0 || j < 0 || j >= cur.passes.length) return cur;
      const next = [...cur.passes];
      [next[i], next[j]] = [next[j], next[i]];
      return { passes: next };
    });

  const remove = (id: string) => {
    const p = passes.find(x => x.id === id);
    void deleteProgressImage(p?.photoUri);
    update(cur => ({ passes: cur.passes.filter(x => x.id !== id) }));
  };

  const bigWidth = Math.min(width, 480) - 32 - 28;

  return (
    <View style={styles.container} testID="gym-pass-screen">
      <SubScreenHeader
        title="Gym pass"
        backLabel={backLabel}
        onBack={onBack}
        right={
          <PressableScale
            onPress={() => setAddOpen(true)}
            style={styles.addBtn}
            accessibilityRole="button"
            accessibilityLabel="Add pass"
            testID="add-pass"
          >
            <Ionicons name="add" size={16} color={Colors.onPrimary} />
            <Text style={styles.addText}>Add pass</Text>
          </PressableScale>
        }
      />
      <ScrollView contentContainerStyle={styles.content}>
        {passes.length === 0 ? (
          <PfEmpty
            icon="qr-code-outline"
            title="Add pass"
            body="Keep your gym's code here and get in without the card."
            action={{ label: 'Add pass', onPress: () => setAddOpen(true) }}
          />
        ) : (
          passes.map(p => (
            <View key={p.id} style={[styles.pass, { borderTopColor: p.color }]}>
              <PressableScale
                onPress={() => setShowId(p.id)}
                style={styles.passTap}
                accessibilityRole="button"
                accessibilityLabel={`Show ${p.gym} pass`}
                testID={`pass-${p.id}`}
              >
                <View style={styles.passHead}>
                  <Text style={styles.gym}>{p.gym}</Text>
                  <Text style={styles.type}>{p.type === 'Photo' ? 'Photo' : p.type}</Text>
                </View>
                {p.type === 'Photo' && p.photoUri ? (
                  <Image
                    source={{ uri: p.photoUri }}
                    style={styles.photo}
                    contentFit="contain"
                    accessibilityLabel={`${p.gym} code photo`}
                  />
                ) : (
                  <BarcodeView
                    type={p.type}
                    code={p.code}
                    width={Math.min(bigWidth, 300)}
                    height={56}
                  />
                )}
                <Text style={styles.member}>
                  {p.type !== 'Photo' ? p.code : 'Tap to show at the door'}
                </Text>
              </PressableScale>
              <PressableScale
                onPress={() => setMenuId(p.id)}
                style={styles.more}
                accessibilityRole="button"
                accessibilityLabel={`More for ${p.gym}`}
              >
                <Ionicons name="ellipsis-horizontal" size={18} color={Colors.textSecondary} />
              </PressableScale>
            </View>
          ))
        )}
        <View style={styles.note}>
          <Ionicons name="lock-closed-outline" size={14} color={Colors.textSecondary} />
          <Text style={styles.noteText}>Stays on your phone only. Nothing is uploaded.</Text>
        </View>
        {photoErr ? <Text style={styles.err}>{photoErr}</Text> : null}
      </ScrollView>

      <BottomSheet visible={addOpen} onClose={() => setAddOpen(false)} title="Add pass">
        <View style={styles.sheet}>
          <PfGroup>
            <PfRow
              icon="keypad-outline"
              label="Type the number"
              hint="EAN-13 or Code 39, drawn as a real barcode"
              chevron
              onPress={() => {
                setAddOpen(false);
                setDraft(blank('EAN-13'));
              }}
              testID="add-typed"
            />
            <PfRow
              icon="camera-outline"
              label="Take a photo of the code"
              hint="Best for a QR code"
              chevron
              onPress={() => void pickPhoto('camera')}
            />
            <PfRow
              icon="images-outline"
              label="From a photo or screenshot"
              hint="For example, a screenshot from your gym's app"
              chevron
              onPress={() => void pickPhoto('library')}
            />
          </PfGroup>
        </View>
      </BottomSheet>

      <BottomSheet
        visible={Boolean(draft)}
        onClose={() => {
          if (draft?.photoUri && !draft.id) void deleteProgressImage(draft.photoUri);
          setDraft(null);
        }}
        title={draft?.id ? 'Edit pass' : 'Add pass'}
      >
        {draft ? (
          <View style={styles.sheet}>
            <PfLabel>GYM NAME</PfLabel>
            <PfInput
              label="Gym name"
              value={draft.gym}
              maxLength={40}
              onChangeText={t => setDraft({ ...draft, gym: t })}
              testID="pass-gym"
            />
            {draft.type !== 'Photo' ? (
              <>
                <PfLabel>CODE</PfLabel>
                <PfInput
                  label="Code"
                  value={draft.code}
                  keyboardType={draft.type === 'EAN-13' ? 'numeric' : 'default'}
                  autoCapitalize="characters"
                  onChangeText={t => setDraft({ ...draft, code: t })}
                  testID="pass-code"
                />
                {!valid && draft.code ? (
                  <Text style={styles.err}>That number does not fit this code type</Text>
                ) : null}
                <PfLabel>CODE TYPE</PfLabel>
                <PfPills
                  options={TYPES.filter(t => t.value !== 'Photo')}
                  value={draft.type}
                  onChange={v => setDraft({ ...draft, type: v as PassType })}
                />
              </>
            ) : draft.photoUri ? (
              <Image source={{ uri: draft.photoUri }} style={styles.photo} contentFit="contain" />
            ) : null}
            <PfLabel>COLOUR</PfLabel>
            <View style={styles.colors}>
              {FOLDER_COLORS.map(c => (
                <PressableScale
                  key={c}
                  onPress={() => setDraft({ ...draft, color: c })}
                  style={[styles.dot, { backgroundColor: c }, draft.color === c && styles.dotOn]}
                  accessibilityRole="button"
                  accessibilityLabel="Pass colour"
                  accessibilityState={{ selected: draft.color === c }}
                />
              ))}
            </View>
            <PfButton
              label="Save"
              onPress={savePass}
              disabled={!valid}
              style={styles.mt}
              testID="pass-save"
            />
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={Boolean(menuPass)}
        onClose={() => setMenuId(null)}
        title={menuPass?.gym ?? ''}
      >
        {menuPass ? (
          <View style={styles.sheet}>
            <PfGroup>
              <PfRow
                icon="eye-outline"
                label="Show at the door"
                onPress={() => {
                  setShowId(menuPass.id);
                  setMenuId(null);
                }}
              />
              <PfRow
                icon="create-outline"
                label="Edit pass"
                onPress={() => {
                  setDraft(menuPass);
                  setMenuId(null);
                }}
              />
              {passes[0]?.id !== menuPass.id ? (
                <PfRow
                  icon="arrow-up"
                  label="Move up"
                  onPress={() => {
                    move(menuPass.id, -1);
                    setMenuId(null);
                  }}
                />
              ) : null}
              {passes[passes.length - 1]?.id !== menuPass.id ? (
                <PfRow
                  icon="arrow-down"
                  label="Move down"
                  onPress={() => {
                    move(menuPass.id, 1);
                    setMenuId(null);
                  }}
                />
              ) : null}
              <PfRow
                icon="trash-outline"
                label="Delete"
                danger
                onPress={() => {
                  setConfirmId(menuPass.id);
                  setMenuId(null);
                }}
                testID="pass-delete"
              />
            </PfGroup>
          </View>
        ) : null}
      </BottomSheet>

      <ConfirmationModal
        visible={Boolean(confirmId)}
        title="Delete this pass?"
        message="It was only on this phone, so it cannot be restored."
        confirmText="Delete"
        confirmStyle="destructive"
        iconName="trash-outline"
        onCancel={() => setConfirmId(null)}
        onConfirm={() => {
          if (confirmId) remove(confirmId);
          setConfirmId(null);
        }}
      />

      <Modal
        visible={Boolean(showing)}
        animationType="fade"
        onRequestClose={() => setShowId(null)}
        statusBarTranslucent
      >
        {showing ? (
          <PressableScale
            onPress={() => setShowId(null)}
            style={styles.full}
            accessibilityRole="button"
            accessibilityLabel="Close"
            testID="pass-full"
          >
            <Text style={styles.fullGym}>{showing.gym}</Text>
            {showing.type === 'Photo' && showing.photoUri ? (
              <Image
                source={{ uri: showing.photoUri }}
                style={styles.fullPhoto}
                contentFit="contain"
              />
            ) : (
              <BarcodeView
                type={showing.type}
                code={showing.code}
                width={Math.min(width - 32, 440)}
                height={120}
              />
            )}
            {showing.type !== 'Photo' ? <Text style={styles.fullCode}>{showing.code}</Text> : null}
            <Text style={styles.fullHint}>Tap anywhere to close</Text>
          </PressableScale>
        ) : null}
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40, gap: 12 },
  addBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    borderRadius: ControlRadii.pill,
    backgroundColor: Colors.training,
  },
  addText: { fontFamily: Fonts.urbanist.bold, fontSize: 14, color: Colors.onPrimary },
  pass: {
    backgroundColor: Colors.card,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopWidth: 4,
  },
  passTap: { padding: 14, gap: 10, alignItems: 'flex-start' },
  passHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    alignItems: 'baseline',
    paddingRight: 44,
  },
  gym: { fontFamily: Fonts.urbanist.bold, fontSize: 18, color: Colors.textPrimary },
  type: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: Colors.textSecondary },
  member: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.textSecondary },
  photo: { width: '100%', height: 140, borderRadius: 6 },
  more: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    justifyContent: 'center',
    paddingTop: 6,
  },
  noteText: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textSecondary },
  err: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Colors.error },
  sheet: { gap: 10, paddingBottom: 16 },
  colors: { flexDirection: 'row', gap: 12 },
  dot: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: 'transparent' },
  dotOn: { borderColor: Colors.textPrimary },
  mt: { marginTop: 8 },
  full: {
    flex: 1,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    padding: 16,
  },
  fullGym: { fontFamily: Fonts.urbanist.extraBold, fontSize: 26, color: Colors.textPrimary },
  fullPhoto: { width: '100%', height: '60%' },
  fullCode: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 20,
    letterSpacing: 2,
    color: Colors.textPrimary,
  },
  fullHint: { fontFamily: Fonts.urbanist.regular, fontSize: 12, color: Colors.textMuted },
});
