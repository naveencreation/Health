import React, { useEffect, useRef, useState } from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { MotionDurations } from '@/theme/motion';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { countUpValue } from './logic';
import { useReducedMotionPref } from './useReducedMotionPref';

export interface CountUpProps {
  to: number;
  /** Default 700 ms (MotionDurations.count). */
  duration?: number;
  format?: (n: number) => string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
  testID?: string;
}

/** M3: 0 to value on first appearance only; later changes of `to` just show the new value. */
export const CountUp = React.memo(function CountUp({
  to,
  duration = MotionDurations.count,
  format,
  style,
  numberOfLines,
  adjustsFontSizeToFit,
  testID,
}: CountUpProps) {
  const reduced = useReducedMotionPref();
  const ranRef = useRef(false);
  const [current, setCurrent] = useState(reduced ? to : 0);

  useEffect(() => {
    if (reduced || ranRef.current) {
      setCurrent(to);
      return;
    }
    const start = Date.now();
    let raf = 0;
    const tick = () => {
      const elapsed = Date.now() - start;
      setCurrent(countUpValue(elapsed, duration, to));
      if (elapsed < duration) raf = requestAnimationFrame(tick);
      else ranRef.current = true;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, duration, reduced]);

  const decimal = to % 1 !== 0;
  const shown = decimal ? Math.round(current * 10) / 10 : Math.round(current);
  return (
    <Text
      testID={testID}
      numberOfLines={numberOfLines}
      adjustsFontSizeToFit={adjustsFontSizeToFit}
      style={[
        {
          fontFamily: Fonts.urbanist.bold,
          color: Colors.textPrimary,
          fontVariant: ['tabular-nums'],
        },
        style,
      ]}
    >
      {format ? format(shown) : String(shown)}
    </Text>
  );
});
