import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CANVAS_WIDTH,
  INVENTORY_HEIGHT,
  INVENTORY_SLOTS,
  INVENTORY_SLOT_SIZE,
  ITEMS,
  ItemId,
  ROOM_HEIGHT,
  RoomId,
} from '../game/config';
import { getPaintMixedIconRows, ITEM_ASCII_ROWS } from '../game/itemIcons';
import {
  SCENE_THEMES,
  SceneTheme,
  hexToRgba,
  tintIconColor,
} from '../game/themes';

export interface InventoryEntry {
  id: ItemId;
  count: number;
}

interface InventoryBarProps {
  currentRoom: RoomId;
  isZoomed: boolean;
  inventory: InventoryEntry[];
  selectedItemId: ItemId | null;
  mixedPaintColor?: string | null;
  muted: boolean;
  theme?: SceneTheme;
  onPrevOrBack: () => void;
  onNext: () => void;
  onSelectItem: (itemId: ItemId) => void;
  onOpenVolume: () => void;
  onOpenHelp: () => void;
}

/**
 * 下方道具欄（960×112）：
 * - 左側：左箭頭 / 返回
 * - 中間：6 格 72×72 道具格（ASCII 字元圖示，有彩度道具維持原色）
 * - 滑鼠移入、鍵盤聚焦或點擊道具時，於該格上方顯示名稱（黑底細框，點擊後 1.5 秒淡出）
 * - 右箭頭：固定於 766,628,110,72（相對於道具欄 top=20）
 * - 右下角兩顆 44×44 按鈕：音量 895,616（<)) / <x）、說明 895,666（?）
 */
export const InventoryBar: React.FC<InventoryBarProps> = ({
  currentRoom,
  isZoomed,
  inventory,
  selectedItemId,
  mixedPaintColor = null,
  muted,
  theme = SCENE_THEMES.r1,
  onPrevOrBack,
  onNext,
  onSelectItem,
  onOpenVolume,
  onOpenHelp,
}) => {
  const [page, setPage] = useState(0);
  const [hoverTip, setHoverTip] = useState<{ label: string; centerX: number } | null>(null);
  const [clickTip, setClickTip] = useState<{
    label: string;
    centerX: number;
    visible: boolean;
  } | null>(null);
  const clickTipTimerRef = useRef<number | null>(null);
  const clickClearTimerRef = useRef<number | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  const totalPages = Math.max(1, Math.ceil(inventory.length / INVENTORY_SLOTS));

  useEffect(() => {
    if (page >= totalPages) {
      setPage(Math.max(0, totalPages - 1));
    }
  }, [page, totalPages]);

  useEffect(() => {
    return () => {
      if (clickTipTimerRef.current !== null) window.clearTimeout(clickTipTimerRef.current);
      if (clickClearTimerRef.current !== null) window.clearTimeout(clickClearTimerRef.current);
    };
  }, []);

  const getSlotCenterX = useCallback((el: HTMLElement): number => {
    const bar = barRef.current;
    if (!bar) return CANVAS_WIDTH / 2;
    const barRect = bar.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    if (barRect.width === 0) return CANVAS_WIDTH / 2;
    return ((elRect.left + elRect.width / 2 - barRect.left) / barRect.width) * CANVAS_WIDTH;
  }, []);

  const showClickTip = useCallback((label: string, centerX: number) => {
    if (clickTipTimerRef.current !== null) window.clearTimeout(clickTipTimerRef.current);
    if (clickClearTimerRef.current !== null) window.clearTimeout(clickClearTimerRef.current);
    setClickTip({ label, centerX, visible: true });
    clickTipTimerRef.current = window.setTimeout(() => {
      setClickTip((prev) => (prev ? { ...prev, visible: false } : null));
      clickClearTimerRef.current = window.setTimeout(() => {
        setClickTip(null);
      }, 260);
    }, 1500);
  }, []);

  const startIdx = page * INVENTORY_SLOTS;
  const slots = Array.from(
    { length: INVENTORY_SLOTS },
    (_, i) => inventory[startIdx + i] ?? null
  );

  const activeTip = hoverTip
    ? { label: hoverTip.label, centerX: hoverTip.centerX, visible: true }
    : clickTip;
  const clampedTipX = activeTip
    ? Math.max(58, Math.min(CANVAS_WIDTH - 58, activeTip.centerX))
    : CANVAS_WIDTH / 2;

  return (
    <div
      ref={barRef}
      className="absolute left-0 right-0 border-t theme-transition z-30"
      style={{
        top: ROOM_HEIGHT,
        height: INVENTORY_HEIGHT,
        backgroundColor: theme.bg,
        borderColor: theme.dim,
      }}
    >
      {/* 道具欄上方物件名稱提示（黑底細框，不擋點擊、不超出畫面） */}
      {activeTip && (
        <div
          className="pointer-events-none font-ui absolute z-50 px-2.5 py-1 text-[14px] font-medium leading-none whitespace-nowrap border transition-opacity duration-200"
          style={{
            left: clampedTipX,
            bottom: INVENTORY_HEIGHT - 12,
            transform: 'translateX(-50%)',
            backgroundColor: '#000000',
            borderColor: theme.main,
            color: theme.bright,
            opacity: activeTip.visible ? 1 : 0,
          }}
        >
          {activeTip.label}
        </div>
      )}

      {/* 左邊按鈕：一般模式為左箭頭；放大畫面時改成「返回」 */}
      <div className="absolute left-[20px] top-[20px] flex items-center h-[72px]">
        <button
          type="button"
          onClick={onPrevOrBack}
          className={`font-ui h-[72px] flex items-center justify-center border hover:brightness-125 active:scale-95 transition-all theme-transition cursor-pointer whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 ${
            isZoomed
              ? 'px-5 text-[18px] font-medium tracking-wider'
              : 'w-[76px] text-[24px] font-ascii'
          }`}
          style={{
            borderColor: theme.main,
            backgroundColor: hexToRgba(theme.dim, 0.16),
            color: theme.bright,
          }}
          aria-label={isZoomed ? '返回' : '上一個房間'}
        >
          {isZoomed ? '返回' : '<'}
        </button>

        {!isZoomed && (
          <span
            className="font-ascii ml-3 text-[13px] whitespace-nowrap theme-transition"
            style={{ color: theme.dim }}
          >
            R{currentRoom}/4
          </span>
        )}
      </div>

      {/* 中間：6 格 72×72 道具格（ASCII 字元圖示） */}
      <div className="absolute left-[184px] top-[20px] w-[548px] h-[72px] flex items-center justify-center gap-2">
        {totalPages > 1 && (
          <button
            type="button"
            onClick={() => setPage((p) => (p - 1 + totalPages) % totalPages)}
            aria-label="上一頁道具"
            className="font-ascii w-[20px] h-[44px] flex items-center justify-center border hover:brightness-125 cursor-pointer theme-transition"
            style={{
              color: theme.main,
              borderColor: theme.dim,
              backgroundColor: theme.bg,
            }}
          >
            ‹
          </button>
        )}

        <div className="flex items-center gap-[12px]">
          {slots.map((entry, idx) => {
            const isSelected = entry !== null && selectedItemId === entry.id;
            const meta = entry ? ITEMS[entry.id] : null;
            const asciiRows = entry
              ? entry.id === 'paint_mixed' && mixedPaintColor
                ? getPaintMixedIconRows(mixedPaintColor)
                : ITEM_ASCII_ROWS[entry.id]
              : null;

            return (
              <button
                key={idx}
                type="button"
                onMouseEnter={(e) => {
                  if (!meta) return;
                  setHoverTip({ label: meta.name, centerX: getSlotCenterX(e.currentTarget) });
                }}
                onMouseLeave={() => setHoverTip(null)}
                onFocus={(e) => {
                  if (!meta) return;
                  setHoverTip({ label: meta.name, centerX: getSlotCenterX(e.currentTarget) });
                }}
                onBlur={() => setHoverTip(null)}
                onClick={(e) => {
                  if (!entry || !meta) return;
                  showClickTip(meta.name, getSlotCenterX(e.currentTarget));
                  onSelectItem(entry.id);
                }}
                disabled={!entry}
                aria-label={
                  meta
                    ? `${meta.name}${entry && entry.count > 1 ? ` ×${entry.count}` : ''}`
                    : '空道具格'
                }
                className={`relative flex flex-col items-center justify-center border transition-all theme-transition focus:outline-none focus-visible:ring-2 ${
                  entry ? 'cursor-pointer hover:brightness-125' : 'cursor-default'
                }`}
                style={{
                  width: INVENTORY_SLOT_SIZE,
                  height: INVENTORY_SLOT_SIZE,
                  borderColor: isSelected
                    ? theme.bright
                    : entry
                      ? theme.main
                      : theme.dim,
                  backgroundColor: isSelected
                    ? hexToRgba(theme.dim, 0.42)
                    : entry
                      ? hexToRgba(theme.dim, 0.14)
                      : hexToRgba(theme.bg, 0.65),
                  boxShadow: isSelected ? `0 0 0 1px ${theme.bright}` : 'none',
                }}
              >
                {entry && asciiRows && meta && (
                  <>
                    <div className="font-ascii text-[9.5px] leading-[9.5px] tracking-[0.04em] whitespace-pre mb-[2px]">
                      {asciiRows.map((row, rIdx) => (
                        <div key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <span
                              key={cIdx}
                              style={{ color: tintIconColor(cell.color, theme) }}
                            >
                              {cell.ch}
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                    <span
                      className="font-ui text-[10px] leading-none whitespace-nowrap"
                      style={{ color: theme.bright }}
                    >
                      {meta.name}
                    </span>
                    {entry.count > 1 && (
                      <span
                        className="font-ascii absolute top-[2px] right-[4px] text-[11px] font-bold leading-none"
                        style={{ color: theme.bright }}
                      >
                        {entry.count}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>

        {totalPages > 1 && (
          <button
            type="button"
            onClick={() => setPage((p) => (p + 1) % totalPages)}
            aria-label="下一頁道具"
            className="font-ascii w-[20px] h-[44px] flex items-center justify-center border hover:brightness-125 cursor-pointer theme-transition"
            style={{
              color: theme.main,
              borderColor: theme.dim,
              backgroundColor: theme.bg,
            }}
          >
            ›
          </button>
        )}
      </div>

      {/* 右箭頭：固定座標 766, 628, 110, 72（相對於 top=608 為 top=20） */}
      {!isZoomed && (
        <button
          type="button"
          onClick={onNext}
          className="font-ascii absolute flex items-center justify-center border text-[24px] hover:brightness-125 active:scale-95 transition-all theme-transition cursor-pointer focus:outline-none focus-visible:ring-2"
          style={{
            left: 766,
            top: 20,
            width: 110,
            height: 72,
            borderColor: theme.main,
            backgroundColor: hexToRgba(theme.dim, 0.16),
            color: theme.bright,
          }}
          aria-label="下一個房間"
          title="下一個房間"
        >
          &gt;
        </button>
      )}

      {/* 右下角兩顆 44×44 按鈕：音量 895,616、說明 895,666（相對 top=8、58） */}
      <button
        type="button"
        onClick={onOpenVolume}
        style={{
          left: 895,
          top: 8,
          width: 44,
          height: 44,
          borderColor: muted ? theme.dim : theme.main,
          color: muted ? theme.dim : theme.bright,
          backgroundColor: hexToRgba(theme.dim, muted ? 0.08 : 0.16),
        }}
        className="font-ascii absolute flex items-center justify-center border text-[13px] font-bold tracking-tight hover:brightness-125 transition-all theme-transition cursor-pointer focus:outline-none focus-visible:ring-2"
        aria-label="音量設定"
        title="音量"
      >
        {muted ? '<x' : '<))'}
      </button>

      <button
        type="button"
        onClick={onOpenHelp}
        style={{
          left: 895,
          top: 58,
          width: 44,
          height: 44,
          borderColor: theme.main,
          color: theme.bright,
          backgroundColor: hexToRgba(theme.dim, 0.16),
        }}
        className="font-ascii absolute flex items-center justify-center border text-[18px] font-bold hover:brightness-125 transition-all theme-transition cursor-pointer focus:outline-none focus-visible:ring-2"
        aria-label="遊玩說明"
        title="遊玩說明"
      >
        ?
      </button>
    </div>
  );
};
