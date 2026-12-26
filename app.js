'use strict';

const el = id => document.getElementById(id);
const STORAGE_KEY = 'remote-guide.state.v1';
const LANG_KEY = 'remote-guide.language';
const MAX_MARKERS = 8;
const RECOMMENDED_MARKERS = 6;
const CARD_WIDTH = 1080;

const PALETTE = [
  { id: 'red', color: '#b83227', soft: '#fbeae8', ink: '#8f2219' },
  { id: 'green', color: '#255d47', soft: '#e6f0ec', ink: '#1c4736' },
  { id: 'blue', color: '#24557a', soft: '#e6eff6', ink: '#1a3f5c' },
  { id: 'ochre', color: '#a45f0f', soft: '#f9efe2', ink: '#7e480a' }
];
const CIRCLED_NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];

const PRESET_DEMOS = {
  tv: {
    aspect: 0.42,
    zhTitle: '客廳電視遙控器',
    zhNote: '想看電視先按 ①，等 3 秒再轉台。',
    enTitle: 'Living Room TV Remote',
    enNote: 'Press ① Power first, then wait 3 seconds.',
    markers: [
      { x: 0.16, y: 0.085, w: 0.22, h: 0.072, colorIdx: 0, zh: '開關機', zhHint: '紅點按一下', en: 'Power', enHint: 'Tap once' },
      { x: 0.13, y: 0.255, w: 0.28, h: 0.165, colorIdx: 2, zh: '調音量', zhHint: '上大聲／下小聲', en: 'Volume', enHint: 'Up / Down' },
      { x: 0.59, y: 0.255, w: 0.28, h: 0.165, colorIdx: 1, zh: '轉台', zhHint: '上下換頻道', en: 'Channel', enHint: 'Next / Prev' },
      { x: 0.62, y: 0.085, w: 0.22, h: 0.072, colorIdx: 3, zh: '靜音', zhHint: '突然沒聲按這顆', en: 'Mute', enHint: 'Sound off / on' },
      { x: 0.13, y: 0.565, w: 0.34, h: 0.085, colorIdx: 3, zh: '看 Netflix', zhHint: '紅白字這顆', en: 'Netflix', enHint: 'Open movies' }
    ]
  },
  ac: {
    aspect: 0.46,
    zhTitle: '房間冷氣遙控器',
    zhNote: '按 ① 開冷氣，② 調到 26 度最舒服。',
    enTitle: 'Bedroom AC Remote',
    enNote: 'Press ① On/Off, set ② to 26°C.',
    markers: [
      { x: 0.54, y: 0.325, w: 0.32, h: 0.105, colorIdx: 0, zh: '冷氣開關', zhHint: '開機變綠色', en: 'On / Off', enHint: 'Start or stop' },
      { x: 0.14, y: 0.325, w: 0.30, h: 0.16, colorIdx: 2, zh: '調溫度', zhHint: '按▼變冷 ▲變暖', en: 'Temp', enHint: 'Cooler / Warmer' },
      { x: 0.14, y: 0.545, w: 0.30, h: 0.082, colorIdx: 1, zh: '風量大小', zhHint: '自動／強／弱', en: 'Fan speed', enHint: 'Auto / High / Low' },
      { x: 0.54, y: 0.545, w: 0.32, h: 0.082, colorIdx: 3, zh: '定時關機', zhHint: '睡覺可按 2 小時', en: 'Sleep timer', enHint: 'Auto off later' }
    ]
  },
  box: {
    aspect: 0.40,
    zhTitle: '電視機上盒遙控器',
    zhNote: '平常只要按這幾個鍵就好。',
    enTitle: 'Set-Top Box Remote',
    enNote: 'Only use these buttons for daily TV.',
    markers: [
      { x: 0.60, y: 0.08, w: 0.24, h: 0.068, colorIdx: 0, zh: '機上盒電源', zhHint: '畫面黑掉先按它', en: 'Box Power', enHint: 'If screen is dark' },
      { x: 0.26, y: 0.24, w: 0.48, h: 0.165, colorIdx: 1, zh: '方向＋確認', zhHint: '中間 OK 按下去', en: 'Arrows + OK', enHint: 'Press center' },
      { x: 0.14, y: 0.46, w: 0.28, h: 0.085, colorIdx: 2, zh: '回首頁', zhHint: '按錯了回這裡', en: 'Home', enHint: 'Back to start' },
      { x: 0.58, y: 0.46, w: 0.28, h: 0.16, colorIdx: 3, zh: '轉台鍵', zhHint: '上下切換節目', en: 'Channel', enHint: 'Switch shows' }
    ]
  }
};

// State
const language = el('language');
const dialog = document.querySelector('dialog');
const canvas = el('cardCanvas');
const ctx = canvas.getContext('2d');

let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { langChoice ||= matchLanguage(localStorage.getItem(LANG_KEY)); } catch {}
const currentLang = () => langChoice || detectLanguage(navigator.languages, navigator.language);
const T = () => messages[currentLang()] || messages.en;
const isChinese = () => /^zh/.test(currentLang());

let state = {
  presetId: 'tv',
  hasCustomPhoto: false,
  title: '客廳電視遙控器',
  note: '想看電視先按 ①，等 3 秒再轉台。',
  theme: 'color', // 'color' | 'mono'
  maskOpacity: 60,
  showSteps: true,
  stepsAsSequence: false,
  markers: []
};
let photoCanvas = document.createElement('canvas');
let photoDataUrl = null;
let selectedId = null;
let undoStack = [];
let nextId = 1;
let lastLayout = null;
let dragState = null;
let cropMode = false;
let cropRect = null;
let pendingPhotoLostNotice = false;
let clearArmed = false;
let clearTimer = 0;
let toastTimer = 0;
let dirtyFlag = false;

window.hasUnsavedWork = () => dirtyFlag || state.hasCustomPhoto;

function clonePhotoCanvas(source) {
  const copy = document.createElement('canvas');
  copy.width = source.width || 1;
  copy.height = source.height || 1;
  copy.getContext('2d').drawImage(source, 0, 0);
  return copy;
}

function makeSnapshot() {
  return {
    json: JSON.stringify({
      presetId: state.presetId,
      hasCustomPhoto: state.hasCustomPhoto,
      title: state.title,
      note: state.note,
      theme: state.theme,
      maskOpacity: state.maskOpacity,
      showSteps: state.showSteps,
      stepsAsSequence: state.stepsAsSequence,
      markers: state.markers
    }),
    photoDataUrl,
    photoCanvasCopy: state.hasCustomPhoto ? clonePhotoCanvas(photoCanvas) : null
  };
}

function pushUndo(force = false) {
  const snap = makeSnapshot();
  const prev = undoStack[undoStack.length - 1];
  if (force || !prev || prev.json !== snap.json || prev.photoDataUrl !== snap.photoDataUrl) {
    undoStack.push(snap);
    if (undoStack.length > 20) undoStack.shift();
  }
  el('undoBtn').disabled = undoStack.length === 0;
  dirtyFlag = true;
}

function restoreSnapshot(entry) {
  try {
    const raw = typeof entry === 'string' ? entry : entry?.json;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.markers)) return false;
    cropMode = false;
    cropRect = null;
    state.presetId = parsed.presetId || state.presetId;
    state.hasCustomPhoto = Boolean(parsed.hasCustomPhoto);
    state.title = typeof parsed.title === 'string' ? parsed.title : state.title;
    state.note = typeof parsed.note === 'string' ? parsed.note : state.note;
    state.theme = parsed.theme === 'mono' ? 'mono' : 'color';
    state.maskOpacity = clamp(Number(parsed.maskOpacity) || 60, 20, 80);
    state.showSteps = parsed.showSteps !== false;
    state.stepsAsSequence = Boolean(parsed.stepsAsSequence);
    state.markers = sanitizeMarkers(parsed.markers);
    selectedId = state.markers[0]?.id ?? null;
    if (state.hasCustomPhoto && entry && entry.photoCanvasCopy) {
      photoCanvas.width = entry.photoCanvasCopy.width;
      photoCanvas.height = entry.photoCanvasCopy.height;
      photoCanvas.getContext('2d').drawImage(entry.photoCanvasCopy, 0, 0);
      photoDataUrl = entry.photoDataUrl ?? null;
    } else {
      state.hasCustomPhoto = false;
      photoDataUrl = null;
      drawPresetRemote(state.presetId);
    }
    syncInputsFromState();
    saveState();
    renderAll();
    return true;
  } catch {
    return false;
  }
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function sanitizeMarkers(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const item of list.slice(0, MAX_MARKERS)) {
    if (!item || typeof item !== 'object') continue;
    const w = clamp(Number(item.w) || 0.18, 0.07, 0.85);
    const h = clamp(Number(item.h) || 0.09, 0.045, 0.45);
    const x = clamp(Number(item.x) || 0.2, 0, 1 - w);
    const y = clamp(Number(item.y) || 0.2, 0, 1 - h);
    const id = Number.isInteger(item.id) && item.id > 0 ? item.id : nextId++;
    if (id >= nextId) nextId = id + 1;
    out.push({
      id,
      x, y, w, h,
      colorIdx: clamp(Number(item.colorIdx) || 0, 0, PALETTE.length - 1),
      label: typeof item.label === 'string' ? item.label.slice(0, 16) : '',
      hint: typeof item.hint === 'string' ? item.hint.slice(0, 24) : ''
    });
  }
  return out;
}

function saveState() {
  try {
    const payload = {
      presetId: state.presetId,
      hasCustomPhoto: state.hasCustomPhoto,
      title: state.title,
      note: state.note,
      theme: state.theme,
      maskOpacity: state.maskOpacity,
      showSteps: state.showSteps,
      stepsAsSequence: state.stepsAsSequence,
      markers: state.markers,
      photo: photoDataUrl && photoDataUrl.length <= 1200000 ? photoDataUrl : null
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Quota exceeded or restricted storage — fail softly without losing live work.
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return false;
    state.presetId = PRESET_DEMOS[parsed.presetId] ? parsed.presetId : 'tv';
    state.title = typeof parsed.title === 'string' ? parsed.title.slice(0, 28) : '';
    state.note = typeof parsed.note === 'string' ? parsed.note.slice(0, 44) : '';
    state.theme = parsed.theme === 'mono' ? 'mono' : 'color';
    state.maskOpacity = clamp(Number(parsed.maskOpacity) || 60, 20, 80);
    state.showSteps = parsed.showSteps !== false;
    state.stepsAsSequence = Boolean(parsed.stepsAsSequence);
    state.markers = sanitizeMarkers(parsed.markers);
    selectedId = state.markers[0]?.id ?? null;
    if (parsed.hasCustomPhoto && typeof parsed.photo === 'string' && parsed.photo.startsWith('data:image/')) {
      state.hasCustomPhoto = true;
      photoDataUrl = parsed.photo;
      drawPresetRemote(state.presetId); // immediate placeholder until image decodes
      decodeDataUrlToPhoto(parsed.photo);
    } else {
      if (parsed.hasCustomPhoto && !parsed.photo) {
        pendingPhotoLostNotice = true;
      }
      state.hasCustomPhoto = false;
      drawPresetRemote(state.presetId);
    }
    return true;
  } catch {
    return false;
  }
}

function applyPreset(id, recordUndo = true) {
  const demo = PRESET_DEMOS[id] || PRESET_DEMOS.tv;
  if (recordUndo && (state.markers.length || state.hasCustomPhoto)) pushUndo(true);
  cropMode = false;
  cropRect = null;
  state.presetId = id;
  state.hasCustomPhoto = false;
  photoDataUrl = null;
  const zh = isChinese();
  state.title = zh ? demo.zhTitle : demo.enTitle;
  state.note = zh ? demo.zhNote : demo.enNote;
  state.markers = demo.markers.map(m => ({
    id: nextId++,
    x: m.x, y: m.y, w: m.w, h: m.h,
    colorIdx: m.colorIdx,
    label: zh ? m.zh : m.en,
    hint: zh ? m.zhHint : m.enHint
  }));
  selectedId = state.markers[0]?.id ?? null;
  drawPresetRemote(id);
  syncInputsFromState();
  saveState();
  renderAll();
}

function showToast(msg, ms = 2400) {
  const node = el('toast');
  node.textContent = msg;
  node.hidden = false;
  try {
    if (typeof node.showPopover === 'function' && !node.matches(':popover-open')) {
      node.showPopover();
    }
  } catch {}
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    try {
      if (typeof node.hidePopover === 'function' && node.matches(':popover-open')) {
        node.hidePopover();
      }
    } catch {}
    node.hidden = true;
  }, ms);
}

// Drawing utilities
function roundRectPath(c, x, y, w, h, r) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + rad, y);
  c.arcTo(x + w, y, x + w, y + h, rad);
  c.arcTo(x + w, y + h, x, y + h, rad);
  c.arcTo(x, y + h, x, y, rad);
  c.arcTo(x, y, x + w, y, rad);
  c.closePath();
}

// Clean minimalist vector-drawn remote photos (so first load is immediately compelling & photoreal-neat)
function drawPresetRemote(id) {
  const W = 520;
  const H = id === 'ac' ? 1120 : id === 'box' ? 1280 : 1220;
  photoCanvas.width = W;
  photoCanvas.height = H;
  const c = photoCanvas.getContext('2d');

  // Subtle tabletop background
  const bgGrad = c.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, '#ddd9ce');
  bgGrad.addColorStop(1, '#cfcabd');
  c.fillStyle = bgGrad;
  c.fillRect(0, 0, W, H);

  const bx = 34, by = 22, bw = W - 68, bh = H - 44;

  // Soft cast shadow
  c.save();
  c.fillStyle = 'rgba(28, 30, 26, 0.22)';
  roundRectPath(c, bx + 10, by + 16, bw, bh, 46);
  c.fill();
  c.restore();

  if (id === 'ac') {
    // Minimal white Japanese-style AC remote
    const shellGrad = c.createLinearGradient(bx, by, bx + bw, by);
    shellGrad.addColorStop(0, '#f3f2ee');
    shellGrad.addColorStop(0.5, '#fbfbf8');
    shellGrad.addColorStop(1, '#e8e6de');
    c.fillStyle = shellGrad;
    roundRectPath(c, bx, by, bw, bh, 44);
    c.fill();
    c.strokeStyle = '#d0cec4';
    c.lineWidth = 3;
    c.stroke();

    // LCD screen
    c.fillStyle = '#c8d2c3';
    roundRectPath(c, bx + 38, by + 56, bw - 76, 232, 16);
    c.fill();
    c.strokeStyle = '#9aa694';
    c.lineWidth = 3;
    c.stroke();

    c.fillStyle = '#2c3a2d';
    c.font = '700 84px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('26°', W / 2 - 22, by + 170);
    c.font = '600 26px system-ui, sans-serif';
    c.fillText('C', W / 2 + 64, by + 148);
    c.font = '600 22px system-ui, sans-serif';
    c.textAlign = 'left';
    c.fillText('COOL  •  AUTO', bx + 62, by + 252);

    // Temp rocker (left)
    c.fillStyle = '#e6e4dc';
    roundRectPath(c, 82, 382, 134, 152, 24);
    c.fill();
    c.strokeStyle = '#c3c0b6';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#333b35';
    c.font = '700 32px system-ui, sans-serif';
    c.textAlign = 'center';
    c.fillText('▲', 149, 428);
    c.fillText('▼', 149, 492);
    c.font = '600 18px system-ui, sans-serif';
    c.fillText('TEMP', 149, 460);

    // Big power button (right)
    c.fillStyle = '#e3a857';
    roundRectPath(c, 294, 388, 138, 86, 22);
    c.fill();
    c.strokeStyle = '#c48a3b';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#2c2519';
    c.font = '700 24px system-ui, sans-serif';
    c.fillText('ON / OFF', 363, 432);

    // Row buttons
    const drawAcKey = (x, y, w, h, label) => {
      c.fillStyle = '#eae8e0';
      roundRectPath(c, x, y, w, h, 18);
      c.fill();
      c.strokeStyle = '#c9c6bc';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = '#404842';
      c.font = '600 21px system-ui, sans-serif';
      c.fillText(label, x + w / 2, y + h / 2 + 1);
    };
    drawAcKey(82, 622, 134, 70, 'FAN');
    drawAcKey(294, 622, 138, 70, 'TIMER');
    drawAcKey(82, 728, 102, 58, 'MODE');
    drawAcKey(208, 728, 102, 58, 'SWING');
    drawAcKey(330, 728, 102, 58, 'QUIET');
    drawAcKey(82, 822, 160, 58, 'SLEEP');
    drawAcKey(272, 822, 160, 58, 'RESET');
    return;
  }

  // Dark matte TV or Set-top Box remote
  const shellGrad = c.createLinearGradient(bx, by, bx + bw, by);
  shellGrad.addColorStop(0, '#2a2e2c');
  shellGrad.addColorStop(0.5, '#3b403d');
  shellGrad.addColorStop(1, '#232725');
  c.fillStyle = shellGrad;
  roundRectPath(c, bx, by, bw, bh, 48);
  c.fill();
  c.strokeStyle = '#4d534f';
  c.lineWidth = 3;
  c.stroke();

  // IR top lens hint
  c.fillStyle = '#181a19';
  c.beginPath();
  c.arc(W / 2, by + 34, 10, 0, Math.PI * 2);
  c.fill();

  const drawKey = (cx, cy, r, fill, text, fg = '#f2f1ec', size = 20) => {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.14)';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = fg;
    c.font = '700 ' + size + 'px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, cx, cy + 1);
  };
  const drawPill = (x, y, w, h, fill, text, fg = '#f2f1ec', size = 22) => {
    c.fillStyle = fill;
    roundRectPath(c, x, y, w, h, h / 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.14)';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = fg;
    c.font = '700 ' + size + 'px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, x + w / 2, y + h / 2 + 1);
  };

  if (id === 'box') {
    drawKey(136, 134, 34, '#4e5451', 'TV', '#d8dbd8', 18);
    drawKey(W - 136, 134, 36, '#c73b30', '⏻', '#fff', 26);

    // D-pad ring
    c.fillStyle = '#4e5451';
    c.beginPath();
    c.arc(W / 2, 412, 102, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.18)';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#e8e7e1';
    c.font = '700 26px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('▲', W / 2, 342);
    c.fillText('▼', W / 2, 482);
    c.fillText('◀', W / 2 - 70, 412);
    c.fillText('▶', W / 2 + 70, 412);
    drawKey(W / 2, 412, 42, '#2d3230', 'OK', '#fff', 24);

    drawPill(88, 606, 118, 62, '#535956', 'HOME', '#fff', 19);
    // CH rocker
    drawPill(314, 602, 118, 178, '#535956', '', '#fff', 22);
    c.fillStyle = '#fff';
    c.font = '700 26px system-ui, sans-serif';
    c.fillText('CH +', 373, 646);
    c.fillText('CH −', 373, 738);

    // Numeric pad
    const nums = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '∗', '0', '↩'];
    for (let i = 0; i < nums.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      drawPill(92 + col * 116, 858 + row * 82, 98, 56, '#434845', nums[i], '#e0e1dc', 24);
    }
    return;
  }

  // Standard TV / OTT Remote
  drawKey(136, 134, 38, '#c73b30', '⏻', '#fff', 28);
  drawKey(W - 136, 134, 34, '#505653', 'MUTE', '#f2f1ec', 15);

  // Volume rocker (left)
  drawPill(88, 326, 114, 176, '#505653', '', '#fff', 22);
  c.fillStyle = '#f8f8f5';
  c.font = '700 32px system-ui, sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('+', 145, 372);
  c.fillStyle = '#cfd3d0';
  c.font = '600 18px system-ui, sans-serif';
  c.fillText('VOL', 145, 414);
  c.fillStyle = '#f8f8f5';
  c.font = '700 32px system-ui, sans-serif';
  c.fillText('−', 145, 456);

  // Channel rocker (right)
  drawPill(W - 202, 326, 114, 176, '#505653', '', '#fff', 22);
  c.fillStyle = '#f8f8f5';
  c.font = '700 28px system-ui, sans-serif';
  c.fillText('▲', W - 145, 372);
  c.fillStyle = '#cfd3d0';
  c.font = '600 18px system-ui, sans-serif';
  c.fillText('CH', W - 145, 414);
  c.fillStyle = '#f8f8f5';
  c.font = '700 28px system-ui, sans-serif';
  c.fillText('▼', W - 145, 456);

  // Center indicator buttons
  drawKey(W / 2, 368, 22, '#434845', '←', '#d5d8d5', 20);
  drawKey(W / 2, 460, 22, '#434845', '⌂', '#d5d8d5', 20);

  // Streaming row
  drawPill(88, 704, 152, 66, '#f4f3ee', 'NETFLIX', '#c82026', 23);
  drawPill(W - 240, 704, 152, 66, '#f4f3ee', 'YouTube', '#2c312e', 21);

  // Small numeric keys (visually recedes behind dim mask!)
  const nums = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'TV', '0', 'INFO'];
  for (let i = 0; i < nums.length; i++) {
    const col = i % 3;
    const row = Math.floor(i / 3);
    drawPill(92 + col * 116, 822 + row * 80, 98, 52, '#424744', nums[i], '#dadbd6', nums[i].length > 2 ? 15 : 22);
  }
}

function decodeDataUrlToPhoto(dataUrl) {
  const img = new Image();
  img.onload = () => {
    const maxSide = 1400;
    const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
    photoCanvas.width = Math.max(1, Math.round(img.width * scale));
    photoCanvas.height = Math.max(1, Math.round(img.height * scale));
    const c = photoCanvas.getContext('2d');
    c.drawImage(img, 0, 0, photoCanvas.width, photoCanvas.height);
    renderCard();
  };
  img.onerror = () => {
    state.hasCustomPhoto = false;
    drawPresetRemote(state.presetId);
    renderCard();
  };
  img.setAttribute('src', dataUrl);
}

function compressPhotoForStorage() {
  const persistCanvas = document.createElement('canvas');
  const pScale = Math.min(1, 900 / Math.max(photoCanvas.width || 1, photoCanvas.height || 1));
  persistCanvas.width = Math.max(1, Math.round((photoCanvas.width || 1) * pScale));
  persistCanvas.height = Math.max(1, Math.round((photoCanvas.height || 1) * pScale));
  persistCanvas.getContext('2d').drawImage(photoCanvas, 0, 0, persistCanvas.width, persistCanvas.height);
  const compressed = persistCanvas.toDataURL('image/jpeg', 0.72);
  return compressed.length <= 1200000 ? compressed : null;
}

function rotatePhoto90() {
  if (!state.hasCustomPhoto) return;
  pushUndo(true);
  cropMode = false;
  cropRect = null;
  const oldW = photoCanvas.width || 1;
  const oldH = photoCanvas.height || 1;
  const temp = clonePhotoCanvas(photoCanvas);
  photoCanvas.width = oldH;
  photoCanvas.height = oldW;
  const c = photoCanvas.getContext('2d');
  c.save();
  c.translate(oldH, 0);
  c.rotate(Math.PI / 2);
  c.drawImage(temp, 0, 0);
  c.restore();

  // Rotate existing markers 90 deg clockwise in normalized coordinates
  for (const m of state.markers) {
    const nx = clamp(1 - m.y - m.h, 0, 1);
    const ny = clamp(m.x, 0, 1);
    const nw = clamp(m.h, 0.07, 1 - nx);
    const nh = clamp(m.w, 0.045, 1 - ny);
    m.x = nx;
    m.y = ny;
    m.w = nw;
    m.h = nh;
  }

  photoDataUrl = compressPhotoForStorage();
  saveState();
  renderAll();
  showToast(T().rotatedToast);
}

function enterCropMode() {
  if (!state.hasCustomPhoto) return;
  cropMode = true;
  cropRect = { x: 0.1, y: 0.08, w: 0.8, h: 0.84 };
  syncInputsFromState();
  renderCard(false);
  renderMobileEditBar();
}

function cancelCropMode() {
  cropMode = false;
  cropRect = null;
  syncInputsFromState();
  renderCard(false);
  renderMobileEditBar();
}

function applyCrop() {
  if (!state.hasCustomPhoto || !cropMode || !cropRect) return;
  const srcW = photoCanvas.width || 1;
  const srcH = photoCanvas.height || 1;
  const sx = Math.round(cropRect.x * srcW);
  const sy = Math.round(cropRect.y * srcH);
  const sw = Math.max(40, Math.round(cropRect.w * srcW));
  const sh = Math.max(40, Math.round(cropRect.h * srcH));
  const rx0 = sx / srcW;
  const ry0 = sy / srcH;
  const rw0 = sw / srcW;
  const rh0 = sh / srcH;

  pushUndo(true);
  const temp = clonePhotoCanvas(photoCanvas);
  photoCanvas.width = sw;
  photoCanvas.height = sh;
  photoCanvas.getContext('2d').drawImage(temp, sx, sy, sw, sh, 0, 0, sw, sh);

  // Remap existing markers into cropped space; drop markers whose center falls outside
  const remapped = [];
  for (const m of state.markers) {
    const cx = m.x + m.w / 2;
    const cy = m.y + m.h / 2;
    if (cx < rx0 || cx > rx0 + rw0 || cy < ry0 || cy > ry0 + rh0) continue;
    const nw = clamp(m.w / rw0, 0.07, 0.85);
    const nh = clamp(m.h / rh0, 0.045, 0.45);
    const nx = clamp((m.x - rx0) / rw0, 0, 1 - nw);
    const ny = clamp((m.y - ry0) / rh0, 0, 1 - nh);
    remapped.push({ ...m, x: nx, y: ny, w: nw, h: nh });
  }
  state.markers = remapped;
  if (!state.markers.some(m => m.id === selectedId)) {
    selectedId = state.markers[0]?.id ?? null;
  }

  cropMode = false;
  cropRect = null;
  photoDataUrl = compressPhotoForStorage();
  saveState();
  renderAll();
  showToast(T().croppedToast);
}

async function handleImageFile(file) {
  if (!file) return;
  try {
    let bitmap = null;
    if (typeof createImageBitmap === 'function') {
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch {
        bitmap = await createImageBitmap(file);
      }
    }
    const maxSide = 1400;
    const nextCanvas = document.createElement('canvas');
    if (bitmap) {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      nextCanvas.width = Math.max(1, Math.round(bitmap.width * scale));
      nextCanvas.height = Math.max(1, Math.round(bitmap.height * scale));
      nextCanvas.getContext('2d').drawImage(bitmap, 0, 0, nextCanvas.width, nextCanvas.height);
      if (typeof bitmap.close === 'function') bitmap.close();
    } else {
      await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = reject;
        reader.onload = () => {
          const img = new Image();
          img.onerror = reject;
          img.onload = () => {
            const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
            nextCanvas.width = Math.max(1, Math.round(img.width * scale));
            nextCanvas.height = Math.max(1, Math.round(img.height * scale));
            nextCanvas.getContext('2d').drawImage(img, 0, 0, nextCanvas.width, nextCanvas.height);
            resolve();
          };
          img.setAttribute('src', String(reader.result));
        };
        reader.readAsDataURL(file);
      });
    }

    pushUndo(true);
    cropMode = false;
    cropRect = null;
    photoCanvas.width = nextCanvas.width;
    photoCanvas.height = nextCanvas.height;
    photoCanvas.getContext('2d').drawImage(nextCanvas, 0, 0);
    photoDataUrl = compressPhotoForStorage();
    if (!photoDataUrl) showToast(T().storagePhotoSkipped, 3500);
    else showToast(T().photoLoaded);

    state.hasCustomPhoto = true;
    state.markers = [];
    selectedId = null;
    saveState();
    renderAll();
  } catch {
    showToast(T().photoError, 3200);
  }
}

// Compute balanced, collision-free label positions on left/right rails (strict aspect ratio!)
function computeCardLayout() {
  const W = CARD_WIDTH;
  const padX = 36;
  const headerH = state.note.trim() ? 174 : 122;
  const footerH = 66;
  const imgRatio = (photoCanvas.width || 520) / Math.max(1, photoCanvas.height || 1200);

  let photoW, photoH, photoX, photoY, leftRailX, rightRailX, gap, minStageH;
  if (imgRatio > 1.08) {
    // Landscape photo: strictly preserve aspect ratio without vertical stretching
    const railW = 244;
    gap = 24;
    const maxW = W - padX * 2 - railW * 2 - gap * 2;
    const maxH = 620;
    photoW = maxW;
    photoH = Math.max(120, Math.round(photoW / imgRatio));
    if (photoH > maxH) {
      photoH = maxH;
      photoW = Math.max(160, Math.round(photoH * imgRatio));
    }
    photoX = Math.round((W - photoW) / 2);
    leftRailX = padX;
    rightRailX = photoX + photoW + gap;
    minStageH = 420;
  } else {
    // Portrait or square photo: strictly preserve aspect ratio (3:4, 9:16, 1:1 all zero distortion)
    gap = 28;
    const maxW = imgRatio > 0.65 ? 430 : 376;
    const maxH = 1060;
    photoW = maxW;
    photoH = Math.max(160, Math.round(photoW / imgRatio));
    if (photoH > maxH) {
      photoH = maxH;
      photoW = Math.max(160, Math.round(photoH * imgRatio));
    }
    photoX = Math.round((W - photoW) / 2);
    leftRailX = padX;
    rightRailX = photoX + photoW + gap;
    minStageH = 520;
  }

  photoY = headerH + 14;

  // Prepare callout items
  const items = state.markers.map((m, idx) => {
    const rx = photoX + m.x * photoW;
    const ry = photoY + m.y * photoH;
    const rw = m.w * photoW;
    const rh = m.h * photoH;
    const cx = m.x + m.w / 2;
    const cy = ry + rh / 2;
    return { m, idx, rx, ry, rw, rh, cx, cy, side: cx < 0.5 ? 'left' : 'right', labelY: cy, boxH: m.hint.trim() ? 106 : 74 };
  });

  // Balance left/right sides when >= 4 markers so layout stays calm & symmetrical
  if (items.length >= 4) {
    const maxPerSide = Math.ceil(items.length / 2);
    const lefts = items.filter(it => it.side === 'left').sort((a, b) => b.cx - a.cx);
    const rights = items.filter(it => it.side === 'right').sort((a, b) => a.cx - b.cx);
    while (lefts.length > maxPerSide) {
      const moved = lefts.shift();
      moved.side = 'right';
      rights.push(moved);
    }
    while (rights.length > maxPerSide) {
      const moved = rights.shift();
      moved.side = 'left';
      lefts.push(moved);
    }
  }

  // Ensure enough height so stacked labels never clip even if markers cluster tightly
  const minGap = 20;
  const needSideHeight = side => {
    const group = items.filter(it => it.side === side);
    if (!group.length) return 0;
    return group.reduce((s, it) => s + it.boxH, 0) + minGap * (group.length - 1) + 24;
  };
  const stageH = Math.max(photoH, needSideHeight('left'), needSideHeight('right'), minStageH);
  const stageY = headerH + 14;
  const finalPhotoY = stageY + Math.round((stageH - photoH) / 2);

  // Shift marker rects if stage expanded vertically
  const deltaY = finalPhotoY - photoY;
  if (deltaY !== 0) {
    for (const it of items) {
      it.ry += deltaY;
      it.cy += deltaY;
      it.labelY += deltaY;
    }
  }

  // Iterative vertical push-apart collision avoidance per side + staggered leader-line lanes
  for (const side of ['left', 'right']) {
    const group = items.filter(it => it.side === side).sort((a, b) => a.cy - b.cy);
    if (!group.length) continue;
    const minTop = stageY + 6;
    const maxBottom = stageY + stageH - 6;

    // Initial clamp
    for (const it of group) {
      it.y = clamp(it.cy - it.boxH / 2, minTop, maxBottom - it.boxH);
    }
    // Forward push down
    for (let i = 1; i < group.length; i++) {
      const prev = group[i - 1];
      const cur = group[i];
      const minY = prev.y + prev.boxH + minGap;
      if (cur.y < minY) cur.y = minY;
    }
    // Backward pull up if overflowing bottom
    const last = group[group.length - 1];
    if (last.y + last.boxH > maxBottom) {
      last.y = maxBottom - last.boxH;
      for (let i = group.length - 2; i >= 0; i--) {
        const next = group[i + 1];
        const cur = group[i];
        const maxY = next.y - minGap - cur.boxH;
        if (cur.y > maxY) cur.y = maxY;
      }
    }
    // Final gentle safety pass
    if (group[0].y < minTop) {
      group[0].y = minTop;
      for (let i = 1; i < group.length; i++) {
        group[i].y = Math.max(group[i].y, group[i - 1].y + group[i - 1].boxH + minGap);
      }
    }
    const laneSpan = Math.max(8, gap - 12);
    for (let i = 0; i < group.length; i++) {
      const it = group[i];
      it.lx = side === 'left' ? leftRailX : rightRailX;
      it.lw = side === 'left' ? (photoX - gap - leftRailX) : (W - padX - rightRailX);
      it.anchorY = it.y + it.boxH / 2;
      const laneOffset = 6 + (group.length > 1 ? (i * laneSpan) / (group.length - 1) : laneSpan / 2);
      it.midX = side === 'left' ? photoX - laneOffset : photoX + photoW + laneOffset;
    }
  }

  const stepsItems = state.showSteps && items.length > 0 ? items : [];
  const stepsH = stepsItems.length ? (stepsItems.length > 4 ? 132 : 82) : 0;
  const totalH = stageY + stageH + 26 + (stepsH ? stepsH + 18 : 0) + footerH;

  return { W, H: totalH, padX, headerH, photoX, photoY: finalPhotoY, photoW, photoH, stageY, stageH, items, stepsY: stageY + stageH + 22, stepsH };
}

function getMarkerColors(m) {
  if (state.theme === 'mono') {
    return { color: '#1b1d1b', soft: '#f4f4f2', ink: '#111211' };
  }
  return PALETTE[m.colorIdx] || PALETTE[0];
}

function fitText(c, text, maxW, startSize, weight, minSize = 20) {
  let size = startSize;
  const family = 'system-ui, -apple-system, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
  while (size >= minSize) {
    c.font = `${weight} ${size}px ${family}`;
    if (c.measureText(text).width <= maxW) return { size, font: c.font };
    size -= 2;
  }
  return { size: minSize, font: `${weight} ${minSize}px ${family}` };
}

function renderCard(forExport = false) {
  const layout = computeCardLayout();
  lastLayout = layout;
  const { W, H, photoX, photoY, photoW, photoH, items, stepsY, stepsH } = layout;

  canvas.width = W;
  canvas.height = H;

  const isMono = state.theme === 'mono';
  const paper = isMono ? '#ffffff' : '#faf9f5';
  const ink = isMono ? '#111211' : '#212a24';
  const muted = isMono ? '#4a4a4a' : '#58635c';
  const hairline = isMono ? '#cccccc' : '#dedcd1';

  // Background paper
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, W, H);

  // Outer fine frame
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 3;
  roundRectPath(ctx, 18, 18, W - 36, H - 36, 24);
  ctx.stroke();

  // Card Title
  const titleText = state.title.trim() || T().appName;
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tf = fitText(ctx, titleText, W - 120, 56, '800', 34);
  ctx.font = tf.font;
  ctx.fillText(titleText, W / 2, 66);

  if (state.note.trim()) {
    const nf = fitText(ctx, state.note.trim(), W - 120, 30, '600', 20);
    ctx.font = nf.font;
    ctx.fillStyle = isMono ? '#2f2f2f' : '#345747';
    ctx.fillText(state.note.trim(), W / 2, 126);
  }

  // Divider line under header
  ctx.strokeStyle = hairline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(52, layout.headerH - 6);
  ctx.lineTo(W - 52, layout.headerH - 6);
  ctx.stroke();

  // Draw remote photo clipped cleanly
  ctx.save();
  roundRectPath(ctx, photoX, photoY, photoW, photoH, 20);
  ctx.clip();
  ctx.drawImage(photoCanvas, photoX, photoY, photoW, photoH);

  // Even-odd dim mask leaving chosen buttons bright & crystal clear!
  if (cropMode && !forExport && cropRect) {
    const cx = photoX + cropRect.x * photoW;
    const cy = photoY + cropRect.y * photoH;
    const cw = cropRect.w * photoW;
    const ch = cropRect.h * photoH;
    ctx.fillStyle = 'rgba(20, 24, 21, 0.62)';
    ctx.beginPath();
    ctx.rect(photoX, photoY, photoW, photoH);
    ctx.rect(cx, cy, cw, ch);
    ctx.fill('evenodd');
  } else if (items.length > 0) {
    const alpha = clamp(state.maskOpacity, 20, 80) / 100;
    ctx.fillStyle = isMono ? `rgba(255,255,255,${Math.min(0.84, alpha + 0.08)})` : `rgba(24,28,25,${alpha})`;
    ctx.beginPath();
    ctx.rect(photoX, photoY, photoW, photoH);
    for (const it of items) {
      const r = Math.min(20, Math.min(it.rw, it.rh) * 0.34);
      ctx.moveTo(it.rx + r, it.ry);
      ctx.arcTo(it.rx + it.rw, it.ry, it.rx + it.rw, it.ry + it.rh, r);
      ctx.arcTo(it.rx + it.rw, it.ry + it.rh, it.rx, it.ry + it.rh, r);
      ctx.arcTo(it.rx, it.ry + it.rh, it.rx, it.ry, r);
      ctx.arcTo(it.rx, it.ry, it.rx + it.rw, it.ry, r);
      ctx.closePath();
    }
    ctx.fill('evenodd');
  }
  ctx.restore();

  // Photo border
  ctx.strokeStyle = isMono ? '#444' : 'rgba(33,42,36,0.22)';
  ctx.lineWidth = 3;
  roundRectPath(ctx, photoX, photoY, photoW, photoH, 20);
  ctx.stroke();

  // Interactive crop overlay (never drawn on export)
  if (cropMode && !forExport && cropRect) {
    const cx = photoX + cropRect.x * photoW;
    const cy = photoY + cropRect.y * photoH;
    const cw = cropRect.w * photoW;
    const ch = cropRect.h * photoH;
    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(cx, cy, cw, ch);
    ctx.strokeStyle = '#345747';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(cx, cy, cw, ch);
    ctx.setLineDash([]);
    const corners = [
      [cx, cy], [cx + cw, cy], [cx, cy + ch], [cx + cw, cy + ch]
    ];
    for (const [hx, hy] of corners) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(hx, hy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#345747';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Leader lines first (staggered lanes with crisp white halo so they never overlap)
  for (const it of items) {
    const c = getMarkerColors(it.m);
    const startX = it.side === 'left' ? it.rx : it.rx + it.rw;
    const startY = it.cy;
    const endX = it.side === 'left' ? it.lx + it.lw : it.lx;
    const endY = it.anchorY;
    const midX = it.midX ?? (it.side === 'left' ? photoX - 18 : photoX + photoW + 18);

    const strokeElbow = (strokeStyle, width) => {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = width;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(midX, startY);
      ctx.lineTo(midX, endY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    };
    strokeElbow(paper, 11);
    strokeElbow(c.color, 5);

    // Anchor dot on cutout edge
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.arc(startX, startY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(startX, startY, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Highlight cutout rings + numbered badges + optional interactive resize handle
  for (const it of items) {
    const c = getMarkerColors(it.m);
    const r = Math.min(20, Math.min(it.rw, it.rh) * 0.34);

    // White halo ring + color ring
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    roundRectPath(ctx, it.rx, it.ry, it.rw, it.rh, r);
    ctx.stroke();

    ctx.strokeStyle = c.color;
    ctx.lineWidth = 5;
    roundRectPath(ctx, it.rx, it.ry, it.rw, it.rh, r);
    ctx.stroke();

    // Small numbered badge on upper outer corner
    const bx = it.side === 'left' ? it.rx : it.rx + it.rw;
    const by = it.ry;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx, by, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(bx, by, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(it.idx + 1), bx, by + 1);

    // Selection + resize handle (hidden on PNG export / print!)
    if (!forExport && it.m.id === selectedId) {
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 3;
      roundRectPath(ctx, it.rx - 7, it.ry - 7, it.rw + 14, it.rh + 14, r + 5);
      ctx.stroke();
      ctx.setLineDash([]);
      const hx = it.rx + it.rw;
      const hy = it.ry + it.rh;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(hx, hy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }
  }

  // Callout giant Traditional Chinese label cards
  for (const it of items) {
    const c = getMarkerColors(it.m);
    const isSel = !forExport && it.m.id === selectedId;
    ctx.fillStyle = isMono ? '#ffffff' : c.soft;
    roundRectPath(ctx, it.lx, it.y, it.lw, it.boxH, 16);
    ctx.fill();
    ctx.strokeStyle = isSel ? ink : c.color;
    ctx.lineWidth = isSel ? 5 : 3;
    ctx.stroke();

    // Accent bar on photo-facing edge
    const badgeR = 23;
    const badgeX = it.lx + 34;
    const badgeY = it.y + it.boxH / 2;
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, badgeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(it.idx + 1), badgeX, badgeY + 1);

    const textX = badgeX + badgeR + 14;
    const maxTextW = it.lx + it.lw - textX - 14;
    const labelStr = it.m.label.trim() || `${T().newButtonLabel} ${it.idx + 1}`;
    const hasHint = Boolean(it.m.hint.trim());

    ctx.textAlign = 'left';
    ctx.fillStyle = isMono ? '#111211' : ink;
    const lf = fitText(ctx, labelStr, maxTextW, 38, '800', 22);
    ctx.font = lf.font;
    ctx.fillText(labelStr, textX, hasHint ? it.y + 36 : it.y + it.boxH / 2 + 1);

    if (hasHint) {
      ctx.fillStyle = isMono ? '#3a3a3a' : c.ink;
      const hf = fitText(ctx, it.m.hint.trim(), maxTextW, 23, '600', 17);
      ctx.font = hf.font;
      ctx.fillText(it.m.hint.trim(), textX, it.y + 76);
    }
  }

  // Bottom quick-summary bar (parallel list by default; optional → sequence arrows)
  if (stepsH > 0) {
    ctx.fillStyle = isMono ? '#f4f4f2' : '#eeece3';
    roundRectPath(ctx, 44, stepsY, W - 88, stepsH, 16);
    ctx.fill();
    ctx.strokeStyle = isMono ? '#999' : '#dad7ca';
    ctx.lineWidth = 2;
    ctx.stroke();

    const parts = items.map(it => `${CIRCLED_NUMS[it.idx] || (it.idx + 1)} ${it.m.label.trim() || T().newButtonLabel}`);
    const sep = state.stepsAsSequence ? '  →  ' : '  ·  ';
    const prefix = state.stepsAsSequence ? T().stepsPrefix : T().keysListPrefix;
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (items.length <= 4) {
      const line = `${prefix}： ` + parts.join(sep);
      const sf = fitText(ctx, line, W - 128, 28, '700', 18);
      ctx.font = sf.font;
      ctx.fillText(line, W / 2, stepsY + stepsH / 2 + 1);
    } else {
      const half = Math.ceil(parts.length / 2);
      const l1 = `${prefix}： ` + parts.slice(0, half).join(sep);
      const l2 = (state.stepsAsSequence ? '→  ' : '') + parts.slice(half).join(sep);
      const sf1 = fitText(ctx, l1, W - 128, 27, '700', 18);
      const sf2 = fitText(ctx, l2, W - 128, 27, '700', 18);
      ctx.font = sf1.font;
      ctx.fillText(l1, W / 2, stepsY + 42);
      ctx.font = sf2.font;
      ctx.fillText(l2, W / 2, stepsY + 90);
    }
  }

  // Discreet footer watermark
  ctx.fillStyle = muted;
  ctx.font = '600 20px system-ui, -apple-system, "PingFang TC", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(T().cardWatermark, W / 2, H - 46);
}

// Interactive pointer hit-testing on canvas
function canvasPoint(ev) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (ev.clientX - rect.left) * (canvas.width / Math.max(1, rect.width)),
    y: (ev.clientY - rect.top) * (canvas.height / Math.max(1, rect.height))
  };
}

function insidePhoto(pt) {
  if (!lastLayout) return false;
  const { photoX, photoY, photoW, photoH } = lastLayout;
  return pt.x >= photoX && pt.x <= photoX + photoW && pt.y >= photoY && pt.y <= photoY + photoH;
}

canvas.addEventListener('pointerdown', ev => {
  if (!lastLayout) return;
  const pt = canvasPoint(ev);
  const { photoX, photoY, photoW, photoH, items } = lastLayout;

  // 0) Crop mode pointer interaction
  if (cropMode && cropRect) {
    const cx = photoX + cropRect.x * photoW;
    const cy = photoY + cropRect.y * photoH;
    const cw = cropRect.w * photoW;
    const ch = cropRect.h * photoH;
    const handles = [
      { id: 'nw', x: cx, y: cy },
      { id: 'ne', x: cx + cw, y: cy },
      { id: 'sw', x: cx, y: cy + ch },
      { id: 'se', x: cx + cw, y: cy + ch }
    ];
    for (const h of handles) {
      if (Math.hypot(pt.x - h.x, pt.y - h.y) <= 34) {
        canvas.setPointerCapture(ev.pointerId);
        dragState = { mode: 'crop', handle: h.id, startX: pt.x, startY: pt.y, orig: { ...cropRect } };
        return;
      }
    }
    if (pt.x >= cx && pt.x <= cx + cw && pt.y >= cy && pt.y <= cy + ch) {
      canvas.setPointerCapture(ev.pointerId);
      dragState = { mode: 'crop', handle: 'move', startX: pt.x, startY: pt.y, orig: { ...cropRect } };
    }
    return;
  }

  // 1) Check label cards first for quick focus
  for (const it of items) {
    if (pt.x >= it.lx && pt.x <= it.lx + it.lw && pt.y >= it.y && pt.y <= it.y + it.boxH) {
      selectedId = it.m.id;
      renderAll();
      return;
    }
  }

  // 2) Check resize handle on selected marker
  const selItem = items.find(it => it.m.id === selectedId);
  if (selItem && Math.hypot(pt.x - (selItem.rx + selItem.rw), pt.y - (selItem.ry + selItem.rh)) <= 28) {
    canvas.setPointerCapture(ev.pointerId);
    pushUndo();
    dragState = { mode: 'resize', id: selItem.m.id, startX: pt.x, startY: pt.y, orig: { ...selItem.m } };
    return;
  }

  // 3) Check existing marker body to select & move
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (pt.x >= it.rx - 8 && pt.x <= it.rx + it.rw + 8 && pt.y >= it.ry - 8 && pt.y <= it.ry + it.rh + 8) {
      selectedId = it.m.id;
      canvas.setPointerCapture(ev.pointerId);
      dragState = { mode: 'move', id: it.m.id, startX: pt.x, startY: pt.y, orig: { ...it.m }, moved: false };
      renderAll();
      return;
    }
  }

  // 4) Inside remote photo -> tap creates button cutout or drag draws exact rounded rect
  if (insidePhoto(pt)) {
    if (state.markers.length >= MAX_MARKERS) {
      showToast(T().maxMarkers);
      return;
    }
    if (ev.pointerType !== 'touch') {
      canvas.setPointerCapture(ev.pointerId);
    }
    dragState = {
      mode: 'create',
      pointerType: ev.pointerType || 'mouse',
      startX: pt.x, startY: pt.y,
      nx0: (pt.x - photoX) / photoW,
      ny0: (pt.y - photoY) / photoH,
      createdId: null
    };
  }
});

// Prevent page scroll on touch ONLY while actively moving/resizing a marker or cropping
canvas.addEventListener('touchmove', ev => {
  if (dragState && (dragState.mode === 'move' || dragState.mode === 'resize' || dragState.mode === 'crop')) {
    ev.preventDefault();
  }
}, { passive: false });

canvas.addEventListener('pointermove', ev => {
  if (!dragState || !lastLayout) return;
  const pt = canvasPoint(ev);
  const { photoX, photoY, photoW, photoH } = lastLayout;
  const dxN = (pt.x - dragState.startX) / photoW;
  const dyN = (pt.y - dragState.startY) / photoH;

  if (dragState.mode === 'crop' && cropRect) {
    const o = dragState.orig;
    const minSize = 0.15;
    if (dragState.handle === 'move') {
      cropRect.x = clamp(o.x + dxN, 0, 1 - o.w);
      cropRect.y = clamp(o.y + dyN, 0, 1 - o.h);
    } else {
      let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
      if (dragState.handle.includes('w')) x0 = clamp(o.x + dxN, 0, x1 - minSize);
      if (dragState.handle.includes('e')) x1 = clamp(o.x + o.w + dxN, x0 + minSize, 1);
      if (dragState.handle.includes('n')) y0 = clamp(o.y + dyN, 0, y1 - minSize);
      if (dragState.handle.includes('s')) y1 = clamp(o.y + o.h + dyN, y0 + minSize, 1);
      cropRect = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    }
    renderCard(false);
    return;
  }

  if (dragState.mode === 'move') {
    if (!dragState.moved && Math.hypot(pt.x - dragState.startX, pt.y - dragState.startY) < 6) return;
    if (!dragState.moved) { pushUndo(); dragState.moved = true; }
    const m = state.markers.find(x => x.id === dragState.id);
    if (!m) return;
    m.x = clamp(dragState.orig.x + dxN, 0, 1 - m.w);
    m.y = clamp(dragState.orig.y + dyN, 0, 1 - m.h);
    renderCard();
  } else if (dragState.mode === 'resize') {
    const m = state.markers.find(x => x.id === dragState.id);
    if (!m) return;
    m.w = clamp(dragState.orig.w + dxN, 0.08, 1 - m.x);
    m.h = clamp(dragState.orig.h + dyN, 0.05, 1 - m.y);
    renderCard();
  } else if (dragState.mode === 'create') {
    if (dragState.pointerType === 'touch') return; // Touch drag scrolls page cleanly; tap creates marker
    const dist = Math.hypot(pt.x - dragState.startX, pt.y - dragState.startY);
    if (dist < 16 && !dragState.createdId) return;
    const nx1 = clamp((pt.x - photoX) / photoW, 0, 1);
    const ny1 = clamp((pt.y - photoY) / photoH, 0, 1);
    const x = Math.min(dragState.nx0, nx1);
    const y = Math.min(dragState.ny0, ny1);
    const w = Math.max(0.08, Math.abs(nx1 - dragState.nx0));
    const h = Math.max(0.05, Math.abs(ny1 - dragState.ny0));
    if (!dragState.createdId) {
      pushUndo();
      const idx = state.markers.length;
      const m = {
        id: nextId++,
        x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y),
        colorIdx: idx % PALETTE.length,
        label: '',
        hint: ''
      };
      state.markers.push(m);
      dragState.createdId = m.id;
      selectedId = m.id;
    } else {
      const m = state.markers.find(k => k.id === dragState.createdId);
      if (m) {
        m.x = x; m.y = y;
        m.w = Math.min(w, 1 - x);
        m.h = Math.min(h, 1 - y);
      }
    }
    renderCard();
  }
});

function finishPointer(ev) {
  if (!dragState || !lastLayout) return;
  const ds = dragState;
  dragState = null;
  if (canvas.hasPointerCapture?.(ev.pointerId)) {
    try { canvas.releasePointerCapture(ev.pointerId); } catch {}
  }
  if (ev.type === 'pointercancel') return;
  if (ds.mode === 'crop') return;
  if (ds.mode === 'create' && !ds.createdId) {
    // Simple tap -> place crisp button cutout centered on tap
    pushUndo();
    const w = 0.24, h = 0.082;
    const x = clamp(ds.nx0 - w / 2, 0, 1 - w);
    const y = clamp(ds.ny0 - h / 2, 0, 1 - h);
    const m = {
      id: nextId++,
      x, y, w, h,
      colorIdx: state.markers.length % PALETTE.length,
      label: '',
      hint: ''
    };
    state.markers.push(m);
    selectedId = m.id;
  }
  saveState();
  renderAll();
  if (ds.mode === 'create') {
    if (window.innerWidth <= 900) {
      const mInput = el('mobileLabelInput');
      if (mInput) {
        mInput.focus();
        try { mInput.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch {}
      }
    } else {
      const input = document.querySelector(`.marker-item[data-id="${selectedId}"] .marker-label-input`);
      if (input) input.focus({ preventScroll: true });
    }
  }
}

canvas.addEventListener('pointerup', finishPointer);
canvas.addEventListener('pointercancel', finishPointer);

// Build quick label chips for single-tap editing (desktop + mobile inline bar)
function applyQuickLabel(label) {
  if (!state.markers.length) {
    if (state.markers.length >= MAX_MARKERS) return;
    pushUndo();
    const m = { id: nextId++, x: 0.36, y: 0.2, w: 0.26, h: 0.085, colorIdx: 0, label, hint: '' };
    state.markers.push(m);
    selectedId = m.id;
  } else {
    const target = state.markers.find(m => m.id === selectedId) || state.markers[state.markers.length - 1];
    pushUndo();
    target.label = label.slice(0, 16);
    selectedId = target.id;
  }
  saveState();
  renderAll();
}

function renderQuickChips() {
  const chips = T().quickChips.split(',').map(s => s.trim()).filter(Boolean);
  for (const barId of ['quickLabelBar', 'mobileQuickChips']) {
    const bar = el(barId);
    if (!bar) continue;
    bar.replaceChildren();
    for (const label of chips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-chip';
      btn.textContent = label;
      btn.onclick = () => applyQuickLabel(label);
      bar.append(btn);
    }
  }
}

function renderMobileEditBar() {
  const bar = el('mobileEditBar');
  if (!bar) return;
  const idx = state.markers.findIndex(m => m.id === selectedId);
  if (cropMode || idx === -1) {
    bar.hidden = true;
    return;
  }
  const m = state.markers[idx];
  const c = getMarkerColors(m);
  bar.hidden = false;
  const badge = el('mobileBadge');
  badge.textContent = String(idx + 1);
  badge.style.background = c.color;
  const input = el('mobileLabelInput');
  input.placeholder = T().markerPlaceholder;
  if (document.activeElement !== input) {
    input.value = m.label;
  }
  el('mobileDelBtn').setAttribute('aria-label', T().deleteMarker);
}

function makeIconSvg(paths) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of paths) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

function renderMarkerList() {
  const list = el('markerList');
  const countBadge = el('markerCount');
  countBadge.textContent = `${state.markers.length} / ${RECOMMENDED_MARKERS}`;
  countBadge.classList.toggle('over', state.markers.length > RECOMMENDED_MARKERS);
  el('emptyMarkers').hidden = state.markers.length > 0;
  el('undoBtn').disabled = undoStack.length === 0;

  list.replaceChildren();
  const t = T();
  state.markers.forEach((m, idx) => {
    const c = getMarkerColors(m);
    const row = document.createElement('div');
    row.className = 'marker-item' + (m.id === selectedId ? ' selected' : '');
    row.dataset.id = String(m.id);

    const top = document.createElement('div');
    top.className = 'marker-top';

    const badge = document.createElement('button');
    badge.type = 'button';
    badge.className = 'marker-badge';
    badge.style.background = c.color;
    badge.textContent = String(idx + 1);
    badge.setAttribute('aria-label', `${t.newButtonLabel} ${idx + 1}`);
    badge.onclick = () => { selectedId = m.id; renderAll(); };

    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.className = 'marker-label-input';
    labelInput.maxLength = 16;
    labelInput.value = m.label;
    labelInput.placeholder = t.markerPlaceholder;
    labelInput.onfocus = () => {
      if (selectedId !== m.id) {
        selectedId = m.id;
        for (const n of list.children) n.classList.toggle('selected', n === row);
        renderCard();
      }
    };
    labelInput.oninput = () => {
      m.label = labelInput.value;
      dirtyFlag = true;
      saveState();
      renderCard();
    };

    top.append(badge, labelInput);

    const sub = document.createElement('div');
    sub.className = 'marker-sub-row';

    const hintInput = document.createElement('input');
    hintInput.type = 'text';
    hintInput.className = 'marker-hint-input';
    hintInput.maxLength = 24;
    hintInput.value = m.hint;
    hintInput.placeholder = t.hintPlaceholder;
    hintInput.oninput = () => {
      m.hint = hintInput.value;
      dirtyFlag = true;
      saveState();
      renderCard();
    };

    const swatches = document.createElement('div');
    swatches.className = 'swatch-row';
    if (state.theme !== 'mono') {
      PALETTE.forEach((p, ci) => {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'swatch' + (m.colorIdx === ci ? ' active' : '');
        sw.style.background = p.color;
        sw.setAttribute('aria-label', p.id);
        sw.onclick = () => {
          pushUndo();
          m.colorIdx = ci;
          selectedId = m.id;
          saveState();
          renderAll();
        };
        swatches.append(sw);
      });
    }

    const tools = document.createElement('div');
    tools.className = 'marker-tools';

    const up = document.createElement('button');
    up.type = 'button';
    up.className = 'icon-btn';
    up.disabled = idx === 0;
    up.setAttribute('aria-label', t.moveUp);
    up.append(makeIconSvg(['M12 19V5', 'M6 11l6-6 6 6']));
    up.onclick = () => {
      if (idx === 0) return;
      pushUndo();
      [state.markers[idx - 1], state.markers[idx]] = [state.markers[idx], state.markers[idx - 1]];
      selectedId = m.id;
      saveState();
      renderAll();
    };

    const down = document.createElement('button');
    down.type = 'button';
    down.className = 'icon-btn';
    down.disabled = idx === state.markers.length - 1;
    down.setAttribute('aria-label', t.moveDown);
    down.append(makeIconSvg(['M12 5v14', 'M6 13l6 6 6-6']));
    down.onclick = () => {
      if (idx >= state.markers.length - 1) return;
      pushUndo();
      [state.markers[idx + 1], state.markers[idx]] = [state.markers[idx], state.markers[idx + 1]];
      selectedId = m.id;
      saveState();
      renderAll();
    };

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn del';
    del.setAttribute('aria-label', t.deleteMarker);
    del.append(makeIconSvg(['M6 6l12 12', 'M18 6L6 18']));
    del.onclick = () => {
      pushUndo();
      state.markers.splice(idx, 1);
      if (selectedId === m.id) selectedId = state.markers[Math.min(idx, state.markers.length - 1)]?.id ?? null;
      saveState();
      renderAll();
      showToast(T().deletedMarker);
    };

    tools.append(up, down, del);
    sub.append(hintInput, swatches, tools);
    row.append(top, sub);
    list.append(row);
  });
}

function syncInputsFromState() {
  el('cardTitle').value = state.title;
  el('cardNote').value = state.note;
  el('showSteps').checked = state.showSteps;
  el('stepsAsSequence').checked = state.stepsAsSequence;
  el('stepsSeqRow').hidden = !state.showSteps;
  el('maskOpacity').value = String(state.maskOpacity);
  el('maskValue').textContent = state.maskOpacity + '%';
  el('themeColor').classList.toggle('active', state.theme === 'color');
  el('themeMono').classList.toggle('active', state.theme === 'mono');
  for (const pid of ['tv', 'ac', 'box']) {
    const btn = el('preset' + pid[0].toUpperCase() + pid.slice(1));
    btn.classList.toggle('active', !state.hasCustomPhoto && state.presetId === pid);
  }
  const photoTools = el('photoTools');
  if (photoTools) {
    photoTools.hidden = !state.hasCustomPhoto;
    el('rotateBtn').hidden = cropMode;
    el('cropBtn').hidden = cropMode;
    el('cropApplyBtn').hidden = !cropMode;
    el('cropCancelBtn').hidden = !cropMode;
  }
  const hint = el('stageHint');
  if (hint) {
    hint.textContent = cropMode ? T().cropHint : T().canvasHint;
  }
}

function renderAll() {
  renderCard(false);
  renderMarkerList();
  renderMobileEditBar();
  syncInputsFromState();
}

// Export clean 1080px PNG (without selection handles!)
function getExportBlob() {
  return new Promise((resolve, reject) => {
    renderCard(true);
    canvas.toBlob(blob => {
      renderCard(false);
      if (blob) resolve(blob);
      else reject(Error('PNG export failed'));
    }, 'image/png');
  });
}

function exportFilename() {
  const safe = (state.title.trim() || 'remote-guide').replace(/[\\/:*?"<>|\s]+/g, '-').slice(0, 24);
  const stamp = new Date().toISOString().slice(0, 10);
  return `${safe}-${stamp}.png`;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.setAttribute('download', filename);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// Wire controls
el('uploadBtn').onclick = () => el('photoInput').click();
el('cameraBtn').onclick = () => el('cameraInput').click();
el('photoInput').onchange = ev => {
  handleImageFile(ev.target.files?.[0]);
  ev.target.value = '';
};
el('cameraInput').onchange = ev => {
  handleImageFile(ev.target.files?.[0]);
  ev.target.value = '';
};

el('presetTv').onclick = () => applyPreset('tv');
el('presetAc').onclick = () => applyPreset('ac');
el('presetBox').onclick = () => applyPreset('box');

el('rotateBtn').onclick = () => rotatePhoto90();
el('cropBtn').onclick = () => enterCropMode();
el('cropApplyBtn').onclick = () => applyCrop();
el('cropCancelBtn').onclick = () => cancelCropMode();

el('mobileLabelInput').oninput = () => {
  const m = state.markers.find(item => item.id === selectedId);
  if (!m) return;
  m.label = el('mobileLabelInput').value;
  dirtyFlag = true;
  saveState();
  renderCard(false);
  const sideInput = document.querySelector(`.marker-item[data-id="${selectedId}"] .marker-label-input`);
  if (sideInput && sideInput.value !== m.label) sideInput.value = m.label;
};
el('mobileDelBtn').onclick = () => {
  const idx = state.markers.findIndex(m => m.id === selectedId);
  if (idx === -1) return;
  pushUndo();
  state.markers.splice(idx, 1);
  selectedId = state.markers[Math.min(idx, state.markers.length - 1)]?.id ?? null;
  saveState();
  renderAll();
  showToast(T().deletedMarker);
};
el('mobileDoneBtn').onclick = () => {
  el('mobileLabelInput').blur();
};

el('cardTitle').oninput = () => {
  state.title = el('cardTitle').value;
  dirtyFlag = true;
  saveState();
  renderCard(false);
};
el('cardNote').oninput = () => {
  state.note = el('cardNote').value;
  dirtyFlag = true;
  saveState();
  renderCard(false);
};
el('themeColor').onclick = () => {
  pushUndo();
  state.theme = 'color';
  saveState();
  renderAll();
};
el('themeMono').onclick = () => {
  pushUndo();
  state.theme = 'mono';
  saveState();
  renderAll();
};
el('showSteps').onchange = () => {
  pushUndo();
  state.showSteps = el('showSteps').checked;
  el('stepsSeqRow').hidden = !state.showSteps;
  saveState();
  renderCard(false);
};
el('stepsAsSequence').onchange = () => {
  pushUndo();
  state.stepsAsSequence = el('stepsAsSequence').checked;
  saveState();
  renderCard(false);
};
el('maskOpacity').oninput = () => {
  state.maskOpacity = clamp(Number(el('maskOpacity').value) || 60, 20, 80);
  el('maskValue').textContent = state.maskOpacity + '%';
  dirtyFlag = true;
  saveState();
  renderCard(false);
};

el('undoBtn').onclick = () => {
  const prev = undoStack.pop();
  if (prev) restoreSnapshot(prev);
};

function resetClearArm() {
  clearArmed = false;
  clearTimeout(clearTimer);
  el('clearBtn').classList.remove('armed');
  el('clearBtnText').textContent = T().clear;
}

el('clearBtn').onclick = () => {
  if (!state.markers.length) return;
  if (!clearArmed) {
    clearArmed = true;
    el('clearBtn').classList.add('armed');
    el('clearBtnText').textContent = T().clearConfirm;
    clearTimeout(clearTimer);
    clearTimer = setTimeout(resetClearArm, 3500);
    return;
  }
  resetClearArm();
  pushUndo();
  state.markers = [];
  selectedId = null;
  saveState();
  renderAll();
  showToast(T().cleared);
};

el('downloadBtn').onclick = async () => {
  if (!state.markers.length) {
    showToast(T().emptyExportHint, 3000);
    return;
  }
  try {
    const blob = await getExportBlob();
    triggerBlobDownload(blob, exportFilename());
    showToast(T().downloaded);
  } catch {
    showToast(T().photoError);
  }
};

el('shareBtn').onclick = async () => {
  if (!state.markers.length) {
    showToast(T().emptyExportHint, 3000);
    return;
  }
  try {
    const blob = await getExportBlob();
    const filename = exportFilename();
    const file = typeof File === 'function' ? new File([blob], filename, { type: 'image/png' }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] }) && typeof navigator.share === 'function') {
      try {
        await navigator.share({ files: [file], title: state.title || T().appName });
        showToast(T().sharedImage);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    if (typeof ClipboardItem === 'function' && navigator.clipboard && navigator.clipboard.write) {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        showToast(T().copiedImage, 3000);
        return;
      } catch { /* fall through to download */ }
    }
    triggerBlobDownload(blob, filename);
    showToast(T().shareFallback, 3000);
  } catch {
    showToast(T().photoError);
  }
};

el('printBtn').onclick = () => {
  if (!state.markers.length) {
    showToast(T().emptyExportHint, 3000);
    return;
  }
  renderCard(true);
  window.print();
  setTimeout(() => renderCard(false), 300);
};

window.addEventListener('keydown', ev => {
  const tag = document.activeElement?.tagName;
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && ev.key.toLowerCase() === 'z' && !typing) {
    const prev = undoStack.pop();
    if (prev) {
      ev.preventDefault();
      restoreSnapshot(prev);
    }
  } else if (ev.key === 'Escape' && cropMode) {
    cancelCropMode();
  } else if (ev.key === 'Escape' && clearArmed) {
    resetClearArm();
  } else if ((ev.key === 'Delete' || ev.key === 'Backspace') && !typing && selectedId !== null && !dialog.open) {
    const idx = state.markers.findIndex(m => m.id === selectedId);
    if (idx !== -1) {
      ev.preventDefault();
      pushUndo();
      state.markers.splice(idx, 1);
      selectedId = state.markers[Math.min(idx, state.markers.length - 1)]?.id ?? null;
      saveState();
      renderAll();
      showToast(T().deletedMarker);
    }
  }
});

// Header, language & help dialog wiring
el('version').textContent = RELEASE + ' · Beta';
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function translate() {
  const code = currentLang();
  const t = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appName;
  language.options[0].textContent = t.auto;
  language.value = langChoice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    const node = el(id);
    if (node) node.setAttribute('aria-label', t[id]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    if (t[node.dataset.text]) node.textContent = t[node.dataset.text];
  }
  if (!clearArmed) el('clearBtnText').textContent = t.clear;
  else el('clearBtnText').textContent = t.clearConfirm;
  renderQuickChips();
  renderAll();
}

language.onchange = () => {
  langChoice = matchLanguage(language.value);
  try {
    if (langChoice) localStorage.setItem(LANG_KEY, langChoice);
    else localStorage.removeItem(LANG_KEY);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
  if (!dirtyFlag && !state.hasCustomPhoto && PRESET_DEMOS[state.presetId]) {
    applyPreset(state.presetId, false);
  }
};

window.addEventListener('languagechange', () => { if (!langChoice) translate(); });
el('help').onclick = () => dialog.showModal();

// Initialize state
if (!loadState()) {
  applyPreset('tv', false);
}
translate();
if (pendingPhotoLostNotice) {
  pendingPhotoLostNotice = false;
  showToast(T().photoNotPersisted, 4200);
}
