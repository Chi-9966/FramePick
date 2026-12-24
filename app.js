(() => {
'use strict';

/* ---------- 基础工具 ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp = (n, min, max) => Math.min(Math.max(n, min), max);
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const uid = (prefix) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const ESC_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ESC_MAP[ch]);
const fmtNum = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0';
  return String(Number(n.toFixed(2)));
};
const formatClock = (seconds) => {
  const totalCs = Math.max(0, Math.round((Number(seconds) || 0) * 100));
  const cs = totalCs % 100;
  const totalSec = Math.floor(totalCs / 100);
  const sec = totalSec % 60;
  const min = Math.floor(totalSec / 60);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
};
const maxTrimTime = (duration) => Math.max(0, Math.floor(Number(duration) * 100 + 1e-6) / 100);
const timeString = () => new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
const extensionOf = (name) => {
  const m = /\.([^.]+)$/.exec(String(name || ''));
  return m ? m[1].toUpperCase() : '';
};
const versionMeta = (v) => {
  let shape = '';
  if (v.height > v.width) shape = ' · 竖版';
  else if (v.height === v.width) shape = ' · 方形';
  return `${Number(v.duration).toFixed(2)} 秒 · ${v.width}×${v.height}${shape}`;
};
const parseRate = (raw) => {
  if (raw === '' || raw == null) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
};
const estimateText = (v) => {
  const rate = parseRate(v.params.rate);
  if (rate == null) return '填写每秒积分后自动估算';
  const est = Number((v.duration * rate).toFixed(2));
  return `${fmtNum(v.duration)} 秒 × ${fmtNum(rate)} 积分/秒 = ${fmtNum(est)} 积分`;
};

/* ---------- 常量与初始数据 ---------- */
const TEMPLATES = {
  general: {
    name: '通用视频',
    dims: [
      { id: 'visual_quality', name: '画面质感', weight: 40 },
      { id: 'motion_general', name: '动作流畅度', weight: 35 },
      { id: 'story', name: '创意叙事', weight: 25 },
    ],
  },
  ai: {
    name: 'AI 生成视频',
    dims: [
      { id: 'subject_consistency', name: '主体一致性', weight: 40 },
      { id: 'motion_naturalness', name: '运动自然度', weight: 35 },
      { id: 'prompt_alignment', name: '提示词匹配度', weight: 25 },
    ],
  },
};
const DEMO_DEFS = [
  { id: 'demo-wide', slot: 'A', thumb: 'assets/wide.jpg', size: 1189399, fileName: 'wide.mp4', name: '远景横移', mime: 'video/mp4', fallback: { duration: 8, width: 1152, height: 648 } },
  { id: 'demo-close', slot: 'B', thumb: 'assets/close.jpg', size: 1204644, fileName: 'close.mp4', name: '近景推进', mime: 'video/mp4', fallback: { duration: 8, width: 1152, height: 648 } },
];
const DEMO_SEEDS = [
  { id: 'seed-wide-open', sourceId: 'demo-wide', start: 0, end: 3, use: '开场', customUse: '', note: '远景横移：交代环境与开场节奏' },
  { id: 'seed-close-main', sourceId: 'demo-close', start: 3, end: 7, use: '自定义', customUse: '主体', note: '近景推进：聚焦主体细节' },
];
// 仅用于迁移旧版本未改过名的真实项目；用转义保留原值，避免旧名称进入界面文案。
const LEGACY_DEFAULT_PROJECT = '\u6c14\u6ce1\u6a59\u6c41 \u00b7 \u54c1\u724c\u77ed\u7247\u9009\u7247';
const DB_NAME = 'framepick.v2';
const DB_STORE = 'videos';
const PROJECT_NS = location.pathname;
const META_KEY = `framepick.v2.meta:${PROJECT_NS}`;
const blobKey = (id) => `${PROJECT_NS}::${id}`;

/* ---------- DOM 引用 ---------- */
const el = {
  warnBox: $('#warn'),
  project: $('#project'),
  saved: $('#saved'),
  homeView: $('#homeView'),
  studioView: $('#studioView'),
  homeBtn: $('#homeBtn'),
  homeDrop: $('#homeDrop'),
  homeImport: $('#homeImport'),
  tryDemo: $('#tryDemo'),
  exitDemo: $('#exitDemo'),
  demoFlag: $('#demoFlag'),
  continueProject: $('#continueProject'),
  resumeCard: $('#resumeCard'),
  resumeTitle: $('#resumeTitle'),
  resumeMeta: $('#resumeMeta'),
  homeDemoNote: $('#homeDemoNote'),
  homeHow: $('#homeHow'),
  featureCompare: $('#featureCompare'),
  featureLoop: $('#featureLoop'),
  featureRubric: $('#featureRubric'),
  featureShortlist: $('#featureShortlist'),
  help: $('#help'),
  exportBtn: $('#export'),
  warn: $('#warn'),
  warnText: $('#warnText'),
  warnClose: $('#warnClose'),
  total: $('#total'),
  description: $('#description'),
  importBtn: $('#import'),
  files: $('#files'),
  stage: $('#stage'),
  screens: $('#screens'),
  wrapA: $('#wrapA'),
  wrapB: $('#wrapB'),
  wrapSolo: $('#wrapSolo'),
  capA: $('#capA'),
  capB: $('#capB'),
  capSolo: $('#capSolo'),
  emptyB: $('#emptyB'),
  dropOverlay: $('#dropOverlay'),
  playBtn: $('#play'),
  prevBtn: $('#prev'),
  nextBtn: $('#next'),
  clock: $('#clock'),
  soundBtn: $('#sound'),
  speedSelect: $('#speed'),
  soloBtn: $('#solo'),
  fullBtn: $('#full'),
  rangeBand: $('#rangeBand'),
  progress: $('#progress'),
  seek: $('#seek'),
  tickStart: $('#tickStart'),
  trimNote: $('#trimNote'),
  tickEnd: $('#tickEnd'),
  markInBtn: $('#markIn'),
  markOutBtn: $('#markOut'),
  startInput: $('#start'),
  endInput: $('#end'),
  loopBtn: $('#loop'),
  loopLabel: $('#loopLabel'),
  clearBtn: $('#clear'),
  keepBtn: $('#keep'),
  library: $('#library'),
  libSummary: $('#libSummary'),
  importMore: $('#importMore'),
  sort: $('#sort'),
  list: $('#list'),
  panel: $('#panel'),
  cutCount: $('#cutCount'),
  tabReview: $('#tabReview'),
  tabCuts: $('#tabCuts'),
  tabRecipe: $('#tabRecipe'),
  how: $('#how'),
  modal: $('#modal'),
  modalTitle: $('#modalTitle'),
  closeModalBtn: $('#close'),
  content: $('#content'),
  toast: $('#toast'),
};
const videos = { A: $('#A'), B: $('#B'), solo: $('#soloVideo') };

/* ---------- 运行时状态 ---------- */
let state = null;
let realState = null;
let demoMode = false;
let view = 'home';
let demoBusy = false;
let realSaveState = 'idle';
let realSaveText = '尚未保存';
let time = 0;
let playing = false;
let soloMode = false;
let loopOn = false;
let soundOn = false;
let speed = 1;
let currentTab = 'review';
let undoStack = [];
let activeModal = null;
let clipEditingId = null;
let preview = null;
let importBusy = false;
let rafId = 0;
let lastTs = 0;
let playToken = 0;
let saveTimer = 0;
let toastTimer = 0;
let dragDepth = 0;
let dbPromise = null;
let pendingBlobIds = new Set();
let blobStoreMessage = '';
let storageError = '';
let importErrors = [];

/* ---------- 数据模型 ---------- */
const cloneDims = (dims) => dims.map((d) => ({ ...d }));
const presetDims = (key) => cloneDims(TEMPLATES[key].dims);
const blankParams = () => ({ model: '', prompt: '', camera: '', credits: '', time: '', rate: '' });
const maxForVersion = (v) => Math.max(0.01, maxTrimTime(v.duration));

function normalizeTrim(trim, duration) {
  const maxT = Math.max(0.01, maxTrimTime(duration));
  let a = Number(trim?.in);
  let b = Number(trim?.out);
  if (!Number.isFinite(a)) a = 0;
  if (!Number.isFinite(b)) b = maxT;
  a = clamp(r2(a), 0, maxT);
  b = clamp(r2(b), 0, maxT);
  if (b - a < 0.01) { a = 0; b = maxT; }
  return { in: a, out: b };
}

function makeVersion(fields) {
  const duration = Number(fields.duration) || 0;
  return {
    id: fields.id || uid('v'),
    isDemo: !!fields.isDemo,
    name: String(fields.name || fields.fileName || '未命名视频'),
    fileName: String(fields.fileName || '视频'),
    duration,
    width: Number(fields.width) || 0,
    height: Number(fields.height) || 0,
    size: Number(fields.size) || 0,
    type: fields.type || 'video/mp4',
    thumb: typeof fields.thumb === 'string' ? fields.thumb : '',
    preferred: !!fields.preferred,
    notes: typeof fields.notes === 'string' ? fields.notes : '',
    ratings: fields.ratings && typeof fields.ratings === 'object' ? { ...fields.ratings } : {},
    params: { ...blankParams(), ...(fields.params && typeof fields.params === 'object' ? fields.params : {}) },
    trim: normalizeTrim(fields.trim, duration),
    url: fields.url || '',
    blob: fields.blob || null,
  };
}

function makeDefaultState(versions = null) {
  const list = versions || [];
  const isDemo = list.length > 0 && list.every((v) => v.isDemo);
  return {
    schema: 2,
    project: isDemo ? '示例 · 视频对比与选片' : '未命名项目',
    demoActive: isDemo,
    versions: list,
    slotA: list[0]?.id || null,
    slotB: list[1]?.id || null,
    activeId: list[1]?.id || list[0]?.id || null,
    rubric: { template: 'general', dims: presetDims('general') },
    cuts: isDemo ? DEMO_SEEDS.map((c) => ({ ...c })) : [],
    sort: 'original',
  };
}

const getVersion = (id) => state.versions.find((v) => v.id === id) || null;
const activeVersion = () => getVersion(state.activeId);
const cutCountFor = (id) => state.cuts.filter((c) => c.sourceId === id).length;
const currentUseLabel = (cut) => (cut.use === '自定义' ? (cut.customUse || '自定义') : cut.use);

function scoreStats(v) {
  let weightedSum = 0;
  let ratedWeight = 0;
  let ratedCount = 0;
  let totalWeight = 0;
  for (const dim of state.rubric.dims) {
    const w = Number(dim.weight) || 0;
    totalWeight += w;
    const raw = v.ratings[dim.id];
    const score = Number(raw);
    if (raw != null && Number.isFinite(score) && score >= 1 && score <= 5) {
      ratedCount += 1;
      ratedWeight += w;
      weightedSum += w * score;
    }
  }
  const total = state.rubric.dims.length;
  return {
    average: ratedWeight > 0 ? weightedSum / ratedWeight : null,
    ratedCount,
    total,
    totalWeight,
    ratedWeight,
    completion: total > 0 ? ratedCount / total : 0,
    coverage: totalWeight > 0 ? ratedWeight / totalWeight : 0,
  };
}

function completionCopy(s) {
  if (!s.total) return '还没有评分维度';
  if (!s.ratedCount) return '未评不计 0 分，仅按已评项计算';
  if (s.ratedWeight <= 0) return '已评项权重为 0，无法计算均分';
  return `已计权重 ${fmtNum(s.ratedWeight)} / ${fmtNum(s.totalWeight)} · 仅按已评项`;
}

function timelineDuration() {
  if (!state.versions.length) return 0;
  if (soloMode) return activeVersion()?.duration || 0;
  return Math.max(
    getVersion(state.slotA)?.duration || 0,
    getVersion(state.slotB)?.duration || 0,
    activeVersion()?.duration || 0,
  );
}

function normalizeSlotsFor(s) {
  const ids = new Set(s.versions.map((v) => v.id));
  if (!ids.has(s.slotA)) s.slotA = null;
  if (!ids.has(s.slotB)) s.slotB = null;
  if (s.slotA && s.slotA === s.slotB) s.slotB = null;
  if (!s.slotA) {
    s.slotA = s.slotB || s.versions[0]?.id || null;
    if (s.slotB === s.slotA) s.slotB = null;
  }
  if (!s.slotB) {
    const other = s.versions.find((v) => v.id !== s.slotA);
    s.slotB = other ? other.id : null;
  }
  if (!ids.has(s.activeId)) s.activeId = s.slotA;
  if (!s.activeId) s.activeId = s.slotA;
}

function ensureActiveInvariant() {
  if (!state.activeId || !getVersion(state.activeId)) state.activeId = state.slotA;
  if (!state.activeId || !getVersion(state.activeId)) {
    state.activeId = null;
    soloMode = false;
    return;
  }
  if (!soloMode && state.activeId !== state.slotA && state.activeId !== state.slotB) {
    state.activeId = state.slotA || state.slotB;
  }
}

function clampTime(jumpIfLoop = false) {
  const dur = timelineDuration();
  if (!dur) { time = 0; return; }
  time = clamp(time, 0, dur);
  if (jumpIfLoop && loopOn) {
    const v = activeVersion();
    if (v && (time < v.trim.in - 0.001 || time >= v.trim.out - 0.001)) time = v.trim.in;
  }
  time = Math.round(time * 1000) / 1000;
}

function isDemoOnlyRecord(raw) {
  if (!raw || typeof raw !== 'object') return false;
  const list = Array.isArray(raw.versions) ? raw.versions : [];
  const allDemo = list.length > 0 && list.every((v) => v && v.isDemo === true);
  const demoFlagOnly = !!raw.demoActive && list.every((v) => !v || v.isDemo !== false);
  return allDemo || demoFlagOnly;
}

function normalizeRestored(raw) {
  if (!raw || typeof raw !== 'object' || raw.schema !== 2 || !Array.isArray(raw.versions)) return null;
  if (isDemoOnlyRecord(raw)) return null;
  let project = typeof raw.project === 'string' ? raw.project.trim().slice(0, 44) : '';
  if (!project || project === LEGACY_DEFAULT_PROJECT) project = '未命名项目';
  const s = {
    schema: 2,
    project,
    demoActive: false,
    versions: [],
    slotA: raw.slotA || null,
    slotB: raw.slotB || null,
    activeId: raw.activeId || null,
    rubric: { template: 'general', dims: presetDims('general') },
    cuts: [],
    sort: ['original', 'best', 'picks'].includes(raw.sort) ? raw.sort : 'original',
  };
  let dims = [];
  if (raw.rubric && Array.isArray(raw.rubric.dims)) {
    const seen = new Set();
    for (const d of raw.rubric.dims) {
      if (!d || typeof d.id !== 'string' || !d.id || seen.has(d.id)) continue;
      seen.add(d.id);
      dims.push({ id: d.id, name: String(d.name ?? '').slice(0, 18), weight: clamp(Math.round(Number(d.weight) || 0), 0, 100) });
    }
  }
  const allowedTemplates = ['general', 'ai', 'custom'];
  let template = raw.rubric && typeof raw.rubric.template === 'string' ? raw.rubric.template : '';
  if (!dims.length) {
    const fallback = TEMPLATES[template] ? template : 'general';
    dims = presetDims(fallback);
    template = fallback;
  } else if (!allowedTemplates.includes(template)) {
    template = 'custom';
  } else if (TEMPLATES[template]) {
    const preset = TEMPLATES[template].dims;
    const same = preset.length === dims.length && preset.every((d, i) => d.id === dims[i].id && d.name === dims[i].name && Number(d.weight) === Number(dims[i].weight));
    if (!same) template = 'custom';
  }
  s.rubric = { template, dims };
  const seenVersions = new Set();
  for (const rv of raw.versions) {
    if (!rv || typeof rv.id !== 'string' || seenVersions.has(rv.id) || rv.isDemo) continue;
    const duration = Number(rv.duration);
    if (!Number.isFinite(duration) || duration <= 0) continue;
    seenVersions.add(rv.id);
    const v = makeVersion({ ...rv, duration });
    const ratings = {};
    for (const dim of dims) {
      const n = Number(rv.ratings?.[dim.id]);
      if (Number.isInteger(n) && n >= 1 && n <= 5) ratings[dim.id] = n;
    }
    v.ratings = ratings;
    v.notes = String(rv.notes ?? '').slice(0, 1000);
    v.thumb = typeof rv.thumb === 'string' && rv.thumb.startsWith('data:image/') ? rv.thumb : '';
    for (const key of Object.keys(blankParams())) v.params[key] = String(v.params[key] ?? '');
    s.versions.push(v);
  }
  if (Array.isArray(raw.cuts)) {
    for (const rc of raw.cuts) {
      if (!rc || typeof rc.sourceId !== 'string') continue;
      const source = s.versions.find((v) => v.id === rc.sourceId);
      const start = Number(rc.start);
      const end = Number(rc.end);
      if (!source || !Number.isFinite(start) || !Number.isFinite(end)) continue;
      if (start < 0 || end <= start || end > source.duration + 0.011) continue;
      s.cuts.push({
        id: typeof rc.id === 'string' && rc.id ? rc.id : uid('cut'),
        sourceId: rc.sourceId,
        start: r2(start),
        end: r2(end),
        use: ['开场', '转场', '收尾', '自定义'].includes(rc.use) ? rc.use : '自定义',
        customUse: String(rc.customUse ?? '').slice(0, 18),
        note: String(rc.note ?? '').slice(0, 300),
      });
    }
  }
  normalizeSlotsFor(s);
  s.demoActive = false;
  return s;
}

/* ---------- 本机持久化：localStorage 元数据 + IndexedDB Blob ---------- */
function snapshotState() {
  return {
    schema: 2,
    project: state.project,
    demoActive: state.demoActive,
    versions: state.versions.map((v) => ({
      id: v.id, isDemo: v.isDemo, name: v.name, fileName: v.fileName,
      duration: v.duration, width: v.width, height: v.height, size: v.size, type: v.type,
      thumb: v.thumb, preferred: v.preferred, notes: v.notes,
      ratings: { ...v.ratings }, params: { ...v.params }, trim: { ...v.trim },
    })),
    slotA: state.slotA, slotB: state.slotB, activeId: state.activeId,
    rubric: { template: state.rubric.template, dims: cloneDims(state.rubric.dims) },
    cuts: state.cuts.map((c) => ({ ...c })),
    sort: state.sort,
  };
}

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('此浏览器不支持 IndexedDB')); return; }
    let req;
    try { req = indexedDB.open(DB_NAME, 1); } catch (err) { reject(err); return; }
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('无法打开本机数据库'));
    req.onblocked = () => reject(new Error('本机数据库被占用'));
  });
  return dbPromise;
}

async function idbPut(key, blob) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction(DB_STORE, 'readwrite'); } catch (err) { reject(err); return; }
    tx.objectStore(DB_STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('写入本机存储失败'));
    tx.onabort = () => reject(tx.error || new Error('写入本机存储被中止'));
  });
}

async function idbGet(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction(DB_STORE, 'readonly'); } catch (err) { reject(err); return; }
    const req = tx.objectStore(DB_STORE).get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error('读取本机存储失败'));
  });
}

async function idbDeleteKeys(keys) {
  if (!keys.length) return;
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = db.transaction(DB_STORE, 'readwrite'); } catch (err) { reject(err); return; }
    const store = tx.objectStore(DB_STORE);
    for (const key of keys) store.delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('清理本机存储失败'));
    tx.onabort = () => reject(tx.error || new Error('清理本机存储被中止'));
  });
}

function refreshWarn() {
  const parts = [];
  if (storageError && !demoMode) parts.push(`本机保存失败：${storageError}。当前更改可能无法在刷新后保留。`);
  if (importErrors.length) parts.push(...importErrors);
  el.warn.hidden = parts.length === 0;
  el.warnText.textContent = parts.join(' ');
}

function setSaveStatus(mode, text, title = '') {
  el.saved.dataset.state = mode;
  el.saved.textContent = text;
  el.saved.title = title || text;
}

function schedulePersist(delay = 180) {
  if (demoMode) return;
  if (saveTimer) clearTimeout(saveTimer);
  setSaveStatus('saving', '正在保存…');
  saveTimer = setTimeout(() => { saveTimer = 0; persistNow(); }, delay);
}

function persistNow() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = 0; }
  if (demoMode) return true;
  try {
    localStorage.setItem(META_KEY, JSON.stringify(snapshotState()));
  } catch (err) {
    storageError = `浏览器本地存储不可用或空间不足（${err.message || '写入失败'}）`;
    realSaveState = 'error';
    realSaveText = '保存失败：本机存储不可用';
    refreshWarn();
    setSaveStatus(realSaveState, realSaveText);
    return false;
  }
  if (pendingBlobIds.size > 0) {
    storageError = blobStoreMessage || '视频未能写入 IndexedDB';
    realSaveState = 'error';
    realSaveText = '保存失败：视频未能写入本机';
    refreshWarn();
    setSaveStatus(realSaveState, realSaveText);
    return false;
  }
  storageError = '';
  refreshWarn();
  const stamp = timeString();
  realSaveState = 'saved';
  realSaveText = `已保存到本机 · ${stamp}`;
  setSaveStatus(realSaveState, realSaveText, `项目元数据已保存在此浏览器，导入的视频保存在 IndexedDB。最近保存 ${stamp}`);
  return true;
}

function showToast(message, type = 'info') {
  if (toastTimer) clearTimeout(toastTimer);
  el.toast.textContent = message;
  el.toast.dataset.type = type;
  el.toast.hidden = false;
  toastTimer = setTimeout(() => { el.toast.hidden = true; }, type === 'error' ? 3600 : 2400);
}

/* ---------- 素材读取与缩略图 ---------- */
function probeVideo(blob) {
  return new Promise((resolve) => {
    let done = false;
    let url = '';
    let timer = 0;
    let thumbTimer = 0;
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;

    const finish = (result) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearTimeout(thumbTimer);
      try { video.pause(); } catch (err) { /* noop */ }
      video.removeAttribute('src');
      try { video.load(); } catch (err) { /* noop */ }
      if (url) URL.revokeObjectURL(url);
      resolve(result);
    };
    const fail = (reason) => finish({ ok: false, reason });
    const drawThumb = () => {
      if (done) return;
      let thumb = '';
      try {
        const cw = 256;
        const ch = 180;
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#17151e';
        ctx.fillRect(0, 0, cw, ch);
        const w = video.videoWidth;
        const h = video.videoHeight;
        const scale = Math.min(cw / w, ch / h);
        const dw = w * scale;
        const dh = h * scale;
        ctx.drawImage(video, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
        thumb = canvas.toDataURL('image/jpeg', 0.72);
      } catch (err) { thumb = ''; }
      finish({ ok: true, duration: video.duration, width: video.videoWidth, height: video.videoHeight, thumb });
    };

    timer = setTimeout(() => fail('读取超时'), 7000);
    video.addEventListener('error', () => fail('文件无法解码，可能已损坏或格式不受支持'), { once: true });
    video.addEventListener('loadedmetadata', () => {
      if (done) return;
      const duration = Number(video.duration);
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (!(w > 0 && h > 0)) { fail('没有可显示的视频画面'); return; }
      if (!Number.isFinite(duration) || duration <= 0) { fail('视频时长无效'); return; }
      if (video.readyState >= 2) { drawThumb(); return; }
      let started = false;
      const begin = () => {
        if (done || started) return;
        started = true;
        const seekTime = Math.min(0.25, Math.max(0.05, duration * 0.12), Math.max(0, duration - 0.05));
        video.addEventListener('seeked', drawThumb, { once: true });
        try { video.currentTime = seekTime; } catch (err) { drawThumb(); }
        thumbTimer = setTimeout(drawThumb, 1800);
      };
      video.addEventListener('loadeddata', begin, { once: true });
      thumbTimer = setTimeout(begin, 1200);
    }, { once: true });
    try {
      url = URL.createObjectURL(blob);
      video.src = url;
      video.load();
    } catch (err) {
      fail('无法读取该文件');
    }
  });
}

// 示例用到时才加载：先取回为 Blob，避免静态服务器缺少分段请求时无法拖动。
const sampleCache = new Map();
async function sampleURL(def) {
  const path = 'assets/' + def.fileName;
  if (location.protocol === 'file:') return path;
  if (!sampleCache.has(path)) {
    sampleCache.set(path, fetch(path).then(async (r) => {
      if (!r.ok) return path;
      return URL.createObjectURL(await r.blob());
    }).catch(() => path));
  }
  return sampleCache.get(path);
}

async function hydrateFreshDemos() {
  const versions = await Promise.all(DEMO_DEFS.map(async def => {
    return makeVersion({
      id: def.id, isDemo: true, name: def.name, fileName: def.fileName,
      ...def.fallback, size: def.size, type: def.mime, thumb: def.thumb,
      url: await sampleURL(def),
    });
  }));
  const wide = versions.find((v) => v.id === 'demo-wide');
  const close = versions.find((v) => v.id === 'demo-close');
  if (wide) wide.trim = { in: 0, out: Math.min(3, maxForVersion(wide)) };
  if (close) close.trim = { in: Math.min(3, maxForVersion(close)), out: Math.min(7, maxForVersion(close)) };
  return makeDefaultState(versions);
}

/* ---------- 界面渲染 ---------- */
function renderHeader() {
  if (document.activeElement !== el.project) el.project.value = state.project;
  const n = state.versions.length;
  el.total.textContent = n ? `${n} 个版本` : '暂无版本';
  el.description.textContent = demoMode
    ? '两版共用时间轴。选中一条视频，标记起止点，即可把片段加入选片单。'
    : (n ? '同步对照版本，在时间轴上圈定镜头留用；按自定义标准加权评分，选片单可排序、预览并导出。' : '导入本地视频，开始同步对比与选片。');
  el.cutCount.textContent = String(state.cuts.length);
  if (n === 0) el.libSummary.textContent = '等待导入本地视频';
  else if (demoMode) el.libSummary.textContent = `${n} 个示例 · 仅用于体验功能，不写入项目`;
  else el.libSummary.textContent = `${n} 个本机版本 · 素材不上传`;
  if (el.sort.value !== state.sort) el.sort.value = state.sort;
  if (demoMode) {
    setSaveStatus('demo', '示例模式 · 不写入项目', '示例与真实项目分开，刷新或退出示例后会回到你已保存的项目');
  } else if (el.saved.dataset.state === 'demo' || !el.saved.dataset.state) {
    setSaveStatus(realSaveState, realSaveText);
  }
}

function hasRealWork(s) {
  if (!s) return false;
  if (s.versions.length || s.cuts.length) return true;
  if (s.project.trim() && s.project.trim() !== '未命名项目') return true;
  if (s.rubric.template !== 'general' || s.sort !== 'original') return true;
  const preset = TEMPLATES.general.dims;
  return s.rubric.dims.length !== preset.length || !preset.every((d, i) => d.id === s.rubric.dims[i].id && d.name === s.rubric.dims[i].name && Number(d.weight) === Number(s.rubric.dims[i].weight));
}

function renderHome() {
  const work = hasRealWork(realState);
  el.resumeCard.hidden = !work;
  if (work) {
    const s = realState;
    el.resumeTitle.textContent = s.project || '未命名项目';
    const parts = [`${s.versions.length} 个版本`];
    if (s.cuts.length) parts.push(`${s.cuts.length} 段已留用`);
    parts.push(s.versions.length ? '继续评分或导出' : '项目设置已保存');
    el.resumeMeta.textContent = parts.join(' · ');
    el.homeDemoNote.textContent = '已有项目时，试用示例不会改变当前项目。';
  } else {
    el.homeDemoNote.textContent = '没有素材？用两段示例视频试一遍，不影响自己的项目。';
  }
}

function renderView() {
  const home = view === 'home';
  document.body.dataset.view = view;
  document.body.classList.toggle('is-demo', demoMode);
  el.homeView.hidden = !home;
  el.studioView.hidden = home;
  el.demoFlag.hidden = !(demoMode && !home);
  el.exitDemo.hidden = !(demoMode && !home);
  if (home) renderHome();
}

function flashTarget(node) {
  if (!node) return;
  node.classList.remove('focus-flash');
  void node.offsetWidth;
  node.classList.add('focus-flash');
  setTimeout(() => node.classList.remove('focus-flash'), 1400);
}

function capHTML(slot, v, isCurrent) {
  const badge = slot === 'S' ? '片' : slot;
  const badgeClass = slot === 'B' ? 'slot-B' : slot === 'A' ? 'slot-A' : 'slot-S';
  return `<span class="slot-badge ${badgeClass}">${badge}</span><span class="cap-name">${esc(v.name)}</span><span class="cap-meta">${Number(v.duration).toFixed(2)} 秒 · ${v.width}×${v.height}</span>${isCurrent ? '<span class="cap-current">评审中</span>' : ''}`;
}

function renderStageChrome() {
  const a = getVersion(state.slotA);
  const b = getVersion(state.slotB);
  const active = activeVersion();
  el.screens.classList.toggle('is-solo', soloMode);
  el.screens.classList.toggle('wide-pair', Boolean(!soloMode && a && b && a.width > a.height && b.width > b.height));
  el.screens.classList.toggle('single-screen', !soloMode && (!a || !b));
  el.wrapA.hidden = soloMode || !a;
  el.wrapB.hidden = soloMode || !a || !b;
  el.wrapSolo.hidden = !soloMode || !active;
  el.wrapA.classList.toggle('has-video', !!a && !soloMode);
  el.wrapA.classList.toggle('is-current', !soloMode && !!a && active?.id === a.id);
  el.wrapB.classList.toggle('has-video', !!b && !soloMode);
  el.wrapB.classList.toggle('is-current', !soloMode && !!b && active?.id === b.id);
  el.wrapSolo.classList.toggle('has-video', !!active && soloMode);
  el.wrapSolo.classList.toggle('is-current', !!active && soloMode);
  el.capA.innerHTML = a && !soloMode ? capHTML('A', a, active?.id === a.id) : '';
  el.capB.innerHTML = b && !soloMode ? capHTML('B', b, active?.id === b.id) : '';
  el.capSolo.innerHTML = active && soloMode ? capHTML('S', active, false) : '';
}

function sortedVersions() {
  const arr = [...state.versions];
  if (state.sort === 'best') {
    arr.sort((a, b) => {
      const sa = scoreStats(a).average;
      const sb = scoreStats(b).average;
      if (sa == null && sb == null) return 0;
      if (sa == null) return 1;
      if (sb == null) return -1;
      return sb - sa;
    });
  } else if (state.sort === 'picks') {
    const picked = (v) => (v.preferred || cutCountFor(v.id) > 0 ? 1 : 0);
    arr.sort((a, b) => picked(b) - picked(a));
  }
  return arr;
}

function renderLibrary() {
  if (!state.versions.length) {
    el.list.innerHTML = '<div class="empty-library"><strong>版本库还是空的</strong><span>导入本地视频开始选片，支持一次选择多个文件，也可以直接拖入页面。</span><button type="button" class="tint small-btn" id="emptyImport" data-act="empty-import">＋ 导入视频</button></div>';
    return;
  }
  el.list.innerHTML = sortedVersions().map((v) => {
    const stats = scoreStats(v);
    const scoreText = stats.average != null ? `均分 ${stats.average.toFixed(2)}` : (stats.ratedCount > 0 && stats.ratedWeight <= 0 ? '权重为 0' : '未评');
    const usedCount = cutCountFor(v.id);
    const isCurrent = v.id === state.activeId;
    const isA = v.id === state.slotA;
    const isB = v.id === state.slotB;
    const onlyVersion = state.versions.length < 2;
    return `<article class="version-card ${isCurrent ? 'is-current' : ''}" data-version-id="${esc(v.id)}">
      <button type="button" class="version-main" data-act="activate" aria-pressed="${isCurrent}" aria-label="${isCurrent ? '当前评审对象：' : '切换评审对象：'}${esc(v.name)}，源文件 ${esc(v.fileName)}">
        <span class="thumb">${v.thumb ? `<img src="${esc(v.thumb)}" alt="">` : `<span class="thumb-fallback">${esc((v.name || '视').slice(0, 1))}</span>`}</span>
        <span class="version-info">
          <span class="version-name">${esc(v.name)}${v.isDemo ? '<em class="tag-demo">示例</em>' : ''}</span>
          <span class="version-file" title="${esc(v.fileName)}">${esc(v.fileName)}</span>
          <span class="version-meta">${esc(versionMeta(v))}</span>
          <span class="version-badges">
            <b class="badge score ${stats.average != null ? 'has-score' : ''}">${esc(scoreText)}</b>
            ${v.preferred ? '<b class="badge pref">★ 首选</b>' : ''}
            ${usedCount > 0 ? `<b class="badge used">✓ 已留用 ${usedCount} 段</b>` : ''}
            ${isA ? '<b class="badge slot-a">A 对比位</b>' : ''}
            ${isB ? '<b class="badge slot-b">B 对比位</b>' : ''}
          </span>
        </span>
      </button>
      <div class="version-actions">
        <button type="button" class="mini ${isA ? 'is-on' : ''}" data-act="set-a" aria-pressed="${isA}" title="在 A 对比位显示">${isA ? 'A 对比位' : '设为 A'}</button>
        <button type="button" class="mini ${isB ? 'is-on' : ''}" data-act="set-b" aria-pressed="${isB}" title="在 B 对比位显示" ${onlyVersion && !isB ? 'disabled' : ''}>${isB ? 'B 对比位' : '设为 B'}</button>
        <button type="button" class="mini soft ${soloMode && isCurrent ? 'is-on' : ''}" data-act="solo" aria-pressed="${soloMode && isCurrent}" title="只显示这一版">单片查看</button>
        <span class="grow"></span>
        <button type="button" class="mini danger" data-act="remove" title="从版本库移除这一版">移除</button>
      </div>
    </article>`;
  }).join('');
}

function criterionHTML(dim, v) {
  const id = esc(dim.id);
  const name = esc(dim.name || '未命名维度');
  const current = Number(v.ratings[dim.id]);
  const rated = Number.isInteger(current) && current >= 1 && current <= 5;
  const buttons = [1, 2, 3, 4, 5].map((n) => `<button type="button" id="score-${id}-${n}" class="score-btn ${current === n ? 'is-on' : ''}" data-act="rate" data-dim-id="${id}" data-score="${n}" aria-pressed="${current === n}" aria-label="${name} ${n} 分">${n}</button>`).join('');
  return `<div class="criterion" data-dim-id="${id}">
    <div class="crit-top">
      <input class="dim-name" id="dim-name-${id}" data-dim-field="name" type="text" maxlength="18" value="${esc(dim.name)}" placeholder="维度名称" aria-label="维度名称">
      <label class="weight-box"><span>权重</span><input id="dim-weight-${id}" data-dim-field="weight" type="number" min="0" max="100" step="1" value="${esc(String(dim.weight))}" aria-label="${name}权重百分比"><span>%</span></label>
      <button type="button" class="dim-delete" id="delete-dim-${id}" data-act="delete-dim" aria-label="删除维度 ${name}" title="删除维度">×</button>
    </div>
    <div class="rating-line">
      <div class="rating-buttons" role="group" aria-label="${name}评分（1 至 5 分）">${buttons}</div>
      ${rated ? `<span class="rating-value">${current} 分</span><button type="button" class="clear-rating" id="clear-${id}" data-act="clear-rating" data-dim-id="${id}" aria-label="撤销${name}的 ${current} 分">撤销</button>` : '<span class="rating-value is-empty">未评</span>'}
    </div>
  </div>`;
}

function renderReviewPanel() {
  const v = activeVersion();
  if (!v) {
    el.panel.innerHTML = '<div class="panel-empty">导入视频后，可在这里按评分标准逐项打分、调整权重，并写下评审备注。</div>';
    return;
  }
  const stats = scoreStats(v);
  const template = state.rubric.template;
  const options = [
    ['general', '通用视频（默认）'],
    ['ai', 'AI 生成视频'],
    ['custom', '自定义标准'],
  ].map(([value, label]) => `<option value="${value}" ${template === value ? 'selected' : ''}>${label}</option>`).join('');
  el.panel.innerHTML = `<div class="review" data-review-version="${esc(v.id)}">
    <div class="score-hero">
      <div class="score-main">
        <span class="score-label" title="${esc(v.name)} · 加权均分">${esc(v.name)} · 加权均分</span>
        <div class="score-big ${stats.average == null ? 'is-empty' : ''}" id="scoreAverage">${stats.average != null ? stats.average.toFixed(2) : '未评'}</div>
      </div>
      <div class="score-side">
        <div class="completion-head"><span>完成度</span><strong id="scoreCompletion">${stats.ratedCount}/${stats.total} 项已评</strong></div>
        <div class="meter"><i style="width:${Math.round(stats.completion * 100)}%"></i></div>
        <div class="completion-sub" id="scoreCoverage">${esc(completionCopy(stats))}</div>
      </div>
    </div>
    <p class="inline-warning" id="scoreWarning" ${stats.ratedCount > 0 && stats.ratedWeight <= 0 ? '' : 'hidden'}>已评项权重合计为 0，请至少给一个已评维度设置权重。</p>
    <div class="section-head"><h3>评分标准</h3><span id="weightTotal">权重合计 ${fmtNum(stats.totalWeight)}%</span></div>
    <div class="template-row">
      <label for="templateSelect">模板</label>
      <select id="templateSelect" aria-label="评分标准模板">${options}</select>
    </div>
    <p class="template-hint" id="templateHint">${template === 'custom' ? '自定义标准：修改会立即生效，维度名称、权重与增删操作都会保存。' : '选择模板即应用；直接修改名称或权重会自动转为自定义标准。'}</p>
    <div class="rubric" id="rubric">${state.rubric.dims.map((d) => criterionHTML(d, v)).join('')}</div>
    <div class="rubric-actions">
      <button type="button" id="addDimension" class="add-dim">＋ 新增评分维度</button>
      <button type="button" id="undoRating" class="quiet" ${undoStack.length ? '' : 'disabled'}>撤销上次评分</button>
    </div>
    <div class="pref-row">
      <button type="button" id="preferredToggle" class="pref-btn ${v.preferred ? 'is-on' : ''}" aria-pressed="${v.preferred}">★ ${v.preferred ? '已标为首选' : '标为首选'}</button>
      <span class="pref-hint">${v.preferred ? '版本库会显示首选标识' : '标记出更倾向的那一版'}</span>
    </div>
    <div class="notes-block">
      <label for="notes">评审备注</label>
      <textarea id="notes" maxlength="1000" rows="3" placeholder="记录判断依据，切换版本不会丢失…">${esc(v.notes)}</textarea>
    </div>
  </div>`;
}

function updateReviewMetrics() {
  const v = activeVersion();
  const root = $('.review', el.panel);
  if (!v || !root || root.dataset.reviewVersion !== v.id) return;
  const s = scoreStats(v);
  const avg = $('#scoreAverage', root);
  if (avg) {
    avg.textContent = s.average != null ? s.average.toFixed(2) : '未评';
    avg.classList.toggle('is-empty', s.average == null);
  }
  const completion = $('#scoreCompletion', root);
  if (completion) completion.textContent = `${s.ratedCount}/${s.total} 项已评`;
  const meter = $('.meter i', root);
  if (meter) meter.style.width = `${Math.round(s.completion * 100)}%`;
  const coverage = $('#scoreCoverage', root);
  if (coverage) coverage.textContent = completionCopy(s);
  const total = $('#weightTotal', root);
  if (total) total.textContent = `权重合计 ${fmtNum(s.totalWeight)}%`;
  const warning = $('#scoreWarning', root);
  if (warning) warning.hidden = !(s.ratedCount > 0 && s.ratedWeight <= 0);
}

function cutItemHTML(cut, index) {
  const source = getVersion(cut.sourceId);
  const useLabel = currentUseLabel(cut);
  const note = cut.note || '';
  const cid = esc(cut.id);
  return `<article class="cut-item" data-cut-id="${cid}">
    <div class="cut-head">
      <span class="cut-order">${String(index + 1).padStart(2, '0')}</span>
      <span class="cut-title" title="${esc(source?.name || '源片缺失')}">${esc(source?.name || '源片缺失')}</span>
      <span class="cut-use" title="${esc(useLabel)}">${esc(useLabel)}</span>
    </div>
    <div class="cut-time"><strong>${cut.start.toFixed(2)}–${cut.end.toFixed(2)} 秒</strong><span>时长 ${(cut.end - cut.start).toFixed(2)} 秒</span></div>
    <div class="cut-time"><span class="cut-source">${esc(source?.fileName || '')}</span></div>
    <div class="cut-note ${note ? '' : 'is-empty'}">${note ? esc(note) : '未填写备注'}</div>
    <div class="cut-actions">
      <button type="button" class="cut-btn locate" data-cut-act="locate" data-cut-id="${cid}">定位</button>
      <button type="button" class="cut-btn" data-cut-act="edit" data-cut-id="${cid}">编辑</button>
      <button type="button" class="cut-btn" data-cut-act="up" data-cut-id="${cid}" aria-label="上移第 ${index + 1} 段" ${index === 0 ? 'disabled' : ''}>上移</button>
      <button type="button" class="cut-btn" data-cut-act="down" data-cut-id="${cid}" aria-label="下移第 ${index + 1} 段" ${index === state.cuts.length - 1 ? 'disabled' : ''}>下移</button>
      <span class="grow"></span>
      <button type="button" class="cut-btn danger" data-cut-act="delete" data-cut-id="${cid}" aria-label="删除第 ${index + 1} 段">删除</button>
    </div>
  </article>`;
}

function renderCutsPanel() {
  const count = state.cuts.length;
  const total = state.cuts.reduce((sum, c) => sum + (c.end - c.start), 0);
  el.panel.innerHTML = `<div class="cuts-panel">
    <div class="cuts-top">
      <div class="cuts-total"><span>选片单总时长</span><strong id="cutTotal">${total.toFixed(2)}<em>秒</em></strong></div>
      <button type="button" id="previewCuts" class="tint" ${count ? '' : 'disabled'}><svg><use href="#ico-play"/></svg>预览选片单</button>
    </div>
    <p class="cuts-help">按列表顺序连续播放；可调整顺序、定位回看，或编辑用途和理由。</p>
    ${count ? `<div class="cuts-list" id="cutsList">${state.cuts.map((c, i) => cutItemHTML(c, i)).join('')}</div>` : '<div class="cuts-empty">还没有留用片段。<br>在时间轴上设好入出点，点击“留用片段”写下用途与理由。</div>'}
    <p class="cuts-tip">${count ? `共 ${count} 段 · 合计 ${total.toFixed(2)} 秒 · 顺序即预览与导出顺序` : '选片单只记录素材引用与入出点，不修改源视频。'}</p>
  </div>`;
}

function renderRecipePanel() {
  const v = activeVersion();
  if (!v) {
    el.panel.innerHTML = '<div class="panel-empty">导入并选择视频后，可在这里手动记录模型、提示词、运镜、积分和耗时。</div>';
    return;
  }
  const p = v.params;
  el.panel.innerHTML = `<div class="recipe" data-recipe-version="${esc(v.id)}">
    <div class="recipe-head">
      <div class="recipe-asset"><strong title="${esc(v.name)}">${esc(v.name)}</strong><span>${esc(v.fileName)} · ${Number(v.duration).toFixed(2)} 秒</span></div>
      <div class="copy-row">
        <button type="button" id="copyPrompt" class="copy-btn"><svg><use href="#ico-copy"/></svg>复制提示词</button>
        <button type="button" id="copyParams" class="copy-btn"><svg><use href="#ico-copy"/></svg>复制参数</button>
      </div>
    </div>
    <div class="form-grid">
      <div class="field"><label for="paramModel">模型</label><input id="paramModel" data-param-field="model" type="text" maxlength="60" value="${esc(p.model)}" placeholder="如：视频模型 A" autocomplete="off"></div>
      <div class="field"><label for="paramCamera">运镜</label><input id="paramCamera" data-param-field="camera" type="text" maxlength="60" value="${esc(p.camera)}" placeholder="如：缓慢推近" autocomplete="off"></div>
      <div class="field full"><label for="paramPrompt">提示词 <small>手动记录</small></label><textarea id="paramPrompt" data-param-field="prompt" maxlength="2000" rows="4" placeholder="记录生成这一版时使用的提示词…">${esc(p.prompt)}</textarea></div>
    </div>
    <div class="form-grid three">
      <div class="field"><label for="paramCredits">实际积分</label><input id="paramCredits" data-param-field="credits" type="number" min="0" step="any" value="${esc(p.credits)}" placeholder="如 60"></div>
      <div class="field"><label for="paramTime">耗时（秒）</label><input id="paramTime" data-param-field="time" type="number" min="0" step="any" value="${esc(p.time)}" placeholder="如 90"></div>
      <div class="field"><label for="paramRate">每秒积分</label><input id="paramRate" data-param-field="rate" type="number" min="0" step="any" value="${esc(p.rate)}" placeholder="如 12"></div>
    </div>
    <div class="estimate-box">
      <div class="label"><span>时长 × 每秒积分估算</span><span>${Number(v.duration).toFixed(2)} 秒源片</span></div>
      <strong id="paramEstimate">${esc(estimateText(v))}</strong>
    </div>
    <p class="recipe-foot">参数仅作手动记录，不会调用模型；每个版本独立保存自己的提示词、运镜与积分信息，可随项目导出回查。</p>
  </div>`;
}

function renderPanel() {
  const tabs = [['review', el.tabReview], ['cuts', el.tabCuts], ['recipe', el.tabRecipe]];
  for (const [name, btn] of tabs) btn.setAttribute('aria-selected', String(currentTab === name));
  if (currentTab === 'review') renderReviewPanel();
  else if (currentTab === 'cuts') renderCutsPanel();
  else renderRecipePanel();
}

function renderAll() {
  renderHeader();
  renderStageChrome();
  renderLibrary();
  renderPanel();
  updateTransportUI();
  syncMediaSources();
  renderView();
}

/* ---------- 媒体同步与播放引擎 ---------- */
function visiblePairs() {
  if (soloMode) {
    const v = activeVersion();
    return v ? [{ el: videos.solo, v, key: 'solo' }] : [];
  }
  const pairs = [];
  const a = getVersion(state.slotA);
  const b = getVersion(state.slotB);
  if (a) pairs.push({ el: videos.A, v: a, key: 'A' });
  if (b) pairs.push({ el: videos.B, v: b, key: 'B' });
  return pairs;
}

function applyVideoSettings(videoEl, version) {
  if (!version) { videoEl.muted = true; return; }
  try { videoEl.playbackRate = speed; videoEl.defaultPlaybackRate = speed; } catch (err) { /* noop */ }
  const isShown = soloMode
    ? videoEl === videos.solo && version.id === state.activeId
    : (videoEl === videos.A && version.id === state.slotA) || (videoEl === videos.B && version.id === state.slotB);
  videoEl.muted = !(soundOn && isShown && version.id === state.activeId);
}

function setElTime(videoEl, seconds) {
  if (!videoEl.dataset.srcUrl) return;
  const v = getVersion(videoEl.dataset.versionId);
  const dur = Number.isFinite(videoEl.duration) && videoEl.duration > 0 ? videoEl.duration : (v?.duration || 0);
  if (!Number.isFinite(dur) || dur <= 0) return;
  const target = clamp(seconds, 0, dur);
  try {
    if (videoEl.readyState >= 1 && Math.abs(videoEl.currentTime - target) > 0.001) videoEl.currentTime = target;
  } catch (err) { /* metadata may still be loading */ }
}

function syncMediaSources() {
  const targets = soloMode
    ? { A: null, B: null, solo: activeVersion() }
    : { A: getVersion(state.slotA), B: getVersion(state.slotB), solo: null };
  for (const key of ['A', 'B', 'solo']) {
    const videoEl = videos[key];
    const v = targets[key];
    const desired = v?.url || '';
    if (!desired) {
      if (videoEl.dataset.srcUrl) {
        videoEl.pause();
        videoEl.removeAttribute('src');
        try { videoEl.load(); } catch (err) { /* noop */ }
        delete videoEl.dataset.srcUrl;
        delete videoEl.dataset.versionId;
      }
      videoEl.muted = true;
      continue;
    }
    if (videoEl.dataset.srcUrl !== desired) {
      videoEl.pause();
      videoEl.dataset.versionId = v.id;
      videoEl.dataset.srcUrl = desired;
      videoEl.src = desired;
      applyVideoSettings(videoEl, v);
      try { videoEl.load(); } catch (err) { /* noop */ }
    } else {
      videoEl.dataset.versionId = v.id;
      applyVideoSettings(videoEl, v);
    }
  }
  if (!playing) {
    for (const { el: videoEl, v } of visiblePairs()) {
      applyVideoSettings(videoEl, v);
      if (videoEl.dataset.srcUrl === v.url && videoEl.readyState >= 1) setElTime(videoEl, Math.min(time, v.duration));
    }
  }
  updateTransportUI();
}

function handleMediaReady(event) {
  const videoEl = event.currentTarget;
  const v = getVersion(videoEl.dataset.versionId);
  if (!v) return;
  applyVideoSettings(videoEl, v);
  if (!playing) {
    setElTime(videoEl, Math.min(time, v.duration));
  } else {
    const target = Math.min(time, v.duration);
    if (target < v.duration - 0.003) {
      setElTime(videoEl, target);
      const p = videoEl.play();
      if (p && p.catch) p.catch(() => {});
    } else {
      videoEl.pause();
      setElTime(videoEl, v.duration);
    }
  }
  updateTransportUI();
}

function handleMediaError(event) {
  const videoEl = event.currentTarget;
  if (!videoEl.dataset.srcUrl) return;
  const v = getVersion(videoEl.dataset.versionId);
  showToast(`“${v?.name || '视频'}”无法播放，文件可能损坏或编码不受支持。`, 'error');
}

function updateTransportUI() {
  const dur = timelineDuration();
  const active = activeVersion();
  const hasDur = dur > 0;
  const clampedTime = hasDur ? clamp(time, 0, dur) : 0;
  el.clock.textContent = hasDur ? `${formatClock(clampedTime)} / ${formatClock(dur)}` : '00:00.00 / 00:00.00';
  el.seek.disabled = !active || !hasDur;
  if (hasDur) {
    el.seek.max = String(dur);
    const value = String(Math.round(clampedTime * 1000) / 1000);
    if (el.seek.value !== value) el.seek.value = value;
  } else {
    el.seek.value = '0';
  }
  el.progress.style.width = `${hasDur ? clamp(clampedTime / dur, 0, 1) * 100 : 0}%`;
  el.tickStart.textContent = '0.00s';
  el.tickEnd.textContent = hasDur ? `${dur.toFixed(2)}s` : '0.00s';

  const disabledWithoutActive = [el.playBtn, el.prevBtn, el.nextBtn, el.markInBtn, el.markOutBtn, el.loopBtn, el.clearBtn, el.keepBtn, el.startInput, el.endInput, el.soundBtn, el.soloBtn, el.fullBtn];
  for (const node of disabledWithoutActive) node.disabled = !active;
  if (active && hasDur) {
    el.rangeBand.style.left = `${clamp(active.trim.in / dur, 0, 1) * 100}%`;
    el.rangeBand.style.width = `${clamp((active.trim.out - active.trim.in) / dur, 0, 1) * 100}%`;
    el.rangeBand.title = `当前选区 ${active.trim.in.toFixed(2)}–${active.trim.out.toFixed(2)} 秒`;
    el.trimNote.textContent = `${loopOn ? '循环 · ' : ''}选区 ${active.trim.in.toFixed(2)}–${active.trim.out.toFixed(2)} 秒 · 时长 ${(active.trim.out - active.trim.in).toFixed(2)} 秒`;
    const maxT = maxForVersion(active);
    el.startInput.max = maxT.toFixed(2);
    el.endInput.max = maxT.toFixed(2);
    if (document.activeElement !== el.startInput) el.startInput.value = active.trim.in.toFixed(2);
    if (document.activeElement !== el.endInput) el.endInput.value = active.trim.out.toFixed(2);
  } else {
    el.rangeBand.style.left = '0%';
    el.rangeBand.style.width = '0%';
    el.trimNote.textContent = active ? '视频时长无效' : '导入视频后即可框选片段';
    if (document.activeElement !== el.startInput) el.startInput.value = '';
    if (document.activeElement !== el.endInput) el.endInput.value = '';
  }

  const playUse = el.playBtn.querySelector('use');
  if (playUse) playUse.setAttribute('href', playing ? '#ico-pause' : '#ico-play');
  el.playBtn.setAttribute('aria-label', playing ? '暂停' : '播放');
  el.playBtn.title = playing ? '暂停（空格）' : '播放（空格）';
  el.loopBtn.classList.toggle('is-on', loopOn);
  el.loopBtn.setAttribute('aria-pressed', String(loopOn));
  el.loopBtn.title = loopOn ? '关闭区间循环（L）' : '循环所选区间（L）';
  el.loopLabel.textContent = '循环';
  el.soloBtn.classList.toggle('is-on', soloMode);
  el.soloBtn.setAttribute('aria-pressed', String(soloMode));
  el.soloBtn.title = soloMode ? '退出单片，回到 A/B 对比' : '只显示当前评审视频';
  el.soundBtn.classList.toggle('is-on', soundOn);
  el.soundBtn.setAttribute('aria-pressed', String(soundOn));
  el.soundBtn.textContent = soundOn ? '听当前片' : '静音';
  el.soundBtn.title = soundOn ? '当前正在听当前评审片的声音，点击静音' : '只监听当前评审视频的声音；其他视频保持静音';
  if (el.speedSelect.value !== String(speed)) el.speedSelect.value = String(speed);
  const isFull = document.fullscreenElement === el.stage;
  el.fullBtn.title = isFull ? '退出全屏' : '全屏查看';
  el.fullBtn.setAttribute('aria-label', isFull ? '退出全屏' : '全屏查看');
}

async function startPlayback() {
  if (playing) return;
  const active = activeVersion();
  const dur = timelineDuration();
  if (!active || dur <= 0) return;
  const token = ++playToken;
  if (loopOn) {
    if (time < active.trim.in - 0.002 || time >= active.trim.out - 0.002) time = active.trim.in;
  } else if (time >= dur - 0.004) {
    time = 0;
  }
  time = clamp(time, 0, dur);
  const pairs = visiblePairs().filter(({ el: videoEl, v }) => videoEl.dataset.srcUrl === v.url);
  if (!pairs.length) return;
  playing = true;
  lastTs = performance.now();
  const promises = [];
  let attempted = 0;
  for (const { el: videoEl, v } of pairs) {
    applyVideoSettings(videoEl, v);
    const target = Math.min(time, v.duration);
    if (target >= v.duration - 0.003) {
      videoEl.pause();
      setElTime(videoEl, v.duration);
      continue;
    }
    if (videoEl.ended || (videoEl.readyState >= 1 && Math.abs(videoEl.currentTime - target) > 0.12)) setElTime(videoEl, target);
    attempted += 1;
    try {
      const p = videoEl.play();
      if (p && typeof p.then === 'function') promises.push(p);
    } catch (err) { /* counted as failed attempt */ }
  }
  updateTransportUI();
  if (!attempted && !promises.length) {
    playing = false;
    playToken += 1;
    updateTransportUI();
    return;
  }
  if (promises.length) {
    const results = await Promise.allSettled(promises);
    if (token !== playToken || !playing) return;
    if (!results.some((r) => r.status === 'fulfilled')) {
      playing = false;
      playToken += 1;
      for (const videoEl of Object.values(videos)) videoEl.pause();
      updateTransportUI();
      showToast('无法开始播放，请检查视频文件后重试。', 'error');
      return;
    }
  }
  if (token !== playToken || !playing) return;
  lastTs = performance.now();
  rafId = requestAnimationFrame(tick);
}

function tick(now) {
  if (!playing) return;
  rafId = 0;
  const dt = clamp((now - lastTs) / 1000, 0, 0.25);
  lastTs = now;
  const active = activeVersion();
  if (!active) { pausePlayback(); return; }
  const dur = timelineDuration();
  let t = time + dt * speed;
  let wrapped = false;
  if (loopOn) {
    const a = active.trim.in;
    const b = active.trim.out;
    const len = Math.max(0.01, b - a);
    if (t >= b) {
      t = a + ((t - b) % len);
      wrapped = true;
    }
  } else if (t >= dur) {
    time = dur;
    finishPlaybackAtEnd();
    return;
  }
  time = Math.max(0, t);
  for (const { el: videoEl, v } of visiblePairs()) {
    if (videoEl.dataset.srcUrl !== v.url) continue;
    const eff = v.duration;
    if (wrapped) {
      if (time >= eff - 0.002) {
        videoEl.pause();
        setElTime(videoEl, eff);
      } else {
        setElTime(videoEl, Math.min(time, eff));
        if (videoEl.paused) {
          try { const p = videoEl.play(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* noop */ }
        }
      }
      continue;
    }
    if (time >= eff - 0.002) {
      if (!videoEl.paused) videoEl.pause();
      if (Math.abs(videoEl.currentTime - eff) > 0.001) setElTime(videoEl, eff);
      continue;
    }
    if (videoEl.ended) {
      setElTime(videoEl, time);
      try { const p = videoEl.play(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* noop */ }
    } else if (videoEl.paused) {
      try { const p = videoEl.play(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* noop */ }
    } else if (videoEl.readyState >= 1 && Math.abs(videoEl.currentTime - time) > 0.14) {
      setElTime(videoEl, time);
    }
  }
  updateTransportUI();
  rafId = requestAnimationFrame(tick);
}

function finishPlaybackAtEnd() {
  playing = false;
  playToken += 1;
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  const dur = timelineDuration();
  for (const { el: videoEl, v } of visiblePairs()) {
    if (!videoEl.paused) videoEl.pause();
    setElTime(videoEl, v.duration);
  }
  time = dur;
  updateTransportUI();
}

function pausePlayback({ render = true } = {}) {
  playing = false;
  playToken += 1;
  if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  for (const videoEl of Object.values(videos)) {
    if (!videoEl.paused) videoEl.pause();
  }
  if (render) updateTransportUI();
}

function togglePlayback() {
  if (playing) pausePlayback();
  else void startPlayback();
}

function seekTo(seconds) {
  const dur = timelineDuration();
  const active = activeVersion();
  if (!active || dur <= 0) return;
  let target = clamp(Number(seconds) || 0, 0, dur);
  if (playing && loopOn) {
    if (target < active.trim.in - 0.001 || target >= active.trim.out - 0.001) target = active.trim.in;
  }
  time = Math.round(target * 1000) / 1000;
  for (const { el: videoEl, v } of visiblePairs()) {
    if (videoEl.dataset.srcUrl !== v.url || videoEl.readyState < 1) continue;
    setElTime(videoEl, Math.min(time, v.duration));
    applyVideoSettings(videoEl, v);
    if (playing) {
      if (time >= v.duration - 0.003) {
        videoEl.pause();
      } else if (videoEl.paused) {
        try { const p = videoEl.play(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* noop */ }
      }
    }
  }
  if (playing) lastTs = performance.now();
  updateTransportUI();
}

function nudge(delta) {
  const dur = timelineDuration();
  if (!activeVersion() || dur <= 0) return;
  if (playing) pausePlayback({ render: false });
  const target = Math.round(clamp(time + delta, 0, dur) * 1000) / 1000;
  seekTo(target);
}

function syncTrimInputs(force = false) {
  const v = activeVersion();
  if (!v) return;
  if (force || document.activeElement !== el.startInput) el.startInput.value = v.trim.in.toFixed(2);
  if (force || document.activeElement !== el.endInput) el.endInput.value = v.trim.out.toFixed(2);
}

function applyTrimFromInput(which, input, normalize) {
  const v = activeVersion();
  if (!v) return;
  const raw = String(input.value).trim();
  const rawNum = Number(raw);
  if (raw === '' || !Number.isFinite(rawNum)) {
    if (normalize) syncTrimInputs(true);
    return;
  }
  const durR = maxForVersion(v);
  let inT = v.trim.in;
  let outT = v.trim.out;
  if (which === 'in') {
    let val = r2(clamp(rawNum, 0, durR));
    if (val >= outT - 1e-9) {
      outT = durR;
      if (val >= outT - 1e-9) val = Math.max(0, r2(outT - 0.01));
    }
    inT = val;
  } else {
    let val = r2(clamp(rawNum, 0, durR));
    if (val <= inT + 1e-9) {
      const candidate = r2(inT + 0.01);
      if (candidate <= durR + 1e-9) val = candidate;
      else { inT = Math.max(0, r2(durR - 0.01)); val = durR; }
    }
    outT = val;
  }
  inT = clamp(r2(inT), 0, durR);
  outT = clamp(r2(outT), 0, durR);
  if (outT - inT < 0.009) { inT = 0; outT = durR; }
  const bound = which === 'in' ? inT : outT;
  const adjusted = Math.abs(rawNum - bound) > 1e-9;
  v.trim = { in: inT, out: outT };
  if (normalize || adjusted) syncTrimInputs(true);
  else updateTransportUI();
  schedulePersist(160);
}

function markIn() {
  const v = activeVersion();
  if (!v) return;
  const durR = maxForVersion(v);
  let t = r2(clamp(time, 0, durR));
  if (t >= v.trim.out - 1e-9) {
    if (t >= durR - 1e-9) t = Math.max(0, r2(durR - 0.01));
    v.trim.out = durR;
  }
  v.trim.in = clamp(t, 0, v.trim.out - 0.01);
  v.trim.in = r2(v.trim.in);
  v.trim.out = r2(v.trim.out);
  syncTrimInputs(true);
  updateTransportUI();
  schedulePersist(160);
}

function markOut() {
  const v = activeVersion();
  if (!v) return;
  const durR = maxForVersion(v);
  let t = r2(clamp(time, 0, durR));
  if (t <= v.trim.in + 1e-9) {
    t = Math.min(durR, r2(v.trim.in + 0.01));
    if (t <= v.trim.in + 1e-9) {
      v.trim.in = Math.max(0, r2(durR - 0.01));
      t = durR;
    }
  }
  v.trim.out = clamp(r2(t), 0, durR);
  v.trim.in = r2(v.trim.in);
  syncTrimInputs(true);
  updateTransportUI();
  schedulePersist(160);
}

function toggleLoop() {
  const v = activeVersion();
  if (!v) return;
  loopOn = !loopOn;
  if (loopOn) {
    if (time < v.trim.in - 0.001 || time >= v.trim.out - 0.001) seekTo(v.trim.in);
    else updateTransportUI();
    showToast(`区间循环已开启：${v.trim.in.toFixed(2)}–${v.trim.out.toFixed(2)} 秒`);
  } else {
    updateTransportUI();
    showToast('区间循环已关闭');
  }
}

function resetSelection() {
  const v = activeVersion();
  if (!v) return;
  pausePlayback({ render: false });
  v.trim = { in: 0, out: maxForVersion(v) };
  loopOn = false;
  time = 0;
  syncTrimInputs(true);
  seekTo(0);
  schedulePersist(50);
  showToast('已重置为整段，并关闭循环');
}

function toggleSound() {
  if (!activeVersion()) return;
  soundOn = !soundOn;
  for (const key of ['A', 'B', 'solo']) {
    const videoEl = videos[key];
    const v = getVersion(videoEl.dataset.versionId);
    if (v) applyVideoSettings(videoEl, v);
  }
  updateTransportUI();
  showToast(soundOn ? '已开启声音：只播放当前评审视频的声音' : '已静音');
}

function setSpeed(value) {
  const n = Number(value);
  speed = [0.25, 0.5, 1, 1.5, 2].includes(n) ? n : 1;
  for (const videoEl of Object.values(videos)) {
    try { videoEl.playbackRate = speed; } catch (err) { /* noop */ }
  }
  if (playing) lastTs = performance.now();
}

function setActive(id) {
  const v = getVersion(id);
  if (!v || id === state.activeId) return;
  pausePlayback({ render: false });
  state.activeId = id;
  if (!soloMode && id !== state.slotA && id !== state.slotB) soloMode = true;
  clampTime(true);
  renderAll();
  schedulePersist(120);
}

function setSlot(slot, id) {
  const target = getVersion(id);
  if (!target) return;
  if (slot === 'B' && !state.slotB && id === state.slotA) {
    showToast('至少需要两个版本，才能设置 B 对比位。', 'error');
    return;
  }
  pausePlayback({ render: false });
  if (slot === 'A') {
    if (id !== state.slotA) {
      if (id === state.slotB) state.slotB = state.slotA;
      state.slotA = id;
    }
  } else if (id !== state.slotB) {
    if (id === state.slotA) state.slotA = state.slotB;
    state.slotB = id;
  }
  soloMode = false;
  state.activeId = id;
  clampTime(true);
  renderAll();
  persistNow();
}

function toggleSolo() {
  if (!activeVersion()) return;
  pausePlayback({ render: false });
  if (soloMode) {
    soloMode = false;
    if (state.activeId !== state.slotA && state.activeId !== state.slotB) state.activeId = state.slotA;
  } else {
    soloMode = true;
  }
  clampTime(true);
  renderAll();
  schedulePersist(120);
}

function soloVersion(id) {
  const v = getVersion(id);
  if (!v) return;
  pausePlayback({ render: false });
  state.activeId = id;
  soloMode = true;
  clampTime(true);
  renderAll();
  schedulePersist(120);
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (el.stage.requestFullscreen) {
      await el.stage.requestFullscreen();
    } else {
      showToast('当前浏览器不支持全屏查看。', 'error');
    }
  } catch (err) {
    showToast('无法进入全屏，可使用浏览器的全屏功能。', 'error');
  }
  updateTransportUI();
}

/* ---------- 评审与自定义标准 ---------- */
function setTemplateCustom() {
  if (state.rubric.template !== 'custom') state.rubric.template = 'custom';
  const select = $('#templateSelect', el.panel);
  if (select && select.value !== 'custom') select.value = 'custom';
  const hint = $('#templateHint', el.panel);
  if (hint) hint.textContent = '自定义标准：修改会立即生效，维度名称、权重与增删操作都会保存。';
}

function hasAnyRatings() {
  return state.versions.some((v) => state.rubric.dims.some((d) => v.ratings[d.id] != null));
}

function applyTemplateFromSelect(select) {
  const target = select.value;
  const current = state.rubric.template;
  if (target === 'custom') {
    if (current === 'custom') return;
    state.rubric = { template: 'custom', dims: cloneDims(state.rubric.dims) };
    renderReviewPanel();
    renderLibrary();
    persistNow();
    showToast('已转为自定义标准，可继续修改维度与权重');
    return;
  }
  if (!TEMPLATES[target]) { select.value = current; return; }
  if (target === current) return;
  const nextDims = presetDims(target);
  const currentDims = state.rubric.dims;
  const same = nextDims.length === currentDims.length && nextDims.every((d, i) => d.id === currentDims[i].id && d.name === currentDims[i].name && Number(d.weight) === Number(currentDims[i].weight));
  if (!same) {
    const shouldConfirm = hasAnyRatings() || current === 'custom';
    if (shouldConfirm && !window.confirm(`切换为“${TEMPLATES[target].name}”模板会替换当前维度与权重，并清空各版本已有评分。是否继续？`)) {
      select.value = current;
      return;
    }
    state.rubric = { template: target, dims: nextDims };
    for (const v of state.versions) v.ratings = {};
    undoStack = [];
  } else {
    state.rubric = { template: target, dims: nextDims };
  }
  renderReviewPanel();
  renderLibrary();
  persistNow();
  showToast(`已应用${TEMPLATES[target].name}模板${same ? '' : '，评分标准已更新'}`);
}

function handleDimInput(input) {
  const criterion = input.closest('.criterion');
  const dim = state.rubric.dims.find((d) => d.id === criterion?.dataset.dimId);
  if (!dim) return;
  if (input.dataset.dimField === 'name') {
    dim.name = input.value;
    setTemplateCustom();
    schedulePersist(180);
  } else if (input.dataset.dimField === 'weight') {
    if (input.value.trim() === '') return;
    const n = Number(input.value);
    if (!Number.isFinite(n)) return;
    dim.weight = clamp(Math.round(n), 0, 100);
    setTemplateCustom();
    updateReviewMetrics();
    renderLibrary();
    schedulePersist(180);
  }
}

function normalizeDimInput(input) {
  const criterion = input.closest('.criterion');
  const dim = state.rubric.dims.find((d) => d.id === criterion?.dataset.dimId);
  if (!dim) return;
  if (input.dataset.dimField === 'name') {
    let name = input.value.trim().slice(0, 18);
    if (!name) name = '未命名维度';
    dim.name = name;
    input.value = name;
    setTemplateCustom();
    schedulePersist();
  } else if (input.dataset.dimField === 'weight') {
    let n = Number(input.value);
    if (input.value.trim() === '' || !Number.isFinite(n)) n = 0;
    dim.weight = clamp(Math.round(n), 0, 100);
    input.value = String(dim.weight);
    setTemplateCustom();
    updateReviewMetrics();
    renderLibrary();
    schedulePersist();
  }
}

function addDimension() {
  if (!activeVersion()) return;
  const dim = { id: uid('dim'), name: '新维度', weight: 10 };
  state.rubric.dims.push(dim);
  setTemplateCustom();
  renderReviewPanel();
  renderLibrary();
  schedulePersist(120);
  const root = $('.review', el.panel);
  const input = root && Array.from(root.querySelectorAll('.dim-name')).find((node) => node.closest('.criterion')?.dataset.dimId === dim.id);
  if (input) { input.focus(); input.select(); }
}

function deleteDimension(dimId) {
  if (state.rubric.dims.length <= 1) {
    showToast('至少保留一个评分维度。', 'error');
    return;
  }
  const dim = state.rubric.dims.find((d) => d.id === dimId);
  if (!dim) return;
  if (!window.confirm(`删除维度“${dim.name || '未命名维度'}”？该维度在各版本的评分也会一并移除。`)) return;
  state.rubric.dims = state.rubric.dims.filter((d) => d.id !== dimId);
  for (const v of state.versions) delete v.ratings[dimId];
  undoStack = undoStack.filter((a) => a.dimId !== dimId);
  setTemplateCustom();
  renderReviewPanel();
  renderLibrary();
  persistNow();
  showToast('已删除评分维度');
}

function pushUndo(versionId, dimId, prev) {
  undoStack.push({ versionId, dimId, prev: prev ?? null });
  if (undoStack.length > 30) undoStack.shift();
}

function rateDimension(dimId, score) {
  const v = activeVersion();
  if (!v || !state.rubric.dims.some((d) => d.id === dimId)) return;
  if (!Number.isInteger(score) || score < 1 || score > 5) return;
  const prev = v.ratings[dimId] ?? null;
  if (prev === score) return;
  pushUndo(v.id, dimId, prev);
  v.ratings[dimId] = score;
  renderReviewPanel();
  renderLibrary();
  schedulePersist(100);
}

function clearRating(dimId) {
  const v = activeVersion();
  if (!v || v.ratings[dimId] == null) return;
  pushUndo(v.id, dimId, v.ratings[dimId]);
  delete v.ratings[dimId];
  renderReviewPanel();
  renderLibrary();
  schedulePersist(100);
}

function undoLastRating() {
  while (undoStack.length) {
    const action = undoStack.pop();
    const v = getVersion(action.versionId);
    if (!v || !state.rubric.dims.some((d) => d.id === action.dimId)) continue;
    if (action.prev == null) delete v.ratings[action.dimId];
    else v.ratings[action.dimId] = action.prev;
    renderReviewPanel();
    renderLibrary();
    schedulePersist(100);
    showToast('已撤销上一次评分操作');
    return;
  }
  showToast('没有可撤销的评分操作');
}

function togglePreferred() {
  const v = activeVersion();
  if (!v) return;
  v.preferred = !v.preferred;
  renderReviewPanel();
  renderLibrary();
  schedulePersist(80);
}

/* ---------- 参数记录 ---------- */
function handleParamInput(input) {
  const root = input.closest('.recipe');
  const v = getVersion(root?.dataset.recipeVersion) || activeVersion();
  if (!v) return;
  const field = input.dataset.paramField;
  if (!field || !(field in blankParams())) return;
  v.params[field] = input.value;
  if (field === 'rate') {
    const estimate = $('#paramEstimate', root);
    if (estimate) estimate.textContent = estimateText(v);
  }
  schedulePersist(220);
}

function paramsText(v) {
  const p = v.params;
  const rate = parseRate(p.rate);
  const estimate = rate == null ? '未填写每秒积分' : `${fmtNum(v.duration)} 秒 × ${fmtNum(rate)} 积分/秒 = ${fmtNum(Number((v.duration * rate).toFixed(2)))} 积分`;
  return [
    '【FramePick 参数记录】',
    `版本：${v.name}`,
    `源文件：${v.fileName}（${Number(v.duration).toFixed(2)} 秒，${v.width}×${v.height}）`,
    `模型：${p.model || '未填写'}`,
    `提示词：${p.prompt || '未填写'}`,
    `运镜：${p.camera || '未填写'}`,
    `实际积分：${p.credits !== '' ? p.credits : '未填写'}`,
    `耗时（秒）：${p.time !== '' ? p.time : '未填写'}`,
    `每秒积分：${p.rate !== '' ? p.rate : '未填写'}`,
    `积分估算：${estimate}`,
  ].join('\n');
}

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) { /* fall through to legacy copy */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (err) {
    return false;
  }
}

async function copyPromptAction() {
  const v = activeVersion();
  if (!v) return;
  const text = v.params.prompt;
  if (!text.trim()) { showToast('提示词为空，暂无可复制内容。', 'error'); return; }
  const ok = await copyToClipboard(text);
  showToast(ok ? '已复制提示词' : '复制失败，请手动选择文本复制。', ok ? 'info' : 'error');
}

async function copyParamsAction() {
  const v = activeVersion();
  if (!v) return;
  const ok = await copyToClipboard(paramsText(v));
  showToast(ok ? '已复制当前版本的参数与估算' : '复制失败，请手动选择文本复制。', ok ? 'info' : 'error');
}

/* ---------- 选片单：留用、编辑、定位与顺序 ---------- */
function openClipDialog(existingId = null) {
  const editing = existingId ? state.cuts.find((c) => c.id === existingId) : null;
  const source = editing ? getVersion(editing.sourceId) : activeVersion();
  if (!source) {
    showToast(editing ? '该片段的源视频已不在版本库。' : '请先导入并选择一个视频。', 'error');
    return;
  }
  pausePlayback({ render: false });
  clipEditingId = editing ? editing.id : null;
  const maxT = maxForVersion(source);
  let start = editing ? editing.start : source.trim.in;
  let end = editing ? editing.end : source.trim.out;
  start = clamp(r2(start), 0, maxT);
  end = clamp(r2(end), 0, maxT);
  if (end - start < 0.01) { start = 0; end = maxT; }
  const use = editing?.use || '开场';
  const custom = editing?.customUse || '';
  const index = editing ? state.cuts.findIndex((c) => c.id === editing.id) : -1;
  const options = ['开场', '转场', '收尾', '自定义'].map((u) => `<option value="${u}" ${u === use ? 'selected' : ''}>${u}</option>`).join('');
  showModal('clip', editing ? '编辑片段' : '留用片段', `
    <p class="modal-lead">把当前选区留为片段，写下它在选片单里的用途和理由；不会改动源视频。</p>
    <div class="clip-summary">
      <span class="cut-order">${editing ? String(index + 1).padStart(2, '0') : '新'}</span>
      <strong>${esc(source.name)}</strong>
      <span class="cut-source">${esc(source.fileName)}</span>
      <span class="clip-current-range">源片 ${maxT.toFixed(2)} 秒内取段</span>
    </div>
    <form id="clipForm" class="modal-form" data-source-id="${esc(source.id)}" data-editing-id="${editing ? esc(editing.id) : ''}" novalidate autocomplete="off">
      <div class="modal-field"><label for="clipStart">起点（秒）</label><input id="clipStart" type="number" min="0" max="${maxT.toFixed(2)}" step="0.01" value="${start.toFixed(2)}"></div>
      <div class="modal-field"><label for="clipEnd">终点（秒）</label><input id="clipEnd" type="number" min="0" max="${maxT.toFixed(2)}" step="0.01" value="${end.toFixed(2)}"></div>
      <div class="modal-field"><label for="clipUse">用途</label><select id="clipUse">${options}</select></div>
      <div class="modal-field" id="clipCustomField" ${use === '自定义' ? '' : 'hidden'}><label for="clipCustomUse">自定义用途</label><input id="clipCustomUse" type="text" maxlength="18" value="${esc(custom)}" placeholder="例如：主体镜头"></div>
      <div class="modal-field full"><label for="clipNote">留用理由 / 备注</label><textarea id="clipNote" maxlength="300" rows="3" placeholder="为什么留用这个镜头？写给剪辑师看。">${esc(editing?.note || '')}</textarea></div>
      <div id="clipError" class="form-error full" role="alert" hidden></div>
    </form>
    <div class="modal-actions">
      <button type="button" class="ghost" data-close-modal>取消</button>
      <button type="button" class="primary" id="clipSave">${editing ? '保存修改' : '保存片段'}</button>
    </div>`);
  if (use === '自定义') {
    const customInput = $('#clipCustomUse');
    if (customInput) customInput.focus();
  }
}

function showClipError(message) {
  const box = $('#clipError');
  if (!box) return;
  box.textContent = message;
  box.hidden = false;
}

function saveClipFromModal() {
  const form = $('#clipForm');
  if (!form) return;
  const source = getVersion(form.dataset.sourceId);
  if (!source) { showClipError('源视频已不在版本库，无法保存。'); return; }
  const startRaw = $('#clipStart')?.value ?? '';
  const endRaw = $('#clipEnd')?.value ?? '';
  const start = Number(startRaw);
  const end = Number(endRaw);
  const use = $('#clipUse')?.value || '开场';
  const custom = ($('#clipCustomUse')?.value || '').trim().slice(0, 18);
  const note = ($('#clipNote')?.value || '').trim().slice(0, 300);
  const maxT = maxForVersion(source);
  if (startRaw.trim() === '' || endRaw.trim() === '' || !Number.isFinite(start) || !Number.isFinite(end)) {
    showClipError('请输入有效的起止秒数。');
    return;
  }
  if (start < 0 || end > maxT + 1e-6) {
    showClipError(`起止秒数需在 0.00–${maxT.toFixed(2)} 秒之间（源片时长 ${Number(source.duration).toFixed(2)} 秒）。`);
    return;
  }
  const sR = r2(start);
  const eR = r2(end);
  if (eR - sR < 0.01) {
    showClipError('终点需比起点至少晚 0.01 秒。');
    return;
  }
  if (use === '自定义' && !custom) {
    showClipError('请填写自定义用途，或改选其他用途。');
    const input = $('#clipCustomUse');
    if (input) input.focus();
    return;
  }
  if (!['开场', '转场', '收尾', '自定义'].includes(use)) {
    showClipError('请选择片段用途。');
    return;
  }
  const data = { sourceId: source.id, start: sR, end: eR, use, customUse: use === '自定义' ? custom : '', note };
  const editingId = form.dataset.editingId;
  const editing = editingId ? state.cuts.find((c) => c.id === editingId) : null;
  if (editing) Object.assign(editing, data);
  else state.cuts.push({ id: uid('cut'), ...data });
  clipEditingId = null;
  closeModal();
  renderAll();
  persistNow();
  showToast(editing ? '片段已更新' : '已加入选片单');
}

function moveCut(cutId, delta) {
  const index = state.cuts.findIndex((c) => c.id === cutId);
  if (index < 0) return;
  const next = index + delta;
  if (next < 0 || next >= state.cuts.length) return;
  const [item] = state.cuts.splice(index, 1);
  state.cuts.splice(next, 0, item);
  renderCutsPanel();
  persistNow();
}

function deleteCut(cutId) {
  const index = state.cuts.findIndex((c) => c.id === cutId);
  if (index < 0) return;
  state.cuts.splice(index, 1);
  renderHeader();
  renderLibrary();
  if (currentTab === 'cuts') renderCutsPanel();
  persistNow();
  showToast('已删除片段');
}

function locateCut(cutId) {
  const cut = state.cuts.find((c) => c.id === cutId);
  const source = cut ? getVersion(cut.sourceId) : null;
  if (!source) { showToast('该片段的源视频已不在版本库。', 'error'); return; }
  pausePlayback({ render: false });
  state.activeId = source.id;
  soloMode = true;
  source.trim = { in: cut.start, out: cut.end };
  time = cut.start;
  renderAll();
  schedulePersist(100);
  const index = state.cuts.findIndex((c) => c.id === cutId);
  showToast(`已定位到第 ${index + 1} 段，按空格播放`);
  if (window.innerWidth <= 980) {
    try { el.stage.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (err) { /* noop */ }
  }
}

/* ---------- 选片单连续预览 ---------- */
function updatePreviewBar() {
  if (!preview) return;
  const bar = $('#cutPreviewBar');
  if (!bar) return;
  if (!preview.clip) { bar.style.width = '0%'; return; }
  const progress = preview.finished ? 1 : clamp((preview.video.currentTime - preview.clip.start) / Math.max(0.01, preview.clip.end - preview.clip.start), 0, 1);
  bar.style.width = `${progress * 100}%`;
}

function updatePreviewUI(statusOverride = '') {
  if (!preview || !preview.clip) return;
  const idx = $('#cutPreviewIndex');
  if (!idx) return;
  const { index, clip, source } = preview;
  idx.textContent = `第 ${index + 1} / ${state.cuts.length} 段`;
  $('#cutPreviewTitle').textContent = `${source.name} · ${currentUseLabel(clip)}`;
  $('#cutPreviewRange').textContent = `${clip.start.toFixed(2)}–${clip.end.toFixed(2)} 秒 · 时长 ${(clip.end - clip.start).toFixed(2)} 秒`;
  $('#cutPreviewNote').textContent = clip.note || '未填写备注';
  $('#cutPreviewPlay').textContent = preview.finished ? '重新预览' : (preview.playing ? '暂停' : '继续播放');
  $('#cutPreviewPrev').disabled = index <= 0;
  $('#cutPreviewNext').disabled = index >= state.cuts.length - 1;
  $('#cutPreviewStatus').textContent = statusOverride || (preview.finished ? '预览完成' : preview.loading ? '准备播放…' : preview.playing ? '正在连续播放' : '已暂停');
  updatePreviewBar();
}

function finishPreview() {
  if (!preview) return;
  const v = preview.video;
  v.pause();
  preview.playing = false;
  preview.finished = true;
  preview.loading = false;
  if (preview.clip && v.readyState >= 1) {
    try { v.currentTime = Math.min(preview.clip.end, preview.source.duration); } catch (err) { /* noop */ }
  }
  updatePreviewUI('预览完成');
}

function startPreviewClip(index) {
  if (!preview) return;
  let targetIndex = index;
  while (targetIndex < state.cuts.length && !getVersion(state.cuts[targetIndex].sourceId)) targetIndex += 1;
  if (targetIndex >= state.cuts.length) { preview.index = Math.max(0, state.cuts.length - 1); finishPreview(); return; }
  const clip = state.cuts[targetIndex];
  const source = getVersion(clip.sourceId);
  preview.index = targetIndex;
  preview.clip = clip;
  preview.source = source;
  preview.advancing = false;
  preview.finished = false;
  preview.loading = true;
  preview.playing = true;
  preview.token = (preview.token || 0) + 1;
  const v = preview.video;
  updatePreviewUI('准备播放…');
  v.pause();
  v.src = source.url;
  v.load();
}

function previewAdvance() {
  if (!preview || preview.advancing) return;
  preview.advancing = true;
  const next = preview.index + 1;
  if (next >= state.cuts.length) { finishPreview(); return; }
  startPreviewClip(next);
}

function previewTick() {
  if (!preview) return;
  preview.raf = requestAnimationFrame(previewTick);
  const v = preview.video;
  const clip = preview.clip;
  if (!clip || !preview.playing || preview.advancing) return;
  if (v.readyState >= 1) {
    updatePreviewBar();
    if (v.currentTime >= clip.end - 0.006 || (v.ended && v.currentTime >= clip.start)) previewAdvance();
  }
}

function stopPreview() {
  if (!preview) return;
  if (preview.raf) cancelAnimationFrame(preview.raf);
  const v = preview.video;
  preview = null;
  if (v) {
    try {
      v.pause();
      v.removeAttribute('src');
      v.load();
    } catch (err) { /* noop */ }
  }
}

function openPreview() {
  if (!state.cuts.length) { showToast('选片单为空，请先留用片段。', 'error'); return; }
  if (!state.cuts.some((c) => getVersion(c.sourceId))) { showToast('选片单中没有可用的源视频。', 'error'); return; }
  pausePlayback({ render: false });
  showModal('preview', '连续预览选片单', `
    <div class="preview-dialog">
      <div class="preview-frame"><video id="cutPreviewVideo" playsinline preload="auto" muted aria-label="选片单连续预览"></video></div>
      <div class="preview-meta"><span id="cutPreviewIndex"></span><strong id="cutPreviewTitle"></strong><span id="cutPreviewRange"></span></div>
      <p id="cutPreviewNote"></p>
      <div class="preview-progress"><span id="cutPreviewBar"></span></div>
      <div class="preview-controls">
        <button type="button" id="cutPreviewPlay" class="tint">暂停</button>
        <button type="button" id="cutPreviewReplay" class="edge">重播本段</button>
        <button type="button" id="cutPreviewPrev" class="ghost">上一段</button>
        <button type="button" id="cutPreviewNext" class="ghost">下一段</button>
        <span id="cutPreviewStatus"></span>
      </div>
    </div>`);
  const v = $('#cutPreviewVideo');
  if (!v) return;
  preview = { index: 0, clip: null, source: null, playing: true, loading: true, finished: false, advancing: false, video: v, token: 0, raf: 0 };
  v.muted = !soundOn;
  v.addEventListener('loadedmetadata', () => {
    if (!preview || preview.video !== v || !preview.clip) return;
    const clip = preview.clip;
    const token = preview.token;
    try { v.currentTime = clip.start; } catch (err) { /* noop */ }
    v.playbackRate = 1;
    preview.loading = false;
    updatePreviewUI();
    if (preview.playing) {
      try {
        const p = v.play();
        if (p && p.catch) p.catch(() => {
          if (preview && preview.token === token) {
            preview.playing = false;
            preview.loading = false;
            updatePreviewUI('无法播放，请关闭后重试');
          }
        });
      } catch (err) { preview.playing = false; updatePreviewUI('无法播放，请关闭后重试'); }
    }
  });
  v.addEventListener('ended', () => { if (preview && preview.video === v) previewAdvance(); });
  v.addEventListener('error', () => {
    if (preview && preview.video === v && preview.clip) {
      preview.playing = false;
      preview.loading = false;
      updatePreviewUI('该片段无法播放');
    }
  });
  preview.raf = requestAnimationFrame(previewTick);
  startPreviewClip(0);
}

/* ---------- 导出：中文选片单、评审与参数、完整 JSON ---------- */
function protectSpreadsheetText(value) {
  let s = String(value ?? '');
  if (/^[\s]*[=+\-@]/.test(s) || /^[\t\r]/.test(s)) s = `'${s}`;
  return s;
}

function csvText(value) {
  const s = protectSpreadsheetText(value);
  return `"${s.replace(/"/g, '""')}"`;
}

function buildCutsCSV() {
  const header = ['顺序', '源文件名', '版本名', '入点（秒）', '出点（秒）', '时长（秒）', '用途', '备注', '模型', '运镜'];
  const rows = [header.map(csvText).join(',')];
  state.cuts.forEach((cut, i) => {
    const source = getVersion(cut.sourceId);
    const cells = [
      String(i + 1),
      csvText(source?.fileName || ''),
      csvText(source?.name || ''),
      cut.start.toFixed(2),
      cut.end.toFixed(2),
      (cut.end - cut.start).toFixed(2),
      csvText(currentUseLabel(cut)),
      csvText(cut.note || ''),
      csvText(source?.params.model || ''),
      csvText(source?.params.camera || ''),
    ];
    rows.push(cells.join(','));
  });
  return `\uFEFF${rows.join('\r\n')}\r\n`;
}

function buildReviewCSV() {
  const dims = state.rubric.dims;
  const header = [
    '版本名', '源文件名', '素材状态', '时长（秒）', '分辨率', '加权均分（5分制）', '评分完成度', '已评权重', '权重合计', '首选',
    '实际积分', '每秒积分', '估算积分', '耗时（秒）', '模型', '运镜', '提示词', '评审备注',
    ...dims.map((d) => `评分·${d.name || '未命名维度'}（权重${fmtNum(d.weight)}%）`),
  ];
  const rows = [header.map(csvText).join(',')];
  for (const v of state.versions) {
    const stats = scoreStats(v);
    const p = v.params;
    const rate = parseRate(p.rate);
    const actual = p.credits.trim() !== '' && Number.isFinite(Number(p.credits)) ? String(Number(p.credits)) : '';
    const gens = p.time.trim() !== '' && Number.isFinite(Number(p.time)) ? String(Number(p.time)) : '';
    const cells = [
      csvText(v.name), csvText(v.fileName), csvText(v.isDemo ? '示例' : '本机导入'),
      Number(v.duration).toFixed(2), csvText(`${v.width}×${v.height}`),
      stats.average != null ? stats.average.toFixed(2) : '', csvText(`${stats.ratedCount}/${stats.total}`),
      fmtNum(stats.ratedWeight), fmtNum(stats.totalWeight), csvText(v.preferred ? '是' : '否'),
      actual, rate == null ? '' : String(rate), rate == null ? '' : Number((v.duration * rate).toFixed(2)).toFixed(2), gens,
      csvText(p.model), csvText(p.camera), csvText(p.prompt), csvText(v.notes),
      ...dims.map((d) => (v.ratings[d.id] != null ? String(v.ratings[d.id]) : '')),
    ];
    rows.push(cells.join(','));
  }
  return `\uFEFF${rows.join('\r\n')}\r\n`;
}

function buildExportObject() {
  const dims = state.rubric.dims.map((d) => ({ ...d }));
  return {
    app: 'FramePick',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    project: state.project,
    criteria: { template: state.rubric.template, dimensions: dims },
    versions: state.versions.map((v) => {
      const stats = scoreStats(v);
      const p = v.params;
      const rate = parseRate(p.rate);
      return {
        id: v.id,
        name: v.name,
        fileName: v.fileName,
        source: v.isDemo ? '示例（本地静音样片）' : '本机导入',
        durationSeconds: v.duration,
        width: v.width,
        height: v.height,
        isDemo: v.isDemo,
        preferred: v.preferred,
        notes: v.notes,
        ratings: { ...v.ratings },
        weightedAverage: stats.average != null ? Number(stats.average.toFixed(3)) : null,
        completion: { rated: stats.ratedCount, total: stats.total, percent: Math.round(stats.completion * 100) },
        weights: { rated: stats.ratedWeight, total: stats.totalWeight },
        selection: { in: v.trim.in, out: v.trim.out },
        parameters: {
          model: p.model,
          prompt: p.prompt,
          camera: p.camera,
          credits: p.credits.trim() !== '' && Number.isFinite(Number(p.credits)) ? Number(p.credits) : null,
          creditsPerSecond: rate,
          estimatedCredits: rate == null ? null : Number((v.duration * rate).toFixed(2)),
          generationSeconds: p.time.trim() !== '' && Number.isFinite(Number(p.time)) ? Number(p.time) : null,
        },
      };
    }),
    shortlist: state.cuts.map((cut, i) => {
      const source = getVersion(cut.sourceId);
      return {
        order: i + 1,
        sourceFile: source?.fileName || '',
        versionName: source?.name || '',
        sourceId: cut.sourceId,
        startSeconds: cut.start,
        endSeconds: cut.end,
        durationSeconds: Number((cut.end - cut.start).toFixed(2)),
        usage: currentUseLabel(cut),
        usageCategory: cut.use,
        note: cut.note,
        model: source?.params.model || '',
        camera: source?.params.camera || '',
      };
    }),
    shortlistTotalSeconds: Number(state.cuts.reduce((sum, c) => sum + (c.end - c.start), 0).toFixed(2)),
    slots: { A: getVersion(state.slotA)?.id || null, B: getVersion(state.slotB)?.id || null },
  };
}

function downloadFile(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function openExportModal() {
  pausePlayback({ render: false });
  const total = state.cuts.reduce((sum, c) => sum + (c.end - c.start), 0);
  showModal('export', '导出项目', `
    <p class="modal-lead">导出内容以当前项目为准。选片单按下方版本库与选片单里的顺序生成，评分和参数可随记录回查。</p>
    <div class="export-summary">
      <strong>${state.cuts.length} 段选片 · 合计 ${total.toFixed(2)} 秒</strong><br>
      ${state.versions.length} 个版本 · ${state.rubric.dims.length} 个评分维度 · 项目：<b>${esc(state.project || '未命名项目')}</b>
    </div>
    <div class="export-actions">
      <button type="button" id="exportCutsCsv" class="primary">下载中文选片单（CSV）</button>
      <button type="button" id="exportReviewCsv" class="edge">下载评审与参数（CSV）</button>
      <button type="button" id="exportJson" class="edge">下载完整记录（JSON）</button>
    </div>
    <ul class="export-points">
      <li><strong>中文选片单</strong>：顺序、源文件名、入出秒数、用途、备注、模型与运镜，UTF-8 带 BOM，可用表格软件直接打开。</li>
      <li><strong>评审与参数</strong>：各版本均分、完成度、各维度评分、权重、模型、提示词、积分估算与耗时。</li>
      <li><strong>完整记录</strong>：结构化 JSON，含评分标准、所有版本信息、选片顺序与参数，便于复核。</li>
    </ul>`);
}

function handleExportClick(id) {
  if (id === 'exportCutsCsv') {
    downloadFile('FramePick-选片单.csv', buildCutsCSV(), 'text/csv;charset=utf-8');
    showToast(`已导出中文选片单（${state.cuts.length} 段，合计 ${state.cuts.reduce((s, c) => s + c.end - c.start, 0).toFixed(2)} 秒）`);
  } else if (id === 'exportReviewCsv') {
    downloadFile('FramePick-评审与参数.csv', buildReviewCSV(), 'text/csv;charset=utf-8');
    showToast('已导出评审与参数 CSV');
  } else if (id === 'exportJson') {
    downloadFile('FramePick-完整记录.json', JSON.stringify(buildExportObject(), null, 2), 'application/json;charset=utf-8');
    showToast('已导出完整记录 JSON');
  }
}

/* ---------- 弹窗 ---------- */
function showModal(kind, title, html) {
  activeModal = kind;
  el.modal.dataset.kind = kind;
  el.modalTitle.textContent = title;
  el.content.innerHTML = html;
  if (!el.modal.open) el.modal.showModal();
}

function closeModal() {
  stopPreview();
  if (el.modal.open) el.modal.close();
  activeModal = null;
  clipEditingId = null;
}

function openHelp() {
  pausePlayback({ render: false });
  showModal('help', '使用说明与快捷键', `
    <div class="help-grid">
      <div class="help-section">
        <h3>从首页开始</h3>
        <p>首页可直接拖入、点选或一次选中多段视频。也可以点“试用示例”，查看 A/B 同步对比、片段循环、加权评分和选片单。试用示例与真实项目分开，不会清空或覆盖已保存的项目；点“退出示例”或返回首页即可回到自己的项目，刷新也不会停留在示例。</p>
      </div>
      <hr class="help-rule">
      <div class="help-section">
        <h3>导入与版本库</h3>
        <p>工作台内点“导入视频”或“追加视频”可继续加入本地文件，支持一次多选。点击版本卡片切换评审对象；用“设为 A / 设为 B”调整对比对象，“单片查看”只放大看当前版本。每段素材独立保存自己的评分、备注、选区和参数。</p>
      </div>
      <div class="help-section">
        <h3>同步播放与选区</h3>
        <p>对比位共用播放、时间轴、倍速和逐帧微调；用“起点 / 终点”圈定想看的镜头，开启循环后，播放到出点会回到入点继续。选区与循环跟随当前评审版本；切换版本时若循环开启，会自动跳到该版本的入点。</p>
        <div class="shortcut-list">
          <kbd>空格</kbd><span>播放 / 暂停</span>
          <kbd>I</kbd><span>把当前时间设为起点</span>
          <kbd>O</kbd><span>把当前时间设为终点</span>
          <kbd>L</kbd><span>开启 / 关闭区间循环</span>
          <kbd>← / →</kbd><span>后退 / 前进 0.04 秒</span>
        </div>
        <p>光标在输入框、备注框、下拉框或弹窗内时，快捷键不会触发。也可以在起点、终点输入框直接填写秒数。</p>
      </div>
      <div class="help-section">
        <h3>评分与参数</h3>
        <p>默认使用通用视频标准，也可选择“AI 生成视频”模板，或在模板下拉中选择“自定义标准”保留当前维度继续编辑。直接改维度名称、权重或增删维度也会自动转为自定义标准。未评项不计 0 分，加权均分只在已评维度中按其权重计算；每项可单独撤销，也可“撤销上次评分”。应用内置模板会替换维度并清空评分，操作前会确认。参数区的模型、提示词、运镜、积分与耗时仅作手动记录，用于回查。</p>
      </div>
      <div class="help-section">
        <h3>保存与导出</h3>
        <p>真实项目自动保存在当前浏览器：评分、备注、标准、选片单和参数存于本机记录，导入的视频存于 IndexedDB，不上传网络。回到首页不会丢失数据，刷新后点“继续当前项目”即可。写入失败时页面顶部会出现提示。导出包括中文选片单 CSV、评审与参数 CSV 和完整 JSON。</p>
      </div>
    </div>`);
}

/* ---------- 首页、示例与真实项目的切换 ---------- */
async function enterDemo(focus = 'compare') {
  if (demoBusy) return;
  demoBusy = true;
  const btn = el.tryDemo;
  const label = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = '正在载入示例…'; }
  try {
    if (hasRealWork(realState)) persistNow();
    const demoState = await hydrateFreshDemos();
    pausePlayback({ render: false });
    if (el.modal.open) closeModal();
    state = demoState;
    demoMode = true;
    view = 'studio';
    soloMode = false;
    loopOn = focus === 'loop';
    soundOn = false;
    speed = 1;
    undoStack = [];
    clipEditingId = null;
    currentTab = focus === 'shortlist' ? 'cuts' : 'review';
    time = loopOn ? (activeVersion()?.trim.in || 0) : 0;
    importErrors = [];
    renderAll();
    const target = focus === 'compare' ? el.stage : focus === 'loop' ? el.loopBtn : $('#panelShell');
    flashTarget(target);
    if (focus === 'compare') window.scrollTo(0, 0);
    else if ((focus === 'rubric' || focus === 'shortlist') && window.innerWidth <= 980) {
      requestAnimationFrame(() => target?.scrollIntoView({ block: 'start' }));
    }
  } catch (err) {
    showToast('示例素材载入失败，请稍后重试；你的项目没有改动。', 'error');
  } finally {
    demoBusy = false;
    if (btn) { btn.disabled = false; btn.textContent = label; }
  }
}

function exitDemoToHome() {
  if (!demoMode) return;
  pausePlayback({ render: false });
  if (el.modal.open) closeModal();
  state = realState;
  demoMode = false;
  view = 'home';
  soloMode = false;
  loopOn = false;
  soundOn = false;
  speed = 1;
  time = 0;
  undoStack = [];
  clipEditingId = null;
  importErrors = [];
  renderAll();
  refreshWarn();
  window.scrollTo(0, 0);
}

function goHome() {
  if (demoMode) { exitDemoToHome(); return; }
  pausePlayback({ render: false });
  if (el.modal.open) closeModal();
  persistNow();
  view = 'home';
  renderAll();
  window.scrollTo(0, 0);
}

function continueCurrentProject() {
  if (view === 'studio') return;
  view = 'studio';
  renderAll();
  window.scrollTo(0, 0);
}

/* ---------- 导入与移除 ---------- */
async function handleFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  if (importBusy) { showToast('正在导入上一批视频，请稍候…'); return; }
  importBusy = true;
  importErrors = [];
  refreshWarn();
  setSaveStatus('saving', `正在读取 ${files.length} 个视频…`);
  const valid = [];
  const failed = [];
  try {
    for (const file of files) {
      if (!file || !file.size) { failed.push(`${file?.name || '未命名文件'}：文件为空`); continue; }
      const checked = await probeVideo(file);
      if (!checked.ok) { failed.push(`${file.name || '未命名文件'}：${checked.reason || '无法读取'}`); continue; }
      const fileName = file.name || '未命名视频';
      const baseName = fileName.replace(/\.[^.]+$/, '').trim() || fileName;
      valid.push(makeVersion({
        isDemo: false, name: baseName, fileName,
        duration: checked.duration, width: checked.width, height: checked.height,
        size: file.size, type: file.type || 'video/mp4', thumb: checked.thumb,
        url: URL.createObjectURL(file), blob: file,
      }));
    }
    if (valid.length) {
      const fromDemo = demoMode;
      pausePlayback({ render: false });
      if (fromDemo) {
        if (el.modal.open) closeModal();
        state = realState;
        demoMode = false;
        soloMode = false;
        loopOn = false;
        soundOn = false;
        speed = 1;
        time = 0;
        undoStack = [];
        clipEditingId = null;
      }
      for (const v of valid) {
        state.versions.push(v);
        pendingBlobIds.add(v.id);
        try {
          await idbPut(blobKey(v.id), v.blob);
          pendingBlobIds.delete(v.id);
        } catch (err) {
          blobStoreMessage = err?.message || '写入 IndexedDB 失败';
        }
        v.blob = null;
      }
      if (pendingBlobIds.size === 0) blobStoreMessage = '';
      state.demoActive = state.versions.length > 0 && state.versions.every((v) => v.isDemo);
      normalizeSlotsFor(state);
      ensureActiveInvariant();
      clampTime(true);
      view = 'studio';
      currentTab = currentTab || 'review';
      renderAll();
      importErrors = failed.slice();
      const ok = persistNow();
      refreshWarn();
      if (ok) {
        if (failed.length) showToast(`已导入 ${valid.length} 个视频，另有 ${failed.length} 个读取失败`);
        else if (fromDemo) showToast(`已导入 ${valid.length} 个视频，已退出示例并加入你的项目`);
        else showToast(`已导入 ${valid.length} 个视频，已加入版本库`);
      } else {
        showToast(`已导入 ${valid.length} 个视频，但本机保存失败，请查看顶部提示。`, 'error');
      }
    } else {
      importErrors = failed.length ? failed.slice() : ['没有可读取的视频文件。'];
      refreshWarn();
      if (demoMode) renderHeader(); else setSaveStatus(realSaveState, realSaveText);
      showToast(`未导入任何视频：${failed[0] || '请选择有效的视频文件'}`, 'error');
    }
  } finally {
    importBusy = false;
  }
}

async function removeVersion(id) {
  const v = getVersion(id);
  if (!v) return;
  const used = cutCountFor(id);
  if (used > 0 && !window.confirm(`移除“${v.name}”会同时移除引用它的 ${used} 个选片片段，是否继续？`)) return;
  pausePlayback({ render: false });
  if (!v.isDemo && v.url?.startsWith("blob:")) URL.revokeObjectURL(v.url);
  state.versions = state.versions.filter((x) => x.id !== id);
  state.cuts = state.cuts.filter((c) => c.sourceId !== id);
  state.demoActive = state.versions.length > 0 && state.versions.every((x) => x.isDemo);
  normalizeSlotsFor(state);
  ensureActiveInvariant();
  if (!state.versions.length) { soloMode = false; loopOn = false; time = 0; }
  clampTime(true);
  renderAll();
  if (!v.isDemo) {
    pendingBlobIds.delete(id);
    try { await idbDeleteKeys([blobKey(id)]); } catch (err) { /* 页面已移除，缓存清理失败不阻塞 */ }
  }
  persistNow();
  showToast(used > 0 ? `已移除版本及 ${used} 个关联片段` : '已移除版本');
}

/* ---------- 启动时读取本机项目 ---------- */
async function initApp() {
  bindEvents();
  let loaded = null;
  let parseError = '';
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) {
      let parsed = null;
      try { parsed = JSON.parse(raw); } catch (err) { parseError = '本机项目记录读取失败，已回到起始页。'; }
      if (parsed) {
        loaded = normalizeRestored(parsed);
        if (!loaded && !isDemoOnlyRecord(parsed)) parseError = '本机项目记录格式无法识别，已回到起始页。';
      }
    }
  } catch (err) {
    parseError = '本机项目记录读取失败，已回到起始页。';
  }
  if (loaded) {
    state = loaded;
    soloMode = false;
    loopOn = false;
    time = 0;
    undoStack = [];
    const kept = [];
    const missing = [];
    for (const v of state.versions) {
      try {
        const blob = await idbGet(blobKey(v.id));
        if (blob) { v.url = URL.createObjectURL(blob); kept.push(v); }
        else missing.push(v.fileName);
      } catch (err) {
        missing.push(v.fileName);
        importErrors.push(`读取本机视频存储失败：${err?.message || '浏览器拒绝访问'}`);
      }
    }
    state.versions = kept;
    state.cuts = state.cuts.filter((c) => kept.some((v) => v.id === c.sourceId));
    normalizeSlotsFor(state);
    ensureActiveInvariant();
    state.demoActive = false;
    if (missing.length) importErrors.push(`有 ${missing.length} 个已导入视频未能从本机存储恢复：${missing.join('、')}。`);
    realSaveState = 'saved';
    realSaveText = '已保存在本机';
  }
  if (!loaded) {
    state = makeDefaultState();
    if (parseError) importErrors.push(parseError);
    currentTab = 'review';
    soundOn = false;
    speed = 1;
    realSaveState = 'idle';
    realSaveText = '尚未保存';
  }
  state.schema = 2;
  realState = state;
  demoMode = false;
  view = 'home';
  renderAll();
  refreshWarn();
}

/* ---------- 事件绑定 ---------- */
function bindEvents() {
  el.project.addEventListener('input', (event) => {
    state.project = event.target.value.slice(0, 44);
    schedulePersist(220);
  });
  el.project.addEventListener('change', (event) => {
    let value = event.target.value.trim().slice(0, 44);
    if (!value) value = '未命名项目';
    state.project = value;
    event.target.value = value;
    schedulePersist(60);
  });

  el.importBtn.addEventListener('click', () => el.files.click());
  el.importMore.addEventListener('click', () => el.files.click());
  el.files.addEventListener('change', (event) => {
    const picked = Array.from(event.target.files || []);
    event.target.value = '';
    if (picked.length) void handleFiles(picked);
  });
  el.homeImport.addEventListener('click', () => el.files.click());
  el.homeDrop.addEventListener('click', (event) => {
    if (event.target.closest('button')) return;
    el.files.click();
  });
  el.tryDemo.addEventListener('click', () => { void enterDemo('compare'); });
  el.exitDemo.addEventListener('click', exitDemoToHome);
  el.homeBtn.addEventListener('click', goHome);
  el.continueProject.addEventListener('click', continueCurrentProject);
  el.homeHow.addEventListener('click', openHelp);
  for (const btn of [el.featureCompare, el.featureLoop, el.featureRubric, el.featureShortlist]) {
    btn.addEventListener('click', () => { void enterDemo(btn.dataset.feature || 'compare'); });
  }
  el.help.addEventListener('click', openHelp);
  el.how.addEventListener('click', openHelp);
  el.exportBtn.addEventListener('click', openExportModal);

  el.playBtn.addEventListener('click', togglePlayback);
  el.prevBtn.addEventListener('click', () => nudge(-0.04));
  el.nextBtn.addEventListener('click', () => nudge(0.04));
  el.soundBtn.addEventListener('click', toggleSound);
  el.speedSelect.addEventListener('change', (event) => setSpeed(event.target.value));
  el.soloBtn.addEventListener('click', toggleSolo);
  el.fullBtn.addEventListener('click', () => { void toggleFullscreen(); });
  document.addEventListener('fullscreenchange', updateTransportUI);
  el.seek.addEventListener('input', (event) => seekTo(Number(event.target.value)));
  el.markInBtn.addEventListener('click', markIn);
  el.markOutBtn.addEventListener('click', markOut);
  el.startInput.addEventListener('input', () => applyTrimFromInput('in', el.startInput, false));
  el.endInput.addEventListener('input', () => applyTrimFromInput('out', el.endInput, false));
  el.startInput.addEventListener('change', () => applyTrimFromInput('in', el.startInput, true));
  el.endInput.addEventListener('change', () => applyTrimFromInput('out', el.endInput, true));
  el.loopBtn.addEventListener('click', toggleLoop);
  el.clearBtn.addEventListener('click', resetSelection);
  el.keepBtn.addEventListener('click', () => openClipDialog(null));

  el.sort.addEventListener('change', (event) => {
    state.sort = ['original', 'best', 'picks'].includes(event.target.value) ? event.target.value : 'original';
    renderLibrary();
    schedulePersist(80);
  });
  el.list.addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-act]');
    if (!btn || btn.disabled) return;
    if (btn.dataset.act === 'empty-import') { el.files.click(); return; }
    const card = btn.closest('.version-card');
    const id = card?.dataset.versionId;
    if (!id) return;
    if (btn.dataset.act === 'activate') setActive(id);
    else if (btn.dataset.act === 'set-a') setSlot('A', id);
    else if (btn.dataset.act === 'set-b') setSlot('B', id);
    else if (btn.dataset.act === 'solo') soloVersion(id);
    else if (btn.dataset.act === 'remove') void removeVersion(id);
  });

  for (const btn of [el.tabReview, el.tabCuts, el.tabRecipe]) {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      if (!['review', 'cuts', 'recipe'].includes(tab)) return;
      currentTab = tab;
      renderPanel();
    });
  }

  el.panel.addEventListener('input', (event) => {
    const target = event.target;
    if (target.id === 'notes') {
      const root = target.closest('.review');
      const v = getVersion(root?.dataset.reviewVersion) || activeVersion();
      if (v) { v.notes = target.value; schedulePersist(220); }
    } else if (target.matches('[data-dim-field]')) {
      handleDimInput(target);
    } else if (target.matches('[data-param-field]')) {
      handleParamInput(target);
    }
  });
  el.panel.addEventListener('change', (event) => {
    const target = event.target;
    if (target.matches('[data-dim-field]')) normalizeDimInput(target);
    else if (target.id === 'templateSelect') applyTemplateFromSelect(target);
  });
  el.panel.addEventListener('click', (event) => {
    const btn = event.target.closest('button');
    if (!btn || btn.disabled) return;
    const act = btn.dataset.act;
    if (act === 'rate') { rateDimension(btn.dataset.dimId, Number(btn.dataset.score)); return; }
    if (act === 'clear-rating') { clearRating(btn.dataset.dimId); return; }
    if (act === 'delete-dim') { deleteDimension(btn.closest('.criterion')?.dataset.dimId); return; }
    if (btn.id === 'addDimension') { addDimension(); return; }
    if (btn.id === 'undoRating') { undoLastRating(); return; }
    if (btn.id === 'preferredToggle') { togglePreferred(); return; }
    if (btn.id === 'copyPrompt') { void copyPromptAction(); return; }
    if (btn.id === 'copyParams') { void copyParamsAction(); return; }
    if (btn.id === 'previewCuts') { openPreview(); return; }
    const cutAct = btn.dataset.cutAct;
    if (cutAct) {
      const cutId = btn.dataset.cutId;
      if (cutAct === 'locate') locateCut(cutId);
      else if (cutAct === 'edit') openClipDialog(cutId);
      else if (cutAct === 'up') moveCut(cutId, -1);
      else if (cutAct === 'down') moveCut(cutId, 1);
      else if (cutAct === 'delete') deleteCut(cutId);
    }
  });

  el.warnClose.addEventListener('click', () => {
    importErrors = [];
    refreshWarn();
  });

  el.modal.addEventListener('click', (event) => {
    if (event.target === el.modal) { closeModal(); return; }
    const btn = event.target.closest('button');
    if (!btn) return;
    if (btn.id === 'close' || btn.hasAttribute('data-close-modal')) { closeModal(); return; }
    if (btn.id === 'clipSave') { saveClipFromModal(); return; }
    if (btn.id === 'exportCutsCsv' || btn.id === 'exportReviewCsv' || btn.id === 'exportJson') { handleExportClick(btn.id); return; }
    if (!preview) return;
    if (btn.id === 'cutPreviewPlay') {
      if (preview.finished) { startPreviewClip(0); return; }
      if (preview.playing) {
        preview.playing = false;
        preview.video.pause();
        updatePreviewUI();
      } else {
        preview.playing = true;
        preview.loading = false;
        try {
          const p = preview.video.play();
          if (p && p.catch) p.catch(() => { if (preview) { preview.playing = false; updatePreviewUI('无法播放，请关闭后重试'); } });
        } catch (err) { preview.playing = false; updatePreviewUI('无法播放，请关闭后重试'); }
        updatePreviewUI();
      }
    } else if (btn.id === 'cutPreviewReplay') {
      startPreviewClip(preview.index);
    } else if (btn.id === 'cutPreviewPrev') {
      if (preview.index > 0) startPreviewClip(preview.index - 1);
    } else if (btn.id === 'cutPreviewNext') {
      if (preview.index < state.cuts.length - 1) startPreviewClip(preview.index + 1);
    }
  });
  el.modal.addEventListener('change', (event) => {
    if (event.target.id === 'clipUse') {
      const field = $('#clipCustomField');
      const isCustom = event.target.value === '自定义';
      if (field) field.hidden = !isCustom;
      if (isCustom) { const input = $('#clipCustomUse'); if (input) input.focus(); }
    }
  });
  el.modal.addEventListener('submit', (event) => {
    event.preventDefault();
    if (event.target.id === 'clipForm') saveClipFromModal();
  });
  el.modal.addEventListener('close', () => {
    stopPreview();
    activeModal = null;
    clipEditingId = null;
    el.content.innerHTML = '';
    delete el.modal.dataset.kind;
  });

  window.addEventListener('keydown', (event) => {
    if (el.modal.open) return;
    if (view !== 'studio') return;
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const target = event.target;
    const tag = target?.tagName || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION' || target?.isContentEditable) return;
    if (tag === 'BUTTON' && (event.code === 'Space' || event.key === ' ')) return;
    if (event.code === 'Space' || event.key === ' ') {
      event.preventDefault();
      togglePlayback();
      return;
    }
    const key = String(event.key || '').toLowerCase();
    if (key === 'i') { event.preventDefault(); markIn(); }
    else if (key === 'o') { event.preventDefault(); markOut(); }
    else if (key === 'l') { event.preventDefault(); toggleLoop(); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); nudge(-0.04); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); nudge(0.04); }
  });

  const hasFiles = (event) => Array.from(event.dataTransfer?.types || []).includes('Files');
  window.addEventListener('dragenter', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth += 1;
    if (view === 'home') el.homeDrop.classList.add('is-dragging');
    else el.dropOverlay.hidden = false;
  });
  window.addEventListener('dragover', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
  });
  window.addEventListener('dragleave', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      el.dropOverlay.hidden = true;
      el.homeDrop.classList.remove('is-dragging');
    }
  });
  window.addEventListener('drop', (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth = 0;
    el.dropOverlay.hidden = true;
    el.homeDrop.classList.remove('is-dragging');
    const dropped = Array.from(event.dataTransfer?.files || []);
    if (dropped.length) void handleFiles(dropped);
  });
  window.addEventListener('dragend', () => {
    dragDepth = 0;
    el.dropOverlay.hidden = true;
    el.homeDrop.classList.remove('is-dragging');
  });
  window.addEventListener('pagehide', () => { if (saveTimer) persistNow(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && saveTimer) persistNow(); });
}

for (const key of ['A', 'B', 'solo']) {
  videos[key].addEventListener('loadedmetadata', handleMediaReady);
  videos[key].addEventListener('error', handleMediaError);
}

void initApp();
})();
