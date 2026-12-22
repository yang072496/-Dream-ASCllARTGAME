export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const CANVAS_WIDTH = 960;
export const CANVAS_HEIGHT = 720;
export const ROOM_HEIGHT = 608;
export const INVENTORY_HEIGHT = 112;

export const CHAR_W = 8;
export const CHAR_H = 16;
export const COLS = 120;
export const ROOM_ROWS = 38;
export const FULL_ROWS = 45;

export const ASCII_RAMP = ' .:-=+*#%@';
export const ASCII_DEFAULT_COLOR = '#E3E3E3';
export const ASCII_DIM_COLOR = '#555555';

/** 設為 true 時會顯示可互動物件的熱區框 */
export const DEBUG = false;

/** 謎題設定 */
export const SAFE_CODE = '3862';
export const PHONE_CORRECT = '9527';
export const PHONE_WRONG = ['9487', '7749'];
export const FINAL_COLOR = '#8A5A3C';

export interface PaintMix {
  blue: boolean;
  red: boolean;
  yellow: boolean;
}

export const EMPTY_MIX: PaintMix = { blue: false, red: false, yellow: false };

export function getMixColor(mix: PaintMix): string | null {
  const { blue, red, yellow } = mix;
  if (blue && red && yellow) return FINAL_COLOR;
  if (blue && red) return '#A855F7'; // 紫
  if (red && yellow) return '#F97316'; // 橘
  if (blue && yellow) return '#22C55E'; // 綠
  if (blue) return '#3B82F6';
  if (red) return '#EF4444';
  if (yellow) return '#FACC15';
  return null;
}

/** 房間順序（1→2→3→4→1 循環） */
export const ROOM_ORDER = [1, 2, 3, 4] as const;
export type RoomId = (typeof ROOM_ORDER)[number];

export type SubView =
  | null
  | 'r1_safe'
  | 'r1_safe_open'
  | 'r1_recipe'
  | 'r2_maze'
  | 'r2_slot'
  | 'r2_box_open'
  | 'r3_eyes'
  | 'r3_mix'
  | 'r3_bloom'
  | 'r4_phone'
  | 'r4_call';

/** 道具 ID 定義 */
export type ItemId =
  | 'seed'
  | 'recipe'
  | 'key_fake'
  | 'key_real'
  | 'coin'
  | 'marble'
  | 'empty_bottle'
  | 'paint_blue'
  | 'paint_red'
  | 'paint_yellow'
  | 'paint_mixed';

export interface ItemMeta {
  id: ItemId;
  name: string;
  /** 點擊道具欄時是否開啟放大檢視（如配方） */
  inspectView?: SubView;
}

export const ITEMS: Record<ItemId, ItemMeta> = {
  seed: {
    id: 'seed',
    name: '花的種子',
  },
  recipe: {
    id: 'recipe',
    name: '配方',
    inspectView: 'r1_recipe',
  },
  key_fake: {
    id: 'key_fake',
    name: '鑰匙',
  },
  key_real: {
    id: 'key_real',
    name: '鑰匙',
  },
  coin: {
    id: 'coin',
    name: '遊戲幣',
  },
  marble: {
    id: 'marble',
    name: '彈珠',
  },
  empty_bottle: {
    id: 'empty_bottle',
    name: '空瓶',
  },
  paint_blue: {
    id: 'paint_blue',
    name: '藍色顏料',
  },
  paint_red: {
    id: 'paint_red',
    name: '紅色顏料',
  },
  paint_yellow: {
    id: 'paint_yellow',
    name: '黃色顏料',
  },
  paint_mixed: {
    id: 'paint_mixed',
    name: '混好的顏料',
  },
};

/** 圖片資源路徑 */
export const ART_PATHS = {
  popup_error: '/assets/aistudio/ART_popup_error_2328ee1a.png',
  r1: '/assets/aistudio/ART_r1_c23c20e8.png',
  r1_safe: '/assets/aistudio/ART_r1_safe_218f45fb.png',
  r1_safe_open: '/assets/aistudio/ART_r1_safe_open_7993f39f.png',
  r1_recipe: '/assets/aistudio/ART_r1_recipe_9b29c265.png',
  r2: '/assets/aistudio/ART_r2_c02ea8be.png',
  r2_maze: '/assets/aistudio/ART_r2_maze_8374f0a7.png',
  r2_slot: '/assets/aistudio/ART_r2_slot_a0a5fbd8.png',
  r2_box_open: '/assets/aistudio/ART_r2_box_open_0847a21c.png',
  r3: '/assets/aistudio/ART_r3_b4c9e6a4.png',
  r3_eyes: '/assets/aistudio/ART_r3_eyes_4fbdd82f.png',
  r3_mix: '/assets/aistudio/ART_r3_mix_935b0378.png',
  r3_bloom: '/assets/aistudio/ART_r3_bloom_21fcaecb.png',
  r4: '/assets/aistudio/ART_r4_da34efb0.png',
  r4_phone: '/assets/aistudio/ART_r4_phone_f3cfc9a8.png',
  r4_call: '/assets/aistudio/ART_r4_call_c6e5a422.png',
  menu: '/assets/aistudio/ART_menu_60560a1c.png',
  loading: '/assets/aistudio/ART_loading_49b73ec5.png',
  win: '/assets/aistudio/ART_win_b8f01310.png',
} as const;

/** 無物品、無動態角色的乾淨背景圖（與同名 ART_ 尺寸、位置完全相同） */
export const BG_PATHS = {
  popup_error: '/assets/aistudio/BG_popup_error_2c74a5c0.png',
  r1: '/assets/aistudio/BG_r1_729bd392.png',
  r1_safe_open: '/assets/aistudio/BG_r1_safe_open_295f3f40.png',
  r3: '/assets/aistudio/BG_r3_48e5f44b.png',
  r3_eyes: '/assets/aistudio/BG_r3_eyes_b475bfb2.png',
  r3_mix: '/assets/aistudio/BG_r3_mix_abec00ee.png',
  r3_bloom: '/assets/aistudio/BG_r3_bloom_e9d2eda4.png',
  r4_phone: '/assets/aistudio/BG_r4_phone_4bb5b2eb.png',
  menu: '/assets/aistudio/BG_menu_fc21512b.png',
  loading: '/assets/aistudio/BG_loading_65df00bb.png',
  win: '/assets/aistudio/BG_win_4145c45e.png',
} as const;

/** 各房間可互動物件顯示名稱（集中管理，方便日後修改；兩把鑰匙都只能叫「鑰匙」） */
export const OBJECT_LABELS = {
  r1: {
    skull: '骷髏',
    safe: '保險箱',
  },
  r1_safe: {
    keypad: '密碼鍵盤',
    dial: '轉盤',
  },
  r1_safe_open: {
    seed: '花的種子',
    recipe: '配方',
    key: '鑰匙',
  },
  r2: {
    wallDevice: '神祕裝置',
    table: '滾珠台',
    poster: '海報',
    tiltedPainting: '歪掉的畫',
    slantedBook: '斜放的書',
  },
  r2_slot: {
    hole: '投入口',
  },
  r2_box_open: {
    note: '紙條',
  },
  r3: {
    eyes: '盯著你的眼睛',
    bottles: '空瓶',
    mixBucket: '調色桶',
    pot: '花盆',
  },
  r3_eyes: {
    blue: '藍眼睛',
    red: '紅眼睛',
    yellow: '黃眼睛',
  },
  r3_mix: {
    blue: '藍色顏料',
    red: '紅色顏料',
    yellow: '黃色顏料',
    bucket: '調色桶',
  },
  r3_bloom: {
    key: '鑰匙',
  },
  r4: {
    phone: '公共電話',
    door: '大門',
  },
  r4_phone: {
    keypad: '數字鍵盤',
    coin: '遊戲幣',
  },
} as const;

/** 從 ART_ 複製到隱藏畫布的尚未拿走物品範圍（960×720 座標） */
export const COPY_REGIONS = {
  r1Seed: { kind: 'rect' as const, x: 366, y: 150, w: 208, h: 281 },
  r1Recipe: { kind: 'rect' as const, x: 630, y: 98, w: 220, h: 162 },
  r1KeyFake: { kind: 'rect' as const, x: 612, y: 292, w: 242, h: 136 },
  r3Bottles: { kind: 'rect' as const, x: 562, y: 296, w: 202, h: 118 },
  r3MixBlue: { kind: 'rect' as const, x: 56, y: 280, w: 128, h: 218 },
  r3MixRed: { kind: 'rect' as const, x: 196, y: 280, w: 128, h: 218 },
  r3MixYellow: { kind: 'rect' as const, x: 336, y: 280, w: 128, h: 218 },
  r3BloomKey: { kind: 'circle' as const, cx: 480, cy: 180, r: 74 },
  r4PhoneCoin: { kind: 'circle' as const, cx: 840, cy: 512, r: 33 },
} as const;

/** 座標配置（一律以 960×720 為準） */
export const RECTS = {
  // 選單、載入、通關（整頁 960×720）
  menuCube: { x: 360, y: 290, w: 240, h: 240 },
  menuTitleText: { x: 140, y: 68, w: 680, h: 162 },
  menuBottomRow: { x: 0, y: 558, w: 960, h: 162 },
  menuBait1: { x: 150, y: 310, w: 170, h: 60 },
  menuBait2: { x: 640, y: 310, w: 170, h: 60 },
  menuBait3: { x: 90, y: 450, w: 170, h: 60 },
  menuBait4: { x: 700, y: 450, w: 170, h: 60 },
  loadingDancer: { x: 370, y: 184, w: 220, h: 278 },
  loadingBar: { x: 220, y: 500, w: 520, h: 70 },
  winCube: { x: 340, y: 110, w: 280, h: 280 },

  // 共用 UI
  subtitle: { x: 0, y: 552, w: 960, h: 56 },
  errorText: { x: 220, y: 474, w: 520, h: 50 },
  errorButton: { x: 390, y: 534, w: 180, h: 58 },
  errorDancer: { x: 350, y: 196, w: 260, h: 272 },

  // Room 1 主畫面
  r1Skull: { x: 84, y: 250, w: 152, h: 160 },
  r1SkullAnim: { x: 84, y: 234, w: 152, h: 192 },
  r1SpeechBubble: { x: 236, y: 150, w: 270, h: 80 },
  r1Safe: { x: 612, y: 172, w: 296, h: 366 },

  // Room 1 保險箱特寫
  safeDisplay: { x: 560, y: 100, w: 260, h: 90 },
  safeKeypadFirst: { x: 572, y: 232, w: 64, h: 64 },
  safeKeypadGap: 22,
  safeKeypadArea: { x: 572, y: 232, w: 236, h: 236 },
  safeDial: { x: 8, y: 40, w: 424, h: 530 },

  // Room 1 保險箱打開
  safeItemSeed: { x: 366, y: 152, w: 208, h: 288 },
  safeItemRecipe: { x: 626, y: 92, w: 228, h: 170 },
  safeItemKey: { x: 612, y: 280, w: 248, h: 150 },

  // Room 2 主畫面
  r2PhoneA: { x: 696, y: 38, w: 188, h: 224 },
  r2PhoneAText: { x: 716, y: 176, w: 148, h: 70 },
  r2PhoneB: { x: 706, y: 286, w: 186, h: 194 },
  r2PhoneBText: { x: 712, y: 294, w: 180, h: 182 },
  r2PhoneC: { x: 40, y: 384, w: 72, h: 142 },
  r2PhoneCText: { x: 40, y: 384, w: 72, h: 142 },
  r2Table: { x: 312, y: 372, w: 356, h: 136 },
  r2WallDevice: { x: 342, y: 52, w: 266, h: 266 },

  // Room 2 彈珠台迷宮
  mazeLeftMask: { x: 0, y: 0, w: 672, h: 608 },
  mazeField: { x: 40, y: 34, w: 620, h: 540 },
  mazeBtnUp: { x: 770, y: 220, w: 80, h: 60 },
  mazeBtnDown: { x: 770, y: 440, w: 80, h: 60 },
  mazeBtnLeft: { x: 690, y: 320, w: 60, h: 80 },
  mazeBtnRight: { x: 870, y: 320, w: 60, h: 80 },
  mazeBtnJump: { x: 768, y: 318, w: 84, h: 84 },

  // Room 2 投入口
  r2SlotHole: { x: 160, y: 130, w: 120, h: 120 },
  r2SlotScreen: { x: 440, y: 140, w: 350, h: 320 },

  // Room 2 箱子打開
  r2BoxNote: { x: 390, y: 250, w: 260, h: 100 },

  // Room 3 主畫面
  r3Bottles: { x: 560, y: 296, w: 196, h: 120 },
  r3Eyes: { x: 80, y: 90, w: 380, h: 360 },
  r3MixBucket: { x: 830, y: 292, w: 110, h: 130 },
  r3Pot: { x: 660, y: 84, w: 180, h: 132 },

  // Room 3 眼睛
  r3EyeBlue: { x: 60, y: 92, w: 340, h: 176 },
  r3EyeRed: { x: 490, y: 130, w: 400, h: 200 },
  r3EyeYellow: { x: 100, y: 346, w: 380, h: 188 },

  // Room 3 調色
  r3BottleBlue: { x: 56, y: 274, w: 128, h: 226 },
  r3BottleRed: { x: 196, y: 274, w: 128, h: 226 },
  r3BottleYellow: { x: 336, y: 274, w: 128, h: 226 },
  r3LiquidArea: { x: 576, y: 390, w: 268, h: 146 },
  r3BucketArea: { x: 536, y: 210, w: 350, h: 350 },
  r3MixResetBtn: { x: 60, y: 50, w: 200, h: 70 },

  // Room 3 花開
  r3BloomKey: { x: 394, y: 96, w: 172, h: 170 },

  // Room 4 主畫面
  r4Phone: { x: 158, y: 158, w: 194, h: 254 },
  r4Door: { x: 548, y: 58, w: 324, h: 480 },

  // Room 4 電話
  r4PhoneDisplay: { x: 420, y: 70, w: 380, h: 110 },
  r4PhoneKeypadFirst: { x: 450, y: 214, w: 76, h: 76 },
  r4PhoneKeypadGap: 46,
  r4PhoneKeypadArea: { x: 450, y: 214, w: 320, h: 320 },
  r4CoinSlotMask: { x: 800, y: 470, w: 80, h: 80 },
  r4CoinSlotHitbox: { x: 792, y: 462, w: 96, h: 96 },

  // Room 4 通話
  r4OperatorAnim: { x: 40, y: 110, w: 360, h: 498 },
  r4CallDialogue: { x: 420, y: 60, w: 500, h: 200 },
  r4CallOptionA: { x: 420, y: 300, w: 500, h: 90 },
  r4CallOptionB: { x: 420, y: 420, w: 500, h: 90 },
} as const;

/** Room 2 電話號碼配置（與主畫面座標對應） */
export const R2_PHONES = [
  { id: 'r2_phone_a', rect: RECTS.r2PhoneA, number: PHONE_WRONG[0] },
  { id: 'r2_phone_b', rect: RECTS.r2PhoneB, number: PHONE_WRONG[1] },
  { id: 'r2_phone_c', rect: RECTS.r2PhoneC, number: PHONE_CORRECT },
] as const;

/** 道具欄規格 */
export const INVENTORY_SLOTS = 6;
export const INVENTORY_SLOT_SIZE = 72;

/** 骷髏自動講冷笑話的間隔（毫秒） */
export const SKELETON_IDLE_MIN_MS = 5000;
export const SKELETON_IDLE_MAX_MS = 8000;

/** 字幕顯示時間（毫秒） */
export const SUBTITLE_DURATION_MS = 3200;
