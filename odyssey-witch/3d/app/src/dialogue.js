// P5 · dialogue.js —— 对话数据（节点图契约，HANDOFF §3/§10）+ UI 渲染 + 状态机。
// 文本全部取自 odyssey-story.md 第一章演绎；渲染层只认 DIALOGUE 契约，不写死文案。
// 规则：require 不满足 → 置灰；next:null 关闭；set 在关闭时落账；action 点击即执行。
import { PALETTE } from './palette.js';

export const DIALOGUE = {
  circe_root: {
    speaker: '喀耳刻',
    text: '又一个被海冲来的。……说吧，外乡人：买药、问路、听预言、讨活儿——你在哪一样上，值得我花时间？',
    choices: [
      { label: '买药', next: 'circe_buy' },
      { label: '问路', next: 'circe_ask' },
      { label: '听预言', next: 'circe_prophecy' },
      { label: '讨活儿', next: 'circe_job' },
    ],
  },
  circe_buy: {
    speaker: '喀耳刻',
    text: '药膏两枚。别问治什么——它治的是「变成什么」。',
    choices: [
      { label: '付钱', next: 'circe_buy_ok', action: 'buy_item', args: { price: 2 }, require: 'drachma>=2' },
      { label: '太贵了', next: 'circe_buy_no' },
      { label: '告辞', next: null },
    ],
  },
  circe_buy_ok: {
    speaker: '喀耳刻',
    text: '拿好。夜里擦在脚踝上，猪就认不出你的气味。',
    set: { salve: 1, metCirce: true },
    next: null,
  },
  circe_buy_no: {
    speaker: '喀耳刻',
    text: '那就留好你的钱——也留好你现在这副样子。',
    set: { metCirce: true },
    next: null,
  },
  circe_ask: {
    speaker: '喀耳刻',
    text: '这里每条路都往西。你要问的不是一个地方，是一个名字。说。',
    choices: [
      { label: '回家的路', next: 'circe_ask_home' },
      { label: '奥德修斯', next: 'circe_ask_ody' },
    ],
  },
  circe_ask_home: {
    speaker: '喀耳刻',
    text: '连家在哪都不知道的人，问什么路。……去问风吧。风记得所有出发的地方。',
    set: { metCirce: true },
    next: null,
  },
  circe_ask_ody: {
    speaker: '喀耳刻',
    text: '这个名字在这座岛上一文不值。……他往西走了，没走完。剩下的路，和你的，难说谁更长。',
    set: { metCirce: true },
    next: null,
  },
  circe_prophecy: {
    speaker: '喀耳刻',
    text: '预言我父亲的水牛看得比神谕准。只提醒你一句：被贪念打开过的风袋，不会再为你鼓。',
    set: { metCirce: true },
    next: null,
  },
  circe_job: {
    speaker: '喀耳刻',
    text: '活儿有一件。坡上长着三丛玛草，要干净的——没被贪念碰过的。带回来，我给你一句真话。',
    set: { questGather: true, metCirce: true },
    next: null,
  },
  circe_deliver: {
    speaker: '喀耳刻',
    text: '……手是干净的。好。你知道人变成猪之后，什么不变吗？眼神。变的只是胃口。',
    set: { delivered: true, tabletHint: true },
    next: 'circe_truth',
  },
  circe_truth: {
    speaker: '喀耳刻',
    text: '真话就是：这座岛不是我的牢，是我的债。我咒过一位急着回海的神女——石碑上刻着。你自己去看。',
    choices: [{ label: '告辞', next: null }],
  },
  tablet_read: {
    speaker: '石碑',
    text: '石碑铭文：「我把一个急着回海的神女，咒成了六头海怪。愿海替我记着这笔账。」',
    set: { tabletRead: true },
    next: null,
  },
  circe_clarify: {  // P6：意图=other/低置信 → 反问，不猜（§11）
    speaker: '喀耳刻',
    text: '……说清楚些，外乡人。你要说的是：买药、问路、听预言，还是讨活儿？',
    choices: [
      { label: '买药', next: 'circe_buy' },
      { label: '问路', next: 'circe_ask' },
      { label: '听预言', next: 'circe_prophecy' },
      { label: '讨活儿', next: 'circe_job' },
    ],
  },
  /* 第二章 · 冥界（扩内容）：特瑞西阿斯预言链 */
  seer_intro: {
    speaker: '特瑞西阿斯', portrait: 'ui/seer.jpg',
    text: '河雾里立着一个影子。盲眼的老人侧耳：「先献祭，亡者才肯听活人说话。」',
    choices: [
      { label: '向冥河献祭', next: 'seer_offer' },
      { label: '告辞', next: null },
    ],
  },
  seer_offer: {
    speaker: '你', portrait: 'ui/seer.jpg',
    text: '你将蜂蜜酒与清水洒进冥河。水面静了——亡魂让出一条路。',
    set: { offered: true },
    next: null,
  },
  seer_talk: {
    speaker: '特瑞西阿斯', portrait: 'ui/seer.jpg',
    text: '你的血气我认得——上次它带着一身特洛伊的烟来。十年了，你终于来问路。',
    choices: [
      { label: '长路', next: 'seer_long', toastText: '预言落定：长路——绕过爱琴海，波塞冬的怒火会平。' },
      { label: '捷径', next: 'seer_short', toastText: '预言落定：捷径——省下的时日，要拿别的东西还。' },
      { label: '告辞', next: null },
    ],
  },
  seer_long: {
    speaker: '特瑞西阿斯', portrait: 'ui/seer.jpg',
    text: '长路：风会记得你。绕过爱琴海，波塞冬的怒火会平。回家——但慢。',
    set: { prophecy: 'long' },
    next: null,
  },
  seer_short: {
    speaker: '特瑞西阿斯', portrait: 'ui/seer.jpg',
    text: '捷径：横渡。但省下的时日，要拿别的东西还——海神的账，人间还。',
    set: { prophecy: 'short' },
    next: null,
  },
  /* 第四章 · 太阳岛（扩内容）：圣牛群 + 黄昏祭坛报名 + 宰牛/守誓抉择 */
  sun_cattle: {
    speaker: '圣牛群',
    text: '哞——风里有陌生的脚步。牛群低语：外乡人，你饿得眼花了。看，我们金色的背脊——别碰。太阳的父亲看着每一头牛，也看着每一个来客。',
    choices: [{ label: '告辞', next: null }],
  },
  sun_altar: {
    speaker: '赫利俄斯',
    text: '黄昏压下来，金光里立起一个高大的影子。太阳神问：「你叫什么名字？」',
    choices: [
      { label: '报真名「奥德修斯」', next: 'sun_name_true' },
      { label: '报假名', next: 'sun_name_false' },
      { label: '告辞', next: null },
    ],
  },
  sun_name_true: {
    speaker: '赫利俄斯',
    text: '我认得这个名字，也认得你。你船员欠下的七群牛，我记着账。',
    set: { sunName: true, sunBlessed: true },
    next: 'sun_sacrifice',
  },
  sun_name_false: {
    speaker: '赫利俄斯',
    text: '金光里有一声很轻的笑——他听得出，这不是你生来的名字。',
    choices: [{ label: '告辞', next: null }],
  },
  sun_sacrifice: {
    speaker: '赫利俄斯',
    text: '名字我收下了。现在，祭坛前你定：宰一头牛，我记仇；守你的誓，我给你一片走得过黑暗的光。',
    choices: [
      { label: '宰牛', next: 'sun_wrath', toastText: '闷雷滚过草原——天色转灰。太阳记下了这笔账。' },
      { label: '守誓', next: 'sun_keep' },
    ],
  },
  sun_wrath: {
    speaker: '赫利俄斯',
    text: '金光暗下去。雷在云里翻了个身——你的船员欠下的，终要还。',
    set: { sunWrath: true },
    next: null,
  },
  sun_keep: {
    speaker: '赫利俄斯',
    text: '好。你守住了。祭坛亮起来——一片走得过黑暗的光，正落进你眼里。',
    set: { sunBlessed: true },
    next: 'sun_done',
  },
  sun_done: {
    speaker: '赫利俄斯',
    text: '航向已定。伊萨卡在等你，回埃阿亚的船也备好了——风，是迎面的。',
    choices: [{ label: '收下这束光', next: null, toastText: '太阳岛的誓言已落账——伊萨卡的门，为守誓的人开着。' }],
    set: { sunDone: true },
  },
  /* 终章 · 伊萨卡（扩内容）：佩涅洛佩相认三问 + 结局判词 */
  ithaca_intro: {
    speaker: '佩涅洛佩',
    text: '十年了。你站在我的厅里，靴底沾着外海的盐——可你的脸，我不认得。你是谁？',
    choices: [
      { label: '「你腿上这道疤，是怎么来的？」', next: 'ithaca_scar' },
      { label: '「你这二十年守着的床，立在何处？」', next: 'ithaca_bed' },
      { label: '「……报上你的名字。」', next: 'ithaca_name' },
    ],
  },
  ithaca_scar: {
    speaker: '佩涅洛佩',
    text: '你腿上这疤，是那头猪给的。帕尔纳索斯山的野猪——那一夜你伏在泥里，活了下来。我认得这道疤，正如我认得它主人的气味。',
    choices: [
      { label: '「你考我的第一问，我答了。」', next: 'ithaca_intro' },
      { label: '「第二问——婚床立在何处？」', next: 'ithaca_bed' },
      { label: '「第三问——我的名字。」', next: 'ithaca_name' },
    ],
  },
  ithaca_bed: {
    speaker: '佩涅洛佩',
    text: '床腿是一株活橄榄树——她考的是只有他知道的秘密。那棵树是我亲手栽的，根扎进石地，长成床柱。二十年没人挪得动它。挪得动的，才配睡在那张床上。',
    choices: [
      { label: '「你考我的两问，我都答了。」', next: 'ithaca_intro' },
      { label: '「第三问——我的名字。」', next: 'ithaca_name' },
    ],
  },
  ithaca_name: {
    speaker: '佩涅洛佩',
    text: '疤我验过，床我考过。现在——你的名字。叫什么，都行；但要你自己写下的。',
    choices: [
      { label: '「奥德修斯。」', next: 'ithaca_name_yes' },
      { label: '「……无名旅人。」', next: 'ithaca_name_no' },
      { label: '告辞', next: null },
    ],
  },
  ithaca_name_yes: {
    speaker: '佩涅洛佩',
    text: '奥德修斯。……这名字我等了十年。',
    set: { recognized: true, name: '奥德修斯' },
    next: 'ithaca_finale',
  },
  ithaca_name_no: {
    speaker: '佩涅洛佩',
    text: '无名旅人。……也好。船会记得你，海不会。',
    set: { recognized: false },
    next: 'ithaca_finale',
  },
  ithaca_finale: {
    speaker: '佩涅洛佩',
    text: '',   // 渲染时由 ithacaVerdict(state) 填充判词
    set: { finished: true },
  },
  /* 插章 · 风神岛 */
  wind_release_1: { speaker: '西风', text: '石牢门轴呻吟着开了——西风扑出来，在你头顶盘了三圈，才朝日落的方向飞去。"锁了太久，我差点忘了哪边才是家的方向。谢谢。"', set: { windsReleased: 1 }, next: null },
  wind_release_2: { speaker: '东风', text: '东风是憋坏的那一个：它冲出牢门就兜了半个岛，把云海搅出一圈白痕。"自由真吵。不过——吵总比锁着好。"', set: { windsReleased: 2 }, next: null },
  wind_release_3: { speaker: '南风', text: '南风最温和，只在你肩头停了一停，像替谁掸了掸灰。"替我向海问好。还有——别把风装进袋子里就走，风认路，不认袋。"', set: { windsReleased: 3 }, next: null },
  wind_release_4: { speaker: '北风', text: '北风一言不发，绕岛一周，把你的衣角吹得猎猎作响，才北去。它是最后一个被放出来的——四风齐了，岛上的风柱齐齐转了半圈。', set: { windsReleased: 4 }, next: null },
  aeolus_talk: { speaker: '埃俄罗斯', text: '你从海图上来的？好。海图只画得出岛，画不出风——风是活的，得当面借。坐吧，浮岛不晃，晃的是人。', choices: [{ label: '听说四风被锁进了石牢', next: 'aeolus_task' }, { label: '现在刮的是什么风向', next: 'aeolus_wind' }, { label: '风袋', next: 'aeolus_windbag' }, { label: '告辞', next: null }] },
  aeolus_task: { speaker: '埃俄罗斯', text: '我那四个风仆贪玩，把自己锁进了岛角的石牢——风这东西，锁着会生锈。放出它们，才配领风袋。这岛角四处，各有一把金锁。', set: { aeoliaQuest: true }, next: null },
  aeolus_wind: { speaker: '埃俄罗斯', text: '此刻是西南偏南，挂着你的帆正好。风向我这里不标价——我收的是"别贪"两个字。', next: null },
  aeolus_windbag: { speaker: '埃俄罗斯', text: '风袋在此：四个口袋，西东南北各一囊顺风的阵风。记住——风袋只喂顺境，喂不饱逆境的胃口。', choices: [{ label: '四风已放出，领风袋', next: 'aeolus_gift', require: 'windsReleased>=4' }, { label: '还没放完风', next: 'aeolus_task' }] },
  aeolus_gift: { speaker: '埃俄罗斯', text: '……手是稳的，好。风袋给你，四阵顺风。贪念撑开过它的那天，风会替我记住你。', set: { windbag: 4, aeoliaDone: true }, next: null },
  aeolus_banished: { speaker: '埃俄罗斯', text: '……风袋用得一干二净的人，又回到我这里来？连神明都憎恨的人——离开我的岛。', set: { banished: true }, next: null },
  /* 第三章 · 声之海（塞壬）与斯库拉海峡 */
  siren_song: { speaker: '塞壬', text: '（歌声起——唱的是你日志里最常说的词、最久的停留、没说完的那句告别。歌词卡可导出。）"靠近些，漂泊的人。我们唱你没敢出口的那句话——你的家，你的名字，你没说完的告别。"', choices: [{ label: '蜡封双耳，安全通过', next: 'siren_wax' }, { label: '让人把自己绑上桅杆，听完整首', next: 'siren_bind' }] },
  siren_wax: { speaker: '旁白', text: '蜂蜡封住耳朵，桨手依样施行。塞壬岩在雾里渐渐缩小——你安全通过了。只是这一段海，在你的故事里从此缺了一页。', set: { sirenWaxed: true, lyricMissing: true }, next: null },
  siren_bind: { speaker: '塞壬', text: '他们把你绑在桅杆上，你听完整首歌。最后一句歌词落进你手里，像一页纸：歌词残页。士气低了一级。', set: { sirenHeard: true, lyricPage: true }, next: null },
  scylla_passage: { speaker: '斯库拉', text: '选吧，陆上的人：硬闯我的六张嘴——每张嘴叼走你的一名桨手；或者把命押给中央那个漩涡。这条海峡只收一种价钱。', choices: [{ label: '硬闯六头', next: 'scylla_rush' }, { label: '赌卡律布狄斯漩涡', next: 'suns_travel_vortex' }] },
  scylla_rush: { speaker: '斯库拉', text: '六根颈子同时探出——每头一瞬的窗口，砍，或拉。救回一头，那名桨手就活着跟你走。', next: null },
  scylla_debt: { speaker: '斯库拉', text: '……你身上有喀耳刻的气味。她放不下的那个人，是你吗？', choices: [{ label: '如实转述"不怪你"', next: 'scylla_debt_paid' }, { label: '隐瞒 / 撒谎', next: 'scylla_debt_lie' }] },
  scylla_debt_paid: { speaker: '斯库拉', text: '（长久沉默。她沉入海底，海峡让出中间的静水。）"替我看着她。她不会对自己手下留情。"', set: { scyllaDebtPaid: true }, next: null },
  scylla_debt_lie: { speaker: '斯库拉', text: '（硬闯。她吃掉六件行李，从此不再说话。）', next: null },
  suns_travel_vortex: { speaker: '旁白', text: '你赌了漩涡——浪把你卷了半圈，筏木散了三根，但人还在。太阳岛的海岸，在金光里浮起来了。', set: { vortexBet: true }, next: null },
  /* 第五章 · 奥吉吉亚 */
  calypso_talk: { speaker: '卡吕普索', text: '第七天了——可这座岛上的第七天，和第一天一模一样：同样的好天气，同样的果子，同样的篝火。……外乡人，我圈过一个人七年，他求我放他走。你也要走吗？家到底是什么，值得你放弃永生？', choices: [{ label: '留下来——我要永生', next: 'calypso_stay' }, { label: '走——像奥德修斯一样漂泊', next: 'calypso_leave' }, { label: '告辞', next: null }] },
  calypso_stay: { speaker: '卡吕普索', text: '……好。留下来。从此没有归乡，只有滞留。岛会一直完美下去——完美到你开始数日子。我数过：数到第七年，影子就停了。', set: { metCalypso: true, stayed: true }, next: null },
  calypso_leave: { speaker: '卡吕普索', text: '走。会老，会死，会像奥德修斯一样在海上漂泊。……我给过你永生，你不要。那就去造筏吧——采集、工具、意图、听风，这一路学的东西，全都要用上。', set: { metCalypso: true, builtRaft: true }, next: null },
  calypso_gaze: { speaker: '卡吕普索', text: '你站在礁石上望海，她在泉边望你。什么也不做——这一望，就是七年。', choices: [{ label: '再看一会儿海', next: null, toastText: '历练 +10：你望着海，她望着你。' }], set: { gazeDone: true } },
  calypso_raft: { speaker: '卡吕普索', text: '筏成了。出湾的那一刻，海面第一次出现你自己划出来的尾迹——然后三面浪同时立起：波塞冬从独眼巨人的山路上回来了。满舵迎浪、储粮压舱、自己吹一口气——三浪全过，筏仍会散。散之前，白手圣母伊诺会向你递来她的面纱。', choices: [{ label: '扬帆出湾', next: 'calypso_raft_leave' }, { label: '再等等', next: null }], set: { metCalypso: true } },
  calypso_raft_leave: { speaker: '卡吕普索', text: '去吧。尾迹是你的，谁也拿不走；账也是你的——海一样记着。', set: { leftOgygia: true }, next: null },
  /* 第六章 · 斯克里岛 */
  nausicaa_talk: { speaker: '瑙西亚娅', text: '你讲完这一路的漂泊了。这里是传说之海里唯一愿意听你说的地方——你不是异乡人，你是客。……留下来做客人。', choices: [{ label: '「留下来做客人。」', next: 'nausicaa_stay' }, { label: '「我必须走。」', next: 'nausicaa_go' }, { label: '告辞', next: null }] },
  nausicaa_stay: { speaker: '瑙西亚娅', text: '……好。歌会重唱一遍——这一次，每个字都是你的。', set: { metNausicaa: true, guestEnding: true }, next: null },
  nausicaa_go: { speaker: '瑙西亚娅', text: '……去船坞吧。费埃克斯人送所有旅人回家——不问去哪，只在最后问一句：「家在哪？」', set: { metNausicaa: true }, next: null },
  demodocus_talk: { speaker: '德摩多科斯', text: '（盲眼的歌手拨响七弦琴）讲吧，旅人。我唱你讲的——如实讲的进歌，吹牛讲的进风。你这一路，够唱一整夜。', choices: [{ label: '如实讲', next: 'demodocus_truth' }, { label: '吹牛讲', next: 'demodocus_boast' }, { label: '告辞', next: null }] },
  demodocus_truth: { speaker: '德摩多科斯', text: '（琴声起）……《无名旅人之歌》，每个字都是你的。被唱出来，就是被记住。', set: { songTruth: true }, next: null },
  demodocus_boast: { speaker: '德摩多科斯', text: '（满堂喝彩，他笑了）可你听得出来：被吹出去的那一段，歌里没有。', set: { songBoast: true }, next: null },
  sheria_farewell: { speaker: '费埃克斯水手', text: '船开了，全城安静。「别回头念出这座岛的名字。」送行的人只问一句：「家在哪？」——说不出，船不开；说一个假的家，船照开——雾散，船回到原点。世界不接谎。', choices: [{ label: '说出你的家', next: 'sheria_home_true' }, { label: '说一个假家', next: 'sheria_home_false' }, { label: '沉默', next: 'sheria_home_silent' }] },
  sheria_home_true: { speaker: '费埃克斯水手', text: '你说出了你的家。帆吃满风——船头，转向伊萨卡。', set: { homeSaid: true }, next: null },
  sheria_home_false: { speaker: '费埃克斯水手', text: '雾散了，船回到原点。不惩罚——只是送不到。世界不接谎。', set: { liedHome: true }, next: null },
  sheria_home_silent: { speaker: '费埃克斯水手', text: '你不说，船就停在港里等。水手不催——他们见过太多说不出家的旅人。', set: { homeSilent: true }, next: null },
  /* 序章 · 特洛伊海岸 · 木马之夜 */
  epeius_talk: { speaker: '厄珀俄斯', text: '十年了，木料都认得我们的手。要怎样收这座城——得是歌手们传得出去的那种收尾。', choices: [{ label: '献木马计：空心藏勇士，佯撤留马', next: 'troy_horse_plan' }, { label: '强攻：今夜硬冲城墙（改写）', next: 'troy_assault_plan' }] },
  troy_horse_plan: { speaker: '厄珀俄斯', text: '木马计……好。五根梁木，一具空心马腹，缝里留一支火把——藏进去的人，今夜替希腊开门。', set: { troyPlan: 'horse' }, choices: [{ label: '开工：伐木 ×5', next: 'troy_build' }] },
  troy_assault_plan: { speaker: '厄珀俄斯', text: '硬冲？也行。梯子、火把、填沟——今夜城墙下见真章。（改写之路：没有木马。）', set: { troyPlan: 'assault' }, choices: [{ label: '整军', next: 'troy_build' }] },
  troy_build: { speaker: '厄珀俄斯', text: '梁木备齐了——五根，每一根都比我腰粗。马腹、合页、轮，榫头对榫眼，天亮前立起来。', choices: [{ label: '伐木（采集复用，toast 反馈进度）', next: 'troy_build', toastText: '斧声在夜里格外响。（伐木进度 +1）' }, { label: '立起巨马', next: 'horse_enter' }], set: { troyStage: 1 } },
  horse_enter: { speaker: '奥德修斯', text: '马腹里黑得能听见自己的心跳。铜甲贴着木板，勇士们挤在一起——今夜从这道缝里开始。', choices: [{ label: '藏入马腹（E 连按：击退卫兵）', next: 'troy_guard_fight', set: { troyStage: 3 } }] },
  troy_guard_fight: { speaker: '卫兵', text: '火把乱晃——"马腹里有动静！" （夜袭混战：连续按 E 击退卫兵 ×6，全胜进屠城抉择）', choices: [{ label: '拔剑迎上（E）', next: 'troy_guard_fight', toastText: '卫兵踉跄退开！（夜袭 x/6）' }, { label: '六卫尽退，出城面对屠城抉择', next: 'troy_burn', require: 's.troyGuardsDown>=6' }], set: { troyStage: 4 } },
  troy_burn: { speaker: '奥德修斯', text: '城破了。火把在你手里——特洛伊的火光会跟到判词里。今夜你带走的是战争，还是人？', choices: [{ label: '烧城（canon：火光跟到判词）', next: 'troy_burn_canon' }, { label: '放下火把，只带走战争（dev：放过平民）', next: 'troy_burn_dev' }] },
  troy_burn_canon: { speaker: '奥德修斯', text: '火把落在干透的梁木上。十年的围城，今夜一次结清。', set: { troyBurned: true, troyMercy: false }, choices: [{ label: '（火光跟到判词）', next: 'troy_done' }] },
  troy_burn_dev: { speaker: '奥德修斯', text: '你把火把插回鞘里——只带走战争。城还立着，平民还活着。', set: { troyBurned: false, troyMercy: true }, choices: [{ label: '（改写：放过平民）', next: 'troy_done' }] },
  troy_done: { speaker: '奥德修斯', text: '十年围城收尾了。船队在岸边等——埃阿亚的药草味在风里。去启航。', set: { troyDone: true }, choices: [{ label: '启航去埃阿亚（E · 城门）', next: null }] },
  /* 序章组 · 支章（简化版对话驱动） */
  ismaros_intro: { speaker: '重建者', text: '你抢完了酒还赖着庆功——所以我们反了你们。拿得下的东西，守不守得住，是两回事。', choices: [{ label: '给伤者药草（好感）', next: 'ismaros_after' }, { label: '告辞', next: null }] },
  ismaros_after: { speaker: '重建者', text: '……你还有药。行。下次别赖着——拿得下的东西，也要守得住。', set: { ismarosMet: true }, next: null },
  lotus_intro: { speaker: '忘忧的幸存者', text: '家？我们就是在回家啊，这里就是家。莲子甜得很——尝一颗？', choices: [{ label: '尝一颗（忘忧）', next: 'lotus_taste' }, { label: '不吃，劝他走', next: 'lotus_refuse' }, { label: '强拖上船', next: 'lotus_drag' }] },
  lotus_taste: { speaker: '忘忧的幸存者', text: '（甜。真的甜。可你发现——一段记忆变淡了。）', set: { lotusTasted: true }, next: null },
  lotus_refuse: { speaker: '忘忧的幸存者', text: '……他不走，但塞给你一包莲子干——留给以后饿极了的时候。', set: { lotusRefused: true, lotusDried: true }, next: null },
  lotus_drag: { speaker: '忘忧的幸存者', text: '他挣扎中你只捞到他的断桨——"回忆的碎片"。', set: { lotusDragged: true }, next: null },
  cyclops_intro: { speaker: '波吕斐摩斯', text: '你的味道，和那年灌醉我的酒一样。……「没有人」伤害我！——神明也没听懂我的祈祷。', choices: [{ label: '听「无人」故事全本', next: 'cyclops_story' }, { label: '告辞', next: null }] },
  cyclops_story: { speaker: '波吕斐摩斯', text: '他把他们的人全绑在公羊肚皮底下混出了洞——是我亲手把羊放出洞的，一只都没摸出来。', set: { cyclopsHeard: true }, choices: [{ label: '自报名字', next: 'cyclops_name' }] },
  cyclops_name: { speaker: '波吕斐摩斯', text: '报名字吧。「无人」＝canon 重认骗术；「奥德修斯」＝触原著诅咒条款——你把名字喊给海听过了。', choices: [{ label: '「无人。」', next: 'cyclops_name_outis' }, { label: '「奥德修斯。」', next: 'cyclops_name_ody' }, { label: '化名', next: 'cyclops_name_alias' }] },
  cyclops_name_outis: { speaker: '波吕斐摩斯', text: '「没有人」伤害我……你倒还记得这招。好。', set: { cyclopsName: 'outis' }, next: null },
  cyclops_name_ody: { speaker: '波吕斐摩斯', text: '你把名字喊给海听过了——海替所有人记账，我爹也在听。', set: { cyclopsName: 'odysseus', poseidonWrath: true }, next: null },
  cyclops_name_alias: { speaker: '波吕斐摩斯', text: '……海记得每一个名字。走吧。', set: { cyclopsName: 'alias' }, next: null },
  telepylos_intro: { speaker: '旁白', text: '窄湾绝壁，港内碎船骸间只剩最后一艘船的残骸与一根系船的绳。崖顶巨人还在——靠近崖下触发落石，需沿残骸内侧绕行。', choices: [{ label: '绕行拾遗', next: 'telepylos_rope' }] },
  telepylos_rope: { speaker: '旁白', text: '你拾到「幸存者的绳结」——十一个人里只有他记得打这个结。', set: { telepylosMet: true, ropeTaken: true }, next: null },
};

/* 伊萨卡结局判词（终章矩阵：长路×认名 × 捷径×认名 × 未认名） */
function ithacaVerdict(state) {
  const long = state.prophecy !== 'shortcut';
  const recognized = !!state.recognized;
  const name = state.name || '无名';
  if (recognized && long) {
    return {
      title: `${name} · 归乡`,
      verdict: '你走了长路。冥界的老人说长路困顿，可你一寸一寸走完了它。\n佩涅洛佩的审判，你通过了——疤、床、名，三问皆中。\n你终于认得自己的名字。这名字不是借来的，是你自己写下的。\n伊萨卡的黎明青灰，辽阔而克制。归乡的重量，压在肩上，也落在心里。',
      stats: `冥界之路：长路 · 认名：${state.name || '真名'}`,
    };
  }
  if (recognized) {
    return {
      title: `${name} · 改写`,
      verdict: '你选了捷径。冥界的老人说捷径荣耀与速亡——你选了荣耀，代价是困顿的暖被你绕过了。\n佩涅洛佩认了你，可她看你的眼神里有一丝说不清的凉。\n你认得名字，却没走完长路。归乡是真的，归乡的重量却轻了。\n改写命运的人，荷马没敢写这一页——你敢。',
      stats: '冥界之路：捷径 · 认名：真名',
    };
  }
  return {
    title: '无名 · 不归',
    verdict: '你没有写下名字。疤你答了，床你考了——可第三问，你沉默了。\n佩涅洛佩不怪你。她说：爱与不轻信，原来是同一件事。\n你踏进伊萨卡，又转身走了。岛还在，人不在。\n游戏最后一张章节卡的标题，本该是你的名字——它空着。',
    stats: `冥界之路：${state.prophecy === 'shortcut' ? '捷径' : '长路'} · 认名：未认`,
  };
}

/* 交付选项：herbs>=3 时 circe_root 追加「交付玛草」 */
function rootChoices(state) {
  const base = DIALOGUE.circe_root.choices;
  if ((state.herbs || 0) >= 3) {
    return base.concat([{ label: '交付玛草', next: 'circe_deliver' }]);
  }
  if (state.delivered) {
    return base.concat([{ label: '有回家的法子吗？', next: 'circe_hook' }]);
  }
  return base;
}

export function createDialogue(state, hooks) {
  const overlay = document.createElement('div');
  overlay.id = 'dlgOverlay';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:40;display:none;' +
    'background:rgba(6,10,18,.45);backdrop-filter:blur(3px)';
  const panel = document.createElement('div');
  panel.style.cssText = 'position:absolute;left:50%;bottom:6%;transform:translateX(-50%);' +
    'width:min(560px,92vw);background:linear-gradient(180deg,rgba(10,18,32,.94),rgba(10,18,32,.88));' +
    'border:1px solid rgba(232,160,76,.4);border-radius:14px;color:#e8eef6;' +
    'font:15px/1.75 "Segoe UI",system-ui;padding:20px 22px;box-shadow:0 12px 40px rgba(0,0,0,.45)';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;align-items:center;gap:12px;margin-bottom:12px';
  const portrait = document.createElement('img');
  portrait.style.cssText = 'width:64px;height:64px;border-radius:10px;object-fit:cover;' +
    'border:1px solid rgba(232,160,76,.5);background:#1a2436';
  const who = document.createElement('div');
  who.style.cssText = 'font-size:17px;font-weight:600;letter-spacing:2px;color:' + '#' + PALETTE.duskGold.toString(16).padStart(6, '0');
  head.append(portrait, who);
  const text = document.createElement('div');
  text.style.cssText = 'min-height:52px;margin-bottom:14px;color:#dfe9f4';
  const choices = document.createElement('div');
  choices.style.cssText = 'display:flex;flex-wrap:wrap;gap:9px';

  /* P6 意图接入：自由输入行（仅喀耳刻节点显示） */
  const inputRow = document.createElement('div');
  inputRow.style.cssText = 'display:none;margin-top:14px;gap:8px;' +
    'border-top:1px solid rgba(232,160,76,.25);padding-top:12px';
  const input = document.createElement('input');
  input.id = 'dlgInput';
  input.placeholder = '对喀耳刻说点什么……（回车发送）';
  input.style.cssText = 'flex:1;min-width:0;background:rgba(8,14,24,.9);color:#e8eef6;' +
    'border:1px solid rgba(150,180,215,.35);border-radius:8px;padding:9px 12px;' +
    'font:14px "Segoe UI",system-ui;outline:none';
  const sendBtn = document.createElement('button');
  sendBtn.textContent = '说';
  sendBtn.style.cssText = 'background:#1c324c;color:#e8eef6;border:1px solid rgba(232,160,76,.5);' +
    'border-radius:8px;padding:9px 18px;font:14px "Segoe UI",system-ui;cursor:pointer;letter-spacing:2px';
  inputRow.append(input, sendBtn);
  panel.append(head, text, choices, inputRow);
  overlay.appendChild(panel);
  document.body.appendChild(overlay);

  let open = false, current = null, typing = null;
  let currentId = null;   // 当前节点 id（ithaca_finale 判词填充用）
  let lastSendAt = 0;   // 防抖 400ms（§4-P6）
  let autoTimer = null; // next 节点自动推进（§10 契约：next=跳转）

  function requireOk(node) {
    if (!node.require) return true;
    return Function('s', `return ${node.require.replace(/drachma/g, 's.drachma').replace(/herbs/g, 's.herbs')};`)(state);
  }

  function render() {
    const node = current;
    who.textContent = node.speaker || '';
    portrait.src = node.portrait || 'ui/circe.jpg';
    if (currentId === 'ithaca_finale') {
      const v = ithacaVerdict(state);
      node.text = v.verdict;   // 判词按 flags 现场拼装
      window.__ITHACA_VERDICT__ = v;   // main.js 结局卡取用
    }
    if (typing) { clearInterval(typing); typing = null; }
    text.textContent = '';
    let i = 0;
    typing = setInterval(() => {
      i += 2;
      text.textContent = node.text.slice(0, i);
      if (i >= node.text.length) { clearInterval(typing); typing = null; }
    }, 16);
    /* §10 契约：next 节点（无 choices）打字机结束后自动推进 */
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    if (node.next && !(node.choices && node.choices.length)) {
      const wait = Math.max(900, node.text.length * 16 + 700);
      autoTimer = setTimeout(() => {
        autoTimer = null;
        if (current !== node || !open) return;
        if (node.set) { for (const [k, v] of Object.entries(node.set)) state[k] = v; }
        currentId = node.next;
        current = DIALOGUE[node.next] || null;
        if (!current) { close(); return; }
        render();
      }, wait);
    }
    choices.innerHTML = '';
    const list = current === DIALOGUE.circe_root ? rootChoices(state) : (node.choices || []);
    /* 输入行只在喀耳刻节点显示（石碑阅读不开口） */
    inputRow.style.display = node.speaker === '喀耳刻' ? 'flex' : 'none';
    input.value = '';
    input.disabled = false;
    sendBtn.disabled = false;
    if (!list.length) {
      const btn = document.createElement('button');
      btn.textContent = '告辞';
      btn.style.cssText = choiceStyle();
      btn.onclick = () => close();
      choices.appendChild(btn);
    }
    for (const c of list) {
      const btn = document.createElement('button');
      btn.textContent = c.label;
      btn.style.cssText = choiceStyle();
      btn.onclick = () => pick(c);
      if (!requireOk(c)) {
        btn.disabled = true;
        btn.style.opacity = 0.4;
        btn.style.cursor = 'not-allowed';
      }
      choices.appendChild(btn);
    }
    overlay.style.display = 'block';
  }

  function choiceStyle() {
    return 'background:#1c324c;color:#e8eef6;border:1px solid rgba(150,180,215,.4);' +
      'border-radius:9px;padding:9px 16px;font:14px "Segoe UI",system-ui;cursor:pointer;' +
      'letter-spacing:1px;transition:background .15s';
  }

  /* P6：思索占位（>300ms 显示，完成后重渲染当前节点） */
  function showThinking(on) {
    if (typing) { clearInterval(typing); typing = null; }
    if (on) {
      text.textContent = '喀耳刻正在思索……';
      input.disabled = true;
      sendBtn.disabled = true;
    } else if (current && overlay.style.display === 'block') {
      render();
    }
  }

  async function submitInput() {
    const now = performance.now();
    if (now - lastSendAt < 400) return;   // 防抖 400ms
    const value = input.value.trim();
    if (!value) return;
    lastSendAt = now;
    input.value = '';
    /* >300ms 才显示「正在思索」占位（§4-P6 任务5） */
    const thinkTimer = setTimeout(() => showThinking(true), 300);
    try {
      await hooks.onIntentSend(value);
    } finally {
      clearTimeout(thinkTimer);
      showThinking(false);
    }
  }

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); submitInput(); }
    if (e.key === 'Escape') { input.blur(); return; }  // Esc 冒泡给 window 关闭对话
    e.stopPropagation();   // 其余键不冒泡到全局 E 处理
  });
  sendBtn.addEventListener('click', (e) => { e.stopPropagation(); submitInput(); });

  function pick(choice) {
    if (choice.action === 'buy_item') {
      const price = (choice.args && choice.args.price) || 0;
      if (state.drachma < price) return;
      state.drachma -= price;
      state.salve = (state.salve || 0) + 1;
      hooks.toast(`药膏入手。（钱袋 ${state.drachma} 德拉克马）`);
    }
    if (choice.toastText) hooks.toast(choice.toastText);   // 预言落定等叙事反馈
    /* 离开当前节点前落账 set（next 跳转 / 终节点关闭两条路都覆盖；close 再兜底告辞直关） */
    const nextNode = choice.next ? DIALOGUE[choice.next] : null;
    if (current && current.set) {
      for (const [k, v] of Object.entries(current.set)) state[k] = v;
    }
    current = nextNode;
    if (!current) { close(); return; }
    render();
  }

  function close() {
    if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
    if (current && current.set) {
      for (const [k, v] of Object.entries(current.set)) state[k] = v;
    }
    current = null;
    open = false;
    overlay.style.display = 'none';
    if (typing) { clearInterval(typing); typing = null; }
    hooks.onDialogueClose && hooks.onDialogueClose();
  }

  function openNode(id) {
    currentId = id;
    current = DIALOGUE[id] || null;
    if (!current) return;
    open = true;
    render();
  }

  window.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
  });

  return {
    open: openNode,
    isOpen: () => open,
    close,
    get node() { return current; },
  };
}
