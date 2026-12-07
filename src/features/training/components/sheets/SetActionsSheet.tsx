import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BottomSheet } from '@/components/common/BottomSheet';
import { formatRestClock } from '../../services/trainingFormat';
import { SetKind } from '../../types/training.types';
import { SheetRow } from './SheetRow';

export interface SetActionsSheetProps {
  visible: boolean;
  setNumber: number;
  kind: SetKind;
  restOverrideSec?: number;
  onSelectKind: (kind: SetKind) => void;
  onDuplicate: () => void;
  onRest: () => void;
  onDelete: () => void;
  onClose: () => void;
}

const KINDS: {
  kind: SetKind;
  label: string;
  icon: 'barbell-outline' | 'flame-outline' | 'trending-down-outline' | 'alert-circle-outline';
}[] = [
  { kind: 'N', label: 'Working set', icon: 'barbell-outline' },
  { kind: 'W', label: 'Warm-up', icon: 'flame-outline' },
  { kind: 'D', label: 'Drop set', icon: 'trending-down-outline' },
  { kind: 'F', label: 'Failure', icon: 'alert-circle-outline' },
];

/** The ⋯ menu of one set row: set type, duplicate, rest for this set, delete. */
export const SetActionsSheet: React.FC<SetActionsSheetProps> = ({
  visible,
  setNumber,
  kind,
  restOverrideSec,
  onSelectKind,
  onDuplicate,
  onRest,
  onDelete,
  onClose,
}) => (
  <BottomSheet
    visible={visible}
    onClose={onClose}
    title={`Set ${setNumber}`}
    testID="set-actions-sheet"
  >
    <View style={styles.list}>
      {KINDS.map(k => (
        <SheetRow
          key={k.kind}
          icon={k.icon}
          label={k.label}
          selected={kind === k.kind}
          onPress={() => onSelectKind(k.kind)}
          testID={`set-kind-option-${k.kind}`}
        />
      ))}
      <SheetRow
        icon="copy-outline"
        label="Duplicate set"
        onPress={onDuplicate}
        testID="set-action-duplicate"
      />
      <SheetRow
        icon="timer-outline"
        label="Rest for this set"
        detail={restOverrideSec != null ? formatRestClock(restOverrideSec) : undefined}
        onPress={onRest}
        testID="set-action-rest"
      />
      <SheetRow
        icon="trash-outline"
        label="Delete set"
        destructive
        onPress={onDelete}
        testID="set-action-delete"
      />
    </View>
  </BottomSheet>
);

const styles = StyleSheet.create({
  list: {
    paddingBottom: 8,
  },
});
