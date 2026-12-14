import type { LoggedMealItem } from '@/types';

/**
 * A food added from the barcode scanner. The scanner closes right after, so Today listens for this
 * to offer an undo; the overlay layer stays out of it.
 */
export type BarcodeAddedEvent = LoggedMealItem;

type Listener = (event: BarcodeAddedEvent) => void;

const listeners = new Set<Listener>();

export function emitBarcodeAdded(item: BarcodeAddedEvent): void {
  listeners.forEach(listener => listener(item));
}

/** Returns the unsubscribe function. */
export function subscribeBarcodeAdded(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
