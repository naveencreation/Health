import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { RadarAxis } from '../../services/progressMath';

/** Hexagon radar of sets per muscle group. Tapping a label selects that axis. */
export const RadarChart: React.FC<{
  axes: RadarAxis[];
  selected: number | null;
  onSelect: (i: number) => void;
  size?: number;
  accessibilityLabel: string;
}> = ({ axes, selected, onSelect, size = 240, accessibilityLabel }) => {
  const c = size / 2;
  const r = size / 2 - 38;
  const max = Math.max(...axes.map(a => a.sets), 1);
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
  const at = (i: number, k: number) =>
    `${(c + Math.cos(angle(i)) * r * k).toFixed(1)},${(c + Math.sin(angle(i)) * r * k).toFixed(1)}`;
  const ring = (k: number) => axes.map((_, i) => at(i, k)).join(' ');
  const shape = axes.map((a, i) => at(i, Math.max(0.04, a.sets / max))).join(' ');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <Svg width={size} height={size}>
        {[0.33, 0.66, 1].map(k => (
          <Polygon key={k} points={ring(k)} fill="none" stroke={Colors.border} strokeWidth={1} />
        ))}
        {axes.map((_, i) => {
          const [x, y] = at(i, 1).split(',');
          return (
            <Line key={i} x1={c} y1={c} x2={x} y2={y} stroke={Colors.border} strokeWidth={1} />
          );
        })}
        <Polygon
          points={shape}
          fill={Colors.trainingLight}
          fillOpacity={0.7}
          stroke={Colors.training}
          strokeWidth={2}
        />
        {axes.map((a, i) => {
          const [x, y] = at(i, 1.22).split(',').map(Number);
          const on = selected === i;
          return (
            <React.Fragment key={a.id}>
              <Circle
                cx={Number(at(i, Math.max(0.04, a.sets / max)).split(',')[0])}
                cy={Number(at(i, Math.max(0.04, a.sets / max)).split(',')[1])}
                r={on ? 5 : 3}
                fill={Colors.training}
              />
              <SvgText
                x={x}
                y={y + 4}
                fontSize={11}
                fontFamily={Fonts.urbanist.semiBold}
                fill={on ? Colors.trainingDark : Colors.textSecondary}
                textAnchor="middle"
                onPress={() => onSelect(i)}
              >
                {a.label}
              </SvgText>
            </React.Fragment>
          );
        })}
      </Svg>
    </View>
  );
};
