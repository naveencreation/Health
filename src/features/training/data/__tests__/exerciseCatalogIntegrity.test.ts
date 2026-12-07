import { EXERCISE_ART_FRAMES } from '../exerciseArtFrames';
import {
  EXERCISE_ART_SKIPPED_FRAME,
  EXERCISE_ART_THUMBS,
  EXERCISE_ART_VIEWBOX,
} from '../exerciseArtThumbs';
import {
  getCatalogExerciseById,
  getExerciseCatalog,
  loadExerciseArtFramesAsync,
} from '../exerciseCatalog';
import { EXERCISE_MANIFEST } from '../exerciseManifest';
import { CURATED_EXERCISES } from '../curatedExercises';

describe('exerciseCatalogIntegrity', () => {
  it('loads all 302 exercises with instruction fields and metadata', () => {
    const catalog = getExerciseCatalog();
    expect(catalog.length).toBe(302);
    expect(EXERCISE_MANIFEST.filter(e => e.isCore).length).toBe(120);

    for (const ex of catalog) {
      expect(ex.id).toBeTruthy();
      expect(ex.name.trim().length).toBeGreaterThan(0);
      expect(ex.steps.length).toBeGreaterThanOrEqual(3);
      expect(ex.cues.length).toBeGreaterThanOrEqual(1);
      expect(ex.met).toBeGreaterThan(1.0);
      expect(ex.met).toBeLessThanOrEqual(12.0);
      expect(ex.defaultRestSec).toBe(ex.isCompound ? 120 : 90);
    }
  });

  it('provides 100% curated instruction coverage and valid muscles/METs/tracking modes across all 302 manifest entries', () => {
    const validMuscles = new Set([
      'chest',
      'upper-back',
      'lower-back',
      'deltoids',
      'trapezius',
      'biceps',
      'triceps',
      'forearm',
      'abs',
      'obliques',
      'quadriceps',
      'hamstring',
      'gluteal',
      'adductors',
      'calves',
    ]);
    const validTracking = new Set([
      'weight_reps',
      'bodyweight_reps',
      'assisted',
      'duration',
      'distance_duration',
    ]);
    const validEquipment = new Set([
      'Barbell',
      'Dumbbell',
      'Cable',
      'Machine',
      'Kettlebell',
      'Band',
      'Bodyweight',
      'Cardio',
      'Other',
    ]);
    const validLevels = new Set(['Beginner', 'Intermediate', 'Advanced']);

    expect(Object.keys(CURATED_EXERCISES).length).toBe(302);
    for (const entry of EXERCISE_MANIFEST) {
      const curated = CURATED_EXERCISES[entry.slug];
      expect(curated).toBeDefined();

      const ex = getCatalogExerciseById(entry.slug);
      expect(ex).not.toBeNull();
      expect(ex!.steps).toEqual(curated.steps);
      expect(ex!.cues).toEqual(curated.cues);
      expect(validMuscles.has(ex!.primaryMuscle)).toBe(true);
      for (const sec of ex!.secondaryMuscles) {
        expect(validMuscles.has(sec)).toBe(true);
        expect(sec).not.toBe(ex!.primaryMuscle);
      }
      expect(validTracking.has(ex!.exerciseType)).toBe(true);
      expect(validEquipment.has(ex!.equipment)).toBe(true);
      expect(validLevels.has(ex!.level)).toBe(true);
      if (ex!.exerciseType === 'bodyweight_reps') {
        expect(ex!.bwFactor).toBeGreaterThan(0);
        expect(ex!.bwFactor).toBeLessThanOrEqual(1);
      }
    }

    // Metadata classification spot checks
    expect(getCatalogExerciseById('shrug')?.primaryMuscle).toBe('trapezius');
    expect(getCatalogExerciseById('dumbbell-shrug')?.primaryMuscle).toBe('trapezius');
    expect(getCatalogExerciseById('russian-twist')?.primaryMuscle).toBe('obliques');
    expect(getCatalogExerciseById('butterfly-stretch')?.primaryMuscle).toBe('adductors');
    expect(getCatalogExerciseById('wall-calf-stretch')?.secondaryMuscles).toEqual([]);
    expect(getCatalogExerciseById('swimming')?.secondaryMuscles).not.toContain('quadriceps');
    expect(getCatalogExerciseById('pistol-squat')?.level).toBe('Advanced');
    expect(getCatalogExerciseById('assisted-pistol-squat')?.level).toBe('Intermediate');
  });

  it('includes complete CC BY-SA 4.0 attribution records', () => {
    expect(EXERCISE_MANIFEST.length).toBe(302);
    const bench = getCatalogExerciseById('bench-press');
    expect(bench).not.toBeNull();
    expect(bench?.defaultRestSec).toBe(120);
    for (const entry of EXERCISE_MANIFEST) {
      expect(entry.attribution.creator).toBeTruthy();
      expect(entry.attribution.license).toBe('CC BY-SA 4.0');
    }
  });

  it('ships a thumbnail, viewBox and 2-3 valid frames for all 302 exercises', async () => {
    const PATH_OK = /^[MmLlHhVvCcSsQqTtZz0-9.\-\s]+$/;
    expect(Object.keys(EXERCISE_ART_THUMBS)).toHaveLength(302);
    expect(Object.keys(EXERCISE_ART_FRAMES)).toHaveLength(302);
    let skipped = 0;
    for (const entry of EXERCISE_MANIFEST) {
      const slug = entry.slug;
      const thumb = EXERCISE_ART_THUMBS[slug];
      const frames = EXERCISE_ART_FRAMES[slug];
      expect(thumb.startsWith('M')).toBe(true);
      expect(PATH_OK.test(thumb)).toBe(true);
      expect(thumb).not.toMatch(/NaN|undefined|Infinity/);
      const vb = EXERCISE_ART_VIEWBOX[slug].split(' ').map(Number);
      expect(vb).toHaveLength(4);
      expect(vb.every(Number.isFinite)).toBe(true);
      expect(vb[2]).toBe(vb[3]);
      expect(vb[2]).toBeGreaterThanOrEqual(128);
      expect(vb[0]).toBeGreaterThanOrEqual(0);
      expect(vb[0] + vb[2]).toBeLessThanOrEqual(512);
      expect(vb[1] + vb[3]).toBeLessThanOrEqual(512);
      const skip = EXERCISE_ART_SKIPPED_FRAME[slug];
      if (skip !== undefined) skipped++;
      expect(frames).toHaveLength(skip === undefined ? 3 : 2);
      for (const d of frames) {
        expect(d.startsWith('M')).toBe(true);
        expect(PATH_OK.test(d)).toBe(true);
        expect(d).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
    // The heavy-frame rule skips a minority of frames, not the old 219 sub-path-count skips.
    expect(skipped).toBeGreaterThan(50);
    expect(skipped).toBeLessThan(250);
  });

  it('loads detail frames lazily through the catalog', async () => {
    const frames = await loadExerciseArtFramesAsync('bench-press');
    expect(frames).toEqual(EXERCISE_ART_FRAMES['bench-press']);
    expect(await loadExerciseArtFramesAsync('custom')).toBeNull();
    expect(await loadExerciseArtFramesAsync('nope')).toBeNull();
  });

  it('classifies leg exercises correctly and provides specific instructions for newly curated movements', () => {
    expect(getCatalogExerciseById('running')?.primaryMuscle).toBe('quadriceps');
    expect(getCatalogExerciseById('incline-bench-press')?.steps.join(' ')).toMatch(/upper chest/i);
    expect(getCatalogExerciseById('seated-row')?.steps.join(' ')).toMatch(
      /handle toward your lower ribs/i
    );
    expect(getCatalogExerciseById('walking-lunge')?.steps.join(' ')).toMatch(/alternating sides/i);
    expect(getCatalogExerciseById('side-plank')?.steps.join(' ')).toMatch(
      /elbow beneath your shoulder/i
    );
  });

  it('uses individually authored instructions for the added training exercises', () => {
    const ids = [
      'machine-chest-press',
      'pec-deck',
      'seated-dumbbell-press',
      'cable-lateral-raise',
      'one-arm-dumbbell-row',
      'assisted-pull-up',
      'seated-leg-curl',
      'step-up',
      'cable-curl',
      'decline-bench-press',
      'weighted-push-up',
      'arnold-press',
      'front-raise',
      'rear-delt-fly',
      'reverse-pec-deck',
      'hack-squat',
      'standing-calf-raise',
      'seated-calf-raise',
      't-bar-row',
      'dumbbell-bent-over-row',
      'chest-supported-row',
      'machine-row',
      'close-grip-lat-pulldown',
      'straight-arm-pulldown',
      'weighted-pull-up',
      'shrug',
      'good-morning',
    ];
    for (const id of ids) {
      const curated = CURATED_EXERCISES[id];
      const exercise = getCatalogExerciseById(id);
      expect(exercise?.steps).toEqual(curated.steps);
      expect(exercise?.cues).toEqual(curated.cues);
      expect(curated.steps).toHaveLength(4);
      expect(curated.cues).toHaveLength(2);
    }
  });

  it('provides movement-specific setup and actions for strength and cardio exercises', () => {
    const movements: [string, RegExp][] = [
      ['upright-row', /elbows.*raise the bar/i],
      ['assisted-dip', /assistance.*machine pad/i],
      ['cable-crunch', /ribs toward your pelvis/i],
      ['ab-wheel', /roll the wheel forward/i],
      ['cycling', /pedal/i],
      ['incline-cable-fly', /pulleys low/i],
      ['smith-machine-bench-press', /safety stops/i],
      ['weighted-dip', /weight.*belt or vest/i],
      ['push-press', /bending your knees.*drive through your legs/i],
      ['pendlay-row', /bar resting on the floor/i],
      ['inverted-row', /bar securely.*lie beneath/i],
      ['assisted-chin-up', /palms facing you/i],
      ['rack-pull', /rack supports/i],
      ['smith-machine-squat', /safety stops/i],
      ['sumo-deadlift', /wide stance/i],
      ['trap-bar-deadlift', /inside a loaded trap bar/i],
      ['nordic-hamstring-curl', /ankles secured/i],
      ['reverse-lunge', /foot backward/i],
      ['smith-machine-hip-thrust', /re-engage the hooks/i],
      ['cable-pull-through', /rope between your legs/i],
      ['cable-standing-hip-adduction', /leg nearest the machine/i],
      ['wall-sit', /back against a wall/i],
      ['concentration-curl', /inner thigh/i],
      ['rope-tricep-pushdown', /high pulley/i],
      ['bench-dip', /stable bench/i],
      ['reverse-crunch', /pelvis.*toward your ribs/i],
      ['dead-bug', /opposite leg/i],
      ['bird-dog', /opposite leg/i],
      ['mountain-climber', /knee toward your chest/i],
      ['pallof-press', /cable.*chest height/i],
      ['hanging-knee-raise', /hang from a secure bar/i],
      ['jump-rope', /turn the rope with your wrists/i],
      ['skierg', /handles overhead/i],
      ['incline-push-up', /stable raised surface/i],
      ['knee-push-up', /support your body on your knees/i],
      ['pike-push-up', /inverted V/i],
      ['scapular-push-up', /shoulder blades/i],
      ['lateral-lunge', /step to one side/i],
    ];
    for (const [id, expected] of movements) {
      const exercise = getCatalogExerciseById(id);
      expect(exercise).not.toBeNull();
      expect([...exercise!.steps, ...exercise!.cues].join(' ')).toMatch(expected);
      expect(exercise!.steps.length).toBeGreaterThanOrEqual(3);
      expect(exercise!.cues.length).toBeGreaterThanOrEqual(1);
    }
  });
});
