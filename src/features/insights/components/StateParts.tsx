import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';

/** The dark call-to-action of the first-time, empty-period and goals-missing states. */
export const DarkButton: React.FC<{
  label: string;
  onPress: () => void;
  testID: string;
  /** Hero buttons are centred with the label beside the arrow; the banner's spreads them */
  variant?: 'hero' | 'banner';
}> = ({ label, onPress, testID, variant = 'hero' }) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    testID={testID}
    style={[styles.button, variant === 'banner' ? styles.buttonBanner : styles.buttonHero]}
  >
    <Text style={[styles.buttonText, variant === 'banner' && styles.buttonTextBanner]}>
      {label}
    </Text>
    <Ionicons
      name="arrow-forward"
      size={15}
      color={variant === 'banner' ? P.card : P.primaryButtonText}
    />
  </Pressable>
);

/** The "Set goal ›" link of a card without a goal. */
export const SetGoalLink: React.FC<{ onPress: () => void; testID: string; label?: string }> = ({
  onPress,
  testID,
  label = 'Set goal',
}) => (
  <Pressable
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label}
    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    testID={testID}
    style={styles.link}
  >
    <Text style={styles.linkText}>{label}</Text>
    <Ionicons name="chevron-forward" size={13} color={P.goalLink} />
  </Pressable>
);

/** The dark coach card that only informs: it is not a button. */
export const CoachInfoCard: React.FC<{ title: string; body: string }> = ({ title, body }) => (
  <View style={styles.info} testID="insights-coach-info">
    <View style={styles.infoAvatar}>
      <Svg viewBox="0 0 48 48" width={31} height={31}>
        <Path d="M24 6Q25 21 42 24Q25 27 24 42Q21 27 6 24Q21 21 24 6Z" fill={P.riaSpark} />
        <Circle cx={36} cy={10} r={3} fill={P.riaSparkDot} />
      </Svg>
    </View>
    <View style={styles.infoText}>
      <Text style={styles.infoTitle}>{title}</Text>
      <Text style={styles.infoBody}>{body}</Text>
    </View>
  </View>
);

/** Partial data: missing entries are never counted as zero. */
export const PartialNotice: React.FC<{ periodWord: string }> = ({ periodWord }) => (
  <View style={styles.notice} testID="insights-partial-notice">
    <View style={styles.noticeIcon}>
      <Ionicons name="calendar-outline" size={15} color={P.noticeIcon} />
    </View>
    <View style={styles.noticeText}>
      <Text style={styles.noticeTitle}>{`Your ${periodWord} is still taking shape`}</Text>
      <Text style={styles.noticeBody}>Missing entries are not counted as zero.</Text>
    </View>
  </View>
);

/** Goals missing: invites the user to pick targets. */
export const GoalBanner: React.FC<{
  setCount: number;
  total: number;
  onExplore: () => void;
}> = ({ setCount, total, onExplore }) => (
  <View style={styles.banner} testID="insights-goal-banner">
    <View style={styles.bannerHead}>
      <View style={styles.bannerTitle}>
        <View style={styles.bannerTile}>
          <Ionicons name="trending-up-outline" size={15} color={P.tileIcon} />
        </View>
        <Text style={styles.bannerTitleText}>Make it personal</Text>
      </View>
      <Text style={styles.bannerCount}>{`${setCount} of ${total} goals set`}</Text>
    </View>
    <Text style={styles.bannerBody}>
      Choose targets that fit your routine. You can always change them later.
    </Text>
    <DarkButton
      label="Explore your goals"
      onPress={onExplore}
      testID="insights-goal-explore"
      variant="banner"
    />
  </View>
);

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    elevation: 0,
  },
  buttonHero: {
    marginTop: 17,
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: ControlRadii.button,
    borderCurve: 'continuous',
    backgroundColor: P.primaryButton,
  },
  buttonBanner: {
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: ControlRadii.button,
    borderCurve: 'continuous',
    backgroundColor: P.goalButton,
  },
  buttonText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: P.primaryButtonText },
  buttonTextBanner: { fontSize: 12, color: P.card },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkText: { fontFamily: Fonts.urbanist.bold, fontSize: 11, color: P.goalLink },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 15,
    padding: 15,
    backgroundColor: P.ria,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  infoAvatar: {
    width: 39,
    height: 39,
    borderRadius: 20,
    backgroundColor: P.riaAvatar,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    elevation: 0,
  },
  infoText: { flex: 1, minWidth: 0 },
  infoTitle: { fontFamily: Fonts.urbanist.semiBold, fontSize: 13, color: P.riaText },
  infoBody: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16,
    color: P.riaMuted,
    marginTop: 4,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: P.noticeBorder,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    backgroundColor: P.noticeBg,
    elevation: 0,
  },
  noticeIcon: {
    width: 31,
    height: 31,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: P.noticeIconBg,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  noticeText: { flex: 1, minWidth: 0 },
  noticeTitle: { fontFamily: Fonts.urbanist.bold, fontSize: 12, color: P.textHead },
  noticeBody: { fontFamily: Fonts.urbanist.regular, fontSize: 11, lineHeight: 16, color: P.muted },
  banner: {
    marginTop: 12,
    padding: 14,
    backgroundColor: P.card,
    borderWidth: 1,
    borderColor: P.bannerBorder,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  bannerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bannerTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  bannerTile: {
    width: 30,
    height: 30,
    borderRadius: 9,
    borderCurve: 'continuous',
    backgroundColor: P.tile,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  bannerTitleText: { fontFamily: Fonts.urbanist.bold, fontSize: 13, color: P.textStrong },
  bannerCount: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.goalMuted },
  bannerBody: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    lineHeight: 18,
    color: P.muted,
    marginTop: 4,
    marginBottom: 12,
  },
});
