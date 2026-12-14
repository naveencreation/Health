import React, { useState } from 'react';
import { isFutureDate } from '@/utils/dateUtils';
import { StyleSheet, View, Text, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { TopDateStrip } from '@/components/dashboard/TopDateStrip';
import { SlideInSubScreen } from '@/components/common/SlideInSubScreen';
import { useSubScreenStack } from '@/navigation/useSubScreenStack';
import { HeroDropletCard } from '../components/HeroDropletCard';
import { WaterHistoryCard } from '../components/WaterHistoryCard';
import { DailyWaterGoalModal } from '../modals/DailyWaterGoalModal';
import { CupSizeModal } from '../modals/CupSizeModal';
import { HydrationSettingsModal } from '../modals/HydrationSettingsModal';
import { WaterIntakeHistoryScreen } from './WaterIntakeHistoryScreen';
import { WaterReportScreen } from './WaterReportScreen';
import { useDailyLog } from '@/context';
import { useUndoToast } from '@/hooks/useUndoToast';
import { useHydrationPrefs } from '../hooks/useHydrationPrefs';
import { getBeverageName } from '../services/beverages';

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

export interface WaterTrackerScreenProps {
  onBack: () => void;
}

export const WaterTrackerScreen: React.FC<WaterTrackerScreenProps> = ({ onBack }) => {
  const reducedMotion = useMotionPreference();
  const { width: screenWidth } = useWindowDimensions();
  const { selectedDate, dailyLogs, addWater, removeWaterEntry, todayStr } = useDailyLog();

  const currentWater = dailyLogs[selectedDate]?.waterMl ?? 0;

  const [isGoalModalVisible, setIsGoalModalVisible] = useState(false);
  const [isCupModalVisible, setIsCupModalVisible] = useState(false);
  const [isSettingsModalVisible, setIsSettingsModalVisible] = useState(false);
  const undo = useUndoToast<{ amount: number; beverage: string; date: string; id: string }>();
  const undoToast = undo.toast;

  const {
    cupSizeMl,
    beverage: beverageType,
    customPresets,
    selectCup,
    addCustomPreset,
  } = useHydrationPrefs();

  const isFuture = isFutureDate(selectedDate, todayStr);

  // History and report slide over the tracker; back (hardware too) closes the top one first
  const subScreens = useSubScreenStack<'history' | 'report'>();

  const handleDrink = (amount: number, beverage: string) => {
    if (isFuture) return;
    const id = `water_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    addWater(amount, beverage, selectedDate, id);
    undo.show({ amount, beverage, date: selectedDate, id });
  };

  const handleUndo = () => {
    if (!undoToast) return;
    removeWaterEntry(undoToast.id, undoToast.date);
    undo.dismiss();
  };

  const handleDeduct = (amount: number, beverage?: string) => {
    if (isFuture || currentWater <= 0) return;
    const targetBev = beverage || beverageType;
    addWater(-amount, targetBev);
  };

  const handlePressSettings = () => {
    setIsSettingsModalVisible(true);
  };

  return (
    <View style={[styles.rootContainer, { paddingTop: 6 }]}>
      <View style={styles.headerContainer}>
        <View style={styles.headerMainRow}>
          <Pressable
            style={({ pressed }) => [styles.circleNavBtn, pressed && styles.circleNavBtnPressed]}
            onPress={onBack}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Back to today dashboard"
          >
            <Ionicons name="chevron-back" size={20} color={Colors.iconNavy} />
          </Pressable>

          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              Water Tracker
            </Text>
          </View>

          <Pressable
            style={({ pressed }) => [styles.circleNavBtn, pressed && styles.circleNavBtnPressed]}
            onPress={handlePressSettings}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Hydration settings and goals"
          >
            <Ionicons name="settings-outline" size={20} color={Colors.iconNavy} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 24 }]}
        showsVerticalScrollIndicator={false}
        bounces={true}
      >
        <TopDateStrip metric="water" />

        <HeroDropletCard
          cupSize={cupSizeMl}
          beverageType={beverageType}
          isFutureDate={isFuture}
          onDrink={handleDrink}
          onDeduct={handleDeduct}
          onOpenGoalModal={() => setIsGoalModalVisible(true)}
          onOpenCupSelector={() => setIsCupModalVisible(true)}
        />

        <WaterHistoryCard onViewAll={() => subScreens.open('history')} />
      </ScrollView>

      <DailyWaterGoalModal
        visible={isGoalModalVisible}
        onClose={() => setIsGoalModalVisible(false)}
      />

      <CupSizeModal
        visible={isCupModalVisible}
        currentCupSize={cupSizeMl}
        currentBeverage={beverageType}
        customPresets={customPresets}
        onAddCustomPreset={addCustomPreset}
        onClose={() => setIsCupModalVisible(false)}
        onSelect={selectCup}
      />

      <HydrationSettingsModal
        visible={isSettingsModalVisible}
        onClose={() => setIsSettingsModalVisible(false)}
        onOpenGoalModal={() => setIsGoalModalVisible(true)}
      />

      {subScreens.isOpen('history') && (
        <SlideInSubScreen
          isClosing={subScreens.closing === 'history'}
          onClosed={() => subScreens.handleClosed('history')}
          screenWidth={Math.min(screenWidth, 480)}
          zIndex={200}
        >
          <WaterIntakeHistoryScreen
            onBack={subScreens.close}
            onOpenReport={() => subScreens.open('report', { nested: true })}
          />
        </SlideInSubScreen>
      )}

      {subScreens.isOpen('report') && (
        <SlideInSubScreen
          isClosing={subScreens.closing === 'report'}
          onClosed={() => subScreens.handleClosed('report')}
          screenWidth={Math.min(screenWidth, 480)}
          zIndex={220}
        >
          <WaterReportScreen onBack={subScreens.close} />
        </SlideInSubScreen>
      )}

      {undoToast && (
        <View style={[styles.undoToastWrapper, { pointerEvents: 'box-none' as any }]}>
          <Animated.View
            entering={reducedMotion ? undefined : FadeInDown.duration(200)}
            exiting={reducedMotion ? undefined : FadeOutDown.duration(180)}
            style={styles.undoToastCard}
          >
            <View style={styles.undoToastInfo}>
              <Ionicons name="checkmark-circle" size={18} color={Colors.successDark} />
              <Text style={styles.undoToastText} numberOfLines={1}>
                Added {undoToast.amount} mL {getBeverageName(undoToast.beverage)}
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.undoBtn, pressed && styles.btnPressed]}
              onPress={handleUndo}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`Undo adding ${undoToast.amount} mL ${getBeverageName(undoToast.beverage)}`}
            >
              <Ionicons name="arrow-undo" size={13} color={Colors.waterSecondary} />
              <Text style={styles.undoBtnText}>Undo</Text>
            </Pressable>
          </Animated.View>
        </View>
      )}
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
    paddingTop: 6,
    paddingBottom: 4,
    backgroundColor: Colors.background,
  },
  headerMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  circleNavBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  circleNavBtnPressed: {
    opacity: 0.88,
    backgroundColor: Colors.surfaceLow,
    transform: [{ scale: 0.985 }],
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 4,
    gap: 12,
  },
  undoToastWrapper: {
    position: 'absolute',
    bottom: 24,
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 100,
  },
  undoToastCard: {
    backgroundColor: Colors.textPrimary,
    borderRadius: 12,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 16,
    width: '100%',
    maxWidth: 420,
    shadowColor: Colors.textPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
  },
  undoToastInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    marginRight: 10,
  },
  undoToastText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textInverse,
    letterSpacing: -0.2,
  },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  undoBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 12,
    color: Colors.waterSecondary,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
});
