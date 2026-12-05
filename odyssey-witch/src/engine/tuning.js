// ============================================================
// 奥德赛 · 手感调参台 —— tuning
// ------------------------------------------------------------
// 分工法（RJ Corwin / SeaCat）：agent 负责把功能做出来，
// 手感参数（要人玩着才知道好不好）不做成代码里的死数字，
// 而是做成游戏内的滑块——人边玩边调，满意后导出值回灌给 agent。
//
// 用法：游戏内按 T 开/关调参台；Esc 关闭。
// 导出：二维码（截图发 agent）+ 复制 JSON（直接贴给 agent）。
// 覆盖值存 localStorage（odyssey-tuning-v1），未导出前一直生效；
// agent 收到导出值后把默认值改成导出值并删掉覆盖，即可固化。
// ============================================================

const TUNING_KEY = "odyssey-tuning-v1";
const TUNING = { v:1, vals:{} };

/* 参数表：key = 代码里 tune("key") 读取的名字；def = 出厂默认 */
const TUNING_DEFS = [
  /* —— 航行与交互 —— */
  { key:"sailSpeed",  label:"世界航速",        unit:"px/s",  min:24,  max:160, step:2,    def:62 },
  { key:"walkSpeed",  label:"岛内步速倍率",    unit:"x",     min:0.5, max:2,   step:0.05, def:1 },
  { key:"landRadius", label:"靠岸判定半径",    unit:"px",    min:80,  max:360, step:5,    def:180 },
  { key:"spotMul",    label:"交互点半径倍率",  unit:"x",     min:0.5, max:2,   step:0.05, def:1 },
  { key:"eBuffer",    label:"E 输入缓冲",      unit:"ms",    min:0,   max:400, step:10,   def:120 },
  /* —— 相机与打击感 —— */
  { key:"camDeadX",   label:"相机死区 X",      unit:"px",    min:0,   max:140, step:2,    def:42 },
  { key:"camDeadY",   label:"相机死区 Y",      unit:"px",    min:0,   max:90,  step:2,    def:26 },
  { key:"camLookMax", label:"相机前瞻幅度",    unit:"px",    min:0,   max:160, step:2,    def:64 },
  { key:"shakeAmp",   label:"屏震幅度倍率",    unit:"x",     min:0,   max:2,   step:0.1,  def:1 },
  { key:"traumaDecay",label:"屏震衰减",        unit:"/s",    min:0.3, max:3,   step:0.05, def:1.35 },
  { key:"fbSmall",    label:"轻反馈 屏震量",   unit:"",      min:0,   max:0.6, step:0.01, def:0.15 },
  { key:"fbMedium",   label:"中反馈 屏震量",   unit:"",      min:0,   max:1,   step:0.01, def:0.40 },
  { key:"fbMediumMs", label:"中反馈 冻帧",     unit:"ms",    min:0,   max:300, step:5,    def:55 },
  { key:"fbLarge",    label:"重反馈 屏震量",   unit:"",      min:0,   max:1,   step:0.01, def:0.80 },
  { key:"fbLargeMs",  label:"重反馈 冻帧",     unit:"ms",    min:0,   max:400, step:5,    def:110 },
  /* —— NPC 节奏 —— */
  { key:"ambientStep", label:"NPC 主动开口决策步", unit:"s", min:0.3, max:6, step:0.1, def:1.2 },
  { key:"ambientRange",label:"NPC 搭话距离",      unit:"px",min:60,  max:420,step:10,  def:180 },
  { key:"ambientCD",   label:"NPC 台词冷却",       unit:"s", min:10,  max:300,step:5,   def:90 },
  { key:"typeChars",   label:"打字机速度",         unit:"字/批",min:10,max:140, step:2,  def:46 },
];

/* 读取当前生效值（无覆盖时回落到出厂默认） */
function tune(key){
  const d = TUNING_DEFS.find(x=>x.key===key);
  if (!d) return undefined;
  if (key in TUNING.vals) return TUNING.vals[key];
  return d.def;
}

/* 载入 localStorage 覆盖（坏数据静默忽略，保持出厂默认） */
(function tuningLoad(){
  try{
    const raw = localStorage.getItem(TUNING_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw);
    if (obj && typeof obj==="object" && obj.v===TUNING.v){
      for (const d of TUNING_DEFS) if (d.key in obj.vals) TUNING.vals[d.key] = obj.vals[d.key];
    }
  }catch(e){}
})();

function tuningSave(){
  try{ localStorage.setItem(TUNING_KEY, JSON.stringify({v:TUNING.v, vals:TUNING.vals})); }catch(e){}
}

/* ==================== 面板 UI ==================== */
let _tpOpen = false, _tpRoot = null;

function tuningToggle(){ _tpOpen ? tuningClose() : tuningOpen(); }

function tuningOpen(){
  if (_tpOpen) return;
  _tpOpen = true;
  if (!_tpRoot) tuningBuild();
  _tpRoot.style.display = "flex";
  tuningRefresh();
}

function tuningClose(){
  if (!_tpOpen) return;
  _tpOpen = false;
  _tpRoot.style.display = "none";
}

function tuningBuild(){
  const CSS = `
    #tuningPanel{position:fixed;inset:0;z-index:90;display:none;flex-direction:column;
      background:rgba(8,14,24,.9);color:#e8eef6;font-family:'Segoe UI',system-ui,sans-serif;
      padding:22px 26px;box-sizing:border-box;overflow:auto}
    #tuningPanel h2{margin:0 0 4px;font-size:20px;letter-spacing:2px;font-weight:600}
    #tuningPanel .tpHint{color:#8fa3ba;font-size:12px;margin-bottom:16px}
    #tuningPanel section{margin-bottom:18px}
    #tuningPanel h3{font-size:13px;color:#9fb4c8;letter-spacing:3px;margin:0 0 10px;font-weight:600}
    #tuningPanel .tpRow{display:grid;grid-template-columns:150px 1fr 86px;align-items:center;gap:12px;margin-bottom:9px}
    #tuningPanel .tpRow label{font-size:13px;color:#cfe0ee;text-align:right}
    #tuningPanel .tpRow input[type=range]{width:100%;accent-color:#e8a04c;height:22px;cursor:pointer}
    #tuningPanel .tpRow .tpVal{font-size:12px;color:#e8a04c;font-variant-numeric:tabular-nums;text-align:left}
    #tuningPanel .tpFoot{display:flex;gap:10px;align-items:flex-start;flex-wrap:wrap;
      border-top:1px solid rgba(140,170,200,.25);padding-top:16px}
    #tuningPanel button{background:#1c324c;color:#e8eef6;border:1px solid rgba(150,180,215,.4);
      border-radius:8px;padding:9px 16px;font-size:13px;cursor:pointer}
    #tuningPanel button:hover{background:#27476b}
    #tuningPanel #tpQrWrap{background:#fff;border-radius:10px;padding:8px;line-height:0}
    #tuningPanel #tpQr{width:220px;height:220px;image-rendering:pixelated}
    #tuningPanel #tpJson{width:100%;min-height:64px;margin-top:10px;background:#0d1a2b;color:#9fd6a8;
      border:1px solid rgba(140,170,200,.25);border-radius:8px;padding:8px 10px;font-size:11px;
      font-family:Consolas,monospace;box-sizing:border-box;white-space:pre}
    #tuningPanel .tpNote{color:#8fa3ba;font-size:11px;margin-top:8px;max-width:520px;line-height:1.6}
  `;
  const st = document.createElement("style");
  st.textContent = CSS;
  document.head.appendChild(st);

  const root = document.createElement("div");
  root.id = "tuningPanel";
  root.innerHTML = `
    <h2>手感调参台</h2>
    <div class="tpHint">T 开关 · Esc 关闭 · 拖动即生效（覆盖值存本机，导出后由 agent 固化进代码）</div>
    <section><h3>航行与交互</h3><div id="tpSec1"></div></section>
    <section><h3>相机与打击感</h3><div id="tpSec2"></div></section>
    <section><h3>NPC 节奏</h3><div id="tpSec3"></div></section>
    <div class="tpFoot">
      <div id="tpQrWrap"><canvas id="tpQr" width="220" height="220"></canvas></div>
      <div style="flex:1;min-width:280px">
        <button id="tpExport">生成导出码</button>
        <button id="tpCopy">复制 JSON</button>
        <button id="tpReset">重置默认</button>
        <div id="tpJson"></div>
        <div class="tpNote">点「生成导出码」后把二维码截图（或复制 JSON）发给 agent，说一句「就用这些值」——
        agent 会把对应代码里的默认值改成这些值，手感即固化。调参台本身以后可随代码一起删掉。</div>
      </div>
    </div>`;
  document.body.appendChild(root);
  _tpRoot = root;

  const secs = [ ["tpSec1",0,4], ["tpSec2",5,14], ["tpSec3",15,18] ];
  for (const [id, from, to] of secs){
    const box = document.getElementById(id);
    for (let i=from;i<=to && i<TUNING_DEFS.length;i++){
      const d = TUNING_DEFS[i];
      const row = document.createElement("div");
      row.className = "tpRow";
      row.innerHTML = `<label>${d.label}</label>`;
      const inp = document.createElement("input");
      inp.type = "range"; inp.min = d.min; inp.max = d.max; inp.step = d.step;
      inp.dataset.key = d.key;
      const val = document.createElement("span");
      val.className = "tpVal";
      row.appendChild(inp); row.appendChild(val);
      box.appendChild(row);
      inp.addEventListener("input", ()=>{
        TUNING.vals[d.key] = parseFloat(inp.value);
        tuningSave();
        tuningRefreshRow(row, d);
        tuningExport(false);
      });
    }
  }

  document.getElementById("tpExport").addEventListener("click", ()=> tuningExport(true));
  document.getElementById("tpCopy").addEventListener("click", ()=>{
    const txt = tuningPayload();
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject())
      .then(()=>{ document.getElementById("tpCopy").textContent = "已复制 ✓"; setTimeout(()=>{ document.getElementById("tpCopy").textContent = "复制 JSON"; }, 1400); })
      .catch(()=>{ const ta=document.getElementById("tpJson"); ta.removeAttribute("readonly"); ta.select(); document.execCommand("copy"); ta.setAttribute("readonly",""); });
  });
  document.getElementById("tpReset").addEventListener("click", ()=>{
    TUNING.vals = {};
    tuningSave();
    tuningRefresh();
    tuningExport(false);
  });

  tuningExport(false);
}

function tuningRefreshRow(row, d){
  const inp = row.querySelector("input");
  const val = row.querySelector(".tpVal");
  const v = tune(d.key);
  inp.value = v;
  val.textContent = (Math.round(v*100)/100) + (d.unit ? " "+d.unit : "");
}

function tuningRefresh(){
  if (!_tpRoot) return;
  _tpRoot.querySelectorAll(".tpRow").forEach(row=>{
    const inp = row.querySelector("input");
    tuningRefreshRow(row, TUNING_DEFS.find(d=>d.key===inp.dataset.key));
  });
}

/* 导出载荷：全部当前生效值（默认值也在，agent 照抄即可） */
function tuningPayload(){
  const vals = {};
  for (const d of TUNING_DEFS) vals[d.key] = tune(d.key);
  return JSON.stringify({v:TUNING.v, vals});
}

function tuningExport(showNote){
  const payload = tuningPayload();
  const jsonEl = document.getElementById("tpJson");
  if (jsonEl) jsonEl.textContent = payload;
  try{
    const qr = qrcode(0, "M");
    qr.addData(payload);
    qr.make();
    const cv = document.getElementById("tpQr");
    const n = qr.getModuleCount();
    const px = Math.floor(cv.width / (n + 8));          /* 静区 4 模块 */
    const off = px * 4;
    const c2 = cv.getContext("2d");
    c2.fillStyle = "#fff"; c2.fillRect(0,0,cv.width,cv.height);
    c2.fillStyle = "#111";
    for (let r=0;r<n;r++) for (let c=0;c<n;c++)
      if (qr.isDark(r,c)) c2.fillRect(off+c*px, off+r*px, px, px);
  }catch(e){
    const cv = document.getElementById("tpQr");
    if (cv){ cv.getContext("2d").fillStyle="#eee"; cv.getContext("2d").fillRect(0,0,cv.width,cv.height); }
  }
  if (showNote){
    const btn = document.getElementById("tpExport");
    btn.textContent = "已生成 ✓";
    setTimeout(()=>{ btn.textContent = "生成导出码"; }, 1400);
  }
}

/* 面板开着时吞掉游戏按键（移动/E/功能键），只留 Esc 关闭。
   本监听在页面加载期注册（早于 index.html 内联按键监听），捕获阶段先执行，
   stopImmediatePropagation 可拦住游戏侧的按键处理。 */
document.addEventListener("keydown", e=>{
  if (!_tpOpen) return;
  if (e.key === "Escape"){ tuningClose(); e.preventDefault(); return; }
  const k = (e.key||"").toLowerCase();
  if (["w","a","s","d","e","f","m","p","g","b","q","t","arrowup","arrowdown","arrowleft","arrowright"].includes(k)){
    e.preventDefault(); e.stopImmediatePropagation();
  }
}, true);

window.tuningToggle = tuningToggle;
window.tune = tune;
