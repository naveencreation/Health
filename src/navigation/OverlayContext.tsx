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
  OverlayContextValue,
  SLIDE_IN_MODALS,
} from './types';

const OverlayContext = createContext<OverlayContextValue | null>(null);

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

  const isOpen = useCallback((type: ActiveModalType) => activeModal?.type === type, [activeModal]);

  const value: OverlayContextValue = {
    activeModal,
    closingModal,
    openModal,
    closeModal,
    dismissModal,
    finishDismiss: closeModal,
    isOpen,
  };

  return (
    <BackStackContext.Provider value={backStack}>
      <OverlayContext.Provider value={value}>{children}</OverlayContext.Provider>
    </BackStackContext.Provider>
  );
};

export function useOverlay(): OverlayContextValue {
  const context = useContext(OverlayContext);
  if (!context) {
    throw new Error('useOverlay must be used within an OverlayProvider');
  }
  return context;
}

export function useOptionalOverlay(): OverlayContextValue | null {
  return useContext(OverlayContext);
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
