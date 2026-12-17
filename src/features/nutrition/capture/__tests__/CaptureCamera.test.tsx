import React from 'react';
import { render } from '@testing-library/react-native';
import { CaptureCamera } from '../CaptureCamera';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return { Image: (p: any) => <View testID={p.testID} /> };
});
jest.mock('@/utils/haptics', () => {
  const h = { selection: jest.fn(), impactMedium: jest.fn() };
  return { __esModule: true, default: h, haptics: h, ...h };
});
jest.mock('expo-camera', () => {
  const { View } = require('react-native');
  return { CameraView: () => <View /> };
});

const props = {
  mode: 'photo' as const,
  onModeChange: jest.fn(),
  active: true,
  cameraAllowed: true,
  torchOn: false,
  onToggleTorch: jest.fn(),
  isLookingUp: false,
  scanLocked: false,
  onBarcodeScanned: jest.fn(),
  onCaptured: jest.fn(),
  onCaptureFailed: jest.fn(),
  onGallery: jest.fn(),
  onSearch: jest.fn(),
  onClose: jest.fn(),
};

describe('CaptureCamera bottom row', () => {
  it('shows the last photo in the gallery circle when a uri is given', async () => {
    const screen = await render(<CaptureCamera {...props} galleryThumbUri="file://last.jpg" />);
    expect(screen.getByTestId('gallery-thumb')).toBeTruthy();
  });
  it('falls back to the icon and has no text labels', async () => {
    const screen = await render(<CaptureCamera {...props} />);
    expect(screen.queryByTestId('gallery-thumb')).toBeNull();
    expect(screen.queryByText('Gallery')).toBeNull();
    expect(screen.queryByText('Search')).toBeNull();
    expect(screen.getByLabelText('Choose a photo from your gallery')).toBeTruthy();
    expect(screen.getByLabelText('Search foods instead')).toBeTruthy();
    expect(screen.getByTestId('camera-top-cover')).toBeTruthy();
  });
});
