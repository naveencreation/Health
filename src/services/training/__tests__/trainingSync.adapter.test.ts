import {
  PULL_OVERLAP_MS,
  defaultTrainingAdapter,
  pullAndMergeTrainingCloud,
} from '../trainingSync';
import { routineToFirestore, trainingMetaToFirestore } from '../trainingSchemas';
import { buildDefaultTrainingSettings } from '../trainingDefaults';

const mockSet = jest.fn();
const mockGet = jest.fn();
const mockGetDocs = jest.fn();
const mockWhere = jest.fn((...args: unknown[]) => ({ where: args }));
const mockQuery = jest.fn((...args: unknown[]) => ({ query: args }));

jest.mock('firebase/firestore', () => ({
  doc: jest.fn(() => ({ path: 'ref' })),
  collection: jest.fn(() => ({ path: 'col' })),
  getDocs: (...args: unknown[]) => mockGetDocs(...args),
  query: (...args: unknown[]) => mockQuery(...args),
  where: (...args: unknown[]) => mockWhere(...args),
  runTransaction: async (_db: unknown, fn: (t: unknown) => Promise<void>) =>
    fn({ get: mockGet, set: mockSet }),
}));

describe('defaultTrainingAdapter', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGet.mockResolvedValue({ data: () => undefined });
    mockGetDocs.mockResolvedValue({ docs: [] });
  });

  it('writes the full document without merge so cleared fields disappear', async () => {
    const cleared = routineToFirestore({
      id: 'r1',
      name: 'Push',
      exercises: [],
      updatedAt: '2026-12-06T10:00:00.000Z',
    } as any);
    await defaultTrainingAdapter.putDoc('u1', 'routines', 'r1', cleared);
    expect(mockSet).toHaveBeenCalledTimes(1);
    expect(mockSet.mock.calls[0]).toHaveLength(2);
    expect(mockSet.mock.calls[0][1]).not.toHaveProperty('lastDoneAt');
  });

  it('meta payload drops removed override keys and routineWeekdays', () => {
    const meta = {
      settings: buildDefaultTrainingSettings(),
      activeProgram: { programId: 'p', rotationIndex: 0 } as any,
      exerciseOverrides: { a: { note: 'x' } },
      activeGymId: 'g',
      updatedAt: '2026-12-06T10:00:00.000Z',
    };
    const payload = trainingMetaToFirestore(meta);
    expect(payload.activeProgram).not.toHaveProperty('routineWeekdays');
    const removed = trainingMetaToFirestore({ ...meta, exerciseOverrides: {} });
    expect(removed.exerciseOverrides).toEqual({});
    expect(JSON.stringify(payload)).not.toContain('undefined');
  });

  it('listDocs reads everything without a cursor and filters with one', async () => {
    await defaultTrainingAdapter.listDocs('u1', 'routines');
    expect(mockWhere).not.toHaveBeenCalled();
    await defaultTrainingAdapter.listDocs('u1', 'routines', '2026-12-06T10:00:00.000Z');
    expect(mockWhere).toHaveBeenCalledWith('updatedAt', '>', '2026-12-06T10:00:00.000Z');
  });

  it('pullAndMergeTrainingCloud pulls incrementally with a clock-skew overlap', async () => {
    const listDocs = jest.fn().mockResolvedValue([]);
    const since = '2026-12-06T10:00:00.000Z';
    const meta = {
      settings: buildDefaultTrainingSettings(),
      activeProgram: null,
      exerciseOverrides: {},
      activeGymId: 'g',
      updatedAt: since,
    };
    const res = await pullAndMergeTrainingCloud({
      user: { id: 'u1' },
      uid: 'u1',
      sessions: [],
      routines: [],
      customExercises: [],
      gymProfiles: [],
      meta,
      pullSinceIso: since,
      adapter: { putDoc: jest.fn(), listDocs },
    });
    const expected = new Date(Date.parse(since) - PULL_OVERLAP_MS).toISOString();
    expect(listDocs).toHaveBeenCalledTimes(5);
    for (const call of listDocs.mock.calls) expect(call[2]).toBe(expected);
    expect(typeof res.pulledAt).toBe('string');
  });
});
