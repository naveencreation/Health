import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { InsightsPalette as P } from '@/theme/colors';

/** The Month hero: a growing plant. */
export const PlantIllustration: React.FC = () => (
  <Svg viewBox="0 0 140 165" style={styles.art} accessibilityLabel="Growing plant illustration">
    <Circle cx={73} cy={77} r={56} fill={P.plantSky} />
    <Circle cx={104} cy={27} r={15} fill={P.plantSun} />
    <Path d="M0 127 Q40 107 76 132 Q103 110 140 128 V158 H0Z" fill={P.plantHillFar} />
    <Path d="M0 145 Q39 125 75 145 Q110 127 140 144 V158 H0Z" fill={P.plantHillNear} />
    <Path
      d="M70 145 Q60 107 69 76 Q72 47 92 23"
      fill="none"
      stroke={P.plantStem}
      strokeWidth={3.5}
      strokeLinecap="round"
    />
    <Path d="M68 123 Q32 122 20 93 Q53 90 68 123Z" fill={P.plantLeafLow} />
    <Path d="M66 105 Q107 105 119 75 Q88 72 66 105Z" fill={P.plantLeafMid} />
    <Path d="M69 84 Q32 76 34 47 Q64 50 69 84Z" fill={P.plantLeafUpper} />
    <Path d="M76 61 Q112 54 119 33 Q93 31 76 61Z" fill={P.plantLeafTop} />
    <Path d="M87 38 Q70 17 91 4 Q105 24 87 38Z" fill={P.plantBud} />
    <Path
      d="M18 30l2 3 3 2-3 2-2 3-2-3-3-2 3-2Z M127 47l2 3 3 2-3 2-2 3-2-3-3-2 3-2Z"
      fill={P.plantSpark}
    />
  </Svg>
);

/** The Year hero: a mountain journey. */
export const MountainIllustration: React.FC = () => (
  <Svg viewBox="0 0 140 165" style={styles.art} accessibilityLabel="Mountain journey illustration">
    <Circle cx={76} cy={73} r={59} fill={P.mountainSky} />
    <Circle cx={105} cy={29} r={15} fill={P.mountainSun} />
    <Path d="M0 121 L44 51 63 80 87 35 140 119V158H0Z" fill={P.mountainRange} />
    <Path d="M69 66 87 35 106 65 87 54Z" fill={P.mountainSnow} />
    <Path d="M0 133 Q37 96 75 122 Q103 95 140 118V160H0Z" fill={P.mountainHill} />
    <Path
      d="M48 160 Q91 137 73 117 Q65 108 88 93"
      fill="none"
      stroke={P.mountainPath}
      strokeWidth={8}
      strokeLinecap="round"
    />
    <Path
      d="M18 143V108m-10 17 10-14 10 14m-14 9 14-13 11 13M119 149V107m-13 17 13-17 13 17m-15 9 15-17 9 17"
      fill="none"
      stroke={P.mountainTree}
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Svg>
);

const styles = StyleSheet.create({
  art: { width: 124, height: 146, flexShrink: 0 },
});
