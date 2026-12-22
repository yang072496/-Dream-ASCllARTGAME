import React, { useCallback, useEffect, useRef } from 'react';
import { AsciiScene, THEMES, type Ctx } from '../game/asciiEngine';
import { drawLoading } from '../game/asciiScenes';

interface LoadingScreenProps {
  bgImg: HTMLImageElement;
  onComplete: () => void;
  showScene?: boolean;
  paused?: boolean;
}

const LOADING_DURATION_MS = 3000;

/**
 * 載入畫面：使用共用 AsciiScene (960×720, 12 fps) + drawLoading。
 * 進度只存在 ref 內，不觸發每一格 React 重新渲染。
 */
export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  bgImg,
  onComplete,
  showScene = true,
  paused = false,
}) => {
  const elapsedMsRef = useRef(0);
  const lastNowRef = useRef<number | null>(null);
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const pausedRef = useRef(paused);

  onCompleteRef.current = onComplete;
  pausedRef.current = paused;

  // 暫停或卸載畫布時重設上一次時間戳，恢復後不跳躍進度
  useEffect(() => {
    if (paused || !showScene) {
      lastNowRef.current = null;
    }
  }, [paused, showScene]);

  const draw = useCallback(
    (c: Ctx, t: number) => {
      const now = performance.now();
      if (lastNowRef.current === null) {
        lastNowRef.current = now;
      }
      const dt = Math.min(250, Math.max(0, now - lastNowRef.current));
      lastNowRef.current = now;

      if (!pausedRef.current && !doneRef.current) {
        elapsedMsRef.current += dt;
      }

      const progress = Math.max(0, Math.min(1, elapsedMsRef.current / LOADING_DURATION_MS));
      drawLoading(c, t, bgImg, progress);

      if (progress >= 1 && !doneRef.current && !pausedRef.current) {
        doneRef.current = true;
        window.setTimeout(() => onCompleteRef.current(), 0);
      }
    },
    [bgImg]
  );

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      style={{ background: THEMES.menu.bg }}
    >
      {showScene && (
        <AsciiScene key="loading" draw={draw} theme={THEMES.menu} height={720} fps={12} />
      )}
    </div>
  );
};
