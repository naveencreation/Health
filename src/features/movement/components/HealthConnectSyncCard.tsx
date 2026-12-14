import React, { useEffect, useRef } from 'react';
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
import { PressableScale } from '@/components/motion/PressableScale';
import { fireHaptic } from '@/components/motion/haptic';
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
  // A sync finished (loading true to false): success buzz, or a warning when it ended in an error
  const wasLoadingRef = useRef(loading);
  useEffect(() => {
    if (wasLoadingRef.current && !loading) {
      if (feedbackMessage?.startsWith('✓')) fireHaptic('success');
      else if (feedbackMessage) fireHaptic('warning');
    }
    wasLoadingRef.current = loading;
  }, [loading, feedbackMessage]);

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

            <PressableScale
              size="small"
              style={styles.syncIconBtn}
              onPress={handleConnectPress}
              disabled={loading}
              accessibilityRole="button"
              accessibilityLabel="Sync steps data now"
            >
              {loading ? (
                <ActivityIndicator size="small" color="#0F172A" />
              ) : (
                <Ionicons name="sync-outline" size={18} color="#0F172A" />
              )}
            </PressableScale>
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

        <PressableScale
          size="small"
          style={[styles.setupBtn, loading && styles.btnDisabled]}
          onPress={handleConnectPress}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Connect Health Connect"
        >
          {loading ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.setupBtnText}>Set Up</Text>
              <Ionicons name="arrow-forward" size={13} color="#FFFFFF" />
            </>
          )}
        </PressableScale>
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
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
    paddingVertical: 10,
    paddingHorizontal: 14,
    shadowOpacity: 0,
    elevation: 0,
  },
  barPressed: {
    backgroundColor: '#F8FAFC',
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
    backgroundColor: '#16A34A',
  },
  connectedTitle: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 13,
    color: '#0F172A',
  },
  connectedRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepsBadge: {
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: 'rgba(22, 163, 74, 0.2)',
    borderRadius: 12,
    borderCurve: 'continuous',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stepsBadgeText: {
    fontFamily: Fonts.urbanist.semiBold,
    fontSize: 11,
    color: '#15803D',
  },
  syncIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: -8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  setupCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: 'rgba(15, 23, 42, 0.06)',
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
    color: '#0F172A',
    letterSpacing: -0.2,
  },
  setupSubtitle: {
    fontFamily: Fonts.urbanist.regular,
    fontSize: 12,
    color: '#64748B',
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
    color: '#FFFFFF',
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
    color: '#15803D',
    marginTop: 6,
    textAlign: 'center',
  },
  feedbackNoticeText: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 12,
    color: '#D97706',
    marginTop: 6,
    textAlign: 'center',
  },
});
