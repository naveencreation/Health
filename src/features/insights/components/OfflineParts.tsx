import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { ControlRadii } from '@/theme/controls';

/** The design's crossed wifi glyph (Ionicons has no wifi-off). */
export const OfflineIcon: React.FC<{ size?: number; color: string }> = ({ size = 15, color }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden>
    <Path
      d="M2 8a15 15 0 0 1 20 0M5 12a10 10 0 0 1 5-3m5 1a10 10 0 0 1 4 2M8.5 15.5a5 5 0 0 1 7 0M12 19h.01M3 3l18 18"
      fill="none"
      stroke={color}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/** Shown under the period navigator while the device has no connection. */
export const OfflineBanner: React.FC = () => (
  <View style={styles.banner} accessibilityRole="alert" testID="insights-offline-banner">
    <View style={styles.iconTile}>
      <OfflineIcon size={19} color={P.offlineIcon} />
    </View>
    <View style={styles.text}>
      <Text style={styles.title}>{"You're offline"}</Text>
      <Text style={styles.body}>
        Saved insights are still available. You can keep logging as usual.
      </Text>
    </View>
  </View>
);

/** "Last saved · 13 Dec, 8:40 PM" under the hero. */
export const LastSavedRow: React.FC<{ label: string }> = ({ label }) => (
  <View style={styles.saved} testID="insights-last-saved">
    <Ionicons name="time-outline" size={15} color={P.savedLabel} />
    <Text style={styles.savedText}>{`Last saved · ${label}`}</Text>
  </View>
);

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    marginBottom: 13,
    backgroundColor: P.offlineBannerBg,
    borderWidth: 1,
    borderColor: P.offlineBannerBorder,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  iconTile: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderCurve: 'continuous',
    backgroundColor: P.quietTile,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    elevation: 0,
  },
  text: { flex: 1, minWidth: 0 },
  title: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 13,
    color: P.textStrong,
    marginTop: 1,
    marginBottom: 4,
  },
  body: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 16.5,
    color: P.offlineBody,
  },
  saved: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 10,
    paddingHorizontal: 3,
  },
  savedText: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 11,
    lineHeight: 15.4,
    color: P.savedLabel,
  },
});
