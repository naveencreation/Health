import { TrainingProgram } from '../types/training.types';

export const PROGRAM_TEMPLATES: TrainingProgram[] = [
  {
    id: 'prog_fb_beg',
    name: 'Full Body Beginner',
    goal: 'Build foundational strength & confidence',
    daysPerWeek: 3,
    level: 'Beginner',
    equipmentLabel: 'Commercial gym',
    weeks: 8,
    progressionMode: 'double',
    days: [
      {
        label: 'Day A',
        exercises: ['goblet-squat', 'dumbbell-bench-press', 'lat-pulldown', 'plank'],
      },
      {
        label: 'Day B',
        exercises: ['romanian-deadlift', 'incline-dumbbell-press', 'barbell-row', 'lateral-raise'],
      },
      { label: 'Day C', exercises: ['leg-press', 'push-up', 'face-pull', 'bicep-curl'] },
    ],
  },
  {
    id: 'prog_ul',
    name: 'Upper / Lower',
    goal: 'Balanced muscle & strength 4 days/week',
    daysPerWeek: 4,
    level: 'Intermediate',
    equipmentLabel: 'Commercial gym',
    weeks: 10,
    progressionMode: 'double',
    days: [
      {
        label: 'Upper A',
        exercises: [
          'bench-press',
          'barbell-row',
          'overhead-press',
          'bicep-curl',
          'tricep-pushdown',
        ],
      },
      { label: 'Lower A', exercises: ['squat', 'romanian-deadlift', 'leg-curl', 'calf-raise'] },
      {
        label: 'Upper B',
        exercises: [
          'incline-dumbbell-press',
          'lat-pulldown',
          'lateral-raise',
          'face-pull',
          'hammer-curl',
        ],
      },
      {
        label: 'Lower B',
        exercises: ['deadlift', 'leg-press', 'bulgarian-split-squat', 'hanging-leg-raise'],
      },
    ],
  },
  {
    id: 'prog_ppl',
    name: 'Push · Pull · Legs',
    goal: 'Classic 3-to-6 day hypertrophy split',
    daysPerWeek: 3,
    level: 'Intermediate',
    equipmentLabel: 'Commercial gym',
    weeks: 12,
    progressionMode: 'double',
    days: [
      {
        label: 'Push Day',
        exercises: [
          'bench-press',
          'incline-dumbbell-press',
          'overhead-press',
          'lateral-raise',
          'tricep-pushdown',
        ],
      },
      { label: 'Pull Day', exercises: ['barbell-row', 'lat-pulldown', 'face-pull', 'bicep-curl'] },
      {
        label: 'Leg Day',
        exercises: ['squat', 'romanian-deadlift', 'leg-press', 'leg-curl', 'leg-press-calf-raise'],
      },
    ],
  },
  {
    id: 'prog_5x5',
    name: 'Beginner Strength 5×5',
    goal: 'Linear barbell strength progression',
    daysPerWeek: 3,
    level: 'Beginner',
    equipmentLabel: 'Barbell',
    weeks: 12,
    progressionMode: 'linear',
    days: [
      { label: 'Workout A', exercises: ['squat', 'bench-press', 'barbell-row'] },
      { label: 'Workout B', exercises: ['squat', 'overhead-press', 'deadlift'] },
    ],
  },
  {
    id: 'prog_bw',
    name: 'Bodyweight Basics',
    goal: 'Train anywhere with zero equipment',
    daysPerWeek: 3,
    level: 'Beginner',
    equipmentLabel: 'Bodyweight',
    weeks: 6,
    progressionMode: 'double',
    days: [
      { label: 'Full Body 1', exercises: ['push-up', 'pull-up', 'glute-bridge', 'plank'] },
      { label: 'Full Body 2', exercises: ['dip', 'chin-up', 'calf-raise', 'hanging-leg-raise'] },
    ],
  },
  {
    id: 'prog_db',
    name: 'Dumbbell Only',
    goal: 'Complete home dumbbell split',
    daysPerWeek: 3,
    level: 'Beginner',
    equipmentLabel: 'Dumbbell',
    weeks: 8,
    progressionMode: 'double',
    days: [
      {
        label: 'Upper Push/Pull',
        exercises: [
          'dumbbell-bench-press',
          'bent-over-rear-delt-raise',
          'lateral-raise',
          'bicep-curl',
          'tricep-kickback',
        ],
      },
      {
        label: 'Lower & Core',
        exercises: ['goblet-squat', 'bulgarian-split-squat', 'farmer-carry', 'russian-twist'],
      },
    ],
  },
];
