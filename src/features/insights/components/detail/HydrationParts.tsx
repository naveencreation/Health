import React from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Text as SvgText } from 'react-native-svg';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useDetailTheme } from './DetailTheme';

/**
 * The hero glass with drops. The water surface follows the recorded average against the goal; the
 * design's static surface (y 79) is the 23% case.
 */
export const GlassArt: React.FC<{ fraction: number }> = ({ fraction }) => {
  const f = Math.max(0, Math.min(1, fraction));
  const y = 88 - 39.6 * f;
  return (
    <Svg viewBox="0 0 104 108" width={99} height={103} accessibilityLabel="Glass of water">
      <Defs>
        <ClipPath id="detailGlass">
          <Path d="M29 28H77L71 88Q70 94 63 94H43Q36 94 35 88Z" />
        </ClipPath>
      </Defs>
      <Circle cx={52} cy={54} r={47} fill={P.artGlassDisc} />
      <Path
        d="M29 28H77L71 88Q70 94 63 94H43Q36 94 35 88Z"
        fill={P.artGlassBody}
        stroke={P.artGlassEdge}
        strokeWidth={2}
      />
      <G clipPath="url(#detailGlass)">
        <Path d={`M24 ${y}Q38 ${y - 7} 52 ${y}T81 ${y}V100H24Z`} fill={P.artGlassWater} />
      </G>
      <Path
        d="M39 35H67M43 84V86"
        stroke={P.artGlassRim}
        strokeWidth={1.5}
        strokeLinecap="round"
        fill="none"
      />
      <Path d="M85 12Q76 25 85 29Q94 25 85 12Z" fill={P.artDropLeaf} />
      <Path d="M15 33Q8 43 15 46Q22 43 15 33Z" fill={P.artDropLeafSmall} />
      <Path d="M83 52l2-5 2 5 5 2-5 2-2 5-2-5-5-2Z" fill={P.artSpark} />
    </Svg>
  );
};

const R = 47;
const C = 2 * Math.PI * R;

/** The drink-mix ring: plain water, then other drinks, around the total in litres. */
export const DrinkRing: React.FC<{
  totalText: string;
  waterShare: number;
  label: string;
}> = ({ totalText, waterShare, label }) => {
  const theme = useDetailTheme();
  const waterLen = C * Math.max(0, Math.min(1, waterShare));
  return (
    <Svg viewBox="0 0 120 120" style={styles.ring} accessibilityLabel={label} testID="drink-ring">
      <Circle cx={60} cy={60} r={R} fill="none" stroke={P.line} strokeWidth={11} />
      {waterShare < 1 ? (
        <Circle
          cx={60}
          cy={60}
          r={R}
          fill="none"
          stroke={P.waterOther}
          strokeWidth={11}
          strokeDasharray={`${C - waterLen} ${C}`}
          strokeDashoffset={-waterLen}
          transform="rotate(-90 60 60)"
        />
      ) : null}
      {waterLen > 0 ? (
        <Circle
          cx={60}
          cy={60}
          r={R}
          fill="none"
          stroke={theme.accent}
          strokeWidth={11}
          strokeDasharray={`${waterLen} ${C}`}
          transform="rotate(-90 60 60)"
        />
      ) : null}
      <SvgText
        x={60}
        y={58}
        textAnchor="middle"
        fontSize={23}
        fontFamily={Fonts.urbanist.bold}
        fill={P.textStrong}
      >
        {`${totalText} L`}
      </SvgText>
      <SvgText
        x={60}
        y={73}
        textAnchor="middle"
        fontSize={10}
        fontFamily={Fonts.urbanist.regular}
        fill={P.muted}
      >
        Total logged
      </SvgText>
    </Svg>
  );
};

const styles = StyleSheet.create({
  ring: { width: 112, height: 112, flexShrink: 0 },
});
