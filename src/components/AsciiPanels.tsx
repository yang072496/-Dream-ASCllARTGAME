import React, { useEffect, useRef } from 'react';
import {
  ACCENT_COLORS,
  SCENE_THEMES,
  SceneTheme,
  hexToRgba,
} from '../game/themes';

interface AsciiModalFrameProps {
  title: string;
  width: number;
  theme: SceneTheme;
  onClose: () => void;
  children: React.ReactNode;
}

/**
 * 共用 ASCII 外框面板：依目前畫面配色、+ - | 字元邊框、右上角 [x]、點外面或 Esc 關閉
 */
const AsciiModalFrame: React.FC<AsciiModalFrameProps> = ({
  title,
  width,
  theme,
  onClose,
  children,
}) => {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const charCount = Math.max(20, Math.floor(width / 9.6));
  const topLine = '+' + '-'.repeat(charCount - 2) + '+';

  return (
    <div
      className="absolute inset-0 z-[70] flex items-center justify-center theme-transition"
      style={{ backgroundColor: hexToRgba(theme.bg, 0.65) }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="relative select-none theme-transition"
        style={{
          width,
          backgroundColor: theme.bg,
          color: theme.main,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 頂部 +---+ */}
        <div
          className="font-ascii text-[15px] leading-[16px] whitespace-pre overflow-hidden text-center"
          style={{ color: theme.main }}
        >
          {topLine}
        </div>

        {/* 標題列 | 標題  [x] | */}
        <div className="flex items-stretch">
          <span
            className="font-ascii text-[15px] leading-[34px] w-[10px] text-center shrink-0"
            style={{ color: theme.main }}
          >
            |
          </span>
          <div className="flex-1 flex items-center justify-between px-4 py-1.5">
            <span
              className="font-ui text-[18px] font-bold tracking-[0.08em]"
              style={{ color: theme.bright }}
            >
              {title}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="font-ascii text-[16px] font-bold hover:brightness-125 px-1 cursor-pointer focus:outline-none focus-visible:ring-1"
              style={{ color: theme.bright }}
              aria-label="關閉"
            >
              [x]
            </button>
          </div>
          <span
            className="font-ascii text-[15px] leading-[34px] w-[10px] text-center shrink-0"
            style={{ color: theme.main }}
          >
            |
          </span>
        </div>

        {/* 分隔線 +---+ */}
        <div
          className="font-ascii text-[15px] leading-[14px] whitespace-pre overflow-hidden text-center"
          style={{ color: theme.dim }}
        >
          {topLine}
        </div>

        {/* 內容區 */}
        <div className="flex items-stretch">
          <span
            className="font-ascii text-[15px] w-[10px] flex flex-col justify-between items-center shrink-0 overflow-hidden py-1"
            style={{ color: theme.main }}
          >
            {Array.from({ length: 18 }).map((_, i) => (
              <span key={i} className="leading-[18px]">
                |
              </span>
            ))}
          </span>
          <div className="flex-1 px-6 py-5">{children}</div>
          <span
            className="font-ascii text-[15px] w-[10px] flex flex-col justify-between items-center shrink-0 overflow-hidden py-1"
            style={{ color: theme.main }}
          >
            {Array.from({ length: 18 }).map((_, i) => (
              <span key={i} className="leading-[18px]">
                |
              </span>
            ))}
          </span>
        </div>

        {/* 底部 +---+ */}
        <div
          className="font-ascii text-[15px] leading-[16px] whitespace-pre overflow-hidden text-center"
          style={{ color: theme.main }}
        >
          {topLine}
        </div>
      </div>
    </div>
  );
};

interface SliderRowProps {
  label: string;
  value: number; // 0..10
  theme: SceneTheme;
  onChange: (next: number) => void;
}

const AsciiSliderRow: React.FC<SliderRowProps> = ({
  label,
  value,
  theme,
  onChange,
}) => {
  const barRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const lastValRef = useRef(value);
  lastValRef.current = value;

  const computeFromClientX = (clientX: number) => {
    const el = barRef.current;
    if (!el) return value;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return value;
    const ratio = (clientX - rect.left) / rect.width;
    const stepped = Math.round(ratio * 10);
    return Math.max(0, Math.min(10, stepped));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const next = computeFromClientX(e.clientX);
    if (next !== lastValRef.current) {
      onChange(next);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const next = computeFromClientX(e.clientX);
    if (next !== lastValRef.current) {
      onChange(next);
    }
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <span
        className="font-ascii text-[18px] font-bold w-[46px] shrink-0"
        style={{ color: theme.bright }}
      >
        {label}
      </span>

      <button
        type="button"
        onClick={() => onChange(Math.max(0, value - 1))}
        className="font-ascii text-[18px] font-bold hover:brightness-125 px-1 cursor-pointer focus:outline-none focus-visible:ring-1 shrink-0"
        style={{ color: theme.main }}
        aria-label={`降低 ${label}`}
      >
        [-]
      </button>

      {/* 10 格 ASCII 音量條，支援點擊與拖曳 */}
      <div
        ref={barRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="font-ascii flex items-center text-[20px] font-bold tracking-[0.04em] cursor-pointer touch-none shrink-0"
        role="slider"
        aria-label={`${label} 音量`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value * 10}
      >
        <span style={{ color: theme.main }}>[</span>
        {Array.from({ length: 10 }).map((_, i) => (
          <span
            key={i}
            className="inline-block w-[16px] text-center"
            style={{
              color: i < value ? ACCENT_COLORS.hintYellow : theme.dim,
            }}
          >
            {i < value ? '#' : '-'}
          </span>
        ))}
        <span style={{ color: theme.main }}>]</span>
      </div>

      <button
        type="button"
        onClick={() => onChange(Math.min(10, value + 1))}
        className="font-ascii text-[18px] font-bold hover:brightness-125 px-1 cursor-pointer focus:outline-none focus-visible:ring-1 shrink-0"
        style={{ color: theme.main }}
        aria-label={`提高 ${label}`}
      >
        [+]
      </button>

      <span
        className="font-ascii text-[18px] font-bold w-[52px] text-right shrink-0"
        style={{ color: theme.bright }}
      >
        {value * 10}%
      </span>
    </div>
  );
};

interface VolumePanelProps {
  bgmVolume: number; // 0..1
  fxVolume: number; // 0..1
  muted: boolean;
  theme?: SceneTheme;
  onChangeBgm: (vol: number) => void;
  onChangeFx: (vol: number) => void;
  onToggleMute: () => void;
  onClose: () => void;
}

export const VolumePanel: React.FC<VolumePanelProps> = ({
  bgmVolume,
  fxVolume,
  muted,
  theme = SCENE_THEMES.menu,
  onChangeBgm,
  onChangeFx,
  onToggleMute,
  onClose,
}) => {
  const bgmSteps = Math.max(0, Math.min(10, Math.round(bgmVolume * 10)));
  const fxSteps = Math.max(0, Math.min(10, Math.round(fxVolume * 10)));

  return (
    <AsciiModalFrame title="音量" width={520} theme={theme} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <AsciiSliderRow
          label="BGM"
          value={bgmSteps}
          theme={theme}
          onChange={(step) => onChangeBgm(step / 10)}
        />
        <AsciiSliderRow
          label="FX"
          value={fxSteps}
          theme={theme}
          onChange={(step) => onChangeFx(step / 10)}
        />

        <div className="pt-5 flex justify-center">
          <button
            type="button"
            onClick={onToggleMute}
            className="font-ui text-[18px] font-bold tracking-[0.14em] px-5 py-2 cursor-pointer transition-all hover:brightness-125 focus:outline-none focus-visible:ring-1"
            style={{
              color: muted ? ACCENT_COLORS.hintYellow : theme.bright,
            }}
          >
            {muted ? '[ 恢復聲音 ]' : '[ 全部靜音 ]'}
          </button>
        </div>
      </div>
    </AsciiModalFrame>
  );
};

interface HelpPanelProps {
  theme?: SceneTheme;
  onClose: () => void;
}

const HELP_ROWS: Array<{ label: string; desc: string }> = [
  { label: '目標', desc: '在四個房間裡找線索，打開大門逃出去' },
  { label: '< >', desc: '切換房間' },
  { label: '點擊', desc: '調查、放大、拿東西' },
  { label: '道具', desc: '先點道具欄選取，再點要使用的地方' },
  { label: '返回', desc: '離開放大畫面' },
  { label: '數字鍵盤', desc: '用滑鼠或鍵盤 1～9 輸入，Backspace 刪除' },
  { label: '彈珠台', desc: '方向鍵移動，看到「跳！」時按空白鍵或跳躍按鈕' },
  { label: '卡關了', desc: '去問問骷髏' },
];

export const HelpPanel: React.FC<HelpPanelProps> = ({
  theme = SCENE_THEMES.menu,
  onClose,
}) => {
  return (
    <AsciiModalFrame title="遊玩說明" width={710} theme={theme} onClose={onClose}>
      <div className="flex flex-col gap-3.5 py-1">
        {HELP_ROWS.map((row) => (
          <div key={row.label} className="flex items-baseline gap-6">
            <span
              className="font-ui text-[18px] font-bold w-[96px] shrink-0 tracking-wide"
              style={{ color: ACCENT_COLORS.hintYellow }}
            >
              {row.label}
            </span>
            <span
              className="font-ui text-[18px] leading-[1.45]"
              style={{ color: theme.bright }}
            >
              {row.desc}
            </span>
          </div>
        ))}
      </div>
    </AsciiModalFrame>
  );
};
