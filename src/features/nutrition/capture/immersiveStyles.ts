/** Shared look of the immersive photo screens: white-on-photo text and glass fills. */
import { StyleSheet } from 'react-native';
import { Colors } from '@/theme/colors';
import { Fonts } from '@/theme/typography';

export const Immersive = {
  base: '#0B0F17',
  ink: Colors.textPrimary,
  white: '#FFFFFF',
  white72: 'rgba(255,255,255,0.72)',
  white50: 'rgba(255,255,255,0.5)',
  glass: 'rgba(255,255,255,0.14)',
  glass2: 'rgba(255,255,255,0.09)',
  track: 'rgba(255,255,255,0.12)',
  lime: '#CDE26D',
  limeSoft: 'rgba(205,226,109,0.22)',
  amber: '#FCD34D',
  amberRing: 'rgba(252,211,77,0.7)',
  panelDark: 'rgba(30,36,48,0.92)',
  scrim: 'rgba(11,15,23,0.45)',
  grey: '#64748B',
} as const;

export const immersiveText = StyleSheet.create({
  title: {
    fontFamily: Fonts.urbanist.extraBold,
    fontSize: 30,
    lineHeight: 34,
    letterSpacing: -0.6,
    color: Immersive.white,
  },
  label: { fontFamily: Fonts.urbanist.medium, fontSize: 13, color: Immersive.white72 },
  pillText: { fontFamily: Fonts.urbanist.bold, fontSize: 16, color: Immersive.ink },
});

export const immersiveLayout = StyleSheet.create({
  fill: { flex: 1, backgroundColor: Immersive.base },
  primaryPill: {
    height: 54,
    borderRadius: 27,
    backgroundColor: Immersive.white,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    elevation: 0,
  },
  glassPill: {
    height: 54,
    borderRadius: 27,
    backgroundColor: Immersive.glass,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    elevation: 0,
  },
});
