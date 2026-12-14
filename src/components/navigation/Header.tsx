import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { PressableScale } from '@/components/motion/PressableScale';
import Animated, {
  useAnimatedStyle,
  useAnimatedReaction,
  interpolate,
  runOnJS,
  SharedValue,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';
import { useAuth, useGoals, useDailyLog } from '@/context';
import { usePro } from '@/features/subscription';
import { DEFAULT_AVATAR_URL } from '@/data/avatars';
import { UserAvatar } from '@/components/common/UserAvatar';
import { FULL_DAY_NAMES, SHORT_MONTHS, parseDateString } from '@/utils/dateUtils';
import { useReducedMotionPref } from '@/components/motion/useReducedMotionPref';
import { fmtInt } from '@/utils/format';
import { useNotificationFeed } from '@/components/modals/notificationFeed';

interface HeaderProps {
  onSearchPress?: () => void;
  onNotificationsPress?: () => void;
  onAvatarPress?: () => void;
  onSignInPress?: () => void;
  scrollY?: SharedValue<number>;
  /**
   * Optional override. Left out, the header follows `scrollY` itself, so crossing the threshold
   * re-renders only the header and not the screen that owns the scroll view.
   */
  isScrolled?: boolean;
  /** Scroll offset the screen starts at, so a restored tab paints already collapsed. */
  initialScrollOffset?: number;
}

/** Scroll offset past which the header shows its collapsed state */
const COLLAPSE_THRESHOLD = 35;
const AVATAR_SIZE = 54;
const AVATAR_COLLAPSED_SCALE = 0.72;
/** The avatar shrinks around its centre; the text slides left by the width that frees up */
const AVATAR_SHRINK_GAP = (AVATAR_SIZE * (1 - AVATAR_COLLAPSED_SCALE)) / 2;

const HIT_SLOP_6 = { top: 6, bottom: 6, left: 6, right: 6 };
const HIT_SLOP_8 = { top: 8, bottom: 8, left: 8, right: 8 };

const HeaderComponent: React.FC<HeaderProps> = ({
  onSearchPress,
  onNotificationsPress,
  onAvatarPress,
  onSignInPress,
  scrollY,
  isScrolled: isScrolledProp,
  initialScrollOffset = 0,
}) => {
  const { userGoals } = useGoals();
  const { currentUser } = useAuth();
  const { isPro, isEarlyAccess } = usePro();
  const { todayStr, selectedDate, remainingCalories } = useDailyLog();
  const reducedMotion = useReducedMotionPref();
  const [scrolledState, setScrolledState] = useState(initialScrollOffset > COLLAPSE_THRESHOLD);
  useAnimatedReaction(
    () => (scrollY ? scrollY.value > COLLAPSE_THRESHOLD : false),
    (current, previous) => {
      if (previous !== null && current !== previous) runOnJS(setScrolledState)(current);
    },
    [scrollY]
  );
  const isScrolled = isScrolledProp ?? scrolledState;
  const { unreadCount } = useNotificationFeed();

  const isViewingToday = selectedDate === todayStr;

  const formattedDate = useMemo(() => {
    if (!selectedDate) return 'Today';
    const d = parseDateString(selectedDate);
    const dayName = FULL_DAY_NAMES[d.getDay()].slice(0, 3);
    const monthName = SHORT_MONTHS[d.getMonth()];
    const dayNum = d.getDate();
    return isViewingToday ? `Today • ${dayNum} ${monthName}` : `${dayName}, ${dayNum} ${monthName}`;
  }, [selectedDate, isViewingToday]);

  const calLeft = remainingCalories ?? 0;
  const isOverBudget = calLeft < 0;

  // 60fps UI-thread driven morphing styles
  const avatarStyle = useAnimatedStyle(() => ({
    transform: [
      {
        scale: reducedMotion
          ? 1
          : scrollY
            ? interpolate(scrollY.value, [0, 45], [1, AVATAR_COLLAPSED_SCALE], 'clamp')
            : 1,
      },
    ],
  }));

  // Follows the avatar's shrink so no gap opens between it and the text
  const textZoneStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          !reducedMotion && scrollY
            ? interpolate(scrollY.value, [0, 45], [0, -AVATAR_SHRINK_GAP], 'clamp')
            : 0,
      },
    ],
  }));

  const welcomeStyle = useAnimatedStyle(() => ({
    opacity: reducedMotion
      ? isScrolled
        ? 0
        : 1
      : scrollY
        ? interpolate(scrollY.value, [0, 25], [1, 0], 'clamp')
        : 1,
    transform: [
      {
        translateY:
          !reducedMotion && scrollY ? interpolate(scrollY.value, [0, 25], [0, -6], 'clamp') : 0,
      },
    ],
  }));

  const collapsedStyle = useAnimatedStyle(() => ({
    opacity: reducedMotion
      ? isScrolled
        ? 1
        : 0
      : scrollY
        ? interpolate(scrollY.value, [20, 45], [0, 1], 'clamp')
        : 0,
    transform: [
      {
        translateY:
          !reducedMotion && scrollY ? interpolate(scrollY.value, [20, 45], [6, 0], 'clamp') : 0,
      },
    ],
  }));

  return (
    <View style={styles.headerWrapper}>
      <View style={styles.topBar}>
        <View style={styles.userSection}>
          <Animated.View style={avatarStyle}>
            <PressableScale
              size="small"
              style={styles.avatarContainer}
              onPress={onAvatarPress}
              hitSlop={HIT_SLOP_6}
              accessibilityRole="button"
              accessibilityLabel="Open profile"
            >
              <Ionicons
                name="person"
                size={24}
                color={Colors.textMuted}
                style={styles.avatarPlaceholder}
              />
              <UserAvatar avatarUrl={userGoals.avatarUrl || DEFAULT_AVATAR_URL} size={51} />
            </PressableScale>
          </Animated.View>

          <Animated.View style={[styles.textMorphZone, textZoneStyle]}>
            <Animated.View
              style={[
                styles.welcomeStack,
                welcomeStyle,
                { pointerEvents: isScrolled ? 'none' : 'auto' },
              ]}
            >
              <View style={styles.welcomeRow}>
                <Text style={styles.welcomeText} maxFontSizeMultiplier={1.15}>
                  Welcome
                </Text>
                {isPro && !isEarlyAccess ? (
                  <View style={styles.proTag} accessibilityLabel="Nomzo Pro Member">
                    <Ionicons
                      name="sparkles"
                      size={10}
                      color={Colors.warningDark}
                      style={styles.proTagIcon}
                    />
                    <Text style={styles.proTagText}>PRO ✦</Text>
                  </View>
                ) : currentUser?.isGuest ? (
                  <View style={styles.guestTag}>
                    <Text style={styles.guestTagText}>Guest</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.userNameText} numberOfLines={1} maxFontSizeMultiplier={1.15}>
                {currentUser?.name ||
                  userGoals.name ||
                  (currentUser?.isGuest ? 'Guest Explorer' : 'User')}
              </Text>
            </Animated.View>

            {scrollY ? (
              <Animated.View
                style={[
                  styles.collapsedHudStack,
                  collapsedStyle,
                  { pointerEvents: isScrolled ? 'auto' : 'none' },
                ]}
              >
                <Text style={styles.collapsedDateText} numberOfLines={1}>
                  {formattedDate}
                </Text>
                <View
                  style={[
                    styles.caloriePill,
                    isOverBudget ? styles.caloriePillOver : styles.caloriePillOk,
                  ]}
                >
                  <Text
                    style={[
                      styles.calorieText,
                      isOverBudget ? styles.calorieTextOver : styles.calorieTextOk,
                    ]}
                    numberOfLines={1}
                  >
                    {calLeft >= 0
                      ? `${fmtInt(calLeft)} kcal left`
                      : `${fmtInt(Math.abs(calLeft))} kcal over`}
                  </Text>
                </View>
              </Animated.View>
            ) : null}
          </Animated.View>
        </View>

        <View style={styles.actionButtonsRow}>
          <PressableScale
            size="small"
            style={styles.circleButton}
            onPress={onSearchPress}
            hitSlop={HIT_SLOP_8}
            accessibilityRole="button"
            accessibilityLabel="Log food"
          >
            <Ionicons name="restaurant-outline" size={18} color={Colors.iconNavy} />
          </PressableScale>

          <PressableScale
            size="small"
            style={styles.circleButton}
            onPress={onNotificationsPress}
            hitSlop={HIT_SLOP_8}
            accessibilityRole="button"
            accessibilityLabel={
              unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
            }
          >
            <Ionicons name="notifications-outline" size={18} color={Colors.iconNavy} />
            {unreadCount > 0 ? <View style={styles.unreadDot} /> : null}
          </PressableScale>
        </View>
      </View>

      {currentUser?.isGuest && onSignInPress ? (
        <Pressable
          style={({ pressed }) => [styles.guestBanner, pressed ? styles.guestBannerPressed : null]}
          onPress={onSignInPress}
          accessibilityRole="button"
          accessibilityLabel="Guest Mode, tap to sign in or create account"
        >
          <View style={styles.guestBannerLeft}>
            <Ionicons name="sparkles" size={14} color={Colors.warningDark} />
            <Text style={styles.guestBannerText}>
              Guest Mode • <Text style={styles.guestBannerBold}>Sign In / Create Account</Text>
            </Text>
          </View>
          <Ionicons name="arrow-forward" size={14} color={Colors.warningDark} />
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  headerWrapper: {
    backgroundColor: Colors.background,
    zIndex: 10,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    minHeight: 60,
  },
  userSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  avatarContainer: {
    width: 54,
    height: 54,
    borderRadius: 27,
    overflow: 'hidden',
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.borderSubtle,
    elevation: 0,
    shadowOpacity: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholder: {
    position: 'absolute',
  },
  textMorphZone: {
    marginLeft: 10,
    flex: 1,
    height: 44,
    justifyContent: 'center',
    position: 'relative',
  },
  welcomeStack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  welcomeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  welcomeText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    lineHeight: 17,
    color: Colors.textSecondary,
    letterSpacing: -0.1,
  },
  guestTag: {
    backgroundColor: Colors.carbsLight,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
    borderCurve: 'continuous',
  },
  guestTagText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 10,
    color: Colors.carbsDark,
  },
  proTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.carbsLight,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.carbsBorder,
    gap: 3,
  },
  proTagIcon: {
    marginTop: 0.5,
  },
  proTagText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 10,
    color: Colors.warningDark,
    letterSpacing: 0.3,
  },
  userNameText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 20,
    lineHeight: 25,
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  collapsedHudStack: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  collapsedDateText: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: Colors.textPrimary,
    flexShrink: 1,
  },
  caloriePill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 7.5,
    paddingVertical: 3,
    borderRadius: 10,
    borderCurve: 'continuous',
    gap: 4.5,
  },
  caloriePillOk: {
    backgroundColor: Colors.fatLight,
    borderWidth: 1,
    borderColor: Colors.burnBorder,
  },
  caloriePillOver: {
    backgroundColor: Colors.errorLight,
    borderWidth: 1,
    borderColor: Colors.dangerLight,
  },
  calorieDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  calorieDotOk: {
    backgroundColor: Colors.primary,
  },
  calorieDotOver: {
    backgroundColor: Colors.danger,
  },
  calorieText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
  },
  calorieTextOk: {
    color: Colors.primaryDark,
  },
  calorieTextOver: {
    color: Colors.dangerDark,
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.borderSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    elevation: 0,
    shadowOpacity: 0,
  },
  unreadDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.danger,
    borderWidth: 1.5,
    borderColor: Colors.card,
  },
  guestBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.carbsLight,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.carbsLight,
    marginHorizontal: 16,
    borderRadius: 10,
    borderCurve: 'continuous',
    marginBottom: 6,
  },
  guestBannerPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.99 }],
  },
  guestBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  guestBannerText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.carbsDark,
  },
  guestBannerBold: {
    fontFamily: Fonts.urbanist.semiBold,
    color: Colors.warningDark,
    textDecorationLine: 'underline',
  },
});

export const Header = React.memo(HeaderComponent);
