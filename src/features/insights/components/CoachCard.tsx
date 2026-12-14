import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { InsightsPalette as P } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { OfflineIcon } from './OfflineParts';
import { ControlRadii } from '@/theme/controls';

export interface CoachCardProps {
  /** 'week' | 'month' | 'year', for the weekly headline */
  periodWord: string;
  /** Month and Year have their own copy; Week by default */
  timeframe?: 'weekly' | 'monthly' | 'yearly';
  /** Replaces the headline and body (partial data, goals missing) */
  override?: { headline: string; body: string };
  /** No connection: a new reflection cannot be made, so the button gives way to a quiet label */
  offline?: boolean;
  onPress: () => void;
}

const COPY = {
  monthly: {
    subtitle: 'Your monthly reflection',
    headline: 'A new month. A fresh chapter.',
    body: 'Understand your patterns and discover what to focus on next month.',
  },
  yearly: {
    subtitle: 'Your yearly reflection',
    headline: 'A year of little steps.',
    body: "Explore the patterns you've recorded, reflect on what worked, and find a sustainable habit to carry forward.",
  },
} as const;

export const CoachCard: React.FC<CoachCardProps> = ({
  periodWord,
  timeframe = 'weekly',
  override,
  offline,
  onPress,
}) => {
  const base =
    timeframe === 'weekly'
      ? {
          subtitle: 'Your personal wellness coach',
          headline: `Let's make next ${periodWord} a little better.`,
          body: 'Explore your patterns and find one small habit to focus on.',
        }
      : COPY[timeframe];
  const withOverride = override ? { ...base, ...override } : base;
  const copy = offline
    ? {
        ...withOverride,
        headline: 'A little space to reflect.',
        body: 'Nomzo needs a connection to create a new reflection. Your saved insights are still here.',
      }
    : withOverride;
  return (
    <View style={styles.card} testID="insights-card-coach">
      <View style={styles.row}>
        <View style={styles.avatar}>
          {timeframe === 'yearly' ? (
            <Ionicons name="sparkles-outline" size={19} color={P.riaText} />
          ) : (
            <Svg viewBox="0 0 48 48" width={38} height={38}>
              <Path
                d="M24 6 Q25 21 42 24 Q25 27 24 42 Q21 27 6 24 Q21 21 24 6Z"
                fill={P.riaSpark}
              />
              <Circle cx={36} cy={10} r={3} fill={P.riaSparkDot} />
              <Circle cx={11} cy={37} r={2} fill={P.riaSparkDot} />
            </Svg>
          )}
        </View>
        <View style={styles.titles}>
          <Text style={styles.title}>A moment with Nomzo</Text>
          <Text style={styles.sub}>{copy.subtitle}</Text>
        </View>
      </View>
      <Text style={styles.headline}>{copy.headline}</Text>
      <Text style={styles.body}>{copy.body}</Text>
      {offline ? (
        <View
          style={styles.offlineLabel}
          accessible
          accessibilityRole="button"
          accessibilityState={{ disabled: true }}
          accessibilityLabel="Available when you reconnect"
          testID="insights-coach-offline"
        >
          <OfflineIcon size={15} color={P.riaOfflineText} />
          <Text style={styles.offlineText}>Available when you reconnect</Text>
        </View>
      ) : (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel="Reflect with Nomzo"
          testID="insights-coach-action"
          style={styles.action}
        >
          <Text style={styles.actionText}>Reflect with Nomzo</Text>
          <Ionicons name="arrow-forward" size={15} color={P.riaActionText} />
        </Pressable>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginTop: 16,
    backgroundColor: P.ria,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    padding: 18,
    elevation: 0,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: P.riaAvatar,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 0,
  },
  titles: { flexShrink: 1 },
  title: { fontFamily: Fonts.urbanist.semiBold, fontSize: 14, color: P.riaText },
  sub: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.riaSubtle, marginTop: 3 },
  headline: {
    fontFamily: Fonts.urbanist.bold,
    fontSize: 23,
    lineHeight: 27,
    letterSpacing: -0.3,
    color: P.riaText,
    marginTop: 15,
    marginBottom: 8,
  },
  body: { fontFamily: Fonts.urbanist.regular, fontSize: 12, lineHeight: 18, color: P.riaMuted },
  action: {
    marginTop: 15,
    minHeight: 44,
    backgroundColor: P.riaAction,
    paddingHorizontal: 12,
    borderRadius: ControlRadii.button,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 0,
  },
  offlineLabel: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
    paddingVertical: 6,
    paddingHorizontal: 9,
    backgroundColor: P.riaOfflineBg,
    borderRadius: ControlRadii.card,
    borderCurve: 'continuous',
    elevation: 0,
  },
  offlineText: { fontFamily: Fonts.urbanist.regular, fontSize: 11, color: P.riaOfflineText },
  actionText: { fontFamily: Fonts.urbanist.semiBold, fontSize: 12, color: P.riaActionText },
});
