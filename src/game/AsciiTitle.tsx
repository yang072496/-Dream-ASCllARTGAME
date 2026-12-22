import React, { useEffect, useRef } from 'react';
import { AsciiStage, THEMES, type Ctx } from './asciiEngine';

/** 選單標題：只有 ASCII，不疊一般文字、不閃爍。字元只畫一次，整個方框用 CSS 緩慢飄動，幾乎不耗效能。 */
const FONT: Record<string, string[]> = {
  D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
  R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
  M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
  '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
};
function drawTitle(c: Ctx) {
  c.fillStyle = '#A06CFF'; c.fillRect(104, 32, 752, 208);   // 外框
  c.fillStyle = '#1C1C1C'; c.fillRect(120, 48, 720, 176);   // 內底
  c.fillStyle = '#FFFFFF';                                   // 字：每個點剛好是 2×1 個字元
  [...'DREAM?'].forEach((ch, i) => FONT[ch].forEach((row, y) => [...row].forEach((p, x) => {
    if (p === '#') c.fillRect(184 + i * 104 + x * 16, 80 + y * 16, 16, 16);
  })));
}
export default function AsciiTitle() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const s = new AsciiStage(ref.current!, 256, THEMES.menu, drawTitle, 0); return () => s.destroy(); }, []);
  return (
    <>
      <style>{`@keyframes dreamFloat{0%,100%{transform:translate(0,-9px)}50%{transform:translate(0,9px)}}`}</style>
      <canvas ref={ref} role="img" aria-label="DREAM?" style={{ position: 'absolute', left: 0, top: 10, width: 960, height: 256, pointerEvents: 'none', animation: 'dreamFloat 7s ease-in-out infinite', willChange: 'transform' }} />
    </>
  );
}
