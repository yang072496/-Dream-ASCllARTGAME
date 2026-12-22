/**
 * 全遊戲集中配色設定檔
 * 修改此檔案即可一次調整所有畫面的背景、暗字（. 和 :）、主字（其他字元與框線）、亮字（中文、數字、標題）。
 * 原圖仍只依灰階亮度判斷字元；原本具彩度的物件（顏料、眼睛、血、鑰匙、遊戲幣、紫色正方形、黃色提示、錯誤視窗紅框）會維持原色。
 */

import { THEMES, type Theme } from './asciiEngine';

export type SceneTheme = Theme;

export const SCENE_THEMES = {
  /** 選單、載入、通關 */
  menu: THEMES.menu,
  /** Room 1、保險箱、配方 */
  r1: THEMES.room1,
  /** Room 2、投入口、箱子、彈珠台 */
  r2: THEMES.room2,
  /** Room 3、眼睛、調色、開花 */
  r3: THEMES.room3,
  /** Room 4、電話按鍵 */
  r4: THEMES.room4,
  /** 通話中 */
  call: THEMES.call,
} as const satisfies Record<string, SceneTheme>;

/** 彈珠台高度地板顏色 */
export const MARBLE_FLOOR_COLORS = {
  low: '#11161B',
  mid: '#2E3943',
  high: '#596672',
} as const;

/** 畫面配色切換漸變時間（毫秒） */
export const THEME_TRANSITION_MS = 400;

/** 保留原色的強調色 */
export const ACCENT_COLORS = {
  errorRed: '#E84C4C',
  errorRedHover: '#FF6464',
  hintYellow: '#F5D05B',
  jumpYellow: '#FACC15',
  purpleCube: '#A873FF',
} as const;

export function getSceneTheme(
  screenMode: 'menu' | 'loading' | 'playing' | 'win',
  currentRoom: 1 | 2 | 3 | 4,
  subView: string | null
): SceneTheme {
  if (screenMode !== 'playing') {
    return SCENE_THEMES.menu;
  }
  if (subView === 'r4_call') {
    return SCENE_THEMES.call;
  }
  if (subView === 'r1_safe' || subView === 'r1_safe_open' || subView === 'r1_recipe') {
    return SCENE_THEMES.r1;
  }
  if (subView === 'r2_maze' || subView === 'r2_slot' || subView === 'r2_box_open') {
    return SCENE_THEMES.r2;
  }
  if (subView === 'r3_eyes' || subView === 'r3_mix' || subView === 'r3_bloom') {
    return SCENE_THEMES.r3;
  }
  if (subView === 'r4_phone') {
    return SCENE_THEMES.r4;
  }
  switch (currentRoom) {
    case 1:
      return SCENE_THEMES.r1;
    case 2:
      return SCENE_THEMES.r2;
    case 3:
      return SCENE_THEMES.r3;
    case 4:
      return SCENE_THEMES.r4;
  }
}

export function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgba(hex: string, alpha: number): string {
  const [r, g, b] = parseHexRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function lerpHex(from: string, to: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const [r1, g1, b1] = parseHexRgb(from);
  const [r2, g2, b2] = parseHexRgb(to);
  return rgbToHex(r1 + (r2 - r1) * k, g1 + (g2 - g1) * k, b1 + (b2 - b1) * k);
}

export function lerpTheme(from: SceneTheme, to: SceneTheme, t: number): SceneTheme {
  return {
    bg: lerpHex(from.bg, to.bg, t),
    dim: lerpHex(from.dim, to.dim, t),
    main: lerpHex(from.main, to.main, t),
    bright: lerpHex(from.bright, to.bright, t),
  };
}

export function isGrayscaleHex(hex: string): boolean {
  if (!hex.startsWith('#') || hex.length !== 7) return false;
  const [r, g, b] = parseHexRgb(hex);
  return Math.max(r, g, b) - Math.min(r, g, b) <= 8;
}

export function tintIconColor(hex: string, theme: SceneTheme): string {
  if (!isGrayscaleHex(hex)) return hex;
  const [r] = parseHexRgb(hex);
  if (r >= 235) return theme.bright;
  if (r <= 150) return theme.dim;
  return theme.main;
}
