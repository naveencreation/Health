import React, { useState } from 'react';
import { StyleSheet, View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlHeights, ControlRadii } from '@/theme/controls';
import { haptics } from '@/utils/haptics';
import { OnboardingHeader } from '../components/OnboardingHeader';
import { RiaReplyBubble } from '../components/RiaReplyBubble';
import { ActivityLevel } from '@/services/domain/plan';
import { ACTIVITY_TITLES, activityReply } from '../services/onboardingCopy';

interface ActivityLevelScreenProps {
  onBack?: () => void;
  onContinue: (activityLevel: ActivityLevel) => void;
  onSkip?: () => void;
  initialActivityLevel?: ActivityLevel;
  sectionIndex?: number;
  totalSections?: number;
  sectionProgress?: number;
}

interface ActivityOption {
  id: ActivityLevel;
  title: string;
  subtitle: string;
  iconName: keyof typeof Ionicons.glyphMap;
}

const ACTIVITY_OPTIONS: ActivityOption[] = [
  {
    id: 'sedentary',
    title: ACTIVITY_TITLES.sedentary,
    subtitle: 'Desk job, little exercise',
    iconName: 'desktop-outline',
  },
  {
    id: 'lightly_active',
    title: ACTIVITY_TITLES.lightly_active,
    subtitle: 'Walks, 1–3 workouts a week',
    iconName: 'walk-outline',
  },
  {
    id: 'moderately_active',
    title: ACTIVITY_TITLES.moderately_active,
    subtitle: '3–5 workouts a week',
    iconName: 'pulse-outline',
  },
  {
    id: 'very_active',
    title: ACTIVITY_TITLES.very_active,
    subtitle: 'Daily training, manual job',
    iconName: 'bicycle-outline',
  },
];

export const ActivityLevelScreen: React.FC<ActivityLevelScreenProps> = ({
  onBack,
  onContinue,
  onSkip,
  initialActivityLevel,
  sectionIndex = 1,
  totalSections = 4,
  sectionProgress = 1.0,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<ActivityLevel | null>(
    initialActivityLevel ?? null
  );
  const handleSelectOption = (option: ActivityOption) => {
    haptics.selection();
    setSelectedLevel(option.id);
  };

  const handleContinue = () => {
    if (!selectedLevel) return;
    haptics.selection();
    onContinue(selectedLevel);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.phoneFrame}>
        <OnboardingHeader
          onBack={onBack}
          onSkip={onSkip}
          sectionIndex={sectionIndex}
          totalSections={totalSections}
          sectionProgress={sectionProgress}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.question} accessibilityRole="header" maxFontSizeMultiplier={1.3}>
            How active is a normal week?
          </Text>
          <Text style={styles.subtitle}>
            Count your job and workouts together. Pick the closest.
          </Text>

          <View style={styles.list} accessibilityRole="radiogroup">
            {ACTIVITY_OPTIONS.map(option => {
              const selected = selectedLevel === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => handleSelectOption(option)}
                  style={({ pressed }) => [
                    styles.card,
                    selected && styles.cardSelected,
                    pressed && styles.cardPressed,
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, checked: selected }}
                  accessibilityLabel={`${option.title}, ${option.subtitle}`}
                  testID={`activity-card-${option.id}`}
                >
                  <View style={[styles.iconTile, selected && styles.iconTileSelected]}>
                    <Ionicons
                      name={option.iconName}
                      size={22}
                      color={selected ? Colors.primaryDeep : Colors.textPrimary}
                    />
                  </View>

                  <View style={styles.cardText}>
                    <Text style={styles.cardTitle} maxFontSizeMultiplier={1.3}>
                      {option.title}
                    </Text>
                    <Text style={styles.cardSubtitle} maxFontSizeMultiplier={1.3}>
                      {option.subtitle}
                    </Text>
                  </View>

                  <View style={[styles.radio, selected && styles.radioSelected]}>
                    {selected ? (
                      <Ionicons name="checkmark" size={14} color={Colors.textInverse} />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          {selectedLevel ? (
            <RiaReplyBubble
              replayKey={selectedLevel}
              startVisible={Boolean(initialActivityLevel)}
              testID="activity-ria-reply"
            >
              {activityReply(selectedLevel)}
            </RiaReplyBubble>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable
            onPress={handleContinue}
            disabled={!selectedLevel}
            style={({ pressed }) => [
              styles.continueButton,
              !selectedLevel && styles.continueButtonDisabled,
              pressed && styles.continueButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Continue"
            accessibilityState={{ disabled: !selectedLevel }}
            testID="activity-continue-button"
          >
            <Text style={[styles.continueText, !selectedLevel && styles.continueTextDisabled]}>
              Continue
            </Text>
            {selectedLevel ? (
              <Ionicons name="arrow-forward" size={18} color={Colors.textInverse} />
            ) : null}
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  phoneFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: 22,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 22,
    paddingBottom: 20,
  },
  question: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.8,
    color: Colors.textPrimary,
  },
  subtitle: {
    marginTop: 8,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.textSecondary,
  },
  list: {
    marginTop: 22,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 72,
    paddingVertical: 13,
    paddingHorizontal: 14,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    borderRadius: 10,
    borderCurve: 'continuous',
    elevation: 0,
  },
  cardSelected: {
    borderWidth: 1.5,
    borderColor: Colors.primary,
    paddingVertical: 12.5,
    paddingHorizontal: 13.5,
  },
  cardPressed: {
    opacity: 0.95,
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.borderLight,
  },
  iconTileSelected: {
    backgroundColor: Colors.primaryLight,
  },
  cardText: {
    flex: 1,
  },
  cardTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 16.5,
    color: Colors.textPrimary,
  },
  cardSubtitle: {
    marginTop: 2,
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13.5,
    color: Colors.textMuted,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: Colors.borderInset,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  footer: {
    paddingTop: 12,
    paddingBottom: 16,
  },
  continueButton: {
    height: ControlHeights.button + 4,
    borderRadius: ControlRadii.button,
    borderCurve: 'continuous',
    backgroundColor: Colors.textPrimary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 0,
  },
  continueButtonDisabled: {
    backgroundColor: Colors.borderInset,
  },
  continueButtonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  continueText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 17,
    color: Colors.textInverse,
  },
  continueTextDisabled: {
    color: Colors.textMuted,
  },
});
