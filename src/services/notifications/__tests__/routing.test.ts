import { resolveNotificationTarget, ROUTE_TARGETS } from '../routing';
import { REMINDERS, REMINDER_KINDS } from '../registry';

describe('resolveNotificationTarget', () => {
  it('has a target for every route a reminder can carry', () => {
    for (const kind of REMINDER_KINDS) {
      expect(Object.keys(ROUTE_TARGETS)).toContain(REMINDERS[kind].route);
    }
  });

  it('opens the food camera on the tapped meal slot', () => {
    expect(resolveNotificationTarget({ route: 'food_vision', mealSlot: 'dinner' })).toEqual({
      screen: 'foodVision',
      mealSlot: 'dinner',
    });
    expect(resolveNotificationTarget({ route: 'food_vision', mealSlot: 'brunch' })).toEqual({
      screen: 'foodVision',
      mealSlot: undefined,
    });
  });

  it('maps the other routes', () => {
    expect(resolveNotificationTarget({ route: 'water' })).toEqual({ screen: 'water' });
    expect(resolveNotificationTarget({ route: 'weight' })).toEqual({ screen: 'weight' });
    expect(resolveNotificationTarget({ route: 'today' })).toEqual({ screen: 'today' });
    expect(resolveNotificationTarget({ route: 'training', mode: 'rest_done' })).toEqual({
      screen: 'training',
      mode: 'rest_done',
    });
  });

  it('ignores missing, unknown or inherited routes', () => {
    expect(resolveNotificationTarget(undefined)).toBeNull();
    expect(resolveNotificationTarget({})).toBeNull();
    expect(resolveNotificationTarget({ route: 'settings' })).toBeNull();
    expect(resolveNotificationTarget({ route: 'toString' })).toBeNull();
  });
});
