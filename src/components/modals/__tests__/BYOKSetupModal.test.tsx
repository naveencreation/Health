import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { BYOKSetupModal } from '../BYOKSetupModal';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-clipboard', () => ({ getStringAsync: jest.fn() }));

let mockConfigured = true;
const mockTestStoredKey = jest.fn();
const mockValidateAndSaveKey = jest.fn();
jest.mock('@/services/ai', () => ({
  AIService: {
    isKeyConfigured: () => Promise.resolve(mockConfigured),
    getMaskedKey: () => Promise.resolve('••••7Qx'),
    sanitizeKey: (k: string) => k,
    testStoredKey: (...args: any[]) => mockTestStoredKey(...args),
    validateAndSaveKey: (...args: any[]) => mockValidateAndSaveKey(...args),
  },
}));

describe('BYOKSetupModal take-a-photo', () => {
  const onClose = jest.fn();
  const onTakePhoto = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    mockConfigured = true;
  });

  it('opens the instructions directly and continues to key entry', async () => {
    mockConfigured = false;
    const screen = await render(<BYOKSetupModal visible initialView="instructions" onClose={onClose} />);
    expect(await screen.findByText('Get a Gemini key')).toBeTruthy();
    expect(screen.getByText(/Copy an existing key/)).toBeTruthy();
    const openUrl = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await fireEvent.press(screen.getByLabelText("Watch Google's Gemini API key video guide on YouTube"));
    expect(openUrl).toHaveBeenCalledWith('https://www.youtube.com/watch?v=JdKcFCLotZY');
    openUrl.mockRestore();
    expect(screen.queryByLabelText('Gemini API key')).toBeNull();
    await fireEvent.press(screen.getByLabelText('I have a key'));
    expect(screen.getByLabelText('Gemini API key')).toBeTruthy();
  });

  it('opens the guide from the key entry sheet and reports link failures', async () => {
    mockConfigured = false;
    const openUrl = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('unavailable'));
    const screen = await render(<BYOKSetupModal visible onClose={onClose} />);
    await fireEvent.press(screen.getByText('How to get a key'));
    expect(screen.getByText('Get a Gemini key')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Open Google AI Studio to create a Gemini API key'));
    expect(await screen.findByText('Could not open Google AI Studio. Please try again.')).toBeTruthy();
    openUrl.mockRestore();
  });

  it('explains an empty clipboard and enables verification after pasting a key', async () => {
    mockConfigured = false;
    const clipboard = jest.mocked(Clipboard.getStringAsync);
    clipboard.mockResolvedValueOnce('').mockResolvedValueOnce('test-key');
    const screen = await render(<BYOKSetupModal visible onClose={onClose} />);
    expect(screen.getByText('Paste your key to continue.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Paste key from clipboard'));
    expect(await screen.findByText('No key found to paste. Copy your key and try again.')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Paste key from clipboard'));
    await waitFor(() => expect(screen.queryByText('Paste your key to continue.')).toBeNull());
    expect(screen.getByLabelText('Verify and connect').props.accessibilityState.disabled).toBe(false);
  });

  it('explains clipboard access errors', async () => {
    mockConfigured = false;
    jest.mocked(Clipboard.getStringAsync).mockRejectedValueOnce(new Error('denied'));
    const screen = await render(<BYOKSetupModal visible onClose={onClose} />);
    await fireEvent.press(screen.getByLabelText('Paste key from clipboard'));
    expect(await screen.findByText('Could not access your clipboard. Try pasting your key manually.')).toBeTruthy();
  });

  it('closes the sheet then calls onTakePhoto when a key is connected', async () => {
    const { findByTestId } = await render(
      <BYOKSetupModal visible onClose={onClose} onTakePhoto={onTakePhoto} />
    );
    const btn = await findByTestId('btn-byok-take-photo');
    fireEvent.press(btn);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onTakePhoto).toHaveBeenCalledTimes(1);
  });

  it('tests the saved connection without replacing a typed key', async () => {
    mockTestStoredKey.mockResolvedValueOnce({ isValid: true });
    const screen = await render(<BYOKSetupModal visible onClose={onClose} onTakePhoto={onTakePhoto} />);
    await screen.findByText('Key saved');
    expect(screen.getByText('Take a photo now')).toBeTruthy();
    expect(screen.queryByText('Verify and replace')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Replace Gemini API key'), 'new-key');
    expect(screen.queryByText('Take a photo now')).toBeNull();
    expect(screen.getByText('Verify and replace')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/Test connection/));
    expect(await screen.findByText('Connection test successful.')).toBeTruthy();
    expect(mockTestStoredKey).toHaveBeenCalledTimes(1);
    expect(mockValidateAndSaveKey).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Replace Gemini API key').props.value).toBe('new-key');
  });

  it('hides the button without a key or without the prop', async () => {
    mockConfigured = false;
    const first = await render(
      <BYOKSetupModal visible onClose={onClose} onTakePhoto={onTakePhoto} />
    );
    await waitFor(() => expect(first.getByText('Verify and connect')).toBeTruthy());
    expect(first.queryByTestId('btn-byok-take-photo')).toBeNull();
    first.unmount();

    mockConfigured = true;
    const second = await render(<BYOKSetupModal visible onClose={onClose} />);
    await waitFor(() => expect(second.getByText('Disconnect key')).toBeTruthy());
    expect(second.queryByTestId('btn-byok-take-photo')).toBeNull();
  });
});
