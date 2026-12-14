import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { BackHandler } from 'react-native';
import {
  ActiveModal,
  ActiveModalType,
  BackHandlerFn,
  BackStack,
  OverlayActionsValue,
  OverlayContextValue,
  OverlayStateValue,
  SLIDE_IN_MODALS,
} from './types';

// Actions never change, so components that only open overlays are not re-rendered when one opens.
const OverlayActionsContext = createContext<OverlayActionsValue | null>(null);
const OverlayStateContext = createContext<OverlayStateValue | null>(null);

// Outside a provider (isolated component tests) each handler listens on its own.
const standaloneBackStack: BackStack = {
  push: handler => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      return handler() !== false;
    });
    return () => subscription.remove();
  },
};
const BackStackContext = createContext<BackStack>(standaloneBackStack);

export interface OverlayProviderProps {
  children: React.ReactNode;
}

/**
 * Owns the open overlay and the Android back stack. Overlays, sub-screens and sheets push a
 * handler when they open; the one hardware-back listener below calls the newest handler first and
 * falls through to older ones when a handler returns false. An empty stack leaves back to the OS.
 */
export const OverlayProvider: React.FC<OverlayProviderProps> = ({ children }) => {
  const [activeModal, setActiveModal] = useState<ActiveModal | null>(null);
  const [closingModal, setClosingModal] = useState<ActiveModalType | null>(null);
  // Synchronous copy so the back handler and dismissModal never read a stale render
  const activeTypeRef = useRef<ActiveModalType | null>(null);
  const popOverlayEntryRef = useRef<(() => void) | null>(null);

  const entriesRef = useRef<{ handler: BackHandlerFn }[]>([]);
  const backStack = useMemo<BackStack>(
    () => ({
      push: handler => {
        const entry = { handler };
        entriesRef.current.push(entry);
        return () => {
          entriesRef.current = entriesRef.current.filter(e => e !== entry);
        };
      },
    }),
    []
  );

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      const entries = entriesRef.current;
      for (let i = entries.length - 1; i >= 0; i--) {
        if (entries[i].handler() !== false) return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, []);

  const closeModal = useCallback(() => {
    activeTypeRef.current = null;
    popOverlayEntryRef.current?.();
    popOverlayEntryRef.current = null;
    setClosingModal(null);
    setActiveModal(null);
  }, []);

  const dismissModal = useCallback(() => {
    const type = activeTypeRef.current;
    if (!type) return;
    if (SLIDE_IN_MODALS.includes(type)) {
      setClosingModal(type);
    } else {
      closeModal();
    }
  }, [closeModal]);

  const openModal = useCallback(
    (modal: ActiveModal) => {
      activeTypeRef.current = modal.type;
      // Pushed now, not in an effect, so anything the overlay mounts registers above it
      if (!popOverlayEntryRef.current) {
        popOverlayEntryRef.current = backStack.push(() => {
          dismissModal();
          return true;
        });
      }
      setClosingModal(null);
      setActiveModal(modal);
    },
    [backStack, dismissModal]
  );

  const actions = useMemo<OverlayActionsValue>(
    () => ({ openModal, closeModal, dismissModal, finishDismiss: closeModal }),
    [openModal, closeModal, dismissModal]
  );

  const state = useMemo<OverlayStateValue>(
    () => ({
      activeModal,
      closingModal,
      isOpen: (type: ActiveModalType) => activeModal?.type === type,
    }),
    [activeModal, closingModal]
  );

  return (
    <BackStackContext.Provider value={backStack}>
      <OverlayActionsContext.Provider value={actions}>
        <OverlayStateContext.Provider value={state}>{children}</OverlayStateContext.Provider>
      </OverlayActionsContext.Provider>
    </BackStackContext.Provider>
  );
};

/** Open and close overlays without subscribing to which one is open. */
export function useOverlayActions(): OverlayActionsValue {
  const context = useContext(OverlayActionsContext);
  if (!context) {
    throw new Error('useOverlayActions must be used within an OverlayProvider');
  }
  return context;
}

export function useOptionalOverlayActions(): OverlayActionsValue | null {
  return useContext(OverlayActionsContext);
}

/** The open overlay and the one closing; re-renders on every open and close. */
export function useOverlayState(): OverlayStateValue {
  const context = useContext(OverlayStateContext);
  if (!context) {
    throw new Error('useOverlayState must be used within an OverlayProvider');
  }
  return context;
}

export function useOptionalOverlayState(): OverlayStateValue | null {
  return useContext(OverlayStateContext);
}

function useMergedOverlay(): OverlayContextValue | null {
  const actions = useContext(OverlayActionsContext);
  const state = useContext(OverlayStateContext);
  return useMemo(() => (actions && state ? { ...state, ...actions } : null), [actions, state]);
}

export function useOverlay(): OverlayContextValue {
  const context = useMergedOverlay();
  if (!context) {
    throw new Error('useOverlay must be used within an OverlayProvider');
  }
  return context;
}

export function useOptionalOverlay(): OverlayContextValue | null {
  return useMergedOverlay();
}

export function useBackStack(): BackStack {
  return useContext(BackStackContext);
}

/**
 * Handles Android back while `active`. Handlers run newest-activated first, so the innermost
 * thing closes first. Return false to fall through to the next handler.
 */
export function useBackHandler(active: boolean, onBack: BackHandlerFn): void {
  const backStack = useBackStack();
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!active) return;
    return backStack.push(() => onBackRef.current());
  }, [active, backStack]);
}
