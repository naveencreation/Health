import { Colors } from '@/theme/colors';
import { ScopedBases } from '@/services/storage/keys';
import { createLocalStore, newLocalId } from './localStore';

/**
 * Phone-only Training data (owner decision: local-first). None of these shapes reach Firestore
 * or the training sync queue; they live in ScopedStorage and go with the account on erase.
 */

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const arr = <T>(v: unknown, ok: (x: unknown) => x is T): T[] =>
  Array.isArray(v) ? v.filter(ok) : [];
const num = (v: unknown, fb: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fb;
const str = (v: unknown, fb = ''): string => (typeof v === 'string' ? v : fb);

/* ---------------------------------- Local prefs ---------------------------------- */

export type ProfileSex = 'male' | 'female';
export interface TrainingProfile {
  /** Local overrides; empty fields fall back to the Calorify profile */
  sex?: ProfileSex;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  /** Activity multiplier for the calories calculator */
  activity?: number;
}
/** Lifting experience the user picked in the Training intro (null = not answered) */
export type TrainingExperience = 'new' | 'some' | 'experienced';
export interface TrainingLocalPrefs {
  onboardingDone: boolean;
  experience: TrainingExperience | null;
  /** Gym pass row on the Training profile */
  showGymPass: boolean;
  /** Recovery (beta) switched on */
  recoveryEnabled: boolean;
  /** Circuit player dims after 4 s without a touch */
  circuitDim: boolean;
  /** Seconds of "get ready" before a circuit starts (0 to 10) */
  circuitLeadSec: number;
  profile: TrainingProfile;
}
export const DEFAULT_LOCAL_PREFS: TrainingLocalPrefs = {
  onboardingDone: false,
  experience: null,
  showGymPass: true,
  recoveryEnabled: false,
  circuitDim: true,
  circuitLeadSec: 5,
  profile: {},
};
export function normalizePrefs(raw: unknown): TrainingLocalPrefs {
  if (!isObj(raw)) return { ...DEFAULT_LOCAL_PREFS, profile: {} };
  const p = isObj(raw.profile) ? raw.profile : {};
  const profile: TrainingProfile = {};
  if (p.sex === 'male' || p.sex === 'female') profile.sex = p.sex;
  if (typeof p.age === 'number') profile.age = p.age;
  if (typeof p.heightCm === 'number') profile.heightCm = p.heightCm;
  if (typeof p.weightKg === 'number') profile.weightKg = p.weightKg;
  if (typeof p.activity === 'number') profile.activity = p.activity;
  return {
    onboardingDone: raw.onboardingDone === true,
    experience:
      raw.experience === 'new' || raw.experience === 'some' || raw.experience === 'experienced'
        ? raw.experience
        : null,
    showGymPass: raw.showGymPass !== false,
    recoveryEnabled: raw.recoveryEnabled === true,
    circuitDim: raw.circuitDim !== false,
    circuitLeadSec: Math.min(10, Math.max(0, num(raw.circuitLeadSec, 5))),
    profile,
  };
}
export const prefsStore = createLocalStore<TrainingLocalPrefs>(
  ScopedBases.trainingLocalPrefs,
  () => ({ ...DEFAULT_LOCAL_PREFS, profile: {} }),
  normalizePrefs
);

/* ------------------------------------ Journal ------------------------------------ */

export type NoteKind = 'note' | 'plan' | 'win' | 'niggle';
export interface NoteLink {
  name: string;
  url: string;
}
export interface TrainingNote {
  id: string;
  kind: NoteKind;
  /** First line is the title */
  text: string;
  /** Local YYYY-MM-DD */
  date: string;
  exerciseId: string | null;
  folderId: string | null;
  /** Shown during workouts for the linked exercise */
  pin: boolean;
  links: NoteLink[];
  /** Creation order tie-break within a day */
  ts: number;
}
export interface NoteFolder {
  id: string;
  name: string;
  color: string;
}
export interface JournalData {
  notes: TrainingNote[];
  folders: NoteFolder[];
}
const KINDS: NoteKind[] = ['note', 'plan', 'win', 'niggle'];
export function normalizeJournal(raw: unknown): JournalData {
  if (!isObj(raw)) return { notes: [], folders: [] };
  const folders = arr<NoteFolder>(
    raw.folders,
    (x): x is NoteFolder => isObj(x) && typeof x.id === 'string' && typeof x.name === 'string'
  ).map(f => ({ id: f.id, name: f.name, color: str(f.color, Colors.training) }));
  const notes = arr<Record<string, unknown>>(raw.notes, isObj)
    .filter(
      n => typeof n.id === 'string' && typeof n.text === 'string' && typeof n.date === 'string'
    )
    .map(n => ({
      id: n.id as string,
      kind: KINDS.includes(n.kind as NoteKind) ? (n.kind as NoteKind) : 'note',
      text: n.text as string,
      date: n.date as string,
      exerciseId: typeof n.exerciseId === 'string' ? n.exerciseId : null,
      folderId: typeof n.folderId === 'string' ? n.folderId : null,
      pin: n.pin === true && typeof n.exerciseId === 'string',
      links: arr<NoteLink>(
        n.links,
        (l): l is NoteLink => isObj(l) && typeof l.url === 'string' && typeof l.name === 'string'
      ),
      ts: num(n.ts, 0),
    }));
  return { notes, folders };
}
export const journalStore = createLocalStore<JournalData>(
  ScopedBases.trainingNotes,
  () => ({ notes: [], folders: [] }),
  normalizeJournal
);

/* ------------------------------------ Gym pass ----------------------------------- */

export type PassType = 'EAN-13' | 'Code 39' | 'Photo';
export interface GymPass {
  id: string;
  gym: string;
  /** Digits / characters for typed codes; empty for a photo pass */
  code: string;
  type: PassType;
  color: string;
  member: string;
  /** Stored image for a photo pass (progress media folder, erased with the account) */
  photoUri?: string;
}
export interface GymPassData {
  passes: GymPass[];
}
const PASS_TYPES: PassType[] = ['EAN-13', 'Code 39', 'Photo'];
export function normalizeGymPass(raw: unknown): GymPassData {
  if (!isObj(raw)) return { passes: [] };
  const passes = arr<Record<string, unknown>>(raw.passes, isObj)
    .filter(p => typeof p.id === 'string' && typeof p.gym === 'string')
    .map(p => ({
      id: p.id as string,
      gym: p.gym as string,
      code: str(p.code),
      type: PASS_TYPES.includes(p.type as PassType) ? (p.type as PassType) : 'Code 39',
      color: str(p.color, Colors.training),
      member: str(p.member),
      ...(typeof p.photoUri === 'string' ? { photoUri: p.photoUri } : {}),
    }));
  return { passes };
}
export const gymPassStore = createLocalStore<GymPassData>(
  ScopedBases.trainingGymPass,
  () => ({ passes: [] }),
  normalizeGymPass
);

/* ------------------------------------ Circuits ----------------------------------- */

export interface CircuitStep {
  /** Catalogue exercise id when picked from the library */
  exerciseId?: string;
  name: string;
  workSec: number;
  restSec: number;
}
export interface Circuit {
  id: string;
  name: string;
  rounds: number;
  roundRestSec: number;
  steps: CircuitStep[];
}
export interface CircuitLogEntry {
  id: string;
  circuitName: string;
  date: string;
  sec: number;
}
export interface CircuitData {
  circuits: Circuit[];
  log: CircuitLogEntry[];
}
export function normalizeCircuits(raw: unknown): CircuitData {
  if (!isObj(raw)) return { circuits: [], log: [] };
  const circuits = arr<Record<string, unknown>>(raw.circuits, isObj)
    .filter(c => typeof c.id === 'string' && Array.isArray(c.steps))
    .map(c => ({
      id: c.id as string,
      name: str(c.name, 'Circuit'),
      rounds: Math.min(50, Math.max(1, Math.round(num(c.rounds, 1)))),
      roundRestSec: Math.min(600, Math.max(0, Math.round(num(c.roundRestSec, 0)))),
      steps: arr<Record<string, unknown>>(c.steps, isObj)
        .filter(s => typeof s.name === 'string')
        .map(s => ({
          ...(typeof s.exerciseId === 'string' ? { exerciseId: s.exerciseId } : {}),
          name: s.name as string,
          workSec: Math.min(600, Math.max(5, Math.round(num(s.workSec, 40)))),
          restSec: Math.min(600, Math.max(0, Math.round(num(s.restSec, 15)))),
        })),
    }));
  const log = arr<CircuitLogEntry>(
    raw.log,
    (x): x is CircuitLogEntry =>
      isObj(x) &&
      typeof x.id === 'string' &&
      typeof x.date === 'string' &&
      typeof x.sec === 'number'
  ).map(l => ({ id: l.id, circuitName: str(l.circuitName), date: l.date, sec: l.sec }));
  return { circuits, log };
}
export const circuitStore = createLocalStore<CircuitData>(
  ScopedBases.trainingCircuits,
  () => ({ circuits: [], log: [] }),
  normalizeCircuits
);

/* ------------------------------------ Recovery ----------------------------------- */

export type RecoveryKind = 'sauna' | 'cold' | 'contrast' | 'breath';
export interface RecoveryEntry {
  id: string;
  kind: RecoveryKind;
  date: string;
  /** Minutes of heat per round */
  heat?: number;
  /** Rest between sauna rounds, minutes */
  rest?: number;
  /** Minutes of cold (per round for contrast), fractional allowed */
  cold?: number;
  rounds?: number;
  /** Degrees Celsius */
  tempC?: number;
  /** 1 to 5 */
  feel?: number;
  note?: string;
  /** Breathing: minutes and pattern name */
  min?: number;
  pattern?: string;
}
export interface RecoveryData {
  goalHeat: number;
  goalCold: number;
  tipSeen: boolean;
  log: RecoveryEntry[];
}
const KINDS_R: RecoveryKind[] = ['sauna', 'cold', 'contrast', 'breath'];
export function normalizeRecovery(raw: unknown): RecoveryData {
  const base: RecoveryData = { goalHeat: 60, goalCold: 60, tipSeen: false, log: [] };
  if (!isObj(raw)) return base;
  const log = arr<Record<string, unknown>>(raw.log, isObj)
    .filter(
      e =>
        typeof e.id === 'string' &&
        typeof e.date === 'string' &&
        KINDS_R.includes(e.kind as RecoveryKind)
    )
    .map(e => {
      const out: RecoveryEntry = {
        id: e.id as string,
        kind: e.kind as RecoveryKind,
        date: e.date as string,
      };
      for (const k of ['heat', 'rest', 'cold', 'rounds', 'tempC', 'feel', 'min'] as const) {
        if (typeof e[k] === 'number' && Number.isFinite(e[k])) out[k] = e[k] as number;
      }
      if (typeof e.note === 'string') out.note = e.note;
      if (typeof e.pattern === 'string') out.pattern = e.pattern;
      return out;
    });
  return {
    goalHeat: Math.min(600, Math.max(0, num(raw.goalHeat, 60))),
    goalCold: Math.min(600, Math.max(0, num(raw.goalCold, 60))),
    tipSeen: raw.tipSeen === true,
    log,
  };
}
export const recoveryStore = createLocalStore<RecoveryData>(
  ScopedBases.trainingRecovery,
  () => ({ goalHeat: 60, goalCold: 60, tipSeen: false, log: [] }),
  normalizeRecovery
);

export const allLocalStores = [prefsStore, journalStore, gymPassStore, circuitStore, recoveryStore];
export { newLocalId };

/** Beginner picks and the beginner plan apply only to users who said they're new to lifting. */
export const isLiftingBeginner = (experience: TrainingExperience | null): boolean =>
  experience === 'new';
