export interface AvatarPreset {
  id: string;
  name: string;
  url: string;
  accentColor: string;
}

export const LOCAL_AVATAR_ASSETS: Record<string, any> = {
  'asset:men': require('../../assets/avatars/men.webp'),
  'asset:women': require('../../assets/avatars/women.webp'),
  'asset:boy': require('../../assets/avatars/boy.webp'),
  'asset:girl': require('../../assets/avatars/girl.webp'),
  'asset:grandpa': require('../../assets/avatars/grandpa.webp'),
  'asset:grandma': require('../../assets/avatars/grandma.webp'),
  'asset:ria': require('../../assets/avatars/ria.webp'),
};

export function isLocalAssetAvatar(urlOrId?: string | null): boolean {
  if (!urlOrId) return false;
  return urlOrId.startsWith('asset:') || urlOrId in LOCAL_AVATAR_ASSETS;
}

export function getLocalAssetSource(urlOrId?: string | null): any {
  if (!urlOrId) return null;
  return LOCAL_AVATAR_ASSETS[urlOrId] || null;
}

export const DEFAULT_AVATAR_URL = 'asset:men';

// Curated Illustrated Avatars from Images (Man, Woman, Boy, Girl, Grandpa, Grandma)
export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'avatar_men',
    name: 'Man',
    url: 'asset:men',
    accentColor: '#1E293B',
  },
  {
    id: 'avatar_women',
    name: 'Woman',
    url: 'asset:women',
    accentColor: '#EA580C',
  },
  {
    id: 'avatar_boy',
    name: 'Boy',
    url: 'asset:boy',
    accentColor: '#3B82F6',
  },
  {
    id: 'avatar_girl',
    name: 'Girl',
    url: 'asset:girl',
    accentColor: '#F43F5E',
  },
  {
    id: 'avatar_grandpa',
    name: 'Grandpa',
    url: 'asset:grandpa',
    accentColor: '#475569',
  },
  {
    id: 'avatar_grandma',
    name: 'Grandma',
    url: 'asset:grandma',
    accentColor: '#059669',
  },
];
