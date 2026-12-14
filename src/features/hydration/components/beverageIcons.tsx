import React from 'react';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Path, Circle } from 'react-native-svg';
import { getBeverageConfig } from '../services/beverages';
import { Colors } from '@/theme/colors';

export const MiniWaterGlassSvg: React.FC<{ size?: number; fillPercent?: number }> = ({
  size = 20,
  fillPercent = 0.65,
}) => {
  const height = Math.round(size * 1.25);
  return (
    <Svg width={size} height={height} viewBox="-1 -1 22 26">
      <Path
        d="M 3 2 L 5 21 C 5.2 22.5 7 23 10 23 C 13 23 14.8 22.5 15 21 L 17 2 Z"
        fill={Colors.waterTrack}
        stroke={Colors.waterSecondary}
        strokeWidth={1.2}
      />
      <Path
        d={`M 4.2 ${24 - 24 * fillPercent} L 5 21 C 5.2 22.5 7 23 10 23 C 13 23 14.8 22.5 15 21 L 15.8 ${24 - 24 * fillPercent} Z`}
        fill={Colors.water}
      />
      <Circle cx="8" cy="18" r="0.8" fill={Colors.card} opacity={0.9} />
      <Circle cx="12" cy="15" r="0.9" fill={Colors.card} opacity={0.9} />
    </Svg>
  );
};

export const renderBeverageIconElement = (
  beverageId?: string,
  size: number = 20,
  overrideColor?: string
): React.ReactElement => {
  const config = getBeverageConfig(beverageId);
  const color = overrideColor || config.color;

  if (config.id === 'water') {
    return <MiniWaterGlassSvg size={size} fillPercent={0.75} />;
  }

  if (config.iconFamily === 'ionicons') {
    return <Ionicons name={config.iconName} size={size} color={color} />;
  }

  return <MaterialCommunityIcons name={config.iconName} size={size} color={color} />;
};
