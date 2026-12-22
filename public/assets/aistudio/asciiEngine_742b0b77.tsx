import React, { useEffect, useRef } from 'react';

/**
 * DREAM? 共用 ASCII 繪圖核心
 * 省效能的方法：
 *  1. 來源畫布只有畫面的 1/4 大小
 *  2. 字元先印成小圖快取，不重複排版文字
 *  3. 每一格只有「真的改變」才重畫
 *  4. 沒有動畫的畫面只畫一次；分頁切到背景時自動暫停
 */
export type Ctx = CanvasRenderingContext2D;
export type Draw = (c: Ctx, t: number) => void;
export interface Theme { bg: string; dim: string; main: string; bright: string }

export const THEMES = {
  menu: { bg: '#15121C', dim: '#4A4260', main: '#D9CFEE', bright: '#ECE7F7' },
  room1: { bg: '#181613', dim: '#4D4740', main: '#E0D8CA', bright: '#F0ECE5' },
  room2: { bg: '#11161B', dim: '#3D4A56', main: '#C8D6E2', bright: '#E4EBF1' },
  room3: { bg: '#1A1316', dim: '#54424A', main: '#E6D2D8', bright: '#F3E9EC' },
  room4: { bg: '#121714', dim: '#404D45', main: '#CCD9D0', bright: '#E6ECE8' },
  call: { bg: '#0B1A10', dim: '#2C5A38', main: '#8FE3A0', bright: '#C7F1D0' },
} satisfies Record<string, Theme>;

const W = 960, CW = 8, CH = 16, COLS = 120, SW = 240;
const RAMP = ' .:-=+*#%@';

export class AsciiStage {
  private out: Ctx; private src: Ctx; private rows: number; private px: number;
  private prev: Int32Array; private atlas = new Map<string, HTMLCanvasElement>();
  private mid: string;
  private raf = 0; private start = performance.now(); private last = -1;
  constructor(private canvas: HTMLCanvasElement, private height: number, private theme: Theme, private draw: Draw, private fps: number) {
    const h = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), a = h(theme.dim), b = h(theme.main);
    this.mid = `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * 0.42)).join(',')})`; // 物件內部用中間色，讓線框突出
    this.px = Math.min(2, Math.ceil(window.devicePixelRatio || 1));
    canvas.width = W * this.px; canvas.height = height * this.px;
    this.out = canvas.getContext('2d', { alpha: false })!;
    const s = document.createElement('canvas'); s.width = SW; s.height = height / 4;
    this.src = s.getContext('2d', { willReadFrequently: true })!;
    this.rows = height / CH; this.prev = new Int32Array(COLS * this.rows).fill(-1);
    document.fonts?.load("500 13px 'IBM Plex Mono'").then(() => { this.atlas.clear(); this.prev.fill(-1); this.render(); }).catch(() => {});
    this.render(); if (fps > 0) this.loop();
  }
  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    if (document.hidden) return;
    const f = Math.floor(((performance.now() - this.start) / 1000) * this.fps);
    if (f !== this.last) { this.last = f; this.render(); }
  };
  setDraw(d: Draw) { this.draw = d; if (!this.fps) this.render(); }
  destroy() { cancelAnimationFrame(this.raf); }
  private glyphs(color: string) {
    let g = this.atlas.get(color); if (g) return g;
    const p = this.px; g = document.createElement('canvas'); g.width = CW * p * 10; g.height = CH * p;
    const c = g.getContext('2d')!; c.scale(p, p); c.fillStyle = this.theme.bg; c.fillRect(0, 0, 80, 16);
    c.fillStyle = color; c.font = "500 13.333px 'IBM Plex Mono', monospace"; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 1; i < 10; i++) c.fillText(RAMP[i], i * CW + 4, 8);
    this.atlas.set(color, g); return g;
  }
  render() {
    const s = this.src, { theme: T, prev, px } = this;
    s.setTransform(0.25, 0, 0, 0.25, 0, 0); s.globalAlpha = 1; s.fillStyle = '#000'; s.fillRect(0, 0, W, this.height);
    s.save(); this.draw(s, (performance.now() - this.start) / 1000); s.restore();
    const d = s.getImageData(0, 0, SW, this.height / 4).data;
    for (let r = 0, k = 0; r < this.rows; r++) for (let q = 0; q < COLS; q++, k++) {
      let R = 0, G = 0, B = 0, i = (r * 4 * SW + q * 2) * 4;
      for (let y = 0; y < 4; y++, i += SW * 4) { R += d[i] + d[i + 4]; G += d[i + 1] + d[i + 5]; B += d[i + 2] + d[i + 6]; }
      R /= 8; G /= 8; B /= 8;
      const n = Math.min(9, ((0.299 * R + 0.587 * G + 0.114 * B) / 25.6) | 0);
      const hi = Math.max(R, G, B), tint = n > 0 && hi - Math.min(R, G, B) > 30;
      const top = Math.max(165, Math.min(255, hi * 1.25)); // 保留線框原本的深淺
      const z = (v: number) => Math.round((v / hi) * top / 36.43); // 顏色分成 8 階，避免快取過多
      const code = tint ? 1000 + n + (z(R) * 64 + z(G) * 8 + z(B)) * 10 : n;
      if (prev[k] === code) continue; prev[k] = code;
      const col = tint ? `rgb(${[R, G, B].map(v => Math.round(z(v) * 36.43)).join(',')})` : n < 3 ? T.dim : n < 6 ? this.mid : n > 7 ? T.bright : T.main;
      this.out.drawImage(this.glyphs(col), n * CW * px, 0, CW * px, CH * px, q * CW * px, r * CH * px, CW * px, CH * px);
    }
  }
}

/** fps = 0 代表靜態畫面：只在 draw 改變時重畫一次 */
export function AsciiScene({ draw, theme, height = 608, fps = 0 }: { draw: Draw; theme: Theme; height?: 608 | 720; fps?: number }) {
  const ref = useRef<HTMLCanvasElement>(null), stage = useRef<AsciiStage | null>(null), latest = useRef(draw);
  latest.current = draw;
  useEffect(() => {
    const s = new AsciiStage(ref.current!, height, theme, (c, t) => latest.current(c, t), fps);
    stage.current = s; return () => { s.destroy(); stage.current = null; };
  }, [height, theme, fps]);
  useEffect(() => { if (!fps) stage.current?.render(); }, [draw, fps]);
  return <canvas ref={ref} style={{ display: 'block', width: W, height }} />;
}
