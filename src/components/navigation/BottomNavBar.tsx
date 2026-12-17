import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';
import { IconSizes, ActionIcons } from '@/theme/icons';
import { haptics } from '@/utils/haptics';
import { PressableScale } from '@/components/motion/PressableScale';

export type TabType = 'today' | 'ria' | 'analytics' | 'profile';

export const BASE_BAR_HEIGHT = 64;
/** The raised camera button's icon: larger than the tab icons so the main action reads first. */
const CAMERA_ICON_SIZE = 30;

interface BottomNavBarProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  onOpenFoodVision?: () => void;
}

const BottomNavBarComponent: React.FC<BottomNavBarProps> = ({
  activeTab,
  onTabChange,
  onOpenFoodVision,
}) => {
  const insets = useSafeAreaInsets();
  const bottomInset = insets.bottom;

  const handleTabPress = (tab: TabType) => {
    haptics.selection().catch(() => {});
    onTabChange(tab);
  };

  const handleCameraPress = () => {
    if (onOpenFoodVision) onOpenFoodVision();
  };

  return (
    <View
      testID="bottom-nav-bar"
      style={[
        styles.barContainer,
        {
          height: BASE_BAR_HEIGHT + bottomInset,
          paddingBottom: bottomInset,
        },
      ]}
    >
      <View testID="bar-content" style={styles.barContent}>
        <PressableScale
          size="small"
          style={styles.tabButton}
          onPress={() => handleTabPress('today')}
          accessibilityRole="tab"
          accessibilityLabel="Today"
          accessibilityState={{ selected: activeTab === 'today' }}
        >
          <Ionicons
            name={activeTab === 'today' ? ActionIcons.navTodayActive : ActionIcons.navToday}
            size={IconSizes.standard}
            color={activeTab === 'today' ? Colors.textPrimary : Colors.textMuted}
          />
          <Text style={[styles.tabLabel, activeTab === 'today' ? styles.tabLabelActive : null]}>
            Today
          </Text>
        </PressableScale>

        <PressableScale
          size="small"
          style={styles.tabButton}
          onPress={() => handleTabPress('ria')}
          accessibilityRole="tab"
          accessibilityLabel="Nomzo, nutrition coach"
          accessibilityState={{ selected: activeTab === 'ria' }}
        >
          <Ionicons
            name={activeTab === 'ria' ? 'sparkles' : 'sparkles-outline'}
            size={IconSizes.standard}
            color={activeTab === 'ria' ? Colors.textPrimary : Colors.textMuted}
          />
          <Text style={[styles.tabLabel, activeTab === 'ria' ? styles.tabLabelActive : null]}>
            Nomzo
          </Text>
        </PressableScale>

        <View style={styles.centerFabAnchor}>
          <PressableScale
            testID="center-scan-fab"
            size="small"
            haptic="medium"
            style={styles.centerFab}
            onPress={handleCameraPress}
            accessibilityRole="button"
            accessibilityLabel="Snap and analyze meal with Nomzo AI"
          >
            <Ionicons name={ActionIcons.navScan} size={CAMERA_ICON_SIZE} color="#FFFFFF" />
          </PressableScale>
        </View>

        <PressableScale
          size="small"
          style={styles.tabButton}
          onPress={() => handleTabPress('analytics')}
          accessibilityRole="tab"
          accessibilityLabel="Insights and Trends"
          accessibilityState={{ selected: activeTab === 'analytics' }}
        >
          <Ionicons
            name={
              activeTab === 'analytics' ? ActionIcons.navInsightsActive : ActionIcons.navInsights
            }
            size={IconSizes.standard}
            color={activeTab === 'analytics' ? Colors.textPrimary : Colors.textMuted}
          />
          <Text style={[styles.tabLabel, activeTab === 'analytics' ? styles.tabLabelActive : null]}>
            Insights
          </Text>
        </PressableScale>

        <PressableScale
          size="small"
          style={styles.tabButton}
          onPress={() => handleTabPress('profile')}
          accessibilityRole="tab"
          accessibilityLabel="Profile and Goals"
          accessibilityState={{ selected: activeTab === 'profile' }}
        >
          <Ionicons
            name={activeTab === 'profile' ? ActionIcons.navProfileActive : ActionIcons.navProfile}
            size={IconSizes.standard}
            color={activeTab === 'profile' ? Colors.textPrimary : Colors.textMuted}
          />
          <Text style={[styles.tabLabel, activeTab === 'profile' ? styles.tabLabelActive : null]}>
            Profile
          </Text>
        </PressableScale>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  barContainer: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: Colors.borderWhisper,
    position: 'relative',
    zIndex: 500,
    width: '100%',
  },
  barContent: {
    height: BASE_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 16,
    width: '100%',
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    paddingVertical: 4,
  },
  tabLabel: {
    fontFamily: Fonts.urbanist.medium,
    fontSize: 11,
    lineHeight: 14,
    color: Colors.textMuted,
    marginTop: 3,
  },
  tabLabelActive: {
    fontFamily: Fonts.urbanist.bold,
    color: Colors.textPrimary,
  },
  centerFabAnchor: {
    width: 76,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 501,
  },
  centerFab: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.accentLime,
    alignItems: 'center',
    justifyContent: 'center',
    bottom: 20,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    // No elevation or shadow: a scaled circle redraws its shadow every frame and squares off on Android
    elevation: 0,
    zIndex: 502,
  },
});

export const BottomNavBar = React.memo(BottomNavBarComponent);
