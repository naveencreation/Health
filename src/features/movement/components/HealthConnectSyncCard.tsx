import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { haptics } from '@/utils/haptics';
import { Fonts } from '@/theme/typography';
import { Colors } from '@/theme/colors';

const HEALTH_CONNECT_LOGO = require('../../../../assets/health_connect_logo.webp');

export interface HealthConnectSyncCardProps {
  isConnected: boolean;
  loading?: boolean;
  syncedCount?: number;
  feedbackMessage?: string;
  onConnect: () => void;
  onOpenSettings?: () => void;
  style?: StyleProp<ViewStyle>;
}

export const HealthConnectSyncCard: React.FC<HealthConnectSyncCardProps> = ({
  isConnected,
  loading = false,
  syncedCount = 0,
  feedbackMessage,
  onConnect,
  onOpenSettings,
  style,
}) => {
  const handleConnectPress = () => {
    haptics.impactLight();
    onConnect();
  };

  const handleSettingsPress = () => {
    haptics.impactLight();
    if (onOpenSettings) onOpenSettings();
  };

  // State 2: Once Connected — Minimalist Status Bar (~48px)
  if (isConnected) {
    return (
      <View style={[styles.wrapper, style]}>
        <Pressable
          style={({ pressed }) => [styles.connectedBar, pressed && styles.barPressed]}
          onPress={handleSettingsPress}
          accessibilityRole="button"
          accessibilityLabel="Manage Health Connect settings"
        >
          <View style={styles.connectedLeft}>
            <Image
              source={HEALTH_CONNECT_LOGO}
              style={styles.logoConnected}
              contentFit="contain"
              accessibilityLabel="Health Connect logo"
            />
            <View style={styles.pulseDot} />
            <Text style={styles.connectedTitle}>Health Connect Active</Text>
          </View>

          <View style={styles.connectedRight}>
            {syncedCount > 0 ? (
              <View style={styles.stepsBadge}>
                <Text style={styles.stepsBadgeText}>✓ {syncedCount.toLocaleString()} steps</Text>
              </View>
            ) : null}

            <Pressable
              style={({ pressed }) => [styles.syncIconBtn, pressed && styles.btnPressed]}
              onPress={handleConnectPress}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Sync steps data now"
            >
              {loading ? (
                <ActivityIndicator size="small" color={Colors.textPrimary} />
              ) : (
                <Ionicons name="sync-outline" size={18} color={Colors.textPrimary} />
              )}
            </Pressable>
          </View>
        </Pressable>

        {/* Only show feedback text below if 0 steps or if it's an alert */}
        {feedbackMessage && !feedbackMessage.startsWith('✓') ? (
          <Text accessibilityLiveRegion="polite" style={styles.feedbackText}>
            {feedbackMessage}
          </Text>
        ) : null}
      </View>
    );
  }

  // State 1: When Disconnected — 1-Tap Setup Tile (~68px)
  return (
    <View style={[styles.wrapper, style]}>
      <View style={styles.setupCard}>
        <Image
          source={HEALTH_CONNECT_LOGO}
          style={styles.logoSetup}
          contentFit="contain"
          accessibilityLabel="Health Connect logo"
        />

        <View style={styles.setupInfo}>
          <Text style={styles.setupTitle}>Sync with Health Connect</Text>
          <Text style={styles.setupSubtitle}>
            Steps from Samsung Health, your watch and other apps
          </Text>
        </View>

        <Pressable
          style={({ pressed }) => [
            styles.setupBtn,
            pressed && styles.btnPressed,
            loading && styles.btnDisabled,
          ]}
          onPress={handleConnectPress}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Connect Health Connect"
        >
          {loading ? (
            <ActivityIndicator size="small" color={Colors.textInverse} />
          ) : (
            <>
              <Text style={styles.setupBtnText}>Set Up</Text>
              <Ionicons name="arrow-forward" size={13} color={Colors.textInverse} />
            </>
          )}
        </Pressable>
      </View>

      {feedbackMessage ? <Text style={styles.feedbackNoticeText}>{feedbackMessage}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: 16,
    marginTop: 18,
    marginBottom: 24,
  },
  connectedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 10,
    paddingHorizontal: 14,
    shadowOpacity: 0,
    elevation: 0,
  },
  barPressed: {
    backgroundColor: Colors.surfaceLow,
  },
  connectedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoConnected: {
    width: 22,
    height: 22,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Colors.success,
  },
  connectedTitle: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  connectedRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepsBadge: {
    backgroundColor: Colors.successLight,
    borderWidth: 1,
    borderColor: Colors.successLight,
    borderRadius: 12,
    borderCurve: 'continuous',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stepsBadgeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: Colors.successDark,
  },
  syncIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: -8,
    backgroundColor: Colors.surfaceContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 14,
    paddingHorizontal: 16,
    shadowOpacity: 0,
    elevation: 0,
    gap: 12,
  },
  logoSetup: {
    width: 36,
    height: 36,
  },
  setupInfo: {
    flex: 1,
  },
  setupTitle: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 15,
    color: Colors.textPrimary,
    letterSpacing: -0.2,
  },
  setupSubtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  setupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.steps,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderCurve: 'continuous',
  },
  setupBtnText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 13,
    color: Colors.textInverse,
  },
  btnPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.97 }],
  },
  btnDisabled: {
    opacity: 0.6,
  },
  feedbackText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.successDark,
    marginTop: 6,
    textAlign: 'center',
  },
  feedbackNoticeText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: Colors.warningDark,
    marginTop: 6,
    textAlign: 'center',
  },
});
