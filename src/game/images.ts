import { ART_PATHS, BG_PATHS } from './config';

/**
 * 全遊戲用到的所有 BG_ 與 ART_ 圖片鍵名。
 * 啟動時全部預先載入完成，之後每個 AsciiScene 的 draw 都能同步繪製，絕不閃黑或缺失。
 */
export interface GameImages {
  BG_menu: HTMLImageElement;
  BG_loading: HTMLImageElement;
  BG_popup_error: HTMLImageElement;
  BG_r1: HTMLImageElement;
  BG_r1_safe_open: HTMLImageElement;
  ART_r1_safe: HTMLImageElement;
  ART_r1_safe_open: HTMLImageElement;
  ART_r1_recipe: HTMLImageElement;
  ART_r2: HTMLImageElement;
  ART_r2_slot: HTMLImageElement;
  ART_r2_box_open: HTMLImageElement;
  ART_r2_maze: HTMLImageElement;
  BG_r3: HTMLImageElement;
  ART_r3: HTMLImageElement;
  BG_r3_eyes: HTMLImageElement;
  BG_r3_mix: HTMLImageElement;
  ART_r3_mix: HTMLImageElement;
  BG_r3_bloom: HTMLImageElement;
  ART_r3_bloom: HTMLImageElement;
  ART_r4: HTMLImageElement;
  BG_r4_phone: HTMLImageElement;
  ART_r4_phone: HTMLImageElement;
}

const IMAGE_SOURCES: Record<keyof GameImages, string> = {
  BG_menu: BG_PATHS.menu,
  BG_loading: BG_PATHS.loading,
  BG_popup_error: BG_PATHS.popup_error,
  BG_r1: BG_PATHS.r1,
  BG_r1_safe_open: BG_PATHS.r1_safe_open,
  ART_r1_safe: ART_PATHS.r1_safe,
  ART_r1_safe_open: ART_PATHS.r1_safe_open,
  ART_r1_recipe: ART_PATHS.r1_recipe,
  ART_r2: ART_PATHS.r2,
  ART_r2_slot: ART_PATHS.r2_slot,
  ART_r2_box_open: ART_PATHS.r2_box_open,
  ART_r2_maze: ART_PATHS.r2_maze,
  BG_r3: BG_PATHS.r3,
  ART_r3: ART_PATHS.r3,
  BG_r3_eyes: BG_PATHS.r3_eyes,
  BG_r3_mix: BG_PATHS.r3_mix,
  ART_r3_mix: ART_PATHS.r3_mix,
  BG_r3_bloom: BG_PATHS.r3_bloom,
  ART_r3_bloom: ART_PATHS.r3_bloom,
  ART_r4: ART_PATHS.r4,
  BG_r4_phone: BG_PATHS.r4_phone,
  ART_r4_phone: ART_PATHS.r4_phone,
};

function loadOne(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`圖片載入失敗：${url}`));
    img.src = url;
  });
}

let cachedPromise: Promise<GameImages> | null = null;

export function preloadGameImages(): Promise<GameImages> {
  if (cachedPromise) return cachedPromise;

  const entries = Object.entries(IMAGE_SOURCES) as Array<[keyof GameImages, string]>;
  cachedPromise = Promise.all(
    entries.map(([key, url]) => loadOne(url).then((img) => [key, img] as const))
  )
    .then((pairs) => {
      const result = {} as GameImages;
      for (const [key, img] of pairs) {
        result[key] = img;
      }
      return result;
    })
    .catch((err) => {
      cachedPromise = null;
      throw err;
    });

  return cachedPromise;
}
