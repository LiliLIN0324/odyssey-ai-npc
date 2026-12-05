// scenes.js —— 场景注册表（3D 线扩内容：多岛屿 kit）。
// 每场景 kit = { group, update(dt,elapsed,player), dispose(), height(x,z), radius, spawn, points }
//   points 为 null → interact.js 用埃阿亚默认点集；给定 → 按 spec 建交互点（冥界）。
// 场景 NPC 单独注册（喀耳刻 npc.js / 特瑞西阿斯 hades.js），main.js 场景管理器统一装配/销毁。
import * as THREE from 'three';
import { buildWorld, islandHeight, ISLAND_RADIUS, setActiveTerrain } from './world.js';
import { buildHadesKit, createSeer } from './hades.js';
import { buildSunsKit } from './suns.js';
import { buildIthacaKit } from './ithaca.js';
import { buildAeoliaKit } from './aeolia.js';
import { buildSirensKit } from './sirens.js';
import { buildOgygiaKit } from './ogygia.js';
import { buildScheriaKit } from './sheria.js';
import { buildTroyKit } from './troy.js';
import { SUBCHAPTER_BUILDERS } from './subchapter.js';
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
  aeolia: buildAeoliaKit,
  sirens: buildSirensKit,
  ogygia: buildOgygiaKit,
  sheria: buildScheriaKit,
  troy: buildTroyKit,
  ...SUBCHAPTER_BUILDERS,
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
  aeolia: { title: '插章 · 风神岛 · 风的账', sub: '浮岛悬在云海上，风牢锁着四风。' },
  sirens: { title: '第三章 · 声之海（塞壬）与斯库拉海峡', sub: '听，还是塞住耳朵？' },
  ogygia: { title: '第五章 · 奥吉吉亚 · 永生的锁', sub: '完美的一天，日历冻结。' },
  sheria: { title: '第六章 · 斯克里岛 · 费埃克斯的告白', sub: '宴厅的火、盲歌手的琴、送行的船。' },
  troy: { title: '序章 · 特洛伊海岸 · 木马之夜', sub: '十年围城的最后一夜——木马、火光与启航。' },
  subismaros: { title: '支章一 · 伊斯玛洛斯 · 第一次劫掠', sub: '遗址。重建者放下锤子打量你。' },
  sublotus: { title: '支章三 · 食莲岛 · 忘忧的甜', sub: '莲子使人忘忧忘家。' },
  subcyclops: { title: '支章四 · 独眼巨人之岛 · 无人之名', sub: '波吕斐摩斯不觉得自己被骗。' },
  subtelepylos: { title: '支章五 · 忒勒皮洛斯 · 悬崖之城', sub: '十一艘船只剩一艘。' },
};

export { setActiveTerrain, THREE };
