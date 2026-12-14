import React, { useMemo, useState } from 'react';
import { View, StyleSheet, StyleProp, ViewStyle, ImageStyle } from 'react-native';
import { Image } from 'expo-image';
import {
  isLocalAssetAvatar,
  getLocalAssetSource,
  DEFAULT_AVATAR_URL,
  LOCAL_AVATAR_ASSETS,
} from '@/data/avatars';
import { Colors } from '@/theme/colors';

export interface UserAvatarProps {
  avatarUrl?: string | null;
  size?: number;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
  borderColor?: string;
  borderWidth?: number;
  accessibilityLabel?: string;
}

const UserAvatarComponent: React.FC<UserAvatarProps> = ({
  avatarUrl,
  size = 48,
  style,
  imageStyle,
  borderColor,
  borderWidth,
  accessibilityLabel = 'User avatar',
}) => {
  const [hasRemoteError, setHasRemoteError] = useState(false);

  // Normalize: a missing avatar, or the retired 'svg:accountant' one, falls back to DEFAULT_AVATAR_URL
  const effectiveUrl =
    !avatarUrl || avatarUrl === 'svg:accountant' ? DEFAULT_AVATAR_URL : avatarUrl;

  const isLocal = isLocalAssetAvatar(effectiveUrl);
  const localSource = isLocal ? getLocalAssetSource(effectiveUrl) : null;
  const defaultLocalSource =
    getLocalAssetSource(DEFAULT_AVATAR_URL) || LOCAL_AVATAR_ASSETS['asset:men'];

  const containerStyle = useMemo(
    (): ViewStyle => ({
      width: size,
      height: size,
      borderRadius: size / 2,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      ...(borderColor ? { borderColor, borderWidth: borderWidth ?? 2 } : {}),
    }),
    [size, borderColor, borderWidth]
  );

  const imageDimensions = useMemo(
    (): ImageStyle => ({
      width: size,
      height: size,
      borderRadius: size / 2,
    }),
    [size]
  );

  // 1. Local bundled image asset (e.g. asset:men, asset:women, etc.)
  if (localSource) {
    return (
      <View
        style={[styles.baseContainer, containerStyle, style]}
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
      >
        <Image
          source={localSource}
          style={[styles.image, imageDimensions, imageStyle]}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
          accessibilityRole="image"
          accessibilityLabel={accessibilityLabel}
        />
      </View>
    );
  }

  // 2. Remote web image URL with offline-first bundled local fallback
  const isRemote =
    effectiveUrl && !effectiveUrl.startsWith('asset:') && !effectiveUrl.startsWith('svg:');

  const resolvedSource = isRemote && !hasRemoteError ? { uri: effectiveUrl } : defaultLocalSource;

  return (
    <View
      style={[styles.baseContainer, containerStyle, style]}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <Image
        source={resolvedSource}
        style={[styles.image, imageDimensions, imageStyle]}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={150}
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
        onError={() => setHasRemoteError(true)}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  baseContainer: {
    position: 'relative',
  },
  image: {
    backgroundColor: Colors.borderInset,
  },
});

export const UserAvatar = React.memo(UserAvatarComponent);
