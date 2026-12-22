import React, { useEffect, useState } from 'react';
import { DEBUG } from '../game/config';
import { SCENE_THEMES, SceneTheme } from '../game/themes';

export interface NumericKeypadProps {
  /** 第一顆按鍵左上角 X（960×720 座標） */
  firstX: number;
  /** 第一顆按鍵左上角 Y（960×720 座標） */
  firstY: number;
  /** 每顆按鍵寬高 */
  buttonSize: number;
  /** 按鍵間距 */
  gap: number;
  /** 是否允許輸入（例如已開鎖或彈窗開啟時暫停） */
  enabled?: boolean;
  /** 目前畫面配色主題 */
  theme?: SceneTheme;
  /** 點擊數字 1~9 */
  onDigit: (digit: string) => void;
  /** 按下實體鍵盤 Backspace */
  onBackspace?: () => void;
  /** 物件名稱提示事件（滑鼠移入、鍵盤聚焦、點擊） */
  onLabelShow?: () => void;
  onLabelHide?: () => void;
  onLabelClick?: () => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

/**
 * 共用數字鍵盤元件：1～9，3×3，沒有 0。
 * 白色數字，後面墊 32×48 黑底。
 * 支援實體鍵盤 1～9 輸入與 Backspace 刪除。
 */
export const NumericKeypad: React.FC<NumericKeypadProps> = ({
  firstX,
  firstY,
  buttonSize,
  gap,
  enabled = true,
  theme = SCENE_THEMES.r1,
  onDigit,
  onBackspace,
  onLabelShow,
  onLabelHide,
  onLabelClick,
}) => {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        setActiveKey(e.key);
        onDigit(e.key);
        window.setTimeout(() => {
          setActiveKey((prev) => (prev === e.key ? null : prev));
        }, 120);
      } else if (e.key === 'Backspace' && onBackspace) {
        e.preventDefault();
        onBackspace();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, onDigit, onBackspace]);

  return (
    <div className="pointer-events-none absolute inset-0">
      {DIGITS.map((digit, index) => {
        const col = index % 3;
        const row = Math.floor(index / 3);
        const left = firstX + col * (buttonSize + gap);
        const top = firstY + row * (buttonSize + gap);
        const isPressed = activeKey === digit;

        return (
          <button
            key={digit}
            type="button"
            disabled={!enabled}
            onMouseEnter={onLabelShow}
            onMouseLeave={onLabelHide}
            onFocus={onLabelShow}
            onBlur={onLabelHide}
            onClick={() => {
              onLabelClick?.();
              if (!enabled) return;
              setActiveKey(digit);
              onDigit(digit);
              window.setTimeout(() => {
                setActiveKey((prev) => (prev === digit ? null : prev));
              }, 120);
            }}
            aria-label={`數字 ${digit}`}
            className={`pointer-events-auto absolute flex items-center justify-center bg-transparent p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
              enabled ? 'cursor-pointer group' : 'cursor-default opacity-80'
            }`}
            style={{
              left,
              top,
              width: buttonSize,
              height: buttonSize,
              border: DEBUG ? '1px dashed #FFE066' : 'none',
            }}
          >
            {/* 亮色數字，後面墊 32×48 主題背景底 */}
            <span
              className={`font-ascii flex items-center justify-center font-bold text-[34px] leading-none transition-transform duration-100 theme-transition ${
                isPressed ? 'scale-90 brightness-125' : 'group-hover:scale-105'
              }`}
              style={{
                width: 32,
                height: 48,
                backgroundColor: theme.bg,
                color: theme.bright,
              }}
            >
              {digit}
            </span>
          </button>
        );
      })}
    </div>
  );
};
