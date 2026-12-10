import React, { useState, useMemo } from 'react';
import { resolveGoals } from '@/services/domain/goals';
import { View, Text, StyleSheet, Modal, Pressable, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { useGoals, useAuth, useDailyLog } from '@/context';
import { useMotionPreference } from '@/hooks/useMotionPreference';
import { fmtInt } from '@/utils/format';
import { useOptionalOverlay } from '@/navigation/OverlayContext';
import type { ActiveModal } from '@/navigation/types';

interface NotificationItem {
  id: string;
  type: 'streak' | 'water' | 'calorie' | 'step';
  title: string;
  description: string;
  timeAgo: string;
  isUnread: boolean;
  accentColor: string;
  tintColor: string;
  iconName: keyof typeof Ionicons.glyphMap;
  /** Where tapping the card goes; null closes the sheet. Same targets as a tapped reminder. */
  target: ActiveModal | null;
}

interface NotificationModalProps {
  visible: boolean;
  onClose: () => void;
}

const NotificationModalComponent: React.FC<NotificationModalProps> = ({ visible, onClose }) => {
  const reducedMotion = useMotionPreference();
  const insets = useSafeAreaInsets();
  const overlay = useOptionalOverlay();
  const { userGoals } = useGoals();
  const { currentUser } = useAuth();
  const { currentLog, remainingCalories } = useDailyLog();

  const firstName = (currentUser?.name || userGoals.name || 'there').split(' ')[0];

  const dynamicNotifications = useMemo((): NotificationItem[] => {
    const notifs: NotificationItem[] = [];

    // Streak notification: only show if user has a meaningful streak
    const streak = userGoals.streakDays || 0;
    if (streak >= 3) {
      notifs.push({
        id: 'n_streak',
        type: 'streak',
        title: `${streak}-day streak`,
        description: `Outstanding discipline, ${firstName}! You have logged your meals for ${streak} days straight. Keep going!`,
        timeAgo: 'Today',
        isUnread: true,
        accentColor: Colors.warningDark,
        tintColor: Colors.warningLight,
        iconName: 'flame',
        target: { type: 'foodLog' },
      });
    }

    const waterMl = currentLog.waterMl || 0;
    const waterGoal = resolveGoals(userGoals).waterGoalMl;
    if (waterMl < waterGoal) {
      const pct = Math.round((waterMl / waterGoal) * 100);
      notifs.push({
        id: 'n_water',
        type: 'water',
        title: 'Hydration check-in',
        description: `You're at ${fmtInt(waterMl)} mL of your ${fmtInt(waterGoal)} mL target (${pct}%). Tap to log a drink.`,
        timeAgo: 'Now',
        isUnread: waterMl === 0,
        accentColor: Colors.water,
        tintColor: Colors.waterLight,
        iconName: 'water',
        target: { type: 'waterTracker' },
      });
    } else {
      notifs.push({
        id: 'n_water_done',
        type: 'water',
        title: 'Hydration goal hit',
        description: `Amazing, ${firstName}! You've reached your ${fmtInt(waterGoal)} mL water goal for today.`,
        timeAgo: 'Today',
        isUnread: false,
        accentColor: Colors.water,
        tintColor: Colors.waterLight,
        iconName: 'water',
        target: { type: 'waterTracker' },
      });
    }

    const budget = resolveGoals(userGoals).dailyCalorieBudget;
    if (remainingCalories > 0 && remainingCalories < budget) {
      notifs.push({
        id: 'n_cals',
        type: 'calorie',
        title: 'Calorie budget update',
        description: `${fmtInt(remainingCalories)} kcal left today, out of your ${fmtInt(budget)} kcal budget. Tap to log a meal.`,
        timeAgo: 'Today',
        isUnread: false,
        accentColor: Colors.primary,
        tintColor: Colors.primaryLight,
        iconName: 'pie-chart',
        target: { type: 'foodLog' },
      });
    } else if (remainingCalories <= 0) {
      notifs.push({
        id: 'n_cals_over',
        type: 'calorie',
        title: 'Calorie budget reached',
        description: `You've hit your ${fmtInt(budget)} kcal budget for today. Light snacks like fruits or salads are a safe choice now.`,
        timeAgo: 'Today',
        isUnread: true,
        accentColor: Colors.primary,
        tintColor: Colors.primaryLight,
        iconName: 'pie-chart',
        target: null,
      });
    }

    const steps = currentLog.steps || 0;
    const stepGoal = resolveGoals(userGoals).stepGoal;
    if (steps > 0 && steps < stepGoal) {
      const stepsLeft = stepGoal - steps;
      notifs.push({
        id: 'n_steps',
        type: 'step',
        title: 'Step goal progress',
        description: `You've reached ${fmtInt(steps)} steps today. Just ${fmtInt(stepsLeft)} more to hit your ${fmtInt(stepGoal)} step goal!`,
        timeAgo: 'Today',
        isUnread: false,
        accentColor: Colors.steps,
        tintColor: Colors.stepsLight,
        iconName: 'footsteps',
        target: { type: 'stepTracker' },
      });
    } else if (steps >= stepGoal) {
      notifs.push({
        id: 'n_steps_done',
        type: 'step',
        title: 'Step goal achieved',
        description: `Incredible, ${firstName}! You've hit ${fmtInt(steps)} steps today, so your ${fmtInt(stepGoal)} step goal is done.`,
        timeAgo: 'Today',
        isUnread: true,
        accentColor: Colors.steps,
        tintColor: Colors.stepsLight,
        iconName: 'footsteps',
        target: { type: 'stepTracker' },
      });
    }

    return notifs;
  }, [firstName, userGoals, currentLog, remainingCalories]);

  // The list is derived from live data on every render; only what the user dismissed or read is
  // remembered (by id), so new items still appear after the data changes.
  const [readIds, setReadIds] = useState<ReadonlySet<string>>(() => new Set());
  const [clearedIds, setClearedIds] = useState<ReadonlySet<string>>(() => new Set());

  const notifications = useMemo(
    () =>
      dynamicNotifications
        .filter(n => !clearedIds.has(n.id))
        .map(n => (readIds.has(n.id) ? { ...n, isUnread: false } : n)),
    [dynamicNotifications, readIds, clearedIds]
  );

  const markAllAsRead = () => {
    setReadIds(new Set(dynamicNotifications.map(n => n.id)));
  };

  const clearAll = () => {
    setClearedIds(new Set(dynamicNotifications.map(n => n.id)));
  };

  const openItem = (item: NotificationItem) => {
    if (item.target && overlay) overlay.openModal(item.target);
    else onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType={reducedMotion ? 'none' : 'slide'}
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <Pressable
          style={styles.backdropDismiss}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notifications backdrop"
        />
        <View style={styles.sheetContainer}>
          <View style={styles.handleContainer}>
            <View style={styles.dragHandle} />
          </View>
          <View style={styles.header}>
            <View style={styles.headerTitleBlock}>
              <Text style={styles.headerTitle}>Notifications</Text>
              <Text style={styles.headerSubtitle}>
                {notifications.length > 0
                  ? `${notifications.length} ${notifications.length === 1 ? 'update' : 'updates'}`
                  : 'No notifications'}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.closeBtn, pressed ? styles.pressedCloseBtn : null]}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel="Close notifications"
            >
              <Ionicons name="close" size={24} color={Colors.textPrimary} />
            </Pressable>
          </View>

          {notifications.length > 0 ? (
            <View style={styles.actionsRow}>
              <Pressable
                onPress={markAllAsRead}
                style={({ pressed }) => [styles.actionBtn, pressed ? styles.pressedSubtle : null]}
                accessibilityRole="button"
                accessibilityLabel="Mark all notifications as read"
              >
                <Text style={styles.actionBtnText}>Mark all read</Text>
              </Pressable>
              <Pressable
                onPress={clearAll}
                style={({ pressed }) => [styles.actionBtn, pressed ? styles.pressedSubtle : null]}
                accessibilityRole="button"
                accessibilityLabel="Clear all notifications"
              >
                <Text style={styles.actionBtnText}>Clear all</Text>
              </Pressable>
            </View>
          ) : null}

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[styles.content, { paddingBottom: 40 + insets.bottom }]}
          >
            {notifications.length === 0 ? (
              <View style={styles.emptyState}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons
                    name="notifications-off-outline"
                    size={32}
                    color={Colors.textSecondary}
                  />
                </View>
                <Text style={styles.emptyTitle}>All caught up</Text>
                <Text style={styles.emptyDesc}>
                  Nothing new right now. Log a meal or a glass of water to keep your day on track.
                </Text>
                <Pressable
                  onPress={() => openItem({ target: { type: 'foodLog' } } as NotificationItem)}
                  style={({ pressed }) => [styles.emptyCta, pressed ? styles.pressedSubtle : null]}
                  accessibilityRole="button"
                  accessibilityLabel="Log a meal"
                >
                  <Text style={styles.emptyCtaText}>Log a meal</Text>
                </Pressable>
              </View>
            ) : (
              notifications.map(item => (
                <Pressable
                  key={item.id}
                  onPress={() => openItem(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.title}. ${item.description}`}
                  style={({ pressed }) => [
                    styles.notifCard,
                    item.isUnread ? styles.notifCardUnread : null,
                    pressed ? styles.pressedSubtle : null,
                  ]}
                >
                  <View style={[styles.iconBox, { backgroundColor: item.tintColor }]}>
                    <Ionicons name={item.iconName} size={20} color={item.accentColor} />
                  </View>

                  <View style={styles.notifMain}>
                    <View style={styles.notifTopRow}>
                      <Text style={styles.notifTitle}>{item.title}</Text>
                      <Text style={styles.timeAgo}>{item.timeAgo}</Text>
                    </View>
                    <Text style={styles.notifDesc}>{item.description}</Text>
                  </View>

                  {item.isUnread ? <View style={styles.unreadDot} /> : null}
                </Pressable>
              ))
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    zIndex: 9999,
  },
  backdropDismiss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheetContainer: {
    width: '100%',
    maxWidth: 480,
    height: '86%',
    maxHeight: 720,
    backgroundColor: '#FAFAFA',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    borderCurve: 'continuous',
    overflow: 'hidden',
    elevation: 0,
    zIndex: 10000,
  },
  handleContainer: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
    backgroundColor: '#FFFFFF',
  },
  dragHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressedCloseBtn: {
    opacity: 0.88,
    backgroundColor: Colors.surfaceContainer,
    transform: [{ scale: 0.985 }],
  },
  headerSpacer: {
    width: 44,
  },
  headerTitleCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  headerSubtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  headerTitleBlock: {
    flex: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingTop: 4,
    backgroundColor: Colors.card,
  },
  actionBtn: {
    minHeight: 44,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCta: {
    marginTop: 16,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 14,
    color: Colors.onPrimary,
  },
  pressedActionBtn: {
    opacity: 0.88,
    backgroundColor: '#F1F5F9',
    transform: [{ scale: 0.98 }],
  },
  actionBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.primary,
  },
  content: {
    padding: 16,
  },
  notifCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderCurve: 'continuous',
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    alignItems: 'flex-start',
    elevation: 0,
    shadowOpacity: 0,
  },
  notifCardUnread: {
    borderColor: 'rgba(244, 117, 81, 0.3)',
    backgroundColor: '#FFFBF9',
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  iconBoxStreak: {
    backgroundColor: 'rgba(234, 88, 12, 0.12)',
  },
  iconBoxWater: {
    backgroundColor: 'rgba(37, 99, 235, 0.12)',
  },
  iconBoxCalorie: {
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
  },
  iconBoxStep: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
  },
  iconBoxDefault: {
    backgroundColor: '#F1F5F9',
  },
  notifMain: {
    flex: 1,
  },
  notifTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  notifTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textPrimary,
    flex: 1,
    paddingRight: 6,
  },
  timeAgo: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 10,
    color: '#94A3B8',
  },
  notifDesc: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.primary,
    marginLeft: 8,
    marginTop: 6,
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    paddingVertical: 10,
  },
  pressedSubtle: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  trashIcon: {
    marginRight: 4,
  },
  clearAllText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: '#94A3B8',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 18,
    color: Colors.textPrimary,
  },
  emptyDesc: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
    paddingHorizontal: 20,
  },
});

export const NotificationModal = React.memo(NotificationModalComponent);
