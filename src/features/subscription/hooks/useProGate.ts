import { useCallback, useState } from 'react';
import type { ReportTimeframe } from '@/services/insights/periodRange';
import { haptics } from '@/utils/haptics';
import { usePro } from './usePro';

/**
 * The Pro gate of the report screens: weekly is free, monthly and yearly need Pro.
 * Render `<ProPaywallModal visible={paywallVisible} onClose={closePaywall} />` next to it.
 * Pro here is whatever usePro reports (the subscription is a mock; it is not proof of payment).
 */
export function useProGate() {
  const { isPro } = usePro();
  const [paywallVisible, setPaywallVisible] = useState(false);

  const isTimeframeLocked = useCallback(
    (timeframe: ReportTimeframe) => !isPro && timeframe !== 'weekly',
    [isPro]
  );

  /** True when the timeframe may be shown; otherwise taps the haptic and opens the paywall. */
  const guardTimeframe = useCallback(
    async (timeframe: ReportTimeframe): Promise<boolean> => {
      if (!isTimeframeLocked(timeframe)) return true;
      await haptics.impactLight();
      setPaywallVisible(true);
      return false;
    },
    [isTimeframeLocked]
  );

  const closePaywall = useCallback(() => setPaywallVisible(false), []);

  return { isPro, isTimeframeLocked, guardTimeframe, paywallVisible, closePaywall };
}
