import type { Ionicons } from '@expo/vector-icons';

export type ToolId =
  | 'rm'
  | 'bmi'
  | 'cal'
  | 'bf'
  | 'ffmi'
  | 'plates'
  | 'warm'
  | 'rpe'
  | 'dots'
  | 'wilks'
  | 'protein'
  | 'water';

export interface ToolDef {
  id: ToolId;
  name: string;
  desc: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  group: 'Strength' | 'Body' | 'Nutrition';
}

/** The 12 calculators, in list order. */
export const TOOLS: ToolDef[] = [
  {
    id: 'rm',
    name: '1RM',
    desc: 'Estimated one-rep max',
    title: '1RM calculator',
    icon: 'trophy-outline',
    group: 'Strength',
  },
  {
    id: 'bmi',
    name: 'BMI',
    desc: 'Body mass index',
    title: 'BMI',
    icon: 'speedometer-outline',
    group: 'Body',
  },
  {
    id: 'cal',
    name: 'Calories',
    desc: 'Calories and macros',
    title: 'Calories and macros',
    icon: 'flame-outline',
    group: 'Nutrition',
  },
  {
    id: 'bf',
    name: 'Body fat',
    desc: 'Body fat percentage',
    title: 'Body fat',
    icon: 'body-outline',
    group: 'Body',
  },
  {
    id: 'ffmi',
    name: 'FFMI',
    desc: 'How much muscle for your height',
    title: 'FFMI',
    icon: 'fitness-outline',
    group: 'Body',
  },
  {
    id: 'plates',
    name: 'Plates',
    desc: 'Barbell plate calculator',
    title: 'Plate calculator',
    icon: 'disc-outline',
    group: 'Strength',
  },
  {
    id: 'warm',
    name: 'Warm-up',
    desc: 'Ramp-up sets',
    title: 'Warm-up sets',
    icon: 'trending-up-outline',
    group: 'Strength',
  },
  {
    id: 'rpe',
    name: 'RPE load',
    desc: 'Weight for the effort you want',
    title: 'Load by RPE',
    icon: 'options-outline',
    group: 'Strength',
  },
  {
    id: 'dots',
    name: 'Strength level',
    desc: 'Your strength for your bodyweight',
    title: 'Strength level (DOTS)',
    icon: 'medal-outline',
    group: 'Strength',
  },
  {
    id: 'wilks',
    name: 'Wilks',
    desc: 'The classic powerlifting score',
    title: 'Wilks score',
    icon: 'ribbon-outline',
    group: 'Strength',
  },
  {
    id: 'protein',
    name: 'Protein',
    desc: 'How much protein a day',
    title: 'Protein',
    icon: 'egg-outline',
    group: 'Nutrition',
  },
  {
    id: 'water',
    name: 'Water',
    desc: 'How much to drink a day',
    title: 'Water',
    icon: 'water-outline',
    group: 'Nutrition',
  },
];

export const getTool = (id?: string): ToolDef => TOOLS.find(t => t.id === id) ?? TOOLS[0];
