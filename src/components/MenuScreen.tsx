import React, { useCallback, useRef } from 'react';
import AsciiTitle from '../game/AsciiTitle';
import { AsciiScene, THEMES, type Ctx } from '../game/asciiEngine';
import { MenuCrowd } from '../game/asciiParty';
import { retroAudio } from '../game/audio';
import { CANVAS_HEIGHT, CANVAS_WIDTH, DEBUG, RECTS } from '../game/config';
import { ACCENT_COLORS } from '../game/themes';

interface MenuScreenProps {
  bgImg: HTMLImageElement;
  onStart: () => void;
  onBaitClick: () => void;
  showScene?: boolean;
  dimmed?: boolean;
  paused?: boolean;
}

const BAIT_BUTTONS = [
  { id: 'bait_1', rect: RECTS.menuBait1, phaseOffset: 0 },
  { id: 'bait_2', rect: RECTS.menuBait2, phaseOffset: 0.25 },
  { id: 'bait_3', rect: RECTS.menuBait3, phaseOffset: 0.5 },
  { id: 'bait_4', rect: RECTS.menuBait4, phaseOffset: 0.75 },
];

/**
 * 初始選單：使用共用 AsciiScene (960×720, 12 fps) + MenuCrowd，上層疊 AsciiTitle。
 * 疊放順序：選單動畫 → AsciiTitle → 下方小人點擊層（y 566～720）→「點我」文字與正方形點擊範圍 → 音量與說明按鈕（於外層 z-60）。
 */
export const MenuScreen: React.FC<MenuScreenProps> = ({
  bgImg,
  onStart,
  onBaitClick,
  showScene = true,
  dimmed = false,
  paused = false,
}) => {
  const crowdRef = useRef<MenuCrowd | null>(null);
  if (!crowdRef.current) {
    crowdRef.current = new MenuCrowd();
  }
  const containerRef = useRef<HTMLDivElement | null>(null);
  const baitRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pausedRef = useRef(paused);
  const dimmedRef = useRef(dimmed);
  pausedRef.current = paused;
  dimmedRef.current = dimmed;

  const draw = useCallback(
    (c: Ctx, t: number) => {
      crowdRef.current?.draw(c, bgImg);

      if (pausedRef.current) return;
      const dimFactor = dimmedRef.current ? 0.32 : 1;

      for (let i = 0; i < BAIT_BUTTONS.length; i++) {
        const el = baitRefs.current[i];
        if (!el) continue;
        const wave = Math.sin((t / 4.8 + BAIT_BUTTONS[i].phaseOffset) * Math.PI * 2);
        const op = Math.max(0.12, Math.min(1, 0.5 + 0.5 * wave));
        el.style.opacity = String(op * dimFactor);
      }
    },
    [bgImg]
  );

  const handleCrowdPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (dimmedRef.current || !crowdRef.current) return;
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
      const y = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
      const idx = crowdRef.current.click(x, y);
      if (idx >= 0) {
        retroAudio.playMenuShout(idx);
      }
    },
    []
  );

  return (
    <div
      ref={containerRef}
      className="relative overflow-hidden"
      style={{
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        background: THEMES.menu.bg,
      }}
    >
      {/* 1. 選單動畫（MenuCrowd） */}
      {showScene && (
        <AsciiScene key="menu" draw={draw} theme={THEMES.menu} height={720} fps={12} />
      )}

      {/* 2. ASCII 標題 */}
      {showScene && <AsciiTitle />}

      {/* 3. 下方小人點擊層（y 566～720，不擋到正方形與「點我」） */}
      <div
        onPointerDown={handleCrowdPointerDown}
        className={`absolute left-0 touch-none ${dimmed ? 'pointer-events-none' : 'cursor-pointer'}`}
        style={{
          top: 566,
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT - 566,
        }}
      />

      {/* 4. 四個「點我」文字輪流淡入淡出（只會跳錯誤視窗或冷笑話） */}
      {BAIT_BUTTONS.map((btn, idx) => (
        <button
          key={btn.id}
          ref={(el) => {
            baitRefs.current[idx] = el;
          }}
          type="button"
          onClick={onBaitClick}
          disabled={dimmed}
          style={{
            left: btn.rect.x,
            top: btn.rect.y,
            width: btn.rect.w,
            height: btn.rect.h,
            opacity: dimmed ? 0.2 : 0.65,
            color: ACCENT_COLORS.hintYellow,
            border: DEBUG ? '1px dashed #FFE066' : undefined,
          }}
          className="font-ui absolute flex items-center justify-center bg-transparent text-[26px] font-bold tracking-[0.18em] hover:brightness-125 transition-[filter] cursor-pointer focus:outline-none focus-visible:ring-2"
        >
          點我
        </button>
      ))}

      {/* 4. 中央正方形熱區 360,290,240,240（點它開始遊戲） */}
      <button
        type="button"
        onClick={onStart}
        disabled={dimmed}
        aria-label="方塊"
        style={{
          left: RECTS.menuCube.x,
          top: RECTS.menuCube.y,
          width: RECTS.menuCube.w,
          height: RECTS.menuCube.h,
          border: DEBUG ? '1px dashed #FFE066' : undefined,
        }}
        className="absolute bg-transparent p-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B382FF]"
      />
    </div>
  );
};
