import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { EvaluatedAchievement } from '../engine/AchievementEvaluator';
import { TIER_COLORS, BadgeTier } from '../engine/achievementRules';
import { haptics } from '@/utils/haptics';
import { Colors } from '@/theme/colors';

export interface AchievementBadgeProps {
  achievement: EvaluatedAchievement;
  onPress?: (achievement: EvaluatedAchievement) => void;
}

export const AchievementBadge: React.FC<AchievementBadgeProps> = ({ achievement, onPress }) => {
  const { definition, isUnlocked, progressPercent, currentProgress, maxProgress } = achievement;
  const tierColor = TIER_COLORS[definition.tier] || TIER_COLORS.bronze;

  const handlePress = async () => {
    await haptics.selection();
    if (onPress) onPress(achievement);
  };

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        isUnlocked ? styles.unlockedCard : styles.lockedCard,
        { borderColor: isUnlocked ? tierColor.border : Colors.border },
        pressed && styles.cardPressed,
      ]}
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={`${definition.title}, ${
        isUnlocked ? 'Unlocked' : `${progressPercent}% complete`
      }`}
    >
      <View
        style={[
          styles.iconDisc,
          {
            backgroundColor: isUnlocked ? tierColor.bg : Colors.surfaceContainer,
            borderColor: isUnlocked ? tierColor.border : Colors.borderInset,
          },
        ]}
      >
        <Ionicons
          name={definition.iconName as any}
          size={24}
          color={isUnlocked ? tierColor.primary : Colors.textMuted}
        />
        {isUnlocked && (
          <View style={[styles.miniCheckBadge, { backgroundColor: tierColor.primary }]}>
            <Ionicons name="checkmark" size={10} color={Colors.textInverse} />
          </View>
        )}
      </View>

      <View style={styles.contentWrap}>
        <View style={styles.topRow}>
          <Text
            style={[
              styles.title,
              { color: isUnlocked ? Colors.textPrimary : Colors.textSecondary },
            ]}
            numberOfLines={1}
          >
            {definition.title}
          </Text>

          <View
            style={[
              styles.tierPill,
              {
                backgroundColor: isUnlocked ? tierColor.bg : Colors.surfaceLow,
                borderColor: isUnlocked ? tierColor.border : Colors.borderInset,
              },
            ]}
          >
            <Text
              style={[
                styles.tierText,
                { color: isUnlocked ? tierColor.primary : Colors.textMuted },
              ]}
            >
              {definition.tier.toUpperCase()}
            </Text>
          </View>
        </View>

        <Text style={styles.description} numberOfLines={2}>
          {definition.description}
        </Text>

        <View style={styles.progressContainer}>
          <View style={styles.progressBarTrack}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${progressPercent}%`,
                  backgroundColor: isUnlocked ? tierColor.primary : Colors.borderMedium,
                },
              ]}
            />
          </View>
          <Text style={styles.progressLabel}>
            {isUnlocked ? 'Completed' : `${currentProgress} / ${maxProgress}`}
          </Text>
        </View>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    gap: 14,
    marginBottom: 12,
  },
  unlockedCard: {
    backgroundColor: Colors.card,
  },
  lockedCard: {
    backgroundColor: Colors.surfaceLow,
    opacity: 0.85,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
  iconDisc: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  miniCheckBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.card,
  },
  contentWrap: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 15,
    letterSpacing: -0.2,
    flex: 1,
    marginRight: 8,
  },
  tierPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    borderWidth: 1,
  },
  tierText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  description: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.textSecondary,
    marginBottom: 8,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressBarTrack: {
    flex: 1,
    height: 6,
    backgroundColor: Colors.surfaceContainer,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    color: Colors.textMuted,
  },
});

export default AchievementBadge;
