import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '@/theme/colors';
import { BODY_MAP_PATHS } from '../data/bodyMapPaths';
import { HeatmapIntensityTier, MUSCLE_METADATA } from '../services/muscleAnalytics';
import { MuscleId } from '../types/training.types';

const SELECTABLE_MUSCLES = new Set<string>([
  'chest',
  'upper-back',
  'lower-back',
  'deltoids',
  'trapezius',
  'biceps',
  'triceps',
  'forearm',
  'abs',
  'obliques',
  'quadriceps',
  'hamstring',
  'gluteal',
  'adductors',
  'calves',
]);

const MUSCLE_LABELS = new Map<string, string>(MUSCLE_METADATA.map(m => [m.id, m.label]));

/** Tap target added around every muscle in select mode, in screen px. */
const HIT_STROKE_PX = 8;

export type BodyMapMode = 'select' | 'highlight' | 'heat';

export interface BodyMapProps {
  sex?: 'male' | 'female';
  side?: 'front' | 'back';
  mode?: BodyMapMode;
  selectedMuscles?: MuscleId[];
  primaryMuscle?: MuscleId;
  secondaryMuscles?: MuscleId[];
  heatTiers?: Partial<Record<MuscleId, HeatmapIntensityTier>>;
  height?: number;
  onToggleMuscle?: (muscleId: MuscleId) => void;
  testID?: string;
}

const HEAT_FILL: Record<HeatmapIntensityTier, string> = {
  0: Colors.trainingHeat0,
  1: Colors.trainingBorder,
  2: Colors.trainingHeat2,
  3: Colors.trainingSecondary,
  4: Colors.training,
};

const BodyMapComponent: React.FC<BodyMapProps> = ({
  sex = 'male',
  side = 'front',
  mode = 'select',
  selectedMuscles = [],
  primaryMuscle,
  secondaryMuscles = [],
  heatTiers = {},
  height = 280,
  onToggleMuscle,
  testID,
}) => {
  const sideData = BODY_MAP_PATHS[sex]?.[side] ?? BODY_MAP_PATHS.male.front;
  const [, , vbW, vbH] = sideData.viewBox.split(/\s+/).map(Number);
  const width = vbW && vbH ? Math.round((height * vbW) / vbH) : Math.round(height * 0.52);

  // The viewBox is far larger than the screen, so an 8 px tap margin is scaled up to match
  const hitStroke = width > 0 && vbW ? (HIT_STROKE_PX * vbW) / width : 24;

  const isSelected = (m: MuscleId) =>
    mode === 'select' ? selectedMuscles.includes(m) : primaryMuscle === m;

  const getFill = (slug: string): string => {
    if (!SELECTABLE_MUSCLES.has(slug)) {
      return Colors.borderInset;
    }
    const m = slug as MuscleId;
    if (mode === 'highlight') {
      if (primaryMuscle === m) return Colors.training;
      if (secondaryMuscles.includes(m)) return Colors.trainingBorder;
      return Colors.trainingTrack;
    }
    if (mode === 'heat') {
      const tier = heatTiers[m] ?? 0;
      return HEAT_FILL[tier];
    }
    return selectedMuscles.includes(m) ? Colors.training : Colors.trainingTrack;
  };

  return (
    <View style={[styles.wrap, { width, height }]} testID={testID}>
      <Svg
        width="100%"
        height="100%"
        viewBox={sideData.viewBox}
        accessibilityLabel={`${sex === 'male' ? 'Male' : 'Female'} body, ${side} view`}
      >
        {sideData.outline ? (
          <Path
            d={sideData.outline}
            fill={Colors.borderInset}
            stroke={Colors.borderMedium}
            strokeWidth={4}
            pointerEvents="none"
          />
        ) : null}

        {sideData.parts.map(part => {
          const isMuscle = SELECTABLE_MUSCLES.has(part.slug);
          const fill = getFill(part.slug);
          const allPaths = [...part.common, ...part.left, ...part.right];
          const handlePress =
            isMuscle && onToggleMuscle ? () => onToggleMuscle(part.slug as MuscleId) : undefined;

          const muscleLabel = MUSCLE_LABELS.get(part.slug) ?? part.slug;
          const checked = isSelected(part.slug as MuscleId);
          const a11y = handlePress
            ? ({
                accessible: true,
                accessibilityRole: 'checkbox',
                accessibilityLabel: muscleLabel,
                accessibilityState: { checked },
              } as object)
            : {};

          return allPaths.map((d, idx) => (
            <React.Fragment key={`${part.slug}_${idx}`}>
              <Path
                d={d}
                fill={fill}
                stroke={isMuscle ? Colors.card : Colors.borderMedium}
                strokeWidth={isMuscle ? 2.5 : 1.5}
                onPress={handlePress}
                {...a11y}
              />
              {handlePress ? (
                // Transparent margin so thin muscles (forearms, calves) are easy to hit
                <Path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={hitStroke}
                  onPress={handlePress}
                  {...a11y}
                />
              ) : null}
            </React.Fragment>
          ));
        })}
      </Svg>
    </View>
  );
};

export const BodyMap = React.memo(BodyMapComponent);

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
