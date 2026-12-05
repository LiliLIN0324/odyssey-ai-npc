// scenes.js —— 场景注册表（3D 线扩内容：多岛屿 kit）。
// 每场景 kit = { group, update(dt,elapsed,player), dispose(), height(x,z), radius, spawn, points }
//   points 为 null → interact.js 用埃阿亚默认点集；给定 → 按 spec 建交互点（冥界）。
// 场景 NPC 单独注册（喀耳刻 npc.js / 特瑞西阿斯 hades.js），main.js 场景管理器统一装配/销毁。
import * as THREE from 'three';
import { buildWorld, islandHeight, ISLAND_RADIUS, setActiveTerrain } from './world.js';
import { buildHadesKit, createSeer } from './hades.js';
import { buildSunsKit } from './suns.js';
import { buildIthacaKit } from './ithaca.js';
import { createNpc } from './npc.js';

/* 埃阿亚岛 kit（P1 世界 + P4/P5 角色交互的封装） */
export function buildAeaeaKit(scene) {
  const world = buildWorld(scene);
  return {
    group: scene,
    update: world.update,
    dispose: world.dispose,
    height: islandHeight,
    radius: ISLAND_RADIUS,
    spawn: { x: 9, z: 5 },
    points: null,   // interact.js 默认点集（喀耳刻/玛草×3/石碑/栈桥）
  };
}

export const SCENE_BUILDERS = {
  aeaea: buildAeaeaKit,
  hades: buildHadesKit,
  suns: buildSunsKit,
  ithaca: buildIthacaKit,
};

/* 每场景的 NPC 工厂（返回 {update, root, position}）；太阳岛/伊萨卡 NPC 在 kit 内部 */
export const SCENE_NPC_BUILDERS = {
  aeaea: (scene) => createNpc(scene),
  hades: (scene) => createSeer(scene),
};

/* 场景元信息（过场卡文案） */
export const SCENE_INFO = {
  aeaea: { title: '埃阿亚岛 · 女巫的领地', sub: '海风里有药草的苦味。' },
  hades: { title: '冥界 · 俄刻阿诺斯之岸', sub: '卡戎收下硬币，你踏过冥河。' },
  suns: { title: '太阳岛 · 禁忌的牛', sub: '黄昏金色的草原，赫利俄斯的牛群在吃草。' },
  ithaca: { title: '伊萨卡 · 归乡', sub: '黎明青灰，宴厅的火还亮着。' },
};

export { setActiveTerrain, THREE };
