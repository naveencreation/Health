import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { TodayBodyPalette as P } from '@/theme/colors';

/**
 * The dumbbell scene on the right of the Today training hero. Decorative: hidden from screen
 * readers. It is anchored to the bottom right and crops from the left on narrow cards.
 *
 * The screen-reader props sit on a View: on web, react-native-svg passes them to the <svg>
 * element, which does not know them.
 */
export const TrainingHeroArt: React.FC = () => (
  <View
    style={StyleSheet.absoluteFill}
    accessible={false}
    accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants"
  >
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 170 160"
      preserveAspectRatio="xMaxYMax slice"
      testID="training-hero-art"
    >
      <Circle cx={104} cy={79} r={49} fill={P.heroArtDisc} />
      <Circle cx={104} cy={79} r={59} fill="none" stroke={P.heroArtRing} strokeWidth={0.9} />
      <Circle
        cx={104}
        cy={79}
        r={41}
        fill="none"
        stroke={P.heroArtDash}
        strokeDasharray="2 5"
        opacity={0.7}
      />
      <Path d="M0 143Q31 115 58 135T116 139T170 118V160H0Z" fill={P.heroArtHillBack} />
      <Path d="M0 151Q46 122 73 145T170 132V160H0Z" fill={P.heroArtHillFront} />
      <Path
        d="M141 144Q137 117 153 91M143 129Q125 120 123 108Q138 108 143 129ZM145 116Q165 112 169 100Q151 101 145 116Z"
        fill={P.heroArtLeaf}
        stroke={P.heroArtLeaf}
        strokeLinecap="round"
      />
      {/* An SVG transform string: `origin` becomes an invalid DOM attribute on web */}
      <G transform="rotate(-32 102 81)">
        <Rect x={66} y={75} width={76} height={11} rx={5} fill={P.heroArtBar} />
        <Rect x={64} y={57} width={15} height={47} rx={5} fill={P.heroArtPlateBig} />
        <Rect x={50} y={64} width={15} height={33} rx={5} fill={P.heroArtPlateSmall} />
        <Rect x={126} y={57} width={15} height={47} rx={5} fill={P.heroArtPlateBig} />
        <Rect x={140} y={64} width={14} height={33} rx={5} fill={P.heroArtPlateSmall} />
      </G>
      <Path
        d="M144 23v14m-7-7h14M48 48v9m-4.5-4.5h9"
        stroke={P.heroArtSpark}
        strokeWidth={1.5}
        strokeLinecap="round"
      />
      <Circle cx={126} cy={15} r={2} fill={P.heroArtDash} />
    </Svg>
  </View>
);
