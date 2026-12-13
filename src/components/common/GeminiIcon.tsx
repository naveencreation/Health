import React, { useId } from 'react';
import { StyleProp, ViewStyle, View } from 'react-native';
import Svg, { Path, Defs, Mask, G, Ellipse, Filter, FeGaussianBlur } from 'react-native-svg';

interface GeminiIconProps {
  size?: number;
  style?: StyleProp<ViewStyle>;
}

export const GeminiIcon: React.FC<GeminiIconProps> = ({ size = 24, style }) => {
  const instance = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const maskId = `geminiMask${instance}`;
  const blueBlurId = `geminiBlueBlur${instance}`;
  const colorBlurId = `geminiColorBlur${instance}`;
  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Svg width={size} height={size} viewBox="0 0 296 298" fill="none">
        <Defs>
          <Mask id={maskId} x={0} y={0} width={296} height={298} maskUnits="userSpaceOnUse">
            <Path fill="#fff" d="M141.201 4.886c2.282-6.17 11.042-6.071 13.184.148l5.985 17.37a184.004 184.004 0 0 0 111.257 113.049l19.304 6.997c6.143 2.227 6.156 10.91.02 13.155l-19.35 7.082a184.001 184.001 0 0 0-109.495 109.385l-7.573 20.629c-2.241 6.105-10.869 6.121-13.133.025l-7.908-21.296a184 184 0 0 0-109.02-108.658l-19.698-7.239c-6.102-2.243-6.118-10.867-.025-13.132l20.083-7.467A183.998 183.998 0 0 0 133.291 26.28l7.91-21.394Z" />
          </Mask>
          <Filter id={blueBlurId} x="-100%" y="-100%" width="300%" height="300%"><FeGaussianBlur stdDeviation={18} /></Filter>
          <Filter id={colorBlurId} x="-100%" y="-100%" width="300%" height="300%"><FeGaussianBlur stdDeviation={32} /></Filter>
        </Defs>
        <G mask={`url(#${maskId})`}>
          <G filter={`url(#${blueBlurId})`}><Ellipse cx={163} cy={149} rx={196} ry={159} fill="#3689FF" /></G>
          <G filter={`url(#${colorBlurId})`}><Ellipse cx={33.5} cy={142.5} rx={68.5} ry={72.5} fill="#F6C013" /></G>
          <G filter={`url(#${colorBlurId})`}><Ellipse cx={19.5} cy={148.5} rx={68.5} ry={72.5} fill="#F6C013" /></G>
          <G filter={`url(#${colorBlurId})`}><Path fill="#FA4340" d="M194 10.5C172 82.5 65.5 134.333 22.5 135L144-66l50 76.5Z" /></G>
          <G filter={`url(#${colorBlurId})`}><Path fill="#FA4340" d="M190.5-12.5C168.5 59.5 62 111.333 19 112L140.5-89l50 76.5Z" /></G>
          <G filter={`url(#${colorBlurId})`}><Path fill="#14BB69" d="M194.5 279.5C172.5 207.5 66 155.667 23 155l121.5 201 50-76.5Z" /></G>
          <G filter={`url(#${colorBlurId})`}><Path fill="#14BB69" d="M196.5 320.5C174.5 248.5 68 196.667 25 196l121.5 201 50-76.5Z" /></G>
        </G>
      </Svg>
    </View>
  );
};
