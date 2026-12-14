// Global test setup for Calorify

// Mock react-native-reanimated for Jest environments where native worklets are not available
jest.mock('react-native-reanimated', () => {
  const ReactNative = require('react-native');
  return {
    __esModule: true,
    default: {
      View: ReactNative.View,
      Text: ReactNative.Text,
      ScrollView: ReactNative.ScrollView,
      FlatList: ReactNative.FlatList,
      createAnimatedComponent: component => component,
    },
    // Stable across renders (like the real hook) so effects that list a shared value as a
    // dependency do not re-run on every render.
    useSharedValue: value => {
      const ref = require('react').useRef(null);
      if (!ref.current) {
        const sv = { value };
        sv.get = () => sv.value;
        sv.set = next => {
          sv.value = typeof next === 'function' ? next(sv.value) : next;
        };
        ref.current = sv;
      }
      return ref.current;
    },
    useReducedMotion: () => false,
    useAnimatedProps: factory => (typeof factory === 'function' ? factory() : {}),
    useAnimatedStyle: factory => (typeof factory === 'function' ? factory() : {}),
    withTiming: value => value,
    withSpring: value => value,
    withRepeat: value => value,
    withSequence: (...values) => values[0],
    withDelay: (_delay, value) => value,
    cancelAnimation: () => {},
    runOnJS: fn => fn,
    useAnimatedScrollHandler: () => () => {},
    useAnimatedReaction: () => {},
    useAnimatedRef: () => ({ current: null }),
    interpolateColor: (_value, _input, output) => output?.[0],
    Extrapolation: { CLAMP: 'clamp', EXTEND: 'extend', IDENTITY: 'identity' },
    interpolate: (_value, _input, output) => output?.[0] ?? 0,
    Extrapolate: { CLAMP: 'clamp' },
    FadeIn: { duration: () => ({ delay: () => ({}) }) },
    FadeOut: { duration: () => ({ delay: () => ({}) }) },
    FadeInDown: { duration: () => ({ delay: () => ({ springify: () => ({}) }) }) },
    FadeOutDown: { duration: () => ({ delay: () => ({}) }) },
    SlideInRight: { duration: () => ({}) },
    SlideOutRight: { duration: () => ({}) },
    Easing: {
      out: fn => t => (typeof fn === 'function' ? 1 - fn(1 - t) : t),
      inOut: fn => t =>
        typeof fn === 'function' ? (t < 0.5 ? fn(t * 2) / 2 : 1 - fn((1 - t) * 2) / 2) : t,
      in: fn => t => (typeof fn === 'function' ? fn(t) : t),
      cubic: t => t * t * t,
      quad: t => t * t,
      linear: t => t,
      bezier: () => ({ factory: () => t => t }),
    },
  };
});

// eslint-disable-next-line no-undef -- jest global; this file predates a jest env in the lint config
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn, ...args) => fn(...args),
}));

// Native keyboard events are not available in Jest.
jest.mock('react-native-keyboard-controller', () =>
  require('react-native-keyboard-controller/jest')
);

// Mock AsyncStorage
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Mock Firebase Firestore & Services
jest.mock('firebase/firestore', () => ({
  doc: jest.fn(() => ({})),
  getDoc: jest.fn(() => Promise.resolve({ exists: () => false, data: () => ({}) })),
  setDoc: jest.fn(() => Promise.resolve()),
  deleteDoc: jest.fn(() => Promise.resolve()),
  deleteField: jest.fn(() => ({ _delete: true })),
  collection: jest.fn(() => ({})),
  query: jest.fn(() => ({})),
  where: jest.fn(() => ({})),
  getDocs: jest.fn(() => Promise.resolve({ docs: [], empty: true })),
}));

jest.mock('@/services/firebase', () => ({
  auth: { currentUser: { uid: 'test_user_123' } },
  db: {},
}));

// expo-network needs its native module: report an online device by default
jest.mock('expo-network', () => ({
  useNetworkState: () => ({ type: 'WIFI', isConnected: true, isInternetReachable: true }),
  getNetworkStateAsync: jest.fn().mockResolvedValue({
    type: 'WIFI',
    isConnected: true,
    isInternetReachable: true,
  }),
  addNetworkStateListener: jest.fn(() => ({ remove: jest.fn() })),
}));
