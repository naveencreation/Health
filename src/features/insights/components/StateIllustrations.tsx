import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { InsightsPalette as P } from '@/theme/colors';

/** First-time hero: an open journal with a small growing seedling. */
export const FreshStartIllustration: React.FC = () => (
  <Svg
    viewBox="0 0 220 160"
    style={styles.fresh}
    accessibilityLabel="An open journal with a small growing seedling"
  >
    <Circle cx={110} cy={75} r={68} fill={P.sceneSky} />
    <Circle cx={151} cy={32} r={17} fill={P.sceneSun} />
    <Path
      d="M23 126Q65 94 111 125Q156 97 199 126"
      fill="none"
      stroke={P.sceneRidge}
      strokeWidth={2}
    />
    <Ellipse cx={110} cy={139} rx={77} ry={9} fill={P.sceneGround} />
    <Path
      d="M39 83 Q72 74 109 97 Q146 74 181 83 L181 130 Q143 125 109 141 Q75 125 39 130Z"
      fill={P.bookCover}
    />
    <Path d="M43 78 Q76 72 109 95 V136 Q75 119 43 125Z" fill={P.sceneSpark} />
    <Path d="M109 95 Q142 72 177 78 V125 Q144 119 109 136Z" fill={P.bookPageRight} />
    <Path
      d="M109 96V136 M53 92Q74 90 96 101 M53 102Q74 100 96 111 M53 112Q74 110 96 121 M120 101Q142 90 166 92 M120 111Q142 100 166 102 M120 121Q142 110 166 112"
      fill="none"
      stroke={P.bookPageLine}
      strokeWidth={1.5}
      strokeLinecap="round"
    />
    <Path
      d="M110 97 Q109 71 116 47"
      fill="none"
      stroke={P.sproutStem}
      strokeWidth={3}
      strokeLinecap="round"
    />
    <Path d="M111 78Q81 77 76 52Q102 52 111 78Z" fill={P.sproutLeafA} />
    <Path d="M113 63Q118 37 143 34Q143 56 113 63Z" fill={P.sproutLeafB} />
    <Path d="M116 48Q103 26 117 13Q131 33 116 48Z" fill={P.sproutLeafC} />
    <Path
      d="M48 38l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z M181 63l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"
      fill={P.sceneSpark}
    />
  </Svg>
);

/** Empty-period hero: a calendar with a quiet landscape and leaves. */
export const CalendarIllustration: React.FC = () => (
  <Svg
    viewBox="0 0 220 145"
    style={styles.calendar}
    accessibilityLabel="A calendar with a quiet landscape and leaves"
  >
    <Circle cx={111} cy={70} r={62} fill={P.sceneSky} />
    <Circle cx={155} cy={32} r={15} fill={P.sceneSun} />
    <Path d="M23 118Q59 78 101 112Q157 80 198 116V129H23Z" fill={P.calendarHill} />
    <Ellipse cx={111} cy={132} rx={75} ry={8} fill={P.sceneGround} />
    <Rect x={66} y={37} width={90} height={89} rx={11} fill={P.calendarBack} />
    <Rect x={62} y={31} width={90} height={89} rx={11} fill={P.sceneSpark} />
    <Path d="M62 42Q62 31 73 31H141Q152 31 152 42V54H62Z" fill={P.calendarHeader} />
    <Path d="M82 24V40M132 24V40" stroke={P.sproutStem} strokeWidth={4} strokeLinecap="round" />
    <G fill={P.calendarCell}>
      <Rect x={73} y={64} width={15} height={12} rx={3} />
      <Rect x={94} y={64} width={15} height={12} rx={3} />
      <Rect x={115} y={64} width={15} height={12} rx={3} />
      <Rect x={73} y={83} width={15} height={12} rx={3} />
      <Rect x={94} y={83} width={15} height={12} rx={3} />
      <Rect x={115} y={83} width={15} height={12} rx={3} />
    </G>
    <Path d="M75 105H138" stroke={P.calendarDash} strokeWidth={2} strokeDasharray="3 4" />
    <Path
      d="M163 126Q162 99 179 74"
      fill="none"
      stroke={P.sproutStem}
      strokeWidth={2.5}
      strokeLinecap="round"
    />
    <Path
      d="M165 110Q145 104 146 88Q164 92 165 110Z M169 98Q187 96 194 79Q176 80 169 98Z M178 77Q164 64 174 53Q185 63 178 77Z"
      fill={P.sproutLeafA}
    />
    <Path
      d="M43 38l3 6 6 3-6 3-3 6-3-6-6-3 6-3Z M187 44l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"
      fill={P.sceneSpark}
    />
  </Svg>
);

/** Partial-data hero: an open journal with a growing sprig. */
export const JournalIllustration: React.FC = () => (
  <Svg
    viewBox="0 0 140 165"
    style={styles.side}
    accessibilityLabel="Open journal with a growing sprig"
  >
    <Circle cx={72} cy={75} r={59} fill={P.sceneSky} />
    <Circle cx={109} cy={28} r={12} fill={P.sceneSun} />
    <Path
      d="M17 93 Q47 82 70 101 Q95 82 124 93 L124 139 Q96 130 70 150 Q46 130 17 139Z"
      fill={P.sceneAccent}
    />
    <Path
      d="M21 89 Q48 81 70 97 Q96 81 120 89 L120 132 Q94 124 70 144 Q47 124 21 132Z"
      fill={P.sceneSpark}
    />
    <Path
      d="M70 98V143 M31 103Q49 100 61 109 M31 113Q49 110 61 119 M81 109Q96 100 110 103 M81 119Q96 110 110 113"
      fill="none"
      stroke={P.bookPageLineStrong}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Path d="M70 95 Q65 62 87 25" fill="none" stroke={P.sproutStem} strokeWidth={2.5} />
    <Path
      d="M71 74Q40 71 39 48Q65 48 71 74Z M76 58Q106 58 112 35Q87 35 76 58Z M85 34Q72 17 91 9Q100 26 85 34Z"
      fill={P.sproutLeafA}
    />
    <Path d="M12 44l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill={P.sceneSpark} />
  </Svg>
);

/** Goals-missing hero: a compass and growing leaves. */
export const CompassIllustration: React.FC = () => (
  <Svg
    viewBox="0 0 140 165"
    style={styles.compass}
    accessibilityLabel="A compass and growing leaves"
  >
    <Circle cx={72} cy={75} r={59} fill={P.sceneSky} />
    <Circle cx={111} cy={28} r={12} fill={P.sceneSun} />
    <Path d="M7 135 Q41 113 73 135 T140 129V157H7Z" fill={P.compassHill} />
    <Circle cx={70} cy={83} r={44} fill={P.sceneSpark} stroke={P.compassRim} strokeWidth={3} />
    <Circle cx={70} cy={83} r={36} fill="none" stroke={P.compassRing} strokeWidth={1.5} />
    <Path
      d="M70 49v7m0 54v7M36 83h7m54 0h7"
      stroke={P.compassTick}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Path d="M87 63L76 89 53 104 64 77Z" fill={P.sceneAccent} />
    <Path d="M87 63L76 89 70 83Z" fill={P.compassNeedle} />
    <Circle cx={70} cy={83} r={3.5} fill={P.sceneSpark} />
    <Path d="M108 148Q108 116 127 95" fill="none" stroke={P.sproutStem} strokeWidth={2.5} />
    <Path
      d="M112 130Q89 125 91 108Q110 109 112 130Z M118 117Q139 113 139 98Q124 100 118 117Z"
      fill={P.sproutLeafA}
    />
    <Path d="M14 42l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" fill={P.sceneSpark} />
  </Svg>
);

const styles = StyleSheet.create({
  fresh: { width: 192, height: 139, alignSelf: 'center', marginTop: 6, marginBottom: 8 },
  calendar: { width: 188, height: 125, alignSelf: 'center', marginTop: 7, marginBottom: 3 },
  side: { width: 120, height: 141, flexShrink: 0 },
  compass: { width: 117, height: 138, flexShrink: 0 },
});
