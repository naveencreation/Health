import mockAsyncStorage from '@react-native-async-storage/async-storage/jest/async-storage-mock';
jest.mock('@react-native-async-storage/async-storage', () => mockAsyncStorage);
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  loadOnboardingDraft,
  saveOnboardingDraft,
  clearOnboardingDraft,
  ONBOARDING_DRAFT_KEY,
  OnboardingDraft,
  buildDraft,
  restoreDraft,
} from '../onboardingDraft';
import { initialAnswers } from '../onboardingAnswers';

describe('onboardingDraft service', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('returns null when no draft exists in AsyncStorage', async () => {
    const draft = await loadOnboardingDraft();
    expect(draft).toBeNull();
  });

  it('saves and initializes a new draft with version 1 and startedAt timestamp', async () => {
    const saved = await saveOnboardingDraft({
      name: 'Naveen',
      goal: 'lose_weight',
      step: 's2',
    });

    expect(saved.version).toBe(1);
    expect(saved.name).toBe('Naveen');
    expect(saved.goal).toBe('lose_weight');
    expect(saved.step).toBe('s2');
    expect(saved.startedAt).toBeGreaterThan(0);

    const loaded = await loadOnboardingDraft();
    expect(loaded).toEqual(saved);
  });

  it('merges incremental updates into an existing draft without losing earlier fields', async () => {
    await saveOnboardingDraft({
      name: 'Naveen',
      goal: 'lose_weight',
      step: 's3',
    });

    const secondUpdate = await saveOnboardingDraft({
      age: 26,
      sex: 'male',
      step: 's5',
    });

    expect(secondUpdate.name).toBe('Naveen');
    expect(secondUpdate.goal).toBe('lose_weight');
    expect(secondUpdate.age).toBe(26);
    expect(secondUpdate.sex).toBe('male');
    expect(secondUpdate.step).toBe('s5');

    const loaded = await loadOnboardingDraft();
    expect(loaded?.name).toBe('Naveen');
    expect(loaded?.age).toBe(26);
    expect(loaded?.step).toBe('s5');
  });

  it('clears draft from AsyncStorage when clearOnboardingDraft is called', async () => {
    await saveOnboardingDraft({ name: 'Naveen', step: 's2' });
    const loadedBefore = await loadOnboardingDraft();
    expect(loadedBefore).not.toBeNull();

    await clearOnboardingDraft();
    const loadedAfter = await loadOnboardingDraft();
    expect(loadedAfter).toBeNull();
  });

  it('ignores drafts with mismatched versions', async () => {
    await AsyncStorage.setItem(
      ONBOARDING_DRAFT_KEY,
      JSON.stringify({ version: 999, name: 'Old User' })
    );

    const loaded = await loadOnboardingDraft();
    expect(loaded).toBeNull();
  });

  it('round-trips the answers through buildDraft and restoreDraft', async () => {
    const answers = {
      ...initialAnswers(),
      name: 'Priya',
      goal: 'gain_muscle' as const,
      goalIntent: 'build' as const,
      struggles: ['protein' as const],
      sex: 'male' as const,
      age: 31,
      heightCm: 180,
      heightUnit: 'ft' as const,
      weightKg: 75,
      weightUnit: 'lbs' as const,
      targetWeightKg: 82,
      activityLevel: 'very_active' as const,
      pace: 'faster' as const,
      foodStyle: 'vegan' as const,
      mealTimes: { breakfast: '07:00', lunch: '12:30', dinner: '19:30' },
      skipsBreakfast: true,
      snacks: false,
    };
    const saved = await saveOnboardingDraft(buildDraft('pace', answers));
    const loaded = await loadOnboardingDraft();
    expect(loaded).toEqual(saved);

    const restored = restoreDraft(loaded as OnboardingDraft, initialAnswers());
    expect(restored.step).toBe('pace');
    expect(restored.answers).toEqual(answers);
  });

  it('keeps the starting answers a draft does not hold, and reads legacy steps', () => {
    const base = initialAnswers({ name: 'Start', age: 40 });
    const restored = restoreDraft(
      { version: 1, step: 'first_meal', startedAt: 1, goal: 'maintain' },
      base
    );
    expect(restored.step).toBe('save_plan');
    expect(restored.answers).toEqual({ ...base, goal: 'maintain' });
  });
});
