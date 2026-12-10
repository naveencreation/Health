import React, { useCallback, useRef, useState } from 'react';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { useBackHandler } from '@/navigation/OverlayContext';

/**
 * Unsaved-changes guard shared by the editor screens (same prompt as the routine editor).
 * Pass a string that changes whenever any edit changes; the first value is the baseline.
 */
export function useDiscardGuard(snapshot: string, onBack: () => void, subject: string) {
  const [baseline] = useState(snapshot);
  const [discardOpen, setDiscardOpen] = useState(false);
  const savedRef = useRef(false);
  const dirty = snapshot !== baseline;

  const requestBack = useCallback(() => {
    if (dirty && !savedRef.current) setDiscardOpen(true);
    else onBack();
  }, [dirty, onBack]);

  // Hardware back asks too, but only while there is something to lose
  useBackHandler(dirty && !savedRef.current, () => {
    requestBack();
    return true;
  });

  /** Call right before leaving after a successful save so the prompt is skipped. */
  const markSaved = useCallback(() => {
    savedRef.current = true;
  }, []);

  const modal = (
    <ConfirmationModal
      visible={discardOpen}
      title="Discard changes?"
      message={`Your edits to this ${subject} have not been saved.`}
      confirmText="Discard"
      cancelText="Keep editing"
      confirmStyle="destructive"
      iconName="alert-circle-outline"
      onCancel={() => setDiscardOpen(false)}
      onConfirm={() => {
        setDiscardOpen(false);
        savedRef.current = true;
        onBack();
      }}
    />
  );

  return { dirty, requestBack, markSaved, modal };
}
