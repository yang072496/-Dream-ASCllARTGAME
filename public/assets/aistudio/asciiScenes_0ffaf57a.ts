import type { Ctx } from './asciiEngine';
/** DREAM? 所有動畫。座標都以 960 寬為準，只畫圖形本身，不墊底色。t 的單位是秒。 */
type P = [number, number];
type Img = CanvasImageSource;
const TAU = Math.PI * 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const line = (c: Ctx, p: P[], w: number, col: string) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const oval = (c: Ctx, x: number, y: number, a: number, b: number, col: string) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), 0, 0, TAU); c.fill(); };
const box = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w, h); };

/** 把還沒拿走的物品從 ART 圖貼回背景上。rect = [x, y, 寬, 高] */
export function drawItem(c: Ctx, art: Img, [x, y, w, h]: number[]) { c.drawImage(art, x, y, w, h, x, y, w, h); }

/* ---------- 正立方體與跳舞小人 ---------- */
export function drawCube(c: Ctx, t: number, cx: number, cy: number, r: number) {
  const ay = t * 0.6, ax = 0.6; cy += Math.sin(t * 1.3) * 12;
  const V = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => {
    const a = x * Math.cos(ay) + z * Math.sin(ay), b = -x * Math.sin(ay) + z * Math.cos(ay);
    return [a, y * Math.cos(ax) - b * Math.sin(ax), y * Math.sin(ax) + b * Math.cos(ax)];
  })));
  [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]].forEach(f => {
    const n = [0, 1, 2].map(k => f.reduce((s, i) => s + V[i][k], 0) / 4); if (n[2] >= -0.02) return;
    const g = Math.round(138 + 117 * clamp(-n[1] * 0.75 - n[2] * 0.35 + n[0] * 0.25));
    const p = f.map(i => [cx + V[i][0] * r, cy + V[i][1] * r] as P);
    c.fillStyle = `rgb(${g},${g},${g})`; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill();
    line(c, [...p, p[0]], 17, '#A873FF');
  });
}
const POSES: P[][] = [
  [[-30, 0], [-44, -34], [30, 0], [44, -34], [-16, 78], [-26, 108], [16, 78], [26, 108]],
  [[-32, 22], [-60, 20], [32, 22], [60, 20], [-26, 74], [-44, 106], [26, 74], [44, 106]],
  [[-30, 0], [-48, -32], [30, 32], [52, 50], [-14, 80], [-18, 110], [32, 68], [48, 94]],
  [[-30, 32], [-52, 50], [30, 0], [48, -32], [-32, 68], [-48, 94], [14, 80], [18, 110]],
  [[-28, 34], [-10, 52], [28, 34], [10, 52], [-30, 72], [-22, 106], [30, 72], [22, 106]],
  [[-26, 32], [-34, 56], [26, 32], [34, 56], [-14, 78], [-18, 110], [14, 78], [18, 110]],
];
export function drawDancer(c: Ctx, beat: number, x0: number, y0: number, s: number, routine: number[], hopSize = 12) {
  const k = Math.floor(beat), f = clamp((beat - k) * 2.2), e = f * f * (3 - 2 * f), n = routine.length;
  const a = POSES[routine[k % n]], b = POSES[routine[(k + 1) % n]], hop = -Math.abs(Math.sin(beat * Math.PI)) * hopSize, lean = Math.sin(beat * Math.PI) * 6;
  const at = (x: number, y: number): P => [x0 + x * s, y0 + hop + y * s], J = a.map(([x, y], i) => at(x + (b[i][0] - x) * e, y + (b[i][1] - y) * e));
  const ch = at(lean * 0.7, 12), hip = at(0, 50), hd = at(lean, -22), w = Math.max(9, 11 * s), W = '#FFFFFF';
  line(c, [at(lean, 0), ch, hip], w, W); [[ch, 0], [ch, 2], [hip, 4], [hip, 6]].forEach(([o, i]) => line(c, [o as P, J[i as number], J[(i as number) + 1]], w, W));
  oval(c, hd[0], hd[1], 20 * s, 20 * s, W);
}

/* ---------- 整頁畫面（960×720） ---------- */
export function drawMenu(c: Ctx, t: number, bg: Img) {
  c.drawImage(bg, 0, 0); box(c, 90, 30, 780, 230, '#000'); drawCube(c, t, 480, 410, 70); // 標題由 AsciiTitle 負責
  const gap = 138, off = (t * 22) % (gap * 2);
  const wrap = Math.floor((t * 22) / (gap * 2)) * 2;
  for (let i = -2; i < 9; i++) {
    const id = i + wrap; // 每個人固定的編號，捲動時舞步不會跳掉
    drawDancer(c, t * 1.7 - id * 0.25 + 100, i * gap + gap - off + 20, 622 - Math.max(0, Math.sin(t * 3 - id * 0.7)) * 14, 0.76, STEPS[((id % 6) + 6) % 6], 8);
  }
}
export function drawLoading(c: Ctx, t: number, bg: Img, progress: number) {
  c.drawImage(bg, 0, 0); drawDancer(c, t * 2, 480, 330, 1.25, [0, 1, 2, 3, 4, 5]); box(c, 238, 518, 484 * clamp(progress), 34, '#A06CFF');
}
/** dance = 平常跳舞；stomp = 生氣跺腳；lie = 臥佛擺爛 */
export type ErrorMood = 'dance' | 'stomp' | 'lie';
export function drawError(c: Ctx, t: number, bg: Img, mood: ErrorMood = 'dance') {
  c.drawImage(bg, 0, 0);
  if (mood === 'dance') return drawDancer(c, t * 2.4, 480, 312, 1.15, [2, 3]);
  if (mood === 'stomp') {
    const col = '#FF8C8C', u = (t * 2.6) % 2, left = u < 1, k = u % 1, lift = k < 0.55 ? Math.sin((k / 0.55) * Math.PI) : 0, hit = k > 0.5 && k < 0.8;
    c.save(); c.translate(480, 440); c.scale(1.12, 1.12); c.translate(-480, -440);
    const y = 308 + (hit ? 5 : 0), hx = 480 + Math.sin(t * 22) * 5, leg = (o: number, up: number): P[] => [[480, y + 58], [480 + o * (18 + up * 20), y + 92 - up * 26], [480 + o * (22 + up * 6), y + 128 - up * 40]];
    line(c, [[480, y], [480, y + 58]], 18, col); line(c, [[480, y + 14], [438, y + 38], [470, y + 52]], 16, col); line(c, [[480, y + 14], [522, y + 38], [490, y + 52]], 16, col);
    line(c, leg(-1, left ? lift : 0), 16, col); line(c, leg(1, left ? 0 : lift), 16, col); oval(c, hx, y - 25, 30, 28, col);
    line(c, [[hx - 18, y - 38], [hx - 5, y - 26]], 9, '#1C1C1C'); line(c, [[hx + 18, y - 38], [hx + 5, y - 26]], 9, '#1C1C1C');
    if (Math.floor(t * 3) % 2) [[-1, 0], [1, 0]].forEach(([o]) => line(c, [[hx + o * 46, y - 52], [hx + o * 62, y - 70]], 10, col));
    if (hit) { const fx = 480 + (left ? -24 : 24); line(c, [[fx - 34, y + 130], [fx - 58, y + 118]], 9, '#FFFFFF'); line(c, [[fx + 34, y + 130], [fx + 58, y + 118]], 9, '#FFFFFF'); }
    c.restore(); return;
  }
  const W = '#FFFFFF', b = Math.sin(t * 1.8) * 3, kick = Math.max(0, Math.sin(t * 2.6)) * 22;
  line(c, [[300, 440], [664, 440]], 9, '#717171');                                             // 地板
  line(c, [[402, 366 + b], [440, 384 + b], [528, 414]], 15, W);                                // 身體側躺
  line(c, [[402, 372 + b], [346, 426], [362, 356 + b]], 12, W);                                // 手撐著頭
  line(c, [[420, 372 + b], [470, 372 + b], [514, 402]], 11, W);                                // 另一隻手搭在腰上
  line(c, [[528, 416], [596, 424], [656, 424]], 13, W); line(c, [[528, 410], [582, 362], [622, 408 - kick]], 13, W); // 腳翹起來抖
  oval(c, 376, 336 + b, 27, 27, W); line(c, [[364, 334 + b], [372, 334 + b]], 6, '#1C1C1C'); line(c, [[382, 334 + b], [390, 334 + b]], 6, '#1C1C1C');
}
const WIN = [[170, 330, 0.95, 1.9], [790, 330, 0.95, 2.1], [110, 560, 1.1, 2.3], [330, 565, 1.1, 2], [630, 565, 1.1, 2.2], [850, 560, 1.1, 1.8]];
const STEPS = [[0, 4, 0, 1], [2, 3, 2, 3], [1, 2, 1, 3], [4, 0, 1, 0], [3, 0, 2, 0], [0, 2, 4, 3]];
/** 彩帶：每次點小人就在 bursts 加一筆 { at: 當下的 t, seed: 隨機數 }，超過 CONFETTI_SECONDS 就移除 */
export interface Burst { at: number; seed: number }
export const CONFETTI_SECONDS = 6;
const PAPER = ['#FF8FB3', '#F2C94C', '#7CC4CF', '#A873FF', '#7FD69A', '#FF9E6B'];
export function drawConfetti(c: Ctx, t: number, bursts: Burst[]) {
  bursts.slice(-5).forEach(({ at, seed }) => {
    const u = t - at; if (u < 0 || u > CONFETTI_SECONDS) return;
    for (let i = 0; i < 70; i++) {
      const k = seed * 97 + i * 3.1, v = 150 + rnd(k) * 130, y = -40 - rnd(k + 1) * 260 + u * v; if (y < -30 || y > 740) continue;
      const x = rnd(k + 2) * 960 + Math.sin(u * (1.5 + rnd(k + 3)) + i) * 34, spin = Math.abs(Math.cos(u * (3 + rnd(k + 4) * 3) + i)), col = PAPER[i % PAPER.length];
      if (i % 4) box(c, x - 8 * spin - 3, y, 16 * spin + 6, 18, col);
      else line(c, [0, 1, 2, 3].map(n => [x + Math.sin(u * 5 + n * 1.6 + i) * 11, y + n * 17] as P), 9, col); // 長彩帶
    }
  });
}
/** 點到第幾個小人（0～5），沒點到回傳 -1 */
export function winDancerAt(x: number, y: number) { return WIN.findIndex(([a, b, s]) => Math.abs(x - a) < 66 * s && y > b - 56 * s && y < b + 122 * s); }
/** jumps[i] = 第 i 個小人上次被點的 t，會開心跳高 0.8 秒 */
export function drawWin(c: Ctx, t: number, bursts: Burst[] = [], jumps: (number | undefined)[] = []) {
  box(c, 0, 0, 960, 720, '#1C1C1C'); const k = 1 + 0.12 * Math.sin(t * 1.6);
  [[440, 240, 48], [330, 190, 64], [220, 150, 84]].forEach(([a, b, v]) => { const g = Math.round(v * k); oval(c, 480, 250, a, b, `rgb(${g},${g},${g})`); });
  drawCube(c, t, 480, 250, 86); WIN.forEach(([x, y, s, sp], i) => {
    const j = (t - (jumps[i] ?? -9)) / 0.8, up = j >= 0 && j < 1 ? Math.sin(j * Math.PI) * 60 : 0;
    drawDancer(c, up ? 0 : t * sp + i * 0.37, x, y - up, s, up ? [0, 0] : STEPS[i]);
  });
  drawConfetti(c, t, bursts);
}

/* ---------- 眼睛 ---------- */
/** 1 = 張開，0 = 閉上。每顆眼睛隨機眨眼，偶爾連眨兩下 */
export function blink(t: number, seed: number) {
  const len = 3 + rnd(seed) * 2.5, k = Math.floor((t + seed * 1.7) / len), u = (t + seed * 1.7) - k * len, s0 = 0.4 + rnd(seed + k * 7.3) * (len - 1.6);
  const one = (s: number) => { const x = (u - s) / 0.36; return x > 0 && x < 1 ? Math.abs(2 * x - 1) : 1; };
  return Math.min(one(s0), rnd(k + seed * 3) > 0.7 ? one(s0 + 0.45) : 1);
}
export function drawEye(c: Ctx, x: number, y: number, a: number, b: number, open: number, rim: string, white: string, iris: string, look: P = [0, 0], pupil = 1, rimW = 16) {
  if (open < 0.12) return line(c, [[x - a, y], [x - a * 0.5, y + b * 0.28], [x, y + b * 0.36], [x + a * 0.5, y + b * 0.28], [x + a, y]], rimW + 4, rim);
  const h = 2 * b * open, lid = () => { c.beginPath(); c.moveTo(x - a, y); c.quadraticCurveTo(x, y - h, x + a, y); c.quadraticCurveTo(x, y + h, x - a, y); c.closePath(); };
  c.save(); lid(); c.fillStyle = white; c.fill(); c.save(); c.clip(); const px = x + look[0] * a * 0.22, py = y + look[1] * b * 0.2; oval(c, px, py, b * 0.72, b * 0.72, iris); oval(c, px, py, b * 0.32 * pupil, b * 0.32 * pupil, '#000'); c.restore();
  lid(); c.strokeStyle = rim; c.lineWidth = rimW; c.lineJoin = 'round'; c.stroke(); c.restore();
}
export type Pigment = 'blue' | 'red' | 'yellow';
const BIG: Record<Pigment, [number, number, number, number, string]> = { blue: [230, 180, 160, 72, '#4C7DFF'], red: [690, 230, 190, 88, '#E5484D'], yellow: [290, 440, 180, 80, '#F2C94C'] };
/** 流血動畫總長度（秒）。結束後把該顏色設成 'gone' */
export const BLEED_SECONDS = 2.4;
/** state：undefined = 還在；數字 = 已經過幾秒（從點擊開始算）；'gone' = 已消失 */
export function drawEyesScene(c: Ctx, t: number, bg: Img, state: Partial<Record<Pigment, number | 'gone'>>, mouse: P) {
  c.drawImage(bg, 0, 0);
  (Object.keys(BIG) as Pigment[]).forEach((k, n) => {
    const st = state[k]; if (st === 'gone') return; const [x, y, a, b, col] = BIG[k];
    const d = Math.hypot(mouse[0] - x, mouse[1] - y) || 1, m = Math.min(1, d / 200), look: P = [((mouse[0] - x) / d) * m, ((mouse[1] - y) / d) * m];
    if (st === undefined) return drawEye(c, x, y, a, b, blink(t, n + 1), col, '#FFF', col, look);
    const open = st < 1.1 ? 1 + 0.18 * clamp(st / 0.15) : 1.18 * (1 - clamp((st - 1.1) / 0.5)), g = clamp((st - 0.25) / 1.1);
    drawEye(c, x, y, a, b, open, col, '#FFF', col, [0, 0], 0.55);
    for (let i = 0; i < 5; i++) { const u = (i - 2) / 2.6, bx = x + u * a, by = y + b * 0.75 * (1 - u * u), L = (70 + rnd(i + n * 9) * 90) * clamp(g * (1.1 + rnd(i * 3 + n))); if (g > 0) { line(c, [[bx, by], [bx, by + L]], 14 + rnd(i + 5) * 8, '#E5484D'); oval(c, bx, by + L, 13, 16, '#E5484D'); } }
    const gone = clamp((st - 1.6) / 0.75); if (gone > 0) for (let gy = Math.max(0, Math.floor((y - b * 1.4) / 16)); gy < Math.min(38, (y + b + 210) / 16); gy++) for (let gx = Math.floor((x - a - 24) / 8); gx < (x + a + 24) / 8; gx++) if (gx >= 0 && gx < 120 && rnd(gx * 13.7 + gy * 71.3) < gone) c.drawImage(bg, gx * 8, gy * 16, 8, 16, gx * 8, gy * 16, 8, 16);
  });
}
/** Room 3 牆上的三顆眼睛，畫在 BG_r3 上 */
export function drawRoomEyes(c: Ctx, t: number) { [[190, 200, 84, 40], [350, 190, 66, 32], [290, 350, 90, 42]].forEach(([x, y, a, b], i) => drawEye(c, x, y, a, b, blink(t, i + 5), '#E0628A', '#FFF', '#C9A0B0', [Math.sin(t * 0.5 + i), Math.cos(t * 0.37 + i)], 1, 12)); }

/* ---------- 骷髏（畫在 BG_r1 上） ---------- */
export type SkullMood = 'idle' | 'talk' | 'laugh' | 'meh' | 'shock';
export function drawSkull(c: Ctx, t: number, mood: SkullMood) {
  const W = '#FFFFFF', K = '#000000', O = '#E0B07A', m8 = Math.floor(t * 8), dx = mood === 'laugh' ? (m8 % 2 ? 8 : -8) : 0, dy = mood === 'idle' ? (Math.sin(t * Math.PI) > 0 ? 0 : -6) : 0;
  const jaw = mood === 'talk' ? (m8 % 2) * 16 : mood === 'laugh' ? (m8 % 2) * 18 : mood === 'shock' ? 22 : 0;
  c.save(); c.translate(160 + dx, 330 + dy); if (mood === 'meh') c.rotate(-0.2); c.translate(-160, -330);
  if (jaw) box(c, 134, 356, 52, 30, K); c.fillStyle = W; c.beginPath(); c.roundRect(126, 366 + jaw, 68, 34, 8); c.fill(); c.strokeStyle = O; c.lineWidth = 9; c.stroke(); if (!jaw) box(c, 126, 350, 68, 24, W);
  oval(c, 160, 318 - (mood === 'shock' ? 6 : 0), 66, 56, O); oval(c, 160, 318 - (mood === 'shock' ? 6 : 0), 56, 47, W); [144, 160, 176].forEach(x => line(c, [[x, 384 + jaw], [x, 398 + jaw]], 5, '#1C1C1C'));
  [136, 184].forEach(x => { if (mood === 'laugh') line(c, [[x - 15, 328], [x, 308], [x + 15, 328]], 10, K); else if (mood === 'meh') line(c, [[x - 16, 320], [x + 16, 320]], 12, K); else { const o = mood === 'shock' ? 1.3 : 1, b = mood === 'shock' ? 1 : blink(t, 9); b < 0.2 ? line(c, [[x - 15, 322], [x + 15, 322]], 9, K) : oval(c, x, 320, 17 * o, 19 * o * b, K); } });
  c.fillStyle = K; c.beginPath(); c.moveTo(160, 338); c.lineTo(150, 356); c.lineTo(170, 356); c.fill(); c.restore();
}

/* ---------- 接線生 ---------- */
export type OperatorMood = 'worry' | 'happy' | 'speechless' | 'gossip';
export function drawOperator(c: Ctx, t: number, mood: OperatorMood, talking: boolean) {
  box(c, 0, 0, 960, 608, '#1C1C1C'); const K = '#000000', W = '#FFFFFF', G = '#22A84A', m8 = Math.floor(t * 8) % 2;
  const sx = mood === 'worry' ? Math.sin(t * 1.6) * 12 : mood === 'happy' ? Math.sin(t * 5) * 8 : 0, z = mood === 'gossip' ? 1.06 : 1;
  c.save(); c.translate(220, 420); c.scale(z, z); c.translate(-220, -420);
  c.beginPath(); c.moveTo(50, 640); c.bezierCurveTo(60, 430, 140, 420, 220, 420); c.bezierCurveTo(300, 420, 380, 430, 390, 640); c.closePath(); c.fillStyle = '#717171'; c.fill(); c.strokeStyle = G; c.lineWidth = 12; c.stroke();
  c.translate(sx, 0); c.strokeStyle = G; c.lineWidth = 16; c.beginPath(); c.ellipse(220, 262, 110, 132, 0, Math.PI, TAU); c.stroke();
  oval(c, 220, 270, 105, 121, G); oval(c, 220, 270, 94, 110, '#AAAAAA'); [92, 308].forEach(x => { box(c, x, 240, 40, 84, G); box(c, x + 8, 248, 24, 68, W); }); line(c, [[112, 322], [126, 354], [176, 366]], 11, G);
  [184, 256].forEach((x, i) => { const o = i ? 1 : -1;
    if (mood === 'happy') line(c, [[x - 18, 268], [x, 246], [x + 18, 268]], 11, K);
    else if (mood === 'speechless') oval(c, x, 260, 8, 9, K);
    else { const lx = mood === 'gossip' ? Math.sign(Math.sin(t * 2.2)) * 9 : 0, b = blink(t, 12); b < 0.2 ? line(c, [[x - 14, 260], [x + 14, 260]], 9, K) : oval(c, x + lx, 260, 13, 17 * b, K); }
    if (mood === 'worry') line(c, [[x - 18 * o, 218], [x + 20 * o, 236]], 10, K); if (mood === 'gossip') line(c, [[x - 18, 224 - (i ? 8 : 0)], [x + 18, 224 - (i ? 8 : 0)]], 10, K); });
  if (talking) oval(c, 220, 334, 22, m8 ? 20 : 6, K); else if (mood === 'speechless') oval(c, 220, 338, 20, 26, K);
  else if (mood === 'worry') line(c, [[190, 344], [205, 332], [235, 332], [250, 344]], 10, K); else line(c, [[188, 326], [205, 342], [235, 342], [252, 326]], 10, K);
  c.restore();
  if (mood === 'happy') [0, 1, 2].forEach(i => { const u = (t * 0.6 + i / 3) % 1, x = (i % 2 ? 372 : 56) + Math.sin(u * 6 + i) * 10, y = 300 - u * 210, r = 15; c.fillStyle = '#FF7DB0'; c.beginPath(); c.arc(x - r * 0.8, y, r, 0, TAU); c.arc(x + r * 0.8, y, r, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - r * 1.75, y + 5); c.lineTo(x, y + r * 2.2); c.lineTo(x + r * 1.75, y + 5); c.fill(); });
}

/* ---------- 開花 ---------- */
export const BLOOM_SECONDS = 3;
/** sec 從 0 跑到 BLOOM_SECONDS；跑完後改回畫 BG_r3_bloom ＋ 鑰匙。形狀和位置與 BG_r3_bloom 相同，銜接時不會跳動 */
export function drawBloom(c: Ctx, sec: number) {
  const A = '#A86A80', V = '#E0628A', ease = (a: number, b: number) => { const x = clamp((sec - a) / (b - a)); return 1 - (1 - x) ** 3; };
  const pop = (a: number, b: number) => { const x = clamp((sec - a) / (b - a)); return x === 0 ? 0 : x === 1 ? 1 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };
  box(c, 0, 0, 960, 608, '#1C1C1C'); c.fillStyle = '#393939'; c.beginPath(); c.moveTo(330, 0); c.lineTo(630, 0); c.lineTo(780, 608); c.lineTo(180, 608); c.fill();
  const g = ease(0.35, 1.25), top = 420 - 240 * g, sway = Math.sin(sec * 7) * 10 * (1 - ease(1.2, 2.6));
  if (g > 0) { c.strokeStyle = A; c.lineWidth = 16; c.lineCap = 'round'; c.beginPath(); c.moveTo(480, 420); c.quadraticCurveTo(480 - sway, (420 + top) / 2, 480 + sway, top); c.stroke(); }
  const lf = ease(0.9, 1.5); if (lf > 0) [-1, 1].forEach(o => { c.beginPath(); c.moveTo(480, 370); c.quadraticCurveTo(480 + o * 80 * lf, 370 + 10 * lf, 480 + o * 100 * lf, 370 - 50 * lf); c.stroke(); });
  for (let i = 0; i < 7; i++) { const q = pop(1.25 + i * 0.13, 1.75 + i * 0.13); if (q <= 0) continue; const a = (i * TAU) / 7 - Math.PI / 2, x = 480 + sway + 106 * q * Math.cos(a), y = 180 + 106 * q * Math.sin(a), hot = i === 1 || i === 6; oval(c, x, y, 60 * q, 60 * q, hot ? V : A); oval(c, x, y, 52 * q, 52 * q, '#C6C6C6'); }
  const m = g < 1 ? g * 0.32 : 0.32 + 0.68 * pop(1.2, 2.1); if (g > 0) { oval(c, 480 + sway, Math.min(top, 420), 86 * m, 86 * m, V); oval(c, 480 + sway, Math.min(top, 420), 78 * m, 78 * m, sec < 1.2 ? '#C6C6C6' : '#000000'); }
  const k = pop(2.35, 2.85); if (k > 0) { c.save(); c.translate(480, 180); c.scale(k, k); c.translate(-480, -180); c.strokeStyle = '#F2C94C'; c.lineWidth = 15; c.beginPath(); c.arc(480, 148, 24, 0, TAU); c.stroke(); line(c, [[480, 176], [480, 236]], 15, '#F2C94C'); line(c, [[480, 206], [506, 206]], 15, '#F2C94C'); line(c, [[480, 234], [506, 234]], 15, '#F2C94C'); c.restore(); }
  if (sec > 2.3) for (let i = 0; i < 10; i++) { const u = clamp((sec - 2.3) / 0.7), a = (i * TAU) / 10, d = 190 + u * 90; if (u < 1) line(c, [[480 + d * Math.cos(a), 180 + d * Math.sin(a) * 0.8], [480 + (d + 22) * Math.cos(a), 180 + (d + 22) * Math.sin(a) * 0.8]], 9, '#F2C94C'); }
  c.fillStyle = '#8E8E8E'; c.beginPath(); c.moveTo(340, 430); c.lineTo(620, 430); c.lineTo(584, 590); c.lineTo(376, 590); c.closePath(); c.fill(); c.strokeStyle = A; c.lineWidth = 10; c.stroke(); box(c, 320, 404, 320, 40, A); box(c, 328, 412, 304, 24, '#E3E3E3');
}
