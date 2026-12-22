import React from 'react';
import { RECTS } from '../game/config';
import { SCENE_THEMES, SceneTheme, hexToRgba } from '../game/themes';

interface SubtitleBarProps {
  text: string | null;
  visible: boolean;
  theme?: SceneTheme;
}

/**
 * 字幕條：位於畫面下方 0, 552, 960, 56，淡入淡出。
 */
export const SubtitleBar: React.FC<SubtitleBarProps> = ({
  text,
  visible,
  theme = SCENE_THEMES.r1,
}) => {
  return (
    <div
      className={`pointer-events-none absolute flex items-center justify-center px-8 transition-opacity duration-300 ease-out theme-transition ${
        visible && text ? 'opacity-100' : 'opacity-0'
      }`}
      style={{
        left: RECTS.subtitle.x,
        top: RECTS.subtitle.y,
        width: RECTS.subtitle.w,
        height: RECTS.subtitle.h,
        background: `linear-gradient(to top, ${hexToRgba(theme.bg, 0.94)} 0%, ${hexToRgba(theme.bg, 0.8)} 70%, ${hexToRgba(theme.bg, 0)} 100%)`,
      }}
      aria-live="polite"
    >
      <p
        className="font-ui text-[18px] leading-snug tracking-wide text-center whitespace-nowrap truncate theme-transition"
        style={{ color: theme.bright }}
      >
        {text ?? ''}
      </p>
    </div>
  );
};
