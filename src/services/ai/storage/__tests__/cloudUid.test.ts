import { cloudUidFor } from '../cloudUid';

const mockAuth: { currentUser: { uid: string; isAnonymous: boolean } | null } = {
  currentUser: null,
};
jest.mock('@/services/firebase', () => ({
  get auth() {
    return mockAuth;
  },
}));

describe('cloudUidFor', () => {
  it('returns the signed-in uid for a real account', () => {
    mockAuth.currentUser = { uid: 'u1', isAnonymous: false };
    expect(cloudUidFor()).toBe('u1');
    expect(cloudUidFor('u1')).toBe('u1');
  });

  it('is null for an anonymous Firebase session', () => {
    mockAuth.currentUser = { uid: 'anon1', isAnonymous: true };
    expect(cloudUidFor()).toBeNull();
    expect(cloudUidFor('anon1')).toBeNull();
  });

  it('is null with no session, a different user, or a demo/guest uid', () => {
    mockAuth.currentUser = null;
    expect(cloudUidFor('u1')).toBeNull();
    mockAuth.currentUser = { uid: 'u1', isAnonymous: false };
    expect(cloudUidFor('u2')).toBeNull();
    mockAuth.currentUser = { uid: 'demo_1', isAnonymous: false };
    expect(cloudUidFor()).toBeNull();
  });
});
