import { ANIMATION_PACK_PATHS, CHARACTER_LIST, WEAPON_PATHS } from './characterRegistry';
import { getAllApprovedEnvironmentPaths } from '../three/EnvironmentAssetRegistry';

export interface ApprovedAssetEntry {
  id: string;
  sourceArchive: 'KayKit Adventurers 2.0 FREE' | 'KayKit Medieval Hexagon Pack 1.0 FREE';
  runtimePath: string;
  owningFeature: string;
  category: 'character' | 'animation' | 'weapon' | 'scenery';
}

/**
 * Allow-list manifest of all approved runtime assets imported from KayKit packs.
 * KayKit Mixed Bag 2 FREE and duplicate FBX/OBJ files are intentionally excluded.
 */
export const ASSET_ALLOW_LIST: readonly ApprovedAssetEntry[] = [
  ...CHARACTER_LIST.map((c) => ({
    id: `char_${c.id}`,
    sourceArchive: 'KayKit Adventurers 2.0 FREE' as const,
    runtimePath: c.modelPath,
    owningFeature: 'Hero Selection & Player Token Visuals',
    category: 'character' as const,
  })),
  {
    id: 'anim_general',
    sourceArchive: 'KayKit Adventurers 2.0 FREE',
    runtimePath: ANIMATION_PACK_PATHS.general,
    owningFeature: 'Shared Rig_Medium Idle/Ability/Victory Clips',
    category: 'animation',
  },
  {
    id: 'anim_movement',
    sourceArchive: 'KayKit Adventurers 2.0 FREE',
    runtimePath: ANIMATION_PACK_PATHS.movement,
    owningFeature: 'Shared Rig_Medium Walk/Run/Jump Clips',
    category: 'animation',
  },
  ...Object.entries(WEAPON_PATHS).map(([key, path]) => ({
    id: `weapon_${key}`,
    sourceArchive: 'KayKit Adventurers 2.0 FREE' as const,
    runtimePath: path,
    owningFeature: 'Hero Weapon Showcase & Handslot Attachment',
    category: 'weapon' as const,
  })),
  ...getAllApprovedEnvironmentPaths().map((path, idx) => ({
    id: `env_medieval_${idx}`,
    sourceArchive: 'KayKit Medieval Hexagon Pack 1.0 FREE' as const,
    runtimePath: path,
    owningFeature: 'Floating Medieval Kingdom Environment',
    category: 'scenery' as const,
  })),
] as const;

export const EXCLUDED_ASSET_PACKS = [
  {
    name: 'KayKit Mixed Bag 2 FREE',
    reason: 'Excluded from runtime import per PRD §6.3; novelty props are unrelated to medieval Ludo.',
  },
  {
    name: 'Duplicate FBX / OBJ Meshes',
    reason: 'Excluded per PRD §19; GLB/GLTF assets are used exclusively for compact web delivery.',
  },
] as const;

export function verifyAssetAllowList(): {
  valid: boolean;
  totalApproved: number;
  hasMixedBag: boolean;
  hasFbxOrObj: boolean;
  uniquePaths: number;
} {
  const paths = ASSET_ALLOW_LIST.map((a) => a.runtimePath);
  const uniquePaths = new Set(paths).size;
  const hasMixedBag = paths.some((p) => /mixed.?bag/i.test(p));
  const hasFbxOrObj = paths.some((p) => /\.(fbx|obj)$/i.test(p));
  return {
    valid: paths.length > 0 && uniquePaths === paths.length && !hasMixedBag && !hasFbxOrObj,
    totalApproved: paths.length,
    hasMixedBag,
    hasFbxOrObj,
    uniquePaths,
  };
}
