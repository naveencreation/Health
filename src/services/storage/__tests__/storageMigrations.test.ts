import AsyncStorage from '@react-native-async-storage/async-storage';
import { ScopedStorage } from '../scopedStorage';
import { loadLocalCustomFoods, mergeFoodsById } from '../customFoodsStorage';
import { eraseUserLocalData } from '../accountErasure';
import { LegacyKeys, ScopedBases } from '../keys';

jest.mock('@react-native-async-storage/async-storage', () => {
  let store: Record<string, string> = {};
  return {
    getItem: jest.fn(async (key: string) => store[key] ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      store[key] = value;
    }),
    removeItem: jest.fn(async (key: string) => {
      delete store[key];
    }),
    getAllKeys: jest.fn(async () => Object.keys(store)),
    multiRemove: jest.fn(async (keys: string[]) => {
      keys.forEach(k => delete store[k]);
    }),
    clear: jest.fn(async () => {
      store = {};
    }),
  };
});

const food = (id: string, name = id) => ({ id, name }) as any;

beforeEach(async () => {
  await AsyncStorage.clear();
});

describe('getRawWithLegacy (global key to per-user key migration)', () => {
  it('moves the old global value into the scoped key and removes the old key', async () => {
    await AsyncStorage.setItem(LegacyKeys.waterCupPref, '{"size":250,"beverage":"tea"}');
    const raw = await ScopedStorage.getRawWithLegacy(
      ScopedBases.waterCupPref,
      'u1',
      LegacyKeys.waterCupPref
    );
    expect(raw).toBe('{"size":250,"beverage":"tea"}');
    expect(await AsyncStorage.getItem('@calori_u1_water_cup_pref')).toBe(raw);
    expect(await AsyncStorage.getItem(LegacyKeys.waterCupPref)).toBeNull();
  });

  it('gives the legacy value to the first uid only', async () => {
    await AsyncStorage.setItem(LegacyKeys.waterCupPref, '{"size":250}');
    const read = (uid: string) =>
      ScopedStorage.getRawWithLegacy(ScopedBases.waterCupPref, uid, LegacyKeys.waterCupPref);
    expect(await read('u1')).toBe('{"size":250}');
    expect(await read('u2')).toBeNull();
  });

  it('keeps the old key when the scoped copy fails', async () => {
    await AsyncStorage.setItem(LegacyKeys.waterCupPref, '{"size":250}');
    (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('disk full'));
    const raw = await ScopedStorage.getRawWithLegacy(
      ScopedBases.waterCupPref,
      'u1',
      LegacyKeys.waterCupPref
    );
    expect(raw).toBe('{"size":250}');
    expect(await AsyncStorage.getItem(LegacyKeys.waterCupPref)).toBe('{"size":250}');
  });

  it('prefers the scoped value over the old one', async () => {
    await AsyncStorage.setItem(LegacyKeys.customCupPresets, '[111]');
    await AsyncStorage.setItem('@calori_u1_custom_cup_presets', '[222]');
    expect(
      await ScopedStorage.getRawWithLegacy(
        ScopedBases.customCupPresets,
        'u1',
        LegacyKeys.customCupPresets
      )
    ).toBe('[222]');
  });

  it('returns null when neither exists, and migrates the AI usage count and backfill flag', async () => {
    expect(
      await ScopedStorage.getRawWithLegacy(ScopedBases.waterCupPref, 'u1', LegacyKeys.waterCupPref)
    ).toBeNull();
    await AsyncStorage.setItem(LegacyKeys.aiDailyUsage('2026-01-02'), '7');
    await AsyncStorage.setItem(LegacyKeys.hcBackfillCompleted, 'true');
    expect(
      await ScopedStorage.getRawWithLegacy(
        ScopedBases.aiDailyUsage('2026-01-02'),
        'u1',
        LegacyKeys.aiDailyUsage('2026-01-02')
      )
    ).toBe('7');
    expect(
      await ScopedStorage.getRawWithLegacy(
        ScopedBases.hcBackfillCompleted,
        'u1',
        LegacyKeys.hcBackfillCompleted
      )
    ).toBe('true');
    expect(await AsyncStorage.getItem('@calori_u1_hc_backfill_completed_v1')).toBe('true');
  });
});

describe('custom foods load', () => {
  it('mergeFoodsById dedupes by id, first list wins', () => {
    const merged = mergeFoodsById([food('a', 'new')], [food('a', 'old'), food('b')]);
    expect(merged.map(f => f.id)).toEqual(['a', 'b']);
    expect(merged[0].name).toBe('new');
  });

  it('guest: reads the per-guest key and the old v1 key, then moves v1 into the guest key', async () => {
    await AsyncStorage.setItem('@calori_custom_foods_guest_1', JSON.stringify([food('a')]));
    await AsyncStorage.setItem('@calori_custom_foods_v1', JSON.stringify([food('a'), food('b')]));
    const foods = await loadLocalCustomFoods('guest_1', false);
    expect(foods.map(f => f.id)).toEqual(['a', 'b']);
    expect(JSON.parse((await AsyncStorage.getItem('@calori_custom_foods_guest_1'))!)).toHaveLength(
      2
    );
    expect(await AsyncStorage.getItem('@calori_custom_foods_v1')).toBeNull();
  });

  it('guest with no uid uses the guest key', async () => {
    await AsyncStorage.setItem('@calori_custom_foods_guest', JSON.stringify([food('x')]));
    expect((await loadLocalCustomFoods(undefined, false)).map(f => f.id)).toEqual(['x']);
  });

  it('signed-in user reads only their own key', async () => {
    await AsyncStorage.setItem('@calori_custom_foods_u1', JSON.stringify([food('u')]));
    await AsyncStorage.setItem('@calori_custom_foods_v1', JSON.stringify([food('v')]));
    expect((await loadLocalCustomFoods('u1', true)).map(f => f.id)).toEqual(['u']);
    expect(await AsyncStorage.getItem('@calori_custom_foods_v1')).not.toBeNull();
  });
});

describe('eraseUserLocalData', () => {
  it('erases registry, scoped and legacy keys for the uid and leaves other users alone', async () => {
    const mine = [
      '@calori_daily_logs_u1',
      '@calori_user_goals_u1',
      '@calori_custom_foods_u1',
      '@calori_ria_chat_u1',
      '@calori_ria_summary_u1',
      '@calori_ria_conversations_u1',
      '@calori_ria_user_facts_u1',
      '@calori_notif_settings_v2_u1',
      '@calori_u1_water_cup_pref',
      '@calori_u1_ai_daily_usage_2026-01-02',
      '@calori_ria_daily_insight_u1_2026-01-01',
      '@calori_ai_scans_2026-01-01_u1',
    ];
    const others = ['@calori_daily_logs_u2', '@calori_u2_water_cup_pref', '@calori_auth_v1'];
    for (const k of [...mine, ...others]) await AsyncStorage.setItem(k, 'x');
    await eraseUserLocalData('u1');
    const left = await AsyncStorage.getAllKeys();
    expect([...left].sort()).toEqual([...others].sort());
  });
});
