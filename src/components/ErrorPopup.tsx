import React, { useCallback, useEffect, useRef } from 'react';
import { AsciiScene, THEMES, type Ctx, type Theme } from '../game/asciiEngine';
import { drawError, type ErrorMood } from '../game/asciiScenes';
import { retroAudio } from '../game/audio';
import { RECTS } from '../game/config';
import { ACCENT_COLORS } from '../game/themes';

interface ErrorPopupProps {
  bgImg: HTMLImageElement;
  message: string;
  mood?: ErrorMood;
  onClose: () => void;
  /** 目前畫面的配色主題（背景與字元跟著目前房間走） */
  theme?: Theme;
  /** 選用額外按鈕（例如種花顏料錯誤時的「重置」按鈕） */
  extraActionLabel?: string;
  onExtraAction?: () => void;
}

/**
 * 統一錯誤視窗：使用共用 AsciiScene (960×720, 12 fps) + drawError，配色跟目前房間相同。
 * - mood='dance'：一般跳舞小人
 * - mood='stomp'：生氣跺腳，文字 #FF6B6B 並以 3px、每秒 8 次左右抖動（不閃爍），配合跺腳播低沉「咚」聲
 * - mood='lie'：臥佛擺爛，文字灰色不抖動，開啟時播放往下滑的懶洋洋音效
 */
export const ErrorPopup: React.FC<ErrorPopupProps> = ({
  bgImg,
  message,
  mood = 'dance',
  onClose,
  theme = THEMES.menu,
  extraActionLabel,
  onExtraAction,
}) => {
  const lastStompHitRef = useRef(false);

  // Enter / Escape 可關閉錯誤視窗
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // 臥佛擺爛開啟時播放懶洋洋下滑音效
  useEffect(() => {
    lastStompHitRef.current = false;
    if (mood === 'lie') {
      retroAudio.playLieSlide();
    }
  }, [mood]);

  const draw = useCallback(
    (c: Ctx, t: number) => {
      drawError(c, t, bgImg, mood);
      if (mood === 'stomp') {
        const k = (t * 2.6) % 1;
        const hit = k > 0.5 && k < 0.8;
        if (hit && !lastStompHitRef.current) {
          retroAudio.playStomp();
        }
        lastStompHitRef.current = hit;
      }
    },
    [bgImg, mood]
  );

  const textColor =
    mood === 'stomp' ? '#FF6B6B' : mood === 'lie' ? '#9CA3AF' : theme.bright;

  return (
    <div
      className="popup-enter absolute inset-0 z-50"
      style={{ backgroundColor: theme.bg }}
      role="dialog"
      aria-modal="true"
      aria-label="提示視窗"
    >
      <AsciiScene key={`error-${mood}`} draw={draw} theme={theme} height={720} fps={12} />

      {/* 錯誤文字區：220, 474, 520, 50 */}
      <div
        className={`font-ui absolute flex items-center justify-center text-center text-[20px] font-medium tracking-wide px-3 ${
          mood === 'stomp' ? 'stomp-shake' : ''
        }`}
        style={{
          left: RECTS.errorText.x,
          top: RECTS.errorText.y,
          width: RECTS.errorText.w,
          height: RECTS.errorText.h,
          color: textColor,
        }}
      >
        {message}
      </div>

      {/* 「知道了」按鈕：預設 390, 534, 180, 58；有額外按鈕（如重置）時並排置中 */}
      {extraActionLabel && onExtraAction ? (
        <div
          className="absolute flex items-center justify-center gap-5"
          style={{
            left: 280,
            top: RECTS.errorButton.y,
            width: 400,
            height: RECTS.errorButton.h,
          }}
        >
          <button
            type="button"
            onClick={onExtraAction}
            className="font-ui w-[180px] h-full flex items-center justify-center border-2 font-bold text-[20px] tracking-wider hover:brightness-125 active:scale-[0.98] transition-all cursor-pointer focus:outline-none focus-visible:ring-2"
            style={{
              backgroundColor: theme.dim,
              borderColor: ACCENT_COLORS.errorRed,
              color: theme.bright,
            }}
          >
            {extraActionLabel}
          </button>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="font-ui w-[180px] h-full flex items-center justify-center font-bold text-[20px] tracking-wider hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer focus:outline-none focus-visible:ring-2"
            style={{
              backgroundColor: ACCENT_COLORS.errorRed,
              color: theme.bg,
            }}
          >
            知道了
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="font-ui absolute flex items-center justify-center font-bold text-[20px] tracking-wider hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer focus:outline-none focus-visible:ring-2"
          style={{
            left: RECTS.errorButton.x,
            top: RECTS.errorButton.y,
            width: RECTS.errorButton.w,
            height: RECTS.errorButton.h,
            backgroundColor: ACCENT_COLORS.errorRed,
            color: theme.bg,
          }}
        >
          知道了
        </button>
      )}
    </div>
  );
};
