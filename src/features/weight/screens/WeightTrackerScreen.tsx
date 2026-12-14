import React, { useState, useCallback } from 'react';
import { StyleSheet, View, Text, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated from 'react-native-reanimated';
import { Enter, Exit, MotionDurations } from '@/theme/motion';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { Ionicons } from '@expo/vector-icons';
import { ActionIcons } from '@/theme/icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { HeroWeightCard } from '../components/HeroWeightCard';
import { BmiSummaryRow } from '../components/BmiSummaryRow';
import { WeightHistoryCard } from '../components/WeightHistoryCard';
import type { WeightHistoryRow } from '../services/weightHistory';
import { useUndoToast } from '@/hooks/useUndoToast';
import { LogWeightModal } from '../modals/LogWeightModal';
import { WeightGoalSettingsModal } from '../modals/WeightGoalSettingsModal';
import { SlideInSubScreen } from '@/components/common/SlideInSubScreen';
import { useSubScreenStack } from '@/navigation/useSubScreenStack';
import { useBackHandler } from '@/navigation/OverlayContext';
import { WeightHistoryScreen } from './WeightHistoryScreen';
import { WeightReportScreen } from './WeightReportScreen';
import { BmiScreen } from './BmiScreen';
import { useDailyLog, useGoals } from '@/context';
import { kgToDisplay } from '@/utils/units';

const HIT_SLOP_10 = { top: 10, bottom: 10, left: 10, right: 10 };

export interface WeightTrackerScreenProps {
  onBack: () => void;
}

export const WeightTrackerScreen: React.FC<WeightTrackerScreenProps> = ({ onBack }) => {
  const insets = useSafeAreaInsets();
  const reducedMotion = useMotionPreference();
  const { width: screenWidth } = useWindowDimensions();
  const { logWeight, deleteWeightEntry } = useDailyLog();
  const { userGoals } = useGoals();
  const isLbs = userGoals.weightUnit === 'lbs';

  const [isLogModalVisible, setIsLogModalVisible] = useState(false);
  const [isSettingsModalVisible, setIsSettingsModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<WeightHistoryRow | null>(null);

  // History, report and BMI slide over the tracker; back (hardware too) closes the top one first
  const subScreens = useSubScreenStack<'history' | 'report' | 'bmi'>();

  const undo = useUndoToast<{ entry: WeightHistoryRow }>();
  const undoToast = undo.toast;

  // Android back closes the log and settings sheets; with none open it falls through to the
  // sub-screen stack, then to the overlay's own animated close
  useBackHandler(isLogModalVisible || isSettingsModalVisible, () => {
    if (isLogModalVisible) setIsLogModalVisible(false);
    else setIsSettingsModalVisible(false);
    return true;
  });

  const handleEditEntry = useCallback((item: WeightHistoryRow) => {
    setEditingItem(item);
    setIsLogModalVisible(true);
  }, []);

  const handleDeleteEntry = useCallback(
    (item: WeightHistoryRow) => {
      deleteWeightEntry(item.id, item.date);
      undo.show({ entry: item });
    },
    [deleteWeightEntry, undo]
  );

  const handleUndoDelete = useCallback(() => {
    if (!undoToast) return;
    const { entry } = undoToast;
    logWeight(entry.weightKg, entry.date, entry.note, entry.loggedAt, entry.id);
    undo.dismiss();
  }, [undoToast, logWeight, undo]);

  const handlePressSettings = () => {
    setIsSettingsModalVisible(true);
  };

  return (
    <View style={[styles.screenContainer, { paddingTop: 6 }]}>
      <View style={styles.navBar}>
        <View style={styles.navSideWrapper}>
          <Pressable
            style={({ pressed }) => [styles.circleNavBtn, pressed && styles.circleNavBtnPressed]}
            onPress={onBack}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Back to today dashboard"
          >
            <Ionicons name={ActionIcons.back} size={20} color={Colors.iconNavy} />
          </Pressable>
        </View>

        <View style={styles.navCenterWrapper}>
          <Text style={styles.navTitleText}>Weight Tracker</Text>
        </View>

        <View style={styles.navSideWrapperRight}>
          <Pressable
            style={({ pressed }) => [styles.circleNavBtn, pressed && styles.circleNavBtnPressed]}
            onPress={() => subScreens.open('report', { nested: true })}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Weight Report and Analytics"
          >
            <Ionicons name="stats-chart-outline" size={20} color={Colors.iconNavy} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.circleNavBtn, pressed && styles.circleNavBtnPressed]}
            onPress={handlePressSettings}
            hitSlop={HIT_SLOP_10}
            accessibilityRole="button"
            accessibilityLabel="Weight tracker goals and settings"
          >
            <Ionicons name="settings-outline" size={20} color={Colors.iconNavy} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scrollArea}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 32 }]}
        showsVerticalScrollIndicator={false}
        bounces={true}
      >
        <HeroWeightCard
          holdCelebration={isLogModalVisible}
          onPressGoal={handlePressSettings}
          onOpenUpdateModal={() => {
            setEditingItem(null);
            setIsLogModalVisible(true);
          }}
        />

        <BmiSummaryRow onPress={() => subScreens.open('bmi')} />

        <WeightHistoryCard
          onEditEntry={handleEditEntry}
          onDeleteEntry={handleDeleteEntry}
          onViewAll={() => subScreens.open('history')}
        />
      </ScrollView>

      {subScreens.isOpen('history') && (
        <SlideInSubScreen
          isClosing={subScreens.closing === 'history'}
          onClosed={() => subScreens.handleClosed('history')}
          screenWidth={Math.min(screenWidth, 480)}
          zIndex={200}
        >
          <WeightHistoryScreen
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
          zIndex={300}
        >
          <WeightReportScreen onBack={subScreens.close} />
        </SlideInSubScreen>
      )}

      {subScreens.isOpen('bmi') && (
        <SlideInSubScreen
          isClosing={subScreens.closing === 'bmi'}
          onClosed={() => subScreens.handleClosed('bmi')}
          screenWidth={Math.min(screenWidth, 480)}
          zIndex={200}
        >
          <BmiScreen onBack={subScreens.close} />
        </SlideInSubScreen>
      )}

      {undoToast && (
        <Animated.View
          entering={reducedMotion ? undefined : Enter.rise(MotionDurations.standard)}
          exiting={reducedMotion ? undefined : Exit.sink(MotionDurations.standard)}
          style={[styles.toastContainer, { bottom: insets.bottom + 20 }]}
        >
          <View style={styles.toastCard}>
            <View style={styles.toastLeft}>
              <Ionicons name="trash-outline" size={18} color="#94A3B8" />
              <Text accessibilityLiveRegion="polite" style={styles.toastText}>
                Deleted {kgToDisplay(undoToast.entry.weightKg, isLbs ? 'lbs' : 'kg').toFixed(1)}{' '}
                {isLbs ? 'lbs' : 'kg'} entry
              </Text>
            </View>
            <Pressable
              style={({ pressed }) => [styles.undoBtn, pressed && styles.undoBtnPressed]}
              onPress={handleUndoDelete}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Undo weight deletion"
            >
              <Text style={styles.undoBtnText}>Undo</Text>
            </Pressable>
          </View>
        </Animated.View>
      )}

      <LogWeightModal
        visible={isLogModalVisible}
        initialWeight={editingItem ? editingItem.weightKg : undefined}
        initialNote={editingItem ? editingItem.note : undefined}
        targetDate={editingItem ? editingItem.date : undefined}
        targetEntryId={editingItem ? editingItem.id : undefined}
        onDelete={editingItem ? () => handleDeleteEntry(editingItem) : undefined}
        onClose={() => {
          setIsLogModalVisible(false);
          setEditingItem(null);
        }}
      />

      <WeightGoalSettingsModal
        visible={isSettingsModalVisible}
        onClose={() => setIsSettingsModalVisible(false)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#FAF9F6', // App standard warm canvas
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  navSideWrapper: {
    minWidth: 88,
    alignItems: 'flex-start',
  },
  navSideWrapperRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  navCenterWrapper: {
    flex: 1,
    alignItems: 'center',
  },
  navTitleText: {
    fontSize: 18,
    fontFamily: Fonts.urbanist.bold,
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  circleNavBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleNavBtnPressed: {
    opacity: 0.88,
    backgroundColor: Colors.surfaceLow,
    transform: [{ scale: 0.985 }],
  },
  scrollArea: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 4,
  },
  toastContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 100,
  },
  toastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0F172A',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    width: '100%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 6,
  },
  toastLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toastText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.medium,
    color: '#FFFFFF',
  },
  undoBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 10,
  },
  undoBtnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  undoBtnText: {
    fontSize: 13,
    fontFamily: Fonts.urbanist.bold,
    color: '#38BDF8',
  },
});
