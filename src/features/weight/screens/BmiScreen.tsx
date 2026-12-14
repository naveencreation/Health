import React from 'react';
import { StyleSheet, View, Text, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { IconSizes, ActionIcons } from '@/theme/icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { DeferUntilOpened } from '@/components/common/SlideInSubScreen';
import { BmiSection } from '../components/BmiSection';

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

export interface BmiScreenProps {
  onBack: () => void;
}

/** The BMI details: gauge, category scale, what it means and the height and weight used. */
export const BmiScreen: React.FC<BmiScreenProps> = ({ onBack }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.rootContainer, { paddingTop: 6 }]} testID="bmi-screen">
      <View style={styles.headerContainer}>
        <View style={styles.headerMainRow}>
          <View style={styles.headerSide}>
            <Pressable
              style={({ pressed }) => [styles.navCircleBtn, pressed && styles.btnPressed]}
              onPress={onBack}
              hitSlop={HIT_SLOP_10}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Ionicons name={ActionIcons.back} size={IconSizes.standard} color={Colors.iconNavy} />
            </Pressable>
          </View>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle} numberOfLines={1} accessibilityRole="header">
              BMI
            </Text>
          </View>

          <View style={styles.headerSide} />
        </View>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
      >
        <DeferUntilOpened>
          <BmiSection embedded />
        </DeferUntilOpened>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  headerContainer: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 8,
  },
  headerMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  headerSide: {
    width: 44,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  navCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 4,
  },
});
