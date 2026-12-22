import React, { useEffect, useRef } from 'react';

/**
 * DREAM? 通關畫面
 * 規則：所有圖形先畫在「來源畫布」，最後整張一次轉成 ASCII。
 * 不清除局部範圍、不墊底色方塊、不直接在畫面上畫線條或光暈。
 */

const W = 960, H = 720, CELL_W = 8, CELL_H = 16;
const COLS = W / CELL_W, ROWS = H / CELL_H, S = 0.25; // 來源畫布縮小 4 倍，每格 2×4 px
const RAMP = ' .:-=+*#%@';
const THEME = { bg: '#15121C', dim: '#5A5070', main: '#D9CFEE', bright: '#ECE7F7' };
const FPS = 12;

type Ctx = CanvasRenderingContext2D;
type P = [number, number];

function stroke(c: Ctx, pts: P[], width: number, color: string) {
  c.strokeStyle = color; c.lineWidth = width; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
}

/** 背景光圈：亮度會慢慢呼吸 */
function drawBackground(c: Ctx, t: number) {
  c.fillStyle = '#1C1C1C'; c.fillRect(0, 0, W, H);
  const glow = 1 + 0.12 * Math.sin(t * 1.6);
  ([[440, 240, 48], [330, 190, 64], [220, 150, 84]] as const).forEach(([a, b, v]) => {
    const g = Math.round(v * glow); c.fillStyle = `rgb(${g},${g},${g})`;
    c.beginPath(); c.ellipse(480, 250, a, b, 0, 0, Math.PI * 2); c.fill();
  });
}

/** 真正的 3D 正立方體，只畫看得到的面 */
function drawCube(c: Ctx, t: number) {
  const r = 86, cy = 250 + Math.sin(t * 1.3) * 12, ay = t * 0.6, ax = 0.6;
  const V = [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].map(z => {
    const x1 = x * Math.cos(ay) + z * Math.sin(ay), z1 = -x * Math.sin(ay) + z * Math.cos(ay);
    return [x1, y * Math.cos(ax) - z1 * Math.sin(ax), y * Math.sin(ax) + z1 * Math.cos(ax)];
  })));
  const faces = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  faces.forEach(f => {
    const n = [0, 1, 2].map(k => f.reduce((s, i) => s + V[i][k], 0) / 4);
    if (n[2] >= -0.02) return; // 背面不畫
    const light = Math.max(0, -n[1] * 0.75 - n[2] * 0.35 + n[0] * 0.25);
    const g = Math.round(138 + 117 * Math.min(1, light));
    c.beginPath(); f.forEach((i, k) => { const x = 480 + V[i][0] * r, y = cy + V[i][1] * r; k ? c.lineTo(x, y) : c.moveTo(x, y); });
    c.closePath(); c.fillStyle = `rgb(${g},${g},${g})`; c.fill();
    c.strokeStyle = '#A873FF'; c.lineWidth = 17; c.lineJoin = 'round'; c.stroke();
  });
}

/** 舞蹈動作：[左肘, 左手, 右肘, 右手, 左膝, 左腳, 右膝, 右腳]，以脖子為原點 */
const POSES: P[][] = [
  [[-30, 0], [-44, -34], [30, 0], [44, -34], [-16, 78], [-26, 108], [16, 78], [26, 108]],
  [[-32, 22], [-60, 20], [32, 22], [60, 20], [-26, 74], [-44, 106], [26, 74], [44, 106]],
  [[-30, 0], [-48, -32], [30, 32], [52, 50], [-14, 80], [-18, 110], [32, 68], [48, 94]],
  [[-30, 32], [-52, 50], [30, 0], [48, -32], [-32, 68], [-48, 94], [14, 80], [18, 110]],
  [[-28, 34], [-10, 52], [28, 34], [10, 52], [-30, 72], [-22, 106], [30, 72], [22, 106]],
];
const ROUTINES = [[0, 4, 0, 1], [2, 3, 2, 3], [1, 2, 1, 3], [4, 0, 1, 0], [3, 0, 2, 0], [0, 2, 4, 3]];
const DANCERS: { x: number; y: number; s: number; speed: number }[] = [
  { x: 170, y: 330, s: 0.95, speed: 1.9 }, { x: 790, y: 330, s: 0.95, speed: 2.1 },
  { x: 110, y: 560, s: 1.1, speed: 2.3 }, { x: 330, y: 565, s: 1.1, speed: 2.0 },
  { x: 630, y: 565, s: 1.1, speed: 2.2 }, { x: 850, y: 560, s: 1.1, speed: 1.8 },
];
function drawDancer(c: Ctx, t: number, i: number) {
  const d = DANCERS[i], beat = t * d.speed + i * 0.37, k = Math.floor(beat), R = ROUTINES[i];
  const f = Math.min(1, (beat - k) * 2.2), e = f * f * (3 - 2 * f);
  const a = POSES[R[k % R.length]], b = POSES[R[(k + 1) % R.length]];
  const hop = -Math.abs(Math.sin(beat * Math.PI)) * 12, lean = Math.sin(beat * Math.PI) * 6;
  const at = ([x, y]: P): P => [d.x + x * d.s, d.y + hop + y * d.s];
  const J = a.map(([x, y], n) => at([x + (b[n][0] - x) * e, y + (b[n][1] - y) * e]));
  const neck = at([lean, 0]), chest = at([lean * 0.7, 12]), hip = at([0, 50]), w = 11 * d.s, col = '#FFFFFF';
  stroke(c, [neck, chest, hip], w, col);
  stroke(c, [chest, J[0], J[1]], w, col); stroke(c, [chest, J[2], J[3]], w, col);
  stroke(c, [hip, J[4], J[5]], w, col); stroke(c, [hip, J[6], J[7]], w, col);
  const head = at([lean, -22]); c.beginPath(); c.arc(head[0], head[1], 20 * d.s, 0, Math.PI * 2);
  c.fillStyle = col; c.fill();
}

/** 整張來源畫布一次轉成 ASCII */
function toAscii(src: Ctx, out: Ctx) {
  const w = W * S, px = src.getImageData(0, 0, w, H * S).data;
  out.fillStyle = THEME.bg; out.fillRect(0, 0, W, H);
  out.font = "500 13.333px 'IBM Plex Mono', monospace"; out.textBaseline = 'middle'; out.textAlign = 'center';
  for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
    let R = 0, G = 0, B = 0;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) { const i = ((r * 4 + y) * w + q * 2 + x) * 4; R += px[i]; G += px[i + 1]; B += px[i + 2]; }
    R /= 8; G /= 8; B /= 8;
    const L = 0.299 * R + 0.587 * G + 0.114 * B, n = Math.min(9, Math.floor(L / 25.6));
    if (!n) continue;
    const hi = Math.max(R, G, B);
    out.fillStyle = hi - Math.min(R, G, B) > 45 ? `rgb(${[R, G, B].map(v => Math.round((v / hi) * 255)).join(',')})`
      : n < 3 ? THEME.dim : n > 7 ? THEME.bright : THEME.main;
    out.fillText(RAMP[n], q * CELL_W + CELL_W / 2, r * CELL_H + CELL_H / 2);
  }
}

export default function WinScene({ onFinish }: { onFinish: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const out = ref.current!.getContext('2d')!;
    const srcCanvas = document.createElement('canvas'); srcCanvas.width = W * S; srcCanvas.height = H * S;
    const src = srcCanvas.getContext('2d', { willReadFrequently: true })!; src.scale(S, S);
    let raf = 0, last = -1; const start = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const frame = Math.floor(((now - start) / 1000) * FPS); if (frame === last) return; last = frame;
      const t = frame / FPS;
      drawBackground(src, t); drawCube(src, t); DANCERS.forEach((_, i) => drawDancer(src, t, i));
      toAscii(src, out);
      out.fillStyle = THEME.bright; out.font = "700 44px 'Noto Sans TC', sans-serif"; out.fillText('通關', 480, 452);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div style={{ position: 'relative', width: W, height: H, background: THEME.bg }}>
      <canvas ref={ref} width={W} height={H} style={{ display: 'block' }} />
      <button aria-label="回到初始選單" onClick={onFinish}
        style={{ position: 'absolute', left: 340, top: 110, width: 280, height: 280, background: 'transparent', border: 'none', cursor: 'pointer' }} />
    </div>
  );
}
