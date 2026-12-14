import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { ControlRadii } from '@/theme/controls';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import {
  getExerciseArtThumb,
  getExerciseArtViewBox,
  getSyncExerciseArtFrames,
  loadExerciseArtFramesAsync,
} from '../data/exerciseCatalog';
import { EquipmentType } from '../types/training.types';

export interface ExerciseArtProps {
  slug?: string | null;
  equipment?: EquipmentType;
  size?: number;
  /** Cross-fade the pose frames. Only honoured above THUMB_MAX_SIZE and without reduced motion. */
  animated?: boolean;
  /** Exercise name, used for the accessibility label. */
  name?: string;
  testID?: string;
}

const EQUIPMENT_GLYPHS: Record<EquipmentType, keyof typeof Ionicons.glyphMap> = {
  Barbell: 'barbell-outline',
  Dumbbell: 'barbell-outline',
  Cable: 'git-pull-request-outline',
  Machine: 'cog-outline',
  Kettlebell: 'fitness-outline',
  Band: 'resize-outline',
  Bodyweight: 'body-outline',
  Cardio: 'heart-outline',
  Other: 'barbell-outline',
};

/** At or below this size the always-bundled thumbnail is used and nothing animates. */
export const THUMB_MAX_SIZE = 64;
/** One full ping-pong cycle. */
export const ART_CYCLE_MS = 1560;
/** Share of each step spent holding a pose before the cross-fade to the next one. */
export const ART_HOLD_FRACTION = 0.72;

/** Total line widening in dp, so the thin traced art reads as a ~1.2-1.5 dp line. */
export function lineBoostDp(size: number): number {
  if (size <= THUMB_MAX_SIZE) return 0.6;
  if (size <= 128) return 0.6;
  return 0.5;
}

/** Number of ping-pong steps: 2 frames go 0-1, 3 frames go 0-1-2-1. */
export function artStepCount(frameCount: number): number {
  return frameCount >= 3 ? 4 : 2;
}

/**
 * Opacity of one frame for a linear progress value in [0, steps). Each step holds its pose for
 * ART_HOLD_FRACTION, then cross-fades linearly into the next pose in the ping-pong order.
 */
export function computeFrameOpacity(
  progress: number,
  frameIdx: number,
  frameCount: number
): number {
  'worklet';
  const steps = frameCount >= 3 ? 4 : 2;
  const wrapped = ((progress % steps) + steps) % steps;
  const step = Math.floor(wrapped);
  const within = wrapped - step;
  const cur = step <= 2 ? step : 1;
  const nextStep = (step + 1) % steps;
  const next = nextStep <= 2 ? nextStep : 1;
  const t = within < ART_HOLD_FRACTION ? 0 : (within - ART_HOLD_FRACTION) / (1 - ART_HOLD_FRACTION);
  let opacity = 0;
  if (frameIdx === cur) opacity += 1 - t;
  if (frameIdx === next) opacity += t;
  return opacity;
}

function useDetailFrames(slug: string | null | undefined, enabled: boolean) {
  const [loaded, setLoaded] = useState<{ slug: string; frames: readonly string[] } | null>(null);
  const cached = enabled ? getSyncExerciseArtFrames(slug) : null;

  useEffect(() => {
    if (!enabled || !slug || cached) return;
    let cancelled = false;
    loadExerciseArtFramesAsync(slug)
      .then(frames => {
        if (!cancelled && frames) setLoaded({ slug, frames });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [enabled, slug, cached]);

  if (cached) return cached;
  return loaded && loaded.slug === slug ? loaded.frames : null;
}

interface FramesProps {
  frames: readonly string[];
  viewBox: string;
  svgSize: number;
  strokeWidth: number;
}

const AnimatedFrames: React.FC<FramesProps> = ({ frames, viewBox, svgSize, strokeWidth }) => {
  const reducedMotion = useMotionPreference();
  const frameCount = frames.length;
  const progress = useSharedValue(0);
  const animate = !reducedMotion && frameCount > 1;

  useEffect(() => {
    if (!animate) return;
    const steps = artStepCount(frameCount);
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(steps, { duration: ART_CYCLE_MS, easing: Easing.linear }),
      -1,
      false
    );
    return () => {
      cancelAnimation(progress);
    };
  }, [animate, frameCount, progress]);

  // One static SVG per pose, cross-faded by the opacity of its wrapper view (compositor only).
  // Animating the path props instead redraws the whole SVG every frame on the UI thread.
  const s0 = useAnimatedStyle(() => ({
    opacity: computeFrameOpacity(progress.value, 0, frameCount),
  }));
  const s1 = useAnimatedStyle(() => ({
    opacity: computeFrameOpacity(progress.value, 1, frameCount),
  }));
  const s2 = useAnimatedStyle(() => ({
    opacity: computeFrameOpacity(progress.value, 2, frameCount),
  }));
  const frameStyles = [s0, s1, s2];

  const pathFor = (d: string) => (
    <Svg width={svgSize} height={svgSize} viewBox={viewBox}>
      <Path
        d={d}
        fill={Colors.textSlate800}
        fillRule="evenodd"
        stroke={Colors.textSlate800}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    </Svg>
  );

  if (!animate) return pathFor(frames[0]);

  return (
    <View style={{ width: svgSize, height: svgSize }}>
      {frames.map((d, i) => (
        <Animated.View key={i} style={[StyleSheet.absoluteFill, frameStyles[i]]}>
          {pathFor(d)}
        </Animated.View>
      ))}
    </View>
  );
};

const ExerciseArtBase: React.FC<ExerciseArtProps> = ({
  slug,
  equipment = 'Barbell',
  size = 56,
  animated = false,
  name,
  testID,
}) => {
  const isThumb = size <= THUMB_MAX_SIZE;
  const wantAnimation = animated && !isThumb;
  const thumb = getExerciseArtThumb(slug);
  // Thumbnails never load the detail module; larger art does, for the sharper first frame.
  const detail = useDetailFrames(slug, !!thumb && !isThumb);

  const viewBox = getExerciseArtViewBox(slug);
  const inset = size >= 96 ? 4 : 2;
  const svgSize = Math.max(16, size - inset * 2);
  const strokeWidth = useMemo(() => {
    const side = Number(viewBox.split(' ')[2]) || 512;
    return (lineBoostDp(size) * side) / svgSize;
  }, [viewBox, size, svgSize]);

  const label = `${name ?? 'Exercise'} illustration`;

  if (!thumb) {
    return (
      <View
        testID={testID}
        accessibilityRole="image"
        accessibilityLabel={label}
        style={[styles.box, styles.fallback, { width: size, height: size }]}
      >
        <Ionicons
          name={EQUIPMENT_GLYPHS[equipment] ?? 'barbell-outline'}
          size={isThumb ? 24 : 40}
          color={Colors.trainingDark}
        />
      </View>
    );
  }

  let body: React.ReactNode;
  if (isThumb || !detail) {
    // Detail frames still loading (or thumbnail size): show the thumbnail, never the glyph.
    body = (
      <Svg width={svgSize} height={svgSize} viewBox={viewBox}>
        <Path
          d={thumb}
          fill={Colors.textSlate800}
          fillRule="evenodd"
          stroke={Colors.textSlate800}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      </Svg>
    );
  } else if (wantAnimation) {
    body = (
      <AnimatedFrames
        frames={detail}
        viewBox={viewBox}
        svgSize={svgSize}
        strokeWidth={strokeWidth}
      />
    );
  } else {
    body = (
      <Svg width={svgSize} height={svgSize} viewBox={viewBox}>
        <Path
          d={detail[0]}
          fill={Colors.textSlate800}
          fillRule="evenodd"
          stroke={Colors.textSlate800}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  return (
    <View
      testID={testID}
      accessibilityRole="image"
      accessibilityLabel={label}
      style={[styles.box, { width: size, height: size }]}
    >
      {body}
    </View>
  );
};

export const ExerciseArt = React.memo(ExerciseArtBase);

const styles = StyleSheet.create({
  box: {
    borderRadius: ControlRadii.card,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallback: {
    backgroundColor: Colors.trainingLight,
    borderColor: Colors.trainingBorder,
  },
});
