import React from 'react';
import { View, ViewProps } from 'react-native';
import { useOptionalOverlayState } from './OverlayContext';
import type { ActiveModal } from './types';

export interface OverlayCoverViewProps extends ViewProps {
  /** Which open overlays cover this view; defaults to any of them. */
  coveredBy?: (modal: ActiveModal) => boolean;
}

/**
 * A View that hides its contents from screen readers while an overlay is open above it. It owns
 * the overlay-state subscription, so the screen that renders it does not re-render (and does not
 * re-render its children) when an overlay opens or closes.
 */
export const OverlayCoverView: React.FC<OverlayCoverViewProps> = ({
  children,
  coveredBy,
  ...rest
}) => {
  const activeModal = useOptionalOverlayState()?.activeModal ?? null;
  const covered = activeModal !== null && (coveredBy ? coveredBy(activeModal) : true);
  return (
    <View
      {...rest}
      accessibilityElementsHidden={covered}
      importantForAccessibility={covered ? 'no-hide-descendants' : 'auto'}
      aria-hidden={covered}
    >
      {children}
    </View>
  );
};
