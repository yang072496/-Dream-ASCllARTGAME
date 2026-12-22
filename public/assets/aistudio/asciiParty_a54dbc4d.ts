import type { Ctx, Theme } from './asciiEngine';
import { drawCube, drawDancer, drawConfetti, CONFETTI_SECONDS, type Burst } from './asciiScenes';
/** DREAM? 小人彩蛋。兩個 class 都自己記住狀態和時間，用 useRef 保存一份即可，不需要放進 React state。 */
type P = [number, number];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const now = () => performance.now() / 1000;
const line = (c: Ctx, p: P[], w: number, col: string) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const oval = (c: Ctx, x: number, y: number, a: number, b: number, col: string) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), 0, 0, Math.PI * 2); c.fill(); };

const STEPS = [[0, 4, 0, 1], [2, 3, 2, 3], [1, 2, 1, 3], [4, 0, 1, 0], [3, 0, 2, 0], [0, 2, 4, 3]];
const HOME = [[170, 330, 0.95, 1.9], [790, 330, 0.95, 2.1], [110, 560, 1.1, 2.3], [330, 565, 1.1, 2], [630, 565, 1.1, 2.2], [850, 560, 1.1, 1.8]];

/** 有眼睛的小人。joints = 左肘 左手 右肘 右手 左膝 左腳 右膝 右腳，以脖子為原點 */
function figure(c: Ctx, x: number, y: number, s: number, joints: P[], look: P, mouth: boolean, lean = 0, flat = 0) {
  const at = (a: number, b: number): P => [x + a * s * (1 + flat * 0.5), y + 110 * s - (110 - b) * s * (1 - flat * 0.45)], J = joints.map(([a, b]) => at(a, b)), w = 11 * s, W = '#FFFFFF';
  const neck = at(lean, 0), chest = at(lean * 0.7, 12), hip = at(0, 50), [hx, hy] = at(lean + look[0] * 5, -26);
  line(c, [neck, chest, hip], w, W); line(c, [chest, J[0], J[1]], w, W); line(c, [chest, J[2], J[3]], w, W); line(c, [hip, J[4], J[5]], w, W); line(c, [hip, J[6], J[7]], w, W);
  oval(c, hx, hy, 29 * s, 27 * s, W);
  [-11, 11].forEach(o => oval(c, hx + (o + look[0] * 9) * s, hy + (-3 + look[1] * 8) * s, 6 * s, 8 * s, '#000'));
  if (mouth) oval(c, hx + look[0] * 6 * s, hy + (15 + look[1] * 4) * s, 7 * s, 6 * s, '#000');
}
const STAND: P[] = [[-22, 34], [-24, 60], [22, 34], [24, 60], [-12, 80], [-16, 110], [12, 80], [16, 110]];
const run = (u: number, d: number): P[] => { const a = Math.sin(u) * 30, b = Math.cos(u) * 16; return [[-26, -14], [-20 + b, -52], [26, -14], [20 - b, -52], [a * 0.8 + d * 8, 78 - Math.max(0, a) * 0.4], [a * 1.3 - d * 10, 108 - Math.max(0, a)], [-a * 0.8 + d * 8, 78 - Math.max(0, -a) * 0.4], [-a * 1.3 - d * 10, 108 - Math.max(0, -a)]]; };

/** 被拍扁：先噴開，再留下一攤 */
function splat(c: Ctx, x: number, y: number, age: number, seed: number) {
  const R = '#E5484D', g = 1 - (1 - clamp(age / 0.22)) ** 3, cy = y + 70;
  for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2 + rnd(seed + i), L = (46 + rnd(seed * 3 + i) * 52) * g; line(c, [[x, cy], [x + Math.cos(a) * L, cy + Math.sin(a) * L * 0.55]], 15 - (i % 3) * 3, R); oval(c, x + Math.cos(a) * L * 1.12, cy + Math.sin(a) * L * 0.62, 9 + (i % 3) * 2, 9, R); }
  oval(c, x, cy, 48 * g, 27 * g, R);
  if (age < 0.9) for (let i = 0; i < 16; i++) { const a = rnd(seed + i * 5) * Math.PI * 2, v = 130 + rnd(seed + i * 9) * 230; oval(c, x + Math.cos(a) * v * age, cy + Math.sin(a) * v * age + 420 * age * age, 9 * (1 - age * 0.7), 10 * (1 - age * 0.7), R); }
}

export type PartyStage = 'dance' | 'stare' | 'panic' | 'end';
/** 每次點擊的結果，用來決定播放什麼聲音 */
export type PartyHit = { type: 'none' } | { type: 'cube' } | { type: 'poke' | 'splat'; index: number; stage: PartyStage; dead: number };
interface Guy { x: number; y: number; vx: number; vy: number; s: number; hits: number; limit: number; deadAt: number; pokedAt: number; wall: number; turn: number }

/** 全部消失後換上的紅色配色 */
export const RED_THEME: Theme = { bg: '#22060A', dim: '#6A141E', main: '#D9363F', bright: '#FF7A7A' };

export class WinParty {
  private guys: Guy[] = HOME.map(([x, y, s]) => ({ x, y, s, vx: 0, vy: 0, hits: 0, limit: 4 + Math.floor(Math.random() * 3), deadAt: 0, pokedAt: -9, wall: 0, turn: 0 }));
  private bursts: Burst[] = []; private mouse: P = [480, 360]; private last = now(); private born = now(); private endAt = 0;
  /** 換場時通知外面，用來切換音樂；到 'end' 時把 theme 換成 RED_THEME */
  onStage?: (s: PartyStage) => void;
  get dead() { return this.guys.filter(g => g.deadAt).length; }
  /** 0 個 = 跳舞；1～2 個 = 停下來看你；3 個以上 = 逃命；全部 = 結束 */
  get stage(): PartyStage { const d = this.dead; return d === 0 ? 'dance' : d < 3 ? 'stare' : d < this.guys.length ? 'panic' : 'end'; }
  /** 滑鼠移動或手指按下時呼叫，座標換算成 960×720 */
  look(x: number, y: number) { this.mouse = [x, y]; }
  click(x: number, y: number): PartyHit {
    this.look(x, y); const t = now(), before = this.stage; let best = -1, bd = 1e9;
    this.guys.forEach((g, i) => { if (g.deadAt) return; const pad = before === 'panic' ? 26 : 0, dx = Math.abs(x - g.x), dy = y - g.y; if (dx < 66 * g.s + pad && dy > -56 * g.s - pad && dy < 122 * g.s + pad) { const d = Math.hypot(dx, dy - 30); if (d < bd) { bd = d; best = i; } } });
    if (best < 0) return Math.abs(x - 480) < 140 && Math.abs(y - 250) < 140 ? { type: 'cube' } : { type: 'none' };
    const g = this.guys[best]; g.hits++; g.pokedAt = t;
    if (g.hits <= g.limit) { if (before === 'dance') this.bursts.push({ at: t - this.born, seed: Math.random() * 99 }); return { type: 'poke', index: best, stage: before, dead: this.dead }; }
    g.deadAt = t; const st = this.stage;
    if (st === 'panic' && before !== 'panic') this.guys.forEach(o => { const a = Math.random() * 6.28; o.vx = Math.cos(a) * 250; o.vy = Math.sin(a) * 150; });
    if (st === 'end') this.endAt = t;
    if (st !== before) this.onStage?.(st);
    return { type: 'splat', index: best, stage: st, dead: this.dead };
  }
  private move(g: Guy, i: number, t: number, dt: number) {
    if (t - g.pokedAt < 0.35) return; // 被點到會愣一下，比較好點
    if (g.wall > t) return;           // 正在拍打牆壁
    const [mx, my] = this.mouse, dx = g.x - mx, dy = g.y + 30 - my, d = Math.hypot(dx, dy) || 1;
    if (d < 230) { g.vx += (dx / d) * 900 * dt; g.vy += (dy / d) * 600 * dt; }
    const cx = (g.x - 480) / 230, cy = (g.y - 215) / 235, q = Math.hypot(cx, cy) || 1; if (q < 1) { g.vx += (cx / q) * 1700 * dt; g.vy += (cy / q) * 1700 * dt; }
    if (t > g.turn) { g.turn = t + 0.5 + Math.random(); g.vx += (Math.random() - 0.5) * 260; g.vy += (Math.random() - 0.5) * 200; }
    const v = Math.hypot(g.vx, g.vy) || 1, want = clamp(v, 210, 330); g.vx *= want / v; g.vy *= want / v;
    g.x += g.vx * dt; g.y += g.vy * dt;
    if (g.x < 52 || g.x > 908) { g.x = clamp(g.x, 52, 908); g.vx = (g.x < 480 ? 1 : -1) * 260; g.wall = t + 0.55 + rnd(i + t) * 0.5; }
    if (g.y < 64 || g.y > 588) { g.y = clamp(g.y, 64, 588); g.vy = (g.y < 300 ? 1 : -1) * 170; }
  }
  /** 傳給 <AsciiScene draw={party.draw} fps={12} height={720} /> */
  draw = (c: Ctx) => {
    const t = now(), dt = Math.min(0.15, t - this.last), e = t - this.born, st = this.stage; this.last = t; const [mx, my] = this.mouse;
    c.fillStyle = '#1C1C1C'; c.fillRect(0, 0, 960, 720);
    const k = st === 'dance' ? 1 + 0.12 * Math.sin(e * 1.6) : st === 'end' ? 0.95 + 0.1 * Math.sin(e * 0.7) : 0.85;
    ([[440, 240, 48], [330, 190, 64], [220, 150, 84]] as const).forEach(([a, b, v]) => { const g = Math.round(v * k); oval(c, 480, 250, a, b, `rgb(${g},${g},${g})`); });
    drawCube(c, st === 'end' ? this.endAt - this.born + (t - this.endAt) * 0.25 : e, 480, 250, 86);
    this.guys.forEach((g, i) => { if (g.deadAt) splat(c, g.x, g.y, t - g.deadAt, i * 11 + 3); });
    this.guys.forEach((g, i) => {
      if (g.deadAt) return; const p = t - g.pokedAt, poked = p < 0.3, d = Math.hypot(mx - g.x, my - g.y + 26) || 1, look: P = [(mx - g.x) / d, (my - g.y + 26) / d];
      if (st === 'dance') { const j = p / 0.8, up = j < 1 ? Math.sin(j * Math.PI) * 60 : 0; return drawDancer(c, up ? 0 : e * HOME[i][3] + i * 0.37, g.x, g.y - up, g.s, up ? [0, 0] : STEPS[i]); }
      if (st === 'stare') { const sh = Math.sin(t * 38 + i * 2) * (this.dead - 1) * 4; return figure(c, g.x + sh, g.y, g.s, STAND, look, this.dead > 1 || poked, 0, poked ? Math.sin((p / 0.3) * Math.PI) : 0); }
      this.move(g, i, t, dt); const s = g.s * 0.92, dir = Math.sign(g.vx), wall = g.wall > t;
      if (wall) { const o = g.x < 480 ? -1 : 1, b = Math.floor(t * 9) % 2; return figure(c, g.x, g.y, s, [[o * 24, b ? -20 : -4], [o * 46, b ? -34 : -6], [o * 24, b ? 2 : -16], [o * 46, b ? 0 : -30], [-14, 80], [-20, 110], [14, 80], [20, 110]], [o * 0.9, 0], true, o * 6); }
      figure(c, g.x, g.y, s, run(t * 17 + i, dir), [dir * 0.7, 0], true, dir * 10, poked ? Math.sin((p / 0.3) * Math.PI) : 0);
    });
    if (st === 'end') { c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = '#FF6A6A'; c.fillRect(0, 0, 960, 720); c.restore(); } // 連正方形也染紅
    if (st === 'dance') { this.bursts = this.bursts.filter(b => e - b.at < CONFETTI_SECONDS).slice(-5); drawConfetti(c, e, this.bursts); }
  };
}

/** 選單小人：點了只會跳起來大叫，不會消失 */
export class MenuCrowd {
  private born = now(); private shouts = new Map<number, number>();
  private place(e: number, i: number) { const gap = 138, off = (e * 22) % (gap * 2), id = i + Math.floor((e * 22) / (gap * 2)) * 2; return { id, x: i * gap + gap - off + 20, y: 622 - Math.max(0, Math.sin(e * 3 - id * 0.7)) * 14 }; }
  /** 回傳聲音編號 0～5；沒點到回傳 -1 */
  click(x: number, y: number) {
    const e = now() - this.born;
    for (let i = -2; i < 9; i++) { const g = this.place(e, i); if (Math.abs(x - g.x) < 58 && y > g.y - 56 && y < 720) { this.shouts.set(g.id, e); return ((g.id % 6) + 6) % 6; } }
    return -1;
  }
  /** 傳給 <AsciiScene draw={(c) => crowd.draw(c, BG_menu)} fps={12} height={720} /> */
  draw(c: Ctx, bg: CanvasImageSource) {
    const e = now() - this.born; c.drawImage(bg, 0, 0); c.fillStyle = '#000'; c.fillRect(90, 30, 780, 230); drawCube(c, e, 480, 410, 70);
    for (let i = -2; i < 9; i++) {
      const g = this.place(e, i), at = this.shouts.get(g.id), u = at === undefined ? 9 : (e - at) / 0.7, k = ((g.id % 6) + 6) % 6;
      if (u >= 1) { if (at !== undefined) this.shouts.delete(g.id); drawDancer(c, e * 1.7 - g.id * 0.25 + 100, g.x, g.y, 0.76, STEPS[k], 8); continue; }
      const y = g.y - Math.sin(u * Math.PI) * 34;
      figure(c, g.x, y, 0.8, [[-30, -4], [-46, -40], [30, -4], [46, -40], [-22, 74], [-34, 100], [22, 74], [34, 100]], [0, -0.2], true);
      [-1, 1].forEach(o => line(c, [[g.x + o * 44, y - 52], [g.x + o * 58, y - 66]], 9, '#F2C94C'));
    }
  }
}
