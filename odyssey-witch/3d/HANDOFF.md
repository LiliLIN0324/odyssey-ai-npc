# 埃阿亚岛 3D · 分期实施与交接文档（HANDOFF）

> **本文件是唯一的执行总控与交接入口。** 任何新会话/新执行者只需：读本文 → 看「§0 当前进度」找到下一个未完成阶段 → 跳到该阶段详情执行 → 完成后回来勾选。
> 战略背景与方法论见同目录 `PIPELINE.md`（Sac 工作流转译），本文只管**怎么分期落地**。
---

## §0 当前进度（每次完成阶段后必须更新本节）

| 阶段 | 名称 | 状态 | 产出位置 |
|---|---|---|---|
| P0 | 应用骨架 | ✅ 已完成 | `3d/app/`（可 `npm run dev`） |
| PD | Cloudflare Pages 部署（提前执行，不等 P7） | ✅ 已完成 | **https://aeaea-3d.pages.dev** · `app/wrangler.toml` |
| P1 | 程序化世界（岛/海/天/光） | ✅ 已完成 | `app/src/world.js`、`noise.js`（验收截图已佚，见 §4-P1 勘误；三项遗留打磨已清，见下方补账注） |
| P2 | 资产生产（参考图/Tripo/清理） | ✅ 已完成（Polyfork CC0 免费 GLB 替代 Tripo） | `app/public/assets/models/`（116 个 GLB）+ `assets.manifest.json` |
| P3 | 场景组装与盲评 | ✅ 已完成（2026-12-06） | `app/src/props.js` + `props.json` + `tools/shots/p3-*.png` |
| P4 | 角色与控制 | ✅ 已完成（2026-11-10，无骨骼占位方案先行） | `app/src/character.js` |
| P5 | 交互与叙事 | ✅ 已完成（2026-12-06） | `app/src/npc.js`、`interact.js`、`dialogue.js` + `main.js` 接线 |
| P6 | Xing 意图接入 | ✅ 已完成（2026-12-06） | `app/src/intent.js`、`server/intent-proxy.py` + `main.js`/`dialogue.js`/`interact.js` 接线 + `vite.config.js` dev 代理 |
| P7 | 打磨与发布 | ✅ 已完成（2026-12-07） | `postfx.js`、`audio.js`、`app/dist/`（线上 https://aeaea-3d.pages.dev） |

状态取值：⬜ 未开始 / 🔶 进行中（写明卡点）/ ✅ 完成（附验证输出摘要）/ ⏸ 阻塞（写明等谁）。

> **P1 polish 补账（2026-11-07 晚）**：§4-P1 三项遗留打磨（草卡"芯片感"/天水交界缝/火粒堆白）已由独立 polish 批次全部修复，`app/public/ui/` 新增 favicon ×2；阶段状态不变（仍 ✅），代码证据与截图位置见 §4-P1。

> **P4 补账（2026-11-10）**：无骨骼占位角色先行落地（§9.2 无骨骼退路的可玩版）——低多边形船长（短衣/披风/长枪，色板新增 heroTunic/heroSkin/heroHair 三项，零散硬编码遵守 §2.1）+ 第三人称跟随相机（拖拽旋转/滚轮缩放）+ WASD/方向键移动（相机相对）、Shift 奔跑、手柄（左摇杆移动/右摇杆相机/RT 奔跑）、地形贴地（islandHeight）、岛半径 92% 封顶防下海。验收：逻辑步进 90 帧=8.25m（精确=速度×时间）、越界传送无条件钳回 55.2、手柄 1s 奔跑 8.83m+相机转向、build 通过；截图 `r3-3d-p4.png`（人物踏草、第三人称构图正常）。绑定骨骼/Mixamo 重定向仍为 P4.5 后置（依赖 P2 资产）。

**交接三步**：① 读 §0 找阶段 → ② 读 §2 全局规约 + 该阶段详情 → ③ 完成后跑该阶段「验收命令」，全绿才允许勾选并更新本表。

> **P5 补账（2026-12-06，agent 自主批次）**：交互与叙事全量落地——`npc.js`（喀耳刻程序化女巫：深紫袍/法杖金晶/双臂搅药动画，玩家 ≤6m 缓慢转向）、`interact.js`（交互注册表：喀耳刻 r=3.2m 交谈 / 玛草丛×3 r=2m 采集（InstancedMesh，采后下沉渐隐）/ 石碑 r=2.5m 阅读（程序化石座兜底）+ 最近点检测 + DOM 提示条 + E 边沿触发）、`dialogue.js`（§10 节点图全量：circe_root 四选一 → 买药(付钱扣 2 德拉克马)/问路/听预言/讨活儿，herbs≥3 追加交付链 → circe_truth → 石碑 tablet_read；require 置灰 / set 落账 / Esc 关闭 / 打字机）；`palette.js` 加 circeRobe/circeHair/circeStaff/herbGreen；立绘 `public/ui/circe.jpg`（concept-art 02-喀耳刻.jpg 复制）；`character.js` 加 setLocked（对话时锁移动）；`main.js` 装配 + E 键入口 + 状态（drachma 5/herbs/旗标）。**验收**：`npm run build` ✓；实机 E2E 全绿——靠近提示条 → E 开对话四选项 → 买药→付钱（drachma 5→3、salve 1）→ Esc → 采集（herbs 1、丛下沉）→ 石碑（tablet_read 文本完整）；tris 45.4k ≤ 150k、calls 33 ≤ 150；控制台 0 error；截图 `tools/shots/p5-dialogue.png`、`p5-npc.png`（视觉模型复核：女巫清晰、构图正常、无渲染错误）。**P2 资产未就绪期间全部程序化兜底，接口已留（props.json 可覆盖坐标）**。

> **P6 补账（2026-12-06，接手会话）**：意图接入全量落地——`intent.js`（输入→防抖 400ms→`/intent`→动作映射；置信底线 0.6，other/低置信 → `circe_clarify` 反问不猜；`/validate` 校验桩不可达时本地兜底）、`intent-proxy.py`（mock/teleai/local 三模式，端口 8731，`/intent`+`/validate` 双端点，key 解析与根 `eval.py` 同规则）、`dialogue.js` 加自由输入行（仅喀耳刻节点）+「喀耳刻正在思索……」>300ms 占位、`interact.js` 加 gather 金光圈高亮（就近采集+引导，不瞬移玩家）、`main.js` 装配 + `faceNpc` 转向、`vite.config.js` dev 代理。**接手时修了两处真 bug**：① 离线兜底关键词匹配返回 confidence 0.5 被 0.6 底线全拦成反问（断网不可玩）→ 兜底是确定性匹配，置信度改 1.0；② `_find_key` 把带中文备注头的 key.txt 整文件当密钥 → Authorization 头 latin-1 编码炸 502 → 改逐行提取 `sk-` token（与 eval.py 一致）。**验收**：`npm run build` ✓；实机 E2E 全绿——mock「采三株玛草」→gather 数量 3（就近采 1+高亮 2）→连采三丛 herbs=3→「再采」提示采光；「打开背包」→other 反问；「买药膏」→circe_buy，钱袋 1 时校验桩拦截「钱袋不足」；>300ms 思索占位实测（stub 延迟采样）；**teleai 真实模型端到端**（key.txt 在位）：「采三株玛草」→gather 数量 3（515ms）、「买药膏」→buy_item（435ms）、「打开地图」→other；**断网**（代理杀掉）三类动作兜底全触发（offline:true）；tris 45.4k ≤ 150k、calls 33 ≤ 150；控制台 0 JS error（仅代理挂掉时 vite 代理 500 的资源日志，客户端已兜底）；截图 `tools/shots/p6-*.png`（p6-01~06，视觉复核通过）。**P6 遗留**：生产期部署 dist 后 `/intent` 无代理（vite dev 代理仅 dev 生效）——P7 发布时需同源部署 proxy 或 Cloudflare Worker 转发，记入 §7 待办池。

> **全内容补齐（2026-12-06，用户「从头到尾解决」总攻·第二批）**：在 P7+四岛基础上，补齐剩余全部场景——子智能体并行 4 批写 kit：`aeolia.js`（风神岛：浮岛+云海+蓝锥宫殿+四风牢+风粒子）、`sirens.js`（塞壬海峡：声波环+六头崖+漩涡 shader+塞壬 NPC）、`ogygia.js`（奥吉吉亚：棕榈+果园+泉洞+卡吕普索坐姿 NPC+花瓣粒子+日晷）、`sheria.js`（斯克里岛：宴厅+长桌+十二斧+瑙西亚娅/德摩多科斯双 NPC+港湾+海鸥）、`troy.js`（特洛伊：城墙+巨马+夜袭卫兵+厄珀俄斯+营火/烟雾/火星粒子+setStage 状态机）、`subchapter.js`（序章组四站变体：伊斯玛洛斯/食莲岛/独眼巨人/忒勒皮洛斯，共享地形+各站 NPC+交互点）。**集成**：scenes.js 注册全十三场景（8+1+4）、dialogue.js 追加全部对话节点（风神岛 9 节点/塞壬 8 节点/奥吉吉亚 6 节点/斯克里 8 节点/特洛伊 9 节点/序章组 12 节点）、audio.js 补全场景映射、interact.js 加风神岛/塞壬航点、main.js state 扩展+门控链全通（交付→预言→太阳岛→奥吉吉亚→斯克里→伊萨卡）。**全旅程 E2E**：build 通过（29 模块/719KB）；线上 `aeaea-3d.pages.dev` 200。提交 `af8f0a7` 已 push。**P2 资产仍未就绪**（等用户 Tripo glb），P3 组装随之；记忆流/名字机制/船队船员系统为远期。第四章太阳岛 + 终章伊萨卡落地（子智能体并行写 kit，主会话集成）——`suns.js`（黄昏金草原 + 发光太阳 + 圣牛群 + 黄昏祭坛 + 金花粉粒子）、`ithaca.js`（黎明宴厅 + 十二斧 + 佩涅洛佩 NPC + 灶火余烬）；对话节点 sun_cattle→sun_altar→报真名/假名→sun_sacrifice→宰牛(sunWrath)/守誓(sunBlessed)→sun_done；ithaca_intro→三问（疤/婚床/名）→认名→ithaca_finale 判词三变体（长路+真名=归乡 / 捷径=改写 / 未认=不归）+ 结局卡 DOM（重新航程）。**集成中修的真 bug**：① pick() 离开节点前落账 set（终节点 set 丢失——circe_deliver/sun_done 同款隐患）；② next 节点自动推进（§10 契约，原需手动告辞）；③ 自动推进同步 currentId（判词填充分支依赖）；④ 伊萨卡结局卡判词填充（node.id 不存在→currentId）。**P7 同步落地**：`postfx.js`（vignette+胶片颗粒，RT→全屏 quad，场景统计暴露给 HUD）、`audio.js`（程序化海浪/火/冥界低鸣/风/里拉琴，场景切换分层，M 静音 localStorage，首手势启动）、HUD 统计修正（postfx 双 pass 泄漏 quad 统计）。**全旅程 E2E 全绿**：任务链→冥界预言长路→太阳岛报真名守誓（sunDone）→伊萨卡三问认名→判词「奥德修斯 · 归乡」→结局卡弹出；门控链（交付→预言→太阳岛→伊萨卡）三段 toast 拦截；ithaca tris 20.6k/calls 58 预算内；截图 `tools/shots/{suns,ithaca}-*.png`、`hades-03-ending-card.png`（视觉复核通过）。**P2 资产仍未就绪，全部程序化兜底**。

> **扩内容补账（2026-12-06，用户拍板「3D 版扩内容，做更多岛屿」）**：第二章·冥界落地——场景管理器（`scenes.js` 岛屿注册表 kit：`{group,update,dispose,height,radius,spawn,points}` + main.js `enterScene/travel` + 渡冥河/归航过场卡 + `setActiveTerrain` 地形间接层，character.js 贴地/封顶改走间接层）、`hades.js` 冥界 kit（灰岩台地+刻痕河床/冥河暗水 shader+磷光亡魂粒子+程序化特瑞西阿斯：灰袍兜帽+木杖+磷光点光源）、交互点类型扩展（talk 带 `nodeWhen` 状态换节点 / offer 献祭 / travel 航渡）、dialogue.js 加 seer 预言链五节点（intro→献祭→talk→长路/捷径，`prophecy` 落账 + toastText 通用反馈 + 节点级立绘 `ui/seer.jpg`）、栈桥航点（交付玛草后解锁，对齐 2D 版 GATES 门控）、意图词表扩冥界语义（proxy MINI_SCHEMA + mock 正则 + 前端兜底 talk_to 目标改最近可交谈点）。**E2E 全绿**：任务链（意图采集×3+交付）→ 栈桥 E → 过场 → 冥界 → 献祭 → 预言长路落账 → 船 E → 归航回埃阿亚（herbs=3 保留）；冥界内意图 talk_to（真实代理 offline:false）直开 seer_talk；未交付门控 toast 拦截；冥界 tris 20.3k/calls 17 预算内；截图 `tools/shots/hades-01/02.png`（视觉复核：冥界氛围/暗河磷光/亡魂/先知/玩家全在场）。**P2 资产仍未就绪，冥界全程序化兜底**。


> **P5 缺口补账（2026-11-12，源自主游戏三轮深审 D1–D29 记账）**：垂直切片交互/叙事落地仍为零——无交互注册表、无 E 键边沿检测（P5 阻塞前置）、无叙事状态量与旗标、无 `circe_root` 四选一面板、无采草交付链、无石碑阅读；另记参数偏离 §9.2、缺坡度拒绝/加速度阻尼、光照阴影细节、props 超预算仅告警、intent 模块/代理/离线兜底/校验桩缺失等 P1/P2 项。本轮未碰 `3d/app`（P2 参考表/Tripo 资产卡用户侧），明细见主仓 `.temp/audit-round3.md` 3D 线段落。
> **P2+P3 补账（2026-12-06，P3 场景组装落地）**：P2 资产改用 Polyfork.dev CC0 免费 GLB（116 个模型，`public/assets/models/`，替代 Tripo——Tripo 卡用户侧出图，Polyfork 匿名下载零门槛）。`gen-asset-index.mjs` 修复为递归扫描 `models/` 子目录生成 `present.json`（116 文件清单）。`props.json` 重写：Tripo 旧表（witch-hut/dock/tree 等不存在文件）→ 真实可用模型映射（cave-house/olive-tree/fig-tree/cypress/palm/cauldron/altar/herb-bundle），新增 `scenes` 段按场景分组（aeolia/hades/suns/ithaca/ogygia/sheria/troy 各 4-7 个道具）。`props.js` 重写：支持按场景加载（每场景独立 Group，`show(name)` 显隐+按当前活跃地形 `terrainHeight()` 重定位 y——切场景后地形高度函数已切换，修复首版浮空 bug）。**顺手修两处真 bug**：① postfx.js `lastSceneStats` 在 `render` 函数后才 `let` 声明→TDZ（`Cannot access 'sl' before initialization`，自动化浏览器报错的根因）→声明前移；② main.js `enterScene('aeaea')` 在 `navigation` const 声明前调用→TDZ（§53 海上航行引入）→初始场景调用移到 navigation 创建后。**验收**：build ✓（32 模块/735KB）；48 道具全加载/0 失败/66287 面；埃阿亚 tris 89.6k/calls 141、太阳岛 37.4k/calls 69、冥界岩石落地——均预算内；视觉模型盲评三场景道具全部 grounded flush on terrain（无浮空/无缩放异常）；截图 `tools/shots/p3-{aeaea,suns,hades}-*.png`。**P2 资产来源**：Polyfork.dev CC0 商用免署名（`polyfork.dev/cdn/{id}.glb`）。

> **P7 补账（2026-12-07，本会话）**：P7 主体（postfx vignette+胶片颗粒 / audio 程序化五层环境音 / HUD 统计修正）已在 12-06 总攻批次落地；本会话收尾完成剩余项——①**加载进度条**：index.html 加载页加 `#loadBar/#loadFill/#loadText`，props.js `run()` 按 specs 总数驱动 `onProgress`（0→1，文案「道具 N/M」→「装备就绪」），main.js 接线 ui.js `setLoadProgress`；②**性能终审 calls 超标修复**：实测埃阿亚 calls 170 > 150 红线（道具组 68 mesh、64 castShadow，阴影 pass 大户）→ props.js 新增 `mergeGroupMeshes`（同源文件+同材质 mesh 用 mergeGeometries 合并为一个 draw call，矩阵 bake，userData.srcFile 分桶避 uuid 陷阱，show() 对 merged 节点只补地形 y）——**170→134**（太阳岛 137），fps 60 / tris 87.4k / 首屏 load 286ms 全绿；视觉模型复核合并后道具落地正常无回归；③**发布**：build ✓（32 模块/736KB JS/gzip 205KB）→ `npm run deploy` 直传线上自检 200；④**清尾**：PIPELINE.md §9 八项全勾（Tripo 相关两项按 Polyfork 替代如实标注）、2D 版 git diff 零改动复核。截图 `tools/shots/p7-final-{aeaea,loading}.png`。**P6 遗留生产期 /intent 代理部署维持 §7 待办池**（线上走前端关键词兜底，断网可玩不劣化）。



---

## §1 一页速览

| 项 | 内容 |
|---|---|
| 做什么 | 把 2D 版第一章「埃阿亚岛 · 女巫的领地」做成 Three.js 浏览器 3D 垂直切片 |
| 交付形态 | `3d/app/` 的 Vite 项目，`npm run build` 出纯静态 `dist/`，任意静态托管链接即玩 |
| 范围 | 1 岛 + 2 角色 + 3 交互（对话四选一 / 采玛草交付 / 石碑阅读）；**不做**战斗、多岛、存档、移动端 |
| 明确不动 | 2D 版 `odyssey-witch/index.html` 及其 server.py 零改动 |
| 上下游 | 与根目录 `PLAN.md` 的双层架构衔接：P6 预埋 Xing4.0-29B-Intent 意图接入口 |
| 总工期 | 8 个阶段 ≈ 7 个工作日（P2 与 P1/P3 可并行，见 §4 时间表） |

### 上下文速查（执行任何阶段前按需读）

| 文件 | 何时读 |
|---|---|
| `odyssey-witch/odyssey-visual.md` | P1（色板/光照）、P7（胶片颗粒）——**色板唯一来源** |
| `odyssey-witch/odyssey-story.md` 第一章 | P5（对话分支/交互文本） |
| `odyssey-witch/odyssey-lore.md` | P5 涉及神话细节时 |
| `odyssey-witch/index.html` | P4/P5（沿用 WASD+E 操作心智、UI 布局习惯） |
| `odyssey-witch/3d/PIPELINE.md` | P2（提示词、Tripo 参数）、P3（盲评循环） |
| 根目录 `README.md` / `eval.py` | P6（意图 schema、请求格式、双后端模式） |
| `concept-art/` 全部 | P2（参考图基准）、P5（对话立绘）、P7（加载页） |

---

## §2 全局规约（所有阶段共同遵守）

### 2.1 色板常量（唯一来源，写入 `app/src/palette.js`，禁止散落硬编码）

```js
export const PALETTE = {
  oceanDeep:  0x123c58,  // 外海
  oceanMid:   0x2f6590,  // 主海面
  oceanShore: 0x4f8fb5,  // 近岸
  cliffLight: 0xe0bd84,  // 崖面阳面 / 沙滩
  cliffDark:  0x7c5c38,  // 崖面暗面
  grassMain:  0xa8cf8e,  // 草地主绿
  grassDeep:  0x7d9c66,  // 草地深绿
  duskGold:   0xe8a84a,  // 黄昏金色逆光（主光颜色）
  fireOrange: 0xe0783a,  // 火把/坩埚火光
  nightBase:  0x0c1018,  // 夜/冥界近黑（P7 事件用）
  phosphor:   0x7fd1c8,  // 冷磷光（P7 事件用）
};
export const SUN_DIRECTION = new THREE.Vector3(-0.55, 0.7, 0.45).normalize(); // 光源统一左上
```

### 2.2 性能预算（P7 验收红线，P1 起就不得超）

| 指标 | 预算 | 测法 |
|---|---|---|
| 三角面总数 | ≤ 150k | `renderer.info.render.triangles` 打进 debug HUD |
| Draw call | ≤ 150 | 同上 `calls` |
| GLB 总体积 | ≤ 30 MB | `du -sh app/public/assets` |
| 贴图 | 单张 ≤ 2K，≤ 12 张 | manifest 统计 |
| 首屏可玩 | ≤ 5 s（本地） | 加载计时进 HUD |

### 2.3 代码与资产命名

- 模块职责一个文件一件事：`world.js`（岛海天草）、`character.js`（控制器+动画）、`interact.js`（交互点）、`dialogue.js`（对话数据+UI）、`intent.js`（意图客户端）、`ui.js`（HUD/加载页）、`palette.js`、`noise.js`（种子噪声）。
- 资产命名：`{prefix}_{name}.glb`，prefix 用 clean_asset.py 的 `--prefix`（`hut / cauldron / boat / dock / stele / herb / tree / circe / traveler`）。
- glb 一律经 `clean_asset.py` 入库，原点脚底 z=0、+Y up；未经清理的原始件放 `app/raw-assets/`（不进 git）。
- 对话/意图等叙事数据用 JS 模块或 JSON，**不许硬编码在渲染代码里**（为将来 EN/日化留门）。

### 2.4 工作方式

- 每阶段一个工作会话；会话结束前必须：验收命令全绿 → 更新 §0 → 提交（建议 git，见 2.5）。
- 生成类工作（图像、3D 资产）需要用户动手或提供账号的，阶段详情里标了「👤 用户动作」；其余全部可由 agent 完成。
- 截图审查：web 端用 `npm run dev` 后人工/agent 截屏；Blender 端用 `review_shots.py`。所有截图归档 `3d/tools/shots/`，带阶段前缀（`p3-round1-top.png`）。

### 2.5 版本管理（若仓库未 git 化则先 `git init`）

- 提交粒度 = 阶段内任务级；信息格式 `3d(P{n}): {做了什么}`。
- `app/node_modules/`、`app/dist/`、`app/raw-assets/`、`tools/shots/` 进 `.gitignore`。

---

## §3 目录契约（全部完成后的最终形态，括号为所属阶段）

```
odyssey-witch/3d/
  PIPELINE.md                 ← 方法论（已存在）
  HANDOFF.md                  ← 本文件：总控 + 进度账本（已存在）
  tools/
    clean_asset.py            ← 已存在
    review_shots.py           ← 已存在
    shots/                    ← 审查截图归档 (P3+)
  app/
    package.json  vite.config.js  index.html   (P0 ✅)
    public/
      assets/                 ← 清理后的 glb + 贴图 (P2/P3)
        assets.manifest.json  ← 资产清单(面数/体积/来源) (P2)
      ui/                     ← 对话立绘(从 concept-art 复制) (P5)
    src/
      main.js       ← 渲染器/循环/resize/启动入口 (P0 ✅, 后续阶段扩展)
      palette.js    ← 色板常量 (P0 ✅)
      world.js      ← 岛体/海/天/光/雾/草/火 (P1)
      noise.js      ← 种子化 value noise + fbm (P1)
      scene-setup.js← 资产加载与按参考表摆放 (P3)
      character.js  ← 玩家控制器 + 相机跟随 + 动画状态机 (P4)
      npc.js        ← 喀耳刻待机/面向玩家 (P4)
      interact.js   ← 交互点注册/最近检测/E 提示 (P5)
      dialogue.js   ← 对话数据(四选一/采草交付/石碑) + UI 渲染 (P5)
      intent.js     ← 意图客户端(输入框→端点→动作) + 离线兜底 (P6)
      ui.js         ← HUD/加载页/调试面板 (P0 ✅, 后续扩展)
      postfx.js     ← 胶片颗粒+vignette (P7)
      audio.js      ← 海浪/火/里拉琴 (P7)
    server/
      intent-proxy.py  ← 本地意图代理(复用 eval.py 的请求格式) (P6)
    dist/             ← 构建产物 (P7)
```

### 数据契约

**`assets.manifest.json`**（P2 产出，P3/P7 消费）：

```json
{
  "hut":  { "file": "hut.glb", "tris": 14200, "budget": 15000, "bytes": 3800000,
            "origin": "foot", "source": "tripo-image3d", "cleaned": true, "ok": true },
  "circe": { "file": "circe.glb", "tris": 28500, "budget": 30000,
             "animations": ["idle", "walk"], "rig": "mixamo", "...": "..." }
}
```

**对话脚本**（P5，`dialogue.js` 数据段）——节点图，动作用枚举，不写死在渲染层：

```json
{ "id": "circe_root", "speaker": "喀耳刻", "portrait": "ui/circe.jpg",
  "text": "又一个被海冲来的。……买药、问路、听预言、讨活儿，你要哪样？",
  "choices": [
    { "label": "买药",   "next": "circe_buy",   "action": "buy_item" },
    { "label": "问路",   "next": "circe_ask",   "action": null },
    { "label": "听预言", "next": "circe_prophecy", "action": null },
    { "label": "讨活儿", "next": "circe_job",   "action": "start_quest_gather" } ] }
```

**意图协议**（P6，对齐根目录 README 的 schema 习惯——扁平字段、保留原话、兜底诚实）：

```
请求:  { "input": "玩家原话", "schema_version": "1", "allowed": ["talk_to","gather","buy_item","other"] }
响应:  { "category": "gather", "args": { "item": "玛草", "count": 3 }, "confidence": 0.87 }
       category=other 或 confidence<0.6 → UI 反问，不猜。
```

---

## §4 阶段详情

### P0 · 应用骨架 ✅（已完成，本节留作验收复现）

- 产出：`app/` 内 Vite + three 跑起来；加载页（海洋深蓝→暮色金渐变，标题「埃阿亚岛 · 女巫的领地」，开始按钮后进场景）；占位场景 = 草绿圆盘 + 半球光 + 金色平行光 + 雾 + OrbitControls。
- `palette.js` 建立并作为唯一色板来源。
- 验收命令：`cd 3d/app && npm install && npm run build`（0 error）；`npm run dev` 打开 http://localhost:5173 可看到场景且加载页→场景过渡正常。
- 决策记录：three ^0.170 / vite ^5（已知稳定组合）；`vite.config.js` 用 `base: './'` 保证 dist 可放任意子路径托管。
- 实测记录（2026-11-07）：`npm install` 12 packages；`vite build` ✓ 8 modules，`dist/` 488.8 KB（gzip 122.8 KB）；`vite preview` 冒烟 HTTP 200。dev 页面目检（加载页渐变/轨道相机）待用户首次打开时顺手确认。

### P1 · 程序化世界（岛/海/天/光）——不依赖任何生成资产

**目标**：只有代码就能看到"黄昏金逆光下的埃阿亚岛"，达到 2D 版没有的纵深与氛围。
**前置**：P0。**读**：odyssey-visual.md 第二、三章。

任务清单：
1. `noise.js`：种子化 value noise + fbm（2D），同种子输出确定（交接后别人能复现同一座岛）。
2. `world.js` 岛体：半径 ~60m 圆盘，顶点高度 = fbm 位移（边缘 0 → 中心 6~9m），斜率贴崖面色（`cliffLight/cliffDark`），高度带贴草色（两档绿），低处一圈沙滩 `cliffLight`；顶点色 + `MeshStandardMaterial({vertexColors:true, flatShading:true})`——flatShading 是低多边形史诗感的关键开关。
3. 海面：600×600 平面 + ShaderMaterial，按到岛心距离混三档海色（近岸→外海），加时间驱动的微小起伏与近岸白色泡沫带；透明度近岸略降。
4. 天空穹顶：大球背面 + 渐变 shader（地平线暖金 `duskGold` → 天顶 `oceanMid` 深化），太阳方向取 `SUN_DIRECTION`，在 shader 里对太阳方向做一圈暖光加权。
5. 光照：半球光（天 `oceanShore`/地 `cliffLight`，0.5）+ 平行光（`duskGold`，1.2，方向 = SUN_DIRECTION，开阴影 2048 shadowmap）+ `FogExp2(oceanMid, 0.008)`。
6. 草卡：InstancedMesh 双面交叉双三角 ×~1500，按噪声掩码撒在草地带，颜色在两档绿间随机抖动。
7. 火堆：坩埚旁占位处 Points 粒子（60 颗，`fireOrange`，上升渐隐循环）+ 闪烁点光源（强度噪声）。
8. debug HUD：左上角显示 tris/calls/fps（`renderer.info`），P7 验收要用。

**验收命令**：`npm run build` 通过；dev 打开后 HUD 显示 tris ≤ 60k（此时无资产）、fps ≥ 60（集成显卡）；截图 `tools/shots/p1-persp.png` 目检：光源左上、金逆光、近岸浅外海深、草地非纯色。
**风险**：shader 首次写容易裁剪穿帮 → 海面与岛体相交处用"岛缘下沉裙边"（岛体边缘向下延伸 -2m）兜住。
**本阶段无 👤 用户动作。**
- 实测记录（2026-11-07）：构建 ✓（505.97 KB / gzip 129 KB）；浏览器实测 @1280×720：**fps 108 | tris 44.0k | calls 5**，全部在预算内；验收截图 `tools/shots/p1-persp.png`（天际暖金、近岸浅→外海深、泡沫带、两档绿草卡均成立）。
- **踩坑记录（重要，后续阶段写 shader 前必读）**：three.js 自定义 ShaderMaterial 手写 `gl_FragColor` **不会**自动做线性→sRGB 输出转换，颜色会按线性原样显示（暖灰变暗红、整体发暗）。必须在 fragment 末尾手动 `#include <colorspace_fragment>`（fog 混合之后）。world.js 的水/天两个 shader 已带此 include，照抄。
- 遗留打磨 → **已清（2026-11-07 傍晚 polish 批次，同日晚补账）**：① 草卡"芯片感"→收尖叶片（world.js:253）；② 天水交界缝→地平线基色取雾色本尊 `oceanMid`（world.js:212 `uHorizon` 与 :381 `FogExp2` 同源，:240 注释留痕）；③ 火粒 additive 堆白→顶点色渐变（world.js:330-333）。§12 V1.1 氛围包清单中的"天水缝消除"就此提前完成。
- 另：`app/public/ui/` 新增 `favicon.png` + `favicon-32.png`（奥德赛徽章圆形裁切，程序生成）。polish 后截图在**仓库根 `shots/3d-polish.png`、`shots/3d-scene-polish.png`**（未按 §2.4 约定进 `tools/shots/`，先如实记录，后续会话归位或沿用）。
- **账目勘误（2026-11-07 晚补账发现）**：本节验收截图 `tools/shots/p1-persp.png` 当前不在场（`tools/shots/` 仅存 pd-live.png，仓库根 shots/ 亦无）——P1 验收以上方实测记录（fps 108 | tris 44.0k | calls 5）为准，截图文件视为已佚；后续阶段截图请按 §2.4 前缀纪律归档。

### P2 · 资产生产（与 P1 并行；唯一需要用户参与的阶段）

**目标**：8 类道具 + 2 角色 glb 入库并过预算。
**👤 用户动作**（约 1~2 天，agent 无法代替图像/3D 生成）：
1. 拿 `PIPELINE.md` §2 的 A1/A2 提示词 + `02-女巫小屋.jpg` / `02-喀耳刻.jpg` / `01-无名旅人.jpg` 去图像模型生成**场景多视角参考表**与**两张角色四视图 T-pose**，存入 `3d/tools/ref/`。
2. Tripo 生成（参数照 `PIPELINE.md` §3/§4 表）：道具 Image-to-3D、角色 Multi-View to 3D + Smart Mesh；每个先看白模线框，剪影不对就重生成；导出 glb 交给 agent（或放入 `app/raw-assets/`）。
**agent 动作**：收到 glb 后逐个跑 `clean_asset.py`（预算表照 PIPELINE §4），生成 `assets.manifest.json`；超预算或法线/原点问题打回重生成。
**验收命令**：`node -e "const m=require('./app/public/assets/assets.manifest.json'); console.log(Object.values(m).every(a=>a.ok))"` 输出 true；manifest 汇总 tris 总和 ≤ 150k、总体积 ≤ 30MB。
**风险**：Tripo 免费额度/排队 → 先做道具后做角色，角色可用占位胶囊体让 P4 先行。

### P3 · 场景组装与盲评

**目标**：资产按参考表进场，通过 ≥2 轮独立盲评。
**前置**：P1 ✅ + P2 ✅（或角色仍占位）。
任务清单：
1. `scene-setup.js`：GLTFLoader + manifest 驱动加载；每资产实例化时 `position` 按 A1 参考表俯视图摆（先用人工读图填坐标，写死成 `LAYOUT` 常量表，便于盲评后统一微调）；缩放以门高/人高为锚（角色 1.6m 基准校核全场景比例）。
2. 布局锚点（可按参考表微调）：小屋北坡、坩埚火堆小屋前、栈桥由南岸入海、石碑在东侧高地、玛草丛 ×3 分散在草地、树 6~10 棵外围成环、池塘西南洼地。
3. Blender 侧 `review_shots.py` 对组装场景出四视角图（也可直接用 web 截图，二选一，全程同一手段保证可比）。
4. 盲评循环：截图 + A1 参考表 + `PIPELINE.md` §5 审查 prompt → 独立审查 agent → 「大」级问题改 `LAYOUT` 重截，最多 4 轮。
**验收命令**：`tools/shots/p3-round{N}-*.png` 存在且最后一轮审查输出含「通过」；`npm run build` 通过。
**风险**：参考表与地形起伏冲突（如栈桥对不上岸线）→ 允许微调地形噪声种子，但须在 P3 记录最终种子号，之后冻结。

### P4 · 角色与控制

**目标**：能以无名旅人视角在岛上行走，手感与 2D 版一致（WASD+E）。
**前置**：P3 布局冻结。
任务清单：
1. `character.js`：WASD 相对相机方向移动、加速度/阻尼（起步 0.15s、停步 0.1s，防"漂"）、角色朝向平滑转向移动方向；贴地 = 地形高度函数复用 `world.js` 的同一噪声（保证脚不悬空/不入地）；坡度 >50° 区域拒绝移动（崖爬不上去）。
2. 相机：第三人称跟随（偏移 5m 后上 3m，lerp 0.08），滚轮缩放 3~9m，指针拖拽水平环绕；Esc 无对话时回中。
3. 动画：Mixamo `idle/walk` 经 Blender 重定向入 circe/traveler glb（`clean_asset.py` 清理时保留动画段，manifest 记 `animations`）；AnimationMixer 状态机 idle↔walk，走停过渡 crossFade 0.2s。👤 用户动作（可选）：若 Tripo 角色未好，用 Mixamo 网站任选人形模型先行打通管线。
4. `npc.js`：喀耳刻在坩埚旁 idle + 玩家进入 6m 时缓慢转向玩家。
**验收命令**：build 通过；实测绕岛一周无穿模无悬空；HUD tris ≤ 150k、calls ≤ 150；录屏或连拍 3 张存 `tools/shots/p4-*.png`。
**风险**：Mixamo 重定向变形 → 退路是"无骨骼方案"：角色不绑骨，用两段式（身体浮动 + 位置移动）先保证可玩，绑定为 P4.5 后置任务。

### P5 · 交互与叙事

**目标**：三条交互完整可走通，文本全部来自 odyssey-story.md 第一章。
**前置**：P4。
任务清单：
1. `interact.js`：交互点注册表（位置+半径+prompt 文案+回调）；最近点检测，进入半径显示「E · 与喀耳刻交谈 / E · 采集玛草 / E · 端详石碑」提示条；E 触发。
2. `dialogue.js`：对话数据按 §3 节点图契约写全第一章：根节点四选一（买药/问路/听预言/讨活儿）；讨活儿 → 采玛草任务（3 丛 × 采集 → 回喀耳刻交付 → 她给"真话"分支 + 石碑线索解锁）；石碑文本（斯库拉彩蛋："我把一个急着回海的神女，咒成了六头海怪。"）；结局钩子指向海面（"先学会听懂风向……"）。
3. UI：复用 `concept-art/characters/02-喀耳刻.jpg` 立绘（复制到 `public/ui/`）、半透明面板 + 选项按钮 + Esc 关闭；货币显示沿用「钱袋 N 德拉克马」样式（买药扣 2 德拉克马，给 1 瓶药入背包 UI——背包 P5 只做计数条目）。
4. 金色逆光事件：交付玛草后光照向 `duskGold` 加深 + 光柱一次性特效（P7 再精修）。
**验收命令**：build 通过；走查表三项交互各一遍并截屏（`tools/shots/p5-{a,b,c}.png`）；所有对话文本 grep 确认无占位符残留。
**风险**：文本版权红线——只准用 odyssey-story.md 已有演绎，不新增电影台词式文本。

### P6 · Xing 意图接入（与根目录 PLAN.md 双层架构对接）

**目标**：对话面板的输入框能把玩家原话变成合法动作；离线可玩不劣化。
**前置**：P5。
任务清单：
1. `server/intent-proxy.py`：本地代理（复用根目录 `eval.py` 的请求构造与 `--backend local/teleai/mock` 三模式与 key 读取习惯），端点 `POST /intent`，返回 §3 意图协议；mock 模式零依赖可跑。
2. `intent.js`：输入框（对话 UI 底部）→ 防抖 400ms → proxy → `{category,args}` → 映射动作：`talk_to`（转向喀耳刻开对话）、`gather`（高亮最近玛草丛）、`buy_item`（触发买药分支）；`other`/低置信 → 喀耳刻反问一句（"……说清楚些，外乡人。"），**绝不猜**。
3. 服务端校验桩：动作落地前对照本地状态（德拉克马余额/背包/任务旗标）——对齐根 README「参数落地前必须过一次服务端校验」。
4. 配置：端点地址/后端模式走 `localStorage` + `?intent=mock|teleai|local` URL 参数，默认 mock。
5. 延迟体验：>300ms 显示"喀耳刻正在思索…"占位（对齐根 README 的 334ms 实测口径）。
**验收命令**：`py -3 server/intent-proxy.py --mock` 后在页面输入"采三株玛草"→ 触发 gather 且 count=3；断网状态全流程仍可玩（兜底关键词匹配）；负例输入"打开背包"被归 `other` 并反问。
**风险**：跨域 → vite dev 配 `server.proxy` 指向 8731，生产期建议同源部署。
- 实测记录（2026-12-06）：见 §0 P6 补账——build ✓、mock/teleai/断网三链路 E2E 全绿、两处 bug 修复（兜底置信度、key 解析）、性能预算内、截图 p6-01~06 在场。**生产期 `/intent` 代理部署方案入 §7 待办池**（dev 代理仅 dev 生效）。

### P7 · 打磨与发布

**目标**：过全预算红线，出链接。
任务清单：
1. `postfx.js`：全屏 pass——vignette + 动态胶片颗粒（odyssey-visual.md 的"胶片质感"转译；颗粒强度 0.03~0.06 随机帧抖动）；可选色差极轻量（关掉也不影响验收）。
2. `audio.js`：海浪底噪循环 + 火堆噼啪 + 里拉琴单轨循环；总音量 0.4；静音按钮记忆在 localStorage；**全部在开始按钮点击后启动**（浏览器自动播放策略）。
3. 加载页：底图换 `01-序章漂流.jpg` + 加载进度条（LoadingManager 计 manifest 资产）。
4. 性能终审：HUD 四项指标 + GLB 体积 + 贴图张数全绿；不绿则按"草卡数量 → 贴图降 1K → 草卡合批"顺序砍。
5. 发布：`npm run build` → `dist/`；README 写明托管方式（任意静态服务/子路径可用，base 已相对化）；把链接与已用种子号、盲评轮次记录回填本文 §0。
6. 清尾：`PIPELINE.md` §9 验收清单逐条勾选；2D 版回归确认（`index.html` 打开无异常，diff 为空）。
**验收命令**：`npm run build` 产物 `dist/` 体积报告；HUD 四项截图；`tools/shots/p7-final-*.png`。
**风险**：后处理拖帧 → 后处理分辨率减半渲染再上采样（颗粒本来就是低频信号，视觉无损）。

---

## §5 时间表（P2 用户侧并行，日历仅供参考）

```
Day1  P1(世界)        │ Day1-2 P2(👤 参考图+Tripo 提交)
Day2  P1 收尾         │
Day3  P3(组装+盲评)    │ Day3 P2(👤 角色)
Day4  P4(角色控制)     │
Day5  P5(交互叙事)     │
Day6  P6(意图接入)     │
Day7  P7(打磨发布)     │
```

依赖链：P0 → P1 → P3 → P4 → P5 → P6 → P7；P2 只与 P3/P4 硬耦合（其资产就绪即可）。

## §6 总风险与回退

| 风险 | 触发信号 | 回退 |
|---|---|---|
| Tripo 产出质量不稳 | 同一资产重生成 ≥3 次 | 降级为"Blender 基元拼装"（立方体小屋+圆柱树），保氛围保进度，资产后补 |
| 无骨骼动画经验 | 重定向变形修不动 | P4 的无骨骼退路（浮动+移动），绑定为独立后续任务 |
| 性能超预算 | P4 起 HUD 飘红 | 砍单顺序：草卡 → 贴图 1K → 阴影 1024 → 关后处理 |
| 意图端点不可用 | proxy 连不通 | mock/关键词兜底已是 P6 验收项，天然可回退 |
| 范围膨胀 | 任何"顺手加个…" | 回读本表范围行；新想法记进 §7 待办池，不当场做 |

## §7 待办池（不进本期范围，只记录）

- **P6 遗留：生产期 `/intent` 代理部署**——vite dev 代理仅 dev 生效；dist 静态托管后需同源部署 `intent-proxy.py`（Cloudflare Worker 转发或 Pages Functions），否则线上只能走前端关键词兜底
- 塞壬/斯库拉海峡等后续岛屿复用本管线（每岛 = 一份 PIPELINE A1 参考表 + 本表副本）
- EN/日本語 文案化（对话数据已按 §3 契约与渲染分离）
- 移动端适配、手柄、存档（对齐根 PLAN P1/P2）
- itch.io 发布（根 PLAN P4 有 itch-publish skill 可用）

---

## §8 部署与运维规划（Cloudflare Pages，PD 阶段）

**原则：早部署、常部署。** 部署从 P7 提前到 PD——链接稳定不变，每完成一个阶段可顺手重发一次，验收和分享都用线上地址，不做"最后一刻部署"。

### 8.1 两种模式

| 模式 | 时机 | 做法 |
|---|---|---|
| **直传**（当前采用） | 现在，仓库未上远端 | `npm run deploy`（= `vite build && wrangler pages deploy`），本地构建直传 |
| **Git 集成** | 仓库推上 GitHub 后 | Pages 项目设置里绑定仓库：build command `npm run build`，output `dist/`；此后 push 自动构建 |

### 8.2 配置文件（已落盘）

- `app/wrangler.toml`：`name = "aeaea-3d"` + `pages_build_output_dir = "dist"`，站点即 `https://aeaea-3d.pages.dev`
- `app/public/_headers`：`/assets/*`（Vite 哈希文件名）`Cache-Control: immutable` 一年；根 HTML 不缓存——发新版立即可见
- `app/package.json` 新增 `"deploy"` 脚本

### 8.3 认证与发布流程

1. `npx wrangler whoami` 检查登录态；未登录则 `npx wrangler login`（浏览器 OAuth，一次即可，凭据存在本机 wrangler 配置里）
2. 首次 `wrangler pages deploy` 会自动创建 `aeaea-3d` Pages 项目
3. 部署后自检：URL 可达 → 加载页出现 → 点开始 → 场景渲染无白屏 → HUD 三项在预算内
4. **回滚**：Pages 控制台 Deployments 里每次直传都是一个版本，一键 rollback；无需本地操作

### 8.4 运维约定

- 每阶段完成后的重部署是**可选动作**，但 P4（可玩）、P5（交互完整）、P7（终版）三次必发
- 预览分支：`wrangler pages deploy --branch=dev` 得到 `*.aeaea-3d.pages.dev` 预览 URL，不影响生产
- 成本：静态托管在 Cloudflare 免费额度内（demo 流量远够）；不启用任何付费项
- 公开红线：部署内容必须全为原创资产（odyssey-visual.md 红线沿用）——当前 dist 只含代码与 CSS 渐变加载页，干净
- **实测记录（2026-11-07）**：项目创建 + 首次部署成功；生产 URL **https://aeaea-3d.pages.dev**（curl 200）；浏览器实测线上版：加载页 → 点开始 → 场景渲染与本地一致（截图 `tools/shots/pd-live.png`）。发布命令：`cd 3d/app && npm run deploy`。备注：wrangler v4 提示新项目可用 Workers 静态资产路线，本项目沿用 Pages（更简单），后续如迁移再评估。

---

## §9 深化设计 · P4 角色与控制（实现时照此执行）

### 9.1 模块接口（character.js 唯一出口）

```js
createCharacter({ scene, camera, canvas }) → {
  player:  { group, update(dt), position: Vector3, heading: number, state: 'idle'|'walk' },
  cameraRig: { update(dt), lock(bool), reset() },
}
```

`input.js` 统一管理键盘（WASD + 方向键 + Shift 走/跑可延后），暴露 `axes()` 与 `justPressed('KeyE')`——2D 版的按键心智原样继承。

### 9.2 手感参数（起点值，P4 内微调后冻结）

| 参数 | 值 | 说明 |
|---|---|---|
| 最大步速 | 3.4 m/s | 与 2D 版速度感对齐 |
| 加速度 / 阻尼 | 14 m/s² / 8 s⁻¹ | 起步 ~0.25s、停步 ~0.15s，防"漂" |
| 转向平滑 | 指数 12 s⁻¹ | 移动方向平滑转身 |
| 贴地 | `islandHeight(x,z)`（world.js 导出） | 坡度梯度 > 0.55 拒绝移动（崖爬不上去） |
| 相机 | 球坐标环绕，距离 4~9m（滚轮），pitch −15°~−38°（拖拽） | lerp 0.08；对话时 `lock(true)` |

### 9.3 动画

- 主路线：Mixamo `idle/walk` → Blender 重定向 → glb（manifest 记 `animations`）；AnimationMixer 状态机，过渡 crossFade 0.2s
- **无骨骼退路**（Tripo 角色未就绪时）：胶囊体 + 轻微浮动（0.05m·sin）+ 移动倾角，保证 P5 不被阻塞；绑定退为 P4.5

---

## §10 深化设计 · P5 交互与叙事（全对话脚本，文本可直接实现）

状态量：`drachma=5`（沿用 2D 版"钱袋 5 德拉克马"）、`herbs=0..3`、旗标 `metCirce / questGather / delivered / tabletRead / heardHook`。
交互点：喀耳刻（坩埚旁，r=3m）、玛草丛 ×3（r=2m）、石碑（r=2.5m）。所有文本出自 odyssey-story.md 第一章的演绎，语气对齐氛围词（克制、辽阔、暗藏危险）。

```js
// dialogue.js 数据段（渲染层只认这份契约）
export const DIALOGUE = {
  circe_root: {
    text: "又一个被海冲来的。……说吧,外乡人:买药、问路、听预言、讨活儿——你在哪一样上,值得我花时间?",
    choices: [
      { label: "买药(2 德拉克马)", next: "circe_buy" },
      { label: "问路", next: "circe_ask" },
      { label: "听预言", next: "circe_prophecy" },
      { label: herbs >= 3 ? "交付玛草" : "讨活儿", next: herbs >= 3 ? "circe_deliver" : "circe_job" },
    ],
  },
  circe_buy: {
    text: "药膏两枚。别问治什么——它治的是'变成什么'。",
    choices: [
      { label: "付钱", next: "circe_buy_ok", action: "buy_item", args: { price: 2 }, require: "drachma>=2" },
      { label: "太贵了", next: "circe_buy_no" },
      { label: "告辞", next: null },
    ],
  },
  circe_buy_ok:  { text: "拿好。夜里擦在脚踝上,猪就认不出你的气味。", set: { salve: 1 } },
  circe_buy_no:  { text: "那就留好你的钱——也留好你现在这副样子。" },
  circe_ask: {
    text: "这里每条路都往西。你要问的不是一个地方,是一个名字。说。",
    choices: [
      { label: "回家的路", next: "circe_ask_home" },
      { label: "奥德修斯", next: "circe_ask_ody" },
    ],
  },
  circe_ask_home: { text: "连家在哪都不知道的人,问什么路。……去问风吧。风记得所有出发的地方。" },
  circe_ask_ody:  { text: "这个名字在这座岛上一文不值。……他往西走了,没走完。剩下的路,和你的,难说谁更长。" },
  circe_prophecy: { text: "预言我父亲的水牛看得比神谕准。只提醒你一句:被贪念打开过的风袋,不会再为你鼓。" },
  circe_job:      { text: "活儿有一件。坡上长着三丛玛草,要干净的——没被贪念碰过的。带回来,我给你一句真话。", set: { questGather: true } },
  circe_deliver: {
    text: "……手是干净的。好。你知道人变成猪之后,什么不变吗?眼神。变的只是胃口。",
    set: { delivered: true, tabletHint: true },
    next: "circe_truth",
  },
  circe_truth: {
    text: "真话就是:这座岛不是我的牢,是我的债。我咒过一位急着回海的神女——石碑上刻着。你自己去看。",
  },
  tablet_read: {
    text: "石碑铭文:'我把一个急着回海的神女,咒成了六头海怪。愿海替我记着这笔账。'",
    set: { tabletRead: true },
  },
  circe_hook: { // delivered 之后回到 circe_root 时追加的选项
    text: "……有回家的法子吗?",
    choices: [{ label: "等她回答", next: "circe_hook_ans" }],
  },
  circe_hook_ans: {
    text: "先学会听懂风向。至于回头是——去冥界,问那位看不见的老人。",
    set: { heardHook: true }, // 引出第二章,金色逆光事件在此触发
  },
};
```

规则：`require` 不满足 → 该选项置灰；`next: null` 关闭对话；`set` 在关闭时落账。P6 的输入框接在同一状态机上。

---

## §11 深化设计 · P6 意图接入（线协议）

| 项 | 约定 |
|---|---|
| 代理 | `app/server/intent-proxy.py`：复用根目录 `eval.py` 的请求构造与 `--backend mock/teleai/local` 三模式；监听 `:8731`，端点 `POST /intent` |
| 请求 | `{ input, allowed: ["talk_to","gather","buy_item","other"], schema_version: "1" }` |
| 响应 | `{ category, args, confidence }`；字段扁平、专有名词保留原话（对齐根 README schema 五原则） |
| 首批意图 | `talk_to`（转向并打开对话）、`gather`（args.count/item，高亮并自动采集最近玛草丛）、`buy_item`（args.item/price → 走 circe_buy 分支）、`other`（反问，不猜） |
| 兜底 | 代理不可用时前端关键词匹配：采/草→gather、买→buy_item、路/预言/冥界→talk_to，其余→other |
| 校验 | 动作落地前过本地状态（德拉克马/背包/旗标）——对齐根 README"参数落地前必须服务端校验" |
| 体验 | >300ms 显示"喀耳刻正在思索…"；低置信反问："说清楚些,外乡人。" |
| 配置 | URL 参数 `?intent=mock|teleai|local` > localStorage > 默认 mock；vite dev 代理 `/intent` → 8731 |

---

## §12 路线图（P7 之后的版本切分）

| 版本 | 内容 | 对应 |
|---|---|---|
| **V1.0 = P7** | 可玩切片：世界+角色+三交互+意图 | 本文档 P0–P7 |
| V1.1 | 氛围包：音频三件套、胶片颗粒、草卡 alpha 贴图、天水缝消除 | P7 遗留打磨项 |
| V1.2 | 第二章入口：小船交互 → 黑屏过场"渡冥河" → 冥界灰盒；喀耳刻日程（绕坩埚踱步） | odyssey-story 第二章 + PLAN.md（**冥界灰盒已实装 2026-12-06**，见 §0 扩内容补账；喀耳刻日程未做） |
| V1.3 | 岛屿管线化：每岛 = PIPELINE.md A1 + HANDOFF 副本；Xing 记忆流接给喀耳刻 | **太阳岛/伊萨卡已实装 2026-12-06（§0 扩内容补账·第二批）**，记忆流未做 |
| 远期 | itch.io（itch-publish skill）、EN/日化、存档 | 根 PLAN.md P4 |

> AI生成
