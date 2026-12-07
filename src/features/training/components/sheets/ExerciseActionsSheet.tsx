import React from 'react';
import { BottomSheet } from '@/components/common/BottomSheet';
import { SheetRow } from './SheetRow';

export interface ExerciseActionsSheetProps {
  visible: boolean;
  exerciseName: string;
  restSec: number;
  canMoveEarlier: boolean;
  canMoveLater: boolean;
  canLinkSuperset: boolean;
  isSupersetLinked: boolean;
  showCopyPrevious: boolean;
  showWarmupRamp: boolean;
  onRest: () => void;
  onSwap: () => void;
  onToggleSuperset: () => void;
  onNote: () => void;
  onMoveEarlier: () => void;
  onMoveLater: () => void;
  onCopyPrevious: () => void;
  onWarmupRamp: () => void;
  onRemove: () => void;
  onClose: () => void;
}

/** The ⋯ menu of an exercise card: everything that used to sit above the sets as small chips. */
export const ExerciseActionsSheet: React.FC<ExerciseActionsSheetProps> = ({
  visible,
  exerciseName,
  restSec,
  canMoveEarlier,
  canMoveLater,
  canLinkSuperset,
  isSupersetLinked,
  showCopyPrevious,
  showWarmupRamp,
  onRest,
  onSwap,
  onToggleSuperset,
  onNote,
  onMoveEarlier,
  onMoveLater,
  onCopyPrevious,
  onWarmupRamp,
  onRemove,
  onClose,
}) => (
  <BottomSheet
    visible={visible}
    onClose={onClose}
    title={exerciseName}
    testID="exercise-actions-sheet"
  >
    <SheetRow
      icon="timer-outline"
      label="Rest timer"
      detail={`${restSec}s`}
      onPress={onRest}
      testID="ex-action-rest"
    />
    <SheetRow
      icon="swap-horizontal"
      label="Swap exercise"
      onPress={onSwap}
      testID="ex-action-swap"
    />
    {canLinkSuperset ? (
      <SheetRow
        icon="link"
        label={isSupersetLinked ? 'Unlink superset' : 'Superset with next'}
        onPress={onToggleSuperset}
        testID="ex-action-superset"
      />
    ) : null}
    <SheetRow
      icon="document-text-outline"
      label="Exercise note"
      onPress={onNote}
      testID="ex-action-note"
    />
    {showCopyPrevious ? (
      <SheetRow
        icon="copy-outline"
        label="Copy all from last time"
        onPress={onCopyPrevious}
        testID="ex-action-copy-prev"
      />
    ) : null}
    {showWarmupRamp ? (
      <SheetRow
        icon="flame-outline"
        label="Add warm-up ramp"
        onPress={onWarmupRamp}
        testID="ex-action-warmup"
      />
    ) : null}
    <SheetRow
      icon="arrow-back"
      label="Move earlier"
      disabled={!canMoveEarlier}
      onPress={onMoveEarlier}
      testID="ex-action-earlier"
    />
    <SheetRow
      icon="arrow-forward"
      label="Move later"
      disabled={!canMoveLater}
      onPress={onMoveLater}
      testID="ex-action-later"
    />
    <SheetRow
      icon="trash-outline"
      label="Remove exercise"
      destructive
      onPress={onRemove}
      testID="ex-action-remove"
    />
  </BottomSheet>
);
