import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Immersive } from './immersiveStyles';

export interface ImmersiveBackdropProps {
  photoUri: string;
  blurred?: boolean;
  /** 'content' shades like the result screens; 'logged' dims further behind the sheet. */
  dim?: 'content' | 'logged';
}

/** The meal photo as the whole screen: blurred, enlarged so the blur has no edges, then shaded. */
export function ImmersiveBackdrop({
  photoUri,
  blurred = true,
  dim = 'content',
}: ImmersiveBackdropProps) {
  return (
    <View style={styles.root} pointerEvents="none">
      <Image
        source={{ uri: photoUri }}
        style={[styles.image, blurred && styles.scaled]}
        contentFit="cover"
        blurRadius={blurred ? 24 : 0}
        accessible={false}
      />
      {dim === 'logged' ? (
        <View style={[StyleSheet.absoluteFill, styles.logged]} />
      ) : (
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={Immersive.base} stopOpacity={0.62} />
              <Stop offset="0.4" stopColor={Immersive.base} stopOpacity={0.7} />
              <Stop offset="1" stopColor={Immersive.base} stopOpacity={0.88} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#shade)" />
        </Svg>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: Immersive.base, overflow: 'hidden' },
  image: { ...StyleSheet.absoluteFill },
  scaled: { transform: [{ scale: 1.12 }] },
  logged: { backgroundColor: 'rgba(11,15,23,0.7)' },
});
