export type KingdomColorKey = 'red' | 'blue' | 'green' | 'yellow';

export const ENVIRONMENT_ASSET_REGISTRY = {
  castles: {
    red: '/assets/medieval/Assets/gltf/buildings/red/building_castle_red.gltf',
    blue: '/assets/medieval/Assets/gltf/buildings/blue/building_castle_blue.gltf',
    green: '/assets/medieval/Assets/gltf/buildings/green/building_castle_green.gltf',
    yellow: '/assets/medieval/Assets/gltf/buildings/yellow/building_castle_yellow.gltf',
  },
  towersA: {
    red: '/assets/medieval/Assets/gltf/buildings/red/building_tower_A_red.gltf',
    blue: '/assets/medieval/Assets/gltf/buildings/blue/building_tower_A_blue.gltf',
    green: '/assets/medieval/Assets/gltf/buildings/green/building_tower_A_green.gltf',
    yellow: '/assets/medieval/Assets/gltf/buildings/yellow/building_tower_A_yellow.gltf',
  },
  towersB: {
    red: '/assets/medieval/Assets/gltf/buildings/red/building_tower_B_red.gltf',
    blue: '/assets/medieval/Assets/gltf/buildings/blue/building_tower_B_blue.gltf',
    green: '/assets/medieval/Assets/gltf/buildings/green/building_tower_B_green.gltf',
    yellow: '/assets/medieval/Assets/gltf/buildings/yellow/building_tower_B_yellow.gltf',
  },
  landmarks: {
    blacksmithRed: '/assets/medieval/Assets/gltf/buildings/red/building_blacksmith_red.gltf',
    tavernBlue: '/assets/medieval/Assets/gltf/buildings/blue/building_tavern_blue.gltf',
    archeryrangeGreen: '/assets/medieval/Assets/gltf/buildings/green/building_archeryrange_green.gltf',
    windmillYellow: '/assets/medieval/Assets/gltf/buildings/yellow/building_windmill_yellow.gltf',
  },
  walls: {
    straight: '/assets/medieval/Assets/gltf/buildings/neutral/wall_straight.gltf',
    straightGate: '/assets/medieval/Assets/gltf/buildings/neutral/wall_straight_gate.gltf',
    cornerOutside: '/assets/medieval/Assets/gltf/buildings/neutral/wall_corner_A_outside.gltf',
    fenceStone: '/assets/medieval/Assets/gltf/buildings/neutral/fence_stone_straight.gltf',
    bridge: '/assets/medieval/Assets/gltf/buildings/neutral/building_bridge_A.gltf',
  },
  nature: {
    treesLargeA: '/assets/medieval/Assets/gltf/decoration/nature/trees_A_large.gltf',
    treesLargeB: '/assets/medieval/Assets/gltf/decoration/nature/trees_B_large.gltf',
    treesMediumA: '/assets/medieval/Assets/gltf/decoration/nature/trees_A_medium.gltf',
    treesMediumB: '/assets/medieval/Assets/gltf/decoration/nature/trees_B_medium.gltf',
    treeSingleA: '/assets/medieval/Assets/gltf/decoration/nature/tree_single_A.gltf',
    treeSingleB: '/assets/medieval/Assets/gltf/decoration/nature/tree_single_B.gltf',
    hillsA: '/assets/medieval/Assets/gltf/decoration/nature/hills_A_trees.gltf',
    hillsB: '/assets/medieval/Assets/gltf/decoration/nature/hills_B_trees.gltf',
    hillsC: '/assets/medieval/Assets/gltf/decoration/nature/hills_C_trees.gltf',
    mountainA: '/assets/medieval/Assets/gltf/decoration/nature/mountain_A_grass_trees.gltf',
    mountainB: '/assets/medieval/Assets/gltf/decoration/nature/mountain_B_grass_trees.gltf',
    mountainC: '/assets/medieval/Assets/gltf/decoration/nature/mountain_C_grass_trees.gltf',
    rockA: '/assets/medieval/Assets/gltf/decoration/nature/rock_single_A.gltf',
    rockB: '/assets/medieval/Assets/gltf/decoration/nature/rock_single_B.gltf',
    rockC: '/assets/medieval/Assets/gltf/decoration/nature/rock_single_C.gltf',
    waterlilyA: '/assets/medieval/Assets/gltf/decoration/nature/waterlily_A.gltf',
    waterplantA: '/assets/medieval/Assets/gltf/decoration/nature/waterplant_A.gltf',
    cloudBig: '/assets/medieval/Assets/gltf/decoration/nature/cloud_big.gltf',
    cloudSmall: '/assets/medieval/Assets/gltf/decoration/nature/cloud_small.gltf',
  },
} as const;

export function getAllApprovedEnvironmentPaths(): string[] {
  return [
    ...Object.values(ENVIRONMENT_ASSET_REGISTRY.castles),
    ...Object.values(ENVIRONMENT_ASSET_REGISTRY.towersA),
    ...Object.values(ENVIRONMENT_ASSET_REGISTRY.towersB),
    ...Object.values(ENVIRONMENT_ASSET_REGISTRY.landmarks),
    ...Object.values(ENVIRONMENT_ASSET_REGISTRY.walls),
    ...Object.values(ENVIRONMENT_ASSET_REGISTRY.nature),
  ];
}
