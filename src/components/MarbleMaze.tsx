import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AsciiScene, THEMES, type Ctx } from '../game/asciiEngine';
import { retroAudio } from '../game/audio';
import {
  CHAR_H,
  CHAR_W,
  DEBUG,
  RECTS,
  ROOM_HEIGHT,
  Rect,
} from '../game/config';
import {
  ACCENT_COLORS,
  MARBLE_FLOOR_COLORS,
  hexToRgba,
} from '../game/themes';

interface Point {
  x: number;
  y: number;
}

interface Segment {
  a: Point;
  b: Point;
}

interface JumpZone {
  id: 'A' | 'B' | 'C';
  rect: Rect;
  targetLevel: 1 | 2;
  /** 跳躍方向單位向量 */
  dirX: number;
  dirY: number;
  /** 提示箭頭位置與符號 */
  arrowType: 'right' | 'down';
  arrowX: number;
  arrowY: number;
  /** 計算落點座標 */
  getLanding: (x: number, y: number) => Point;
}

interface ActiveJump {
  kind: 'zone' | 'hop';
  startAt: number;
  duration: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  dirX: number;
  dirY: number;
  targetLevel: 0 | 1 | 2;
}

interface MarbleMazeProps {
  rightArtImg: HTMLImageElement;
  onReachGoal: () => void;
  showScene?: boolean;
  interactive?: boolean;
  paused?: boolean;
  dimmed?: boolean;
}

const MAZE_CANVAS_W = 672;
const BALL_RADIUS = 14;
const WALL_THICKNESS = 12;
const WALL_HALF = WALL_THICKNESS / 2;
const START_POS: Point = { x: 92, y: 86 };
const GOAL_POS: Point = { x: 606, y: 522 };
const GOAL_RADIUS = 28;

const ZONE_JUMP_DURATION_MS = 450; // 弧線移動 0.45 秒
const INPLACE_HOP_DURATION_MS = 260; // 原地小跳
const JUMP_BUFFER_MS = 300; // 提早 0.3 秒按跳也算數
const LAND_BOUNCE_DURATION_MS = 200; // 落地輕微彈跳
const LAND_ROLL_SPEED = 160; // 落地保留往跳躍方向滾動的速度

const FLOOR_LOW = { x: 40, y: 34, w: 310, h: 540, color: MARBLE_FLOOR_COLORS.low };
const FLOOR_MID = { x: 350, y: 34, w: 310, h: 270, color: MARBLE_FLOOR_COLORS.mid };
const FLOOR_HIGH = { x: 350, y: 304, w: 310, h: 270, color: MARBLE_FLOOR_COLORS.high };

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const JUMP_ZONES: JumpZone[] = [
  {
    id: 'A',
    rect: { x: 290, y: 220, w: 60, h: 70 },
    targetLevel: 1,
    dirX: 1,
    dirY: 0,
    arrowType: 'right',
    arrowX: 352,
    arrowY: 255,
    getLanding: (_x, y) => ({
      x: 395,
      y: clamp(y, 240, 272),
    }),
  },
  {
    id: 'B',
    rect: { x: 476, y: 244, w: 78, h: 60 },
    targetLevel: 2,
    dirX: 0,
    dirY: 1,
    arrowType: 'down',
    arrowX: 515,
    arrowY: 304,
    getLanding: (x, _y) => ({
      x: clamp(x, 494, 536),
      y: 349,
    }),
  },
  {
    id: 'C',
    rect: { x: 566, y: 244, w: 88, h: 60 },
    targetLevel: 2,
    dirX: 0,
    dirY: 1,
    arrowType: 'down',
    arrowX: 610,
    arrowY: 304,
    getLanding: (x, _y) => ({
      x: clamp(x, 584, 636),
      y: 349,
    }),
  },
];

// 外框 + 題目指定的 10 條連續折線牆
const WALL_POLYLINES: Point[][] = [
  // 外框 (40,34,620,540)
  [
    { x: 40, y: 34 },
    { x: 660, y: 34 },
    { x: 660, y: 574 },
    { x: 40, y: 574 },
    { x: 40, y: 34 },
  ],
  // 內部牆體
  [
    { x: 350, y: 34 },
    { x: 350, y: 215 },
  ],
  [
    { x: 350, y: 295 },
    { x: 350, y: 574 },
  ],
  [
    { x: 230, y: 34 },
    { x: 230, y: 120 },
    { x: 350, y: 120 },
  ],
  [
    { x: 40, y: 260 },
    { x: 150, y: 260 },
    { x: 150, y: 170 },
    { x: 240, y: 170 },
    { x: 240, y: 420 },
    { x: 150, y: 420 },
    { x: 150, y: 500 },
  ],
  [
    { x: 350, y: 304 },
    { x: 470, y: 304 },
    { x: 470, y: 210 },
  ],
  [
    { x: 560, y: 34 },
    { x: 560, y: 120 },
    { x: 470, y: 120 },
  ],
  [
    { x: 560, y: 200 },
    { x: 660, y: 200 },
  ],
  [
    { x: 470, y: 400 },
    { x: 470, y: 480 },
    { x: 400, y: 480 },
  ],
  [
    { x: 560, y: 300 },
    { x: 560, y: 400 },
    { x: 660, y: 400 },
  ],
  [
    { x: 560, y: 480 },
    { x: 560, y: 574 },
  ],
];

const WALL_SEGMENTS: Segment[] = WALL_POLYLINES.flatMap((line) => {
  const segs: Segment[] = [];
  for (let i = 0; i < line.length - 1; i++) {
    segs.push({ a: line[i], b: line[i + 1] });
  }
  return segs;
});

function pointInRect(px: number, py: number, rect: Rect): boolean {
  return (
    px >= rect.x &&
    px <= rect.x + rect.w &&
    py >= rect.y &&
    py <= rect.y + rect.h
  );
}

function findJumpZone(x: number, y: number, currentLevel: 0 | 1 | 2): JumpZone | null {
  for (const zone of JUMP_ZONES) {
    if (zone.targetLevel === currentLevel + 1 && pointInRect(x, y, zone.rect)) {
      return zone;
    }
  }
  return null;
}

function closestPointOnSegment(px: number, py: number, a: Point, b: Point): Point {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return { x: a.x, y: a.y };
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lenSq));
  return { x: a.x + t * dx, y: a.y + t * dy };
}

/**
 * 預先繪製靜態迷宮層：純色高度地板 + 嚴格對齊 8×16 格線的 ASCII 牆（"@", "#", "+"），使用 THEMES.room2 配色
 */
function buildMazeStaticLayer(): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = MAZE_CANVAS_W;
  off.height = ROOM_HEIGHT;
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  ctx.fillStyle = THEMES.room2.bg;
  ctx.fillRect(0, 0, off.width, off.height);

  // 1. 最下層：純色地板色塊分辨高度（不填字元、不顯示文字）
  ctx.fillStyle = FLOOR_LOW.color;
  ctx.fillRect(FLOOR_LOW.x, FLOOR_LOW.y, FLOOR_LOW.w, FLOOR_LOW.h);

  ctx.fillStyle = FLOOR_MID.color;
  ctx.fillRect(FLOOR_MID.x, FLOOR_MID.y, FLOOR_MID.w, FLOOR_MID.h);

  ctx.fillStyle = FLOOR_HIGH.color;
  ctx.fillRect(FLOOR_HIGH.x, FLOOR_HIGH.y, FLOOR_HIGH.w, FLOOR_HIGH.h);

  // 2. 收集每個 8×16 格子對應的牆壁字元（每格最多一字，完全不重疊）
  const cols = Math.floor(off.width / CHAR_W);
  const rows = Math.floor(off.height / CHAR_H);
  const gridChars = new Map<string, string>();

  const markCell = (col: number, row: number, ch: string) => {
    if (col < 0 || col >= cols || row < 0 || row >= rows) return;
    const key = `${col},${row}`;
    // 轉角／端點 '+' 優先
    if (gridChars.get(key) === '+' && ch !== '+') return;
    gridChars.set(key, ch);
  };

  for (const seg of WALL_SEGMENTS) {
    const isVertical = Math.abs(seg.a.x - seg.b.x) < 0.5;
    const isHorizontal = Math.abs(seg.a.y - seg.b.y) < 0.5;

    if (isHorizontal) {
      const y = seg.a.y;
      const minX = Math.min(seg.a.x, seg.b.x);
      const maxX = Math.max(seg.a.x, seg.b.x);
      const row = Math.round((y - CHAR_H * 0.5) / CHAR_H);
      const startCol = Math.round((minX - CHAR_W * 0.5) / CHAR_W);
      const endCol = Math.round((maxX - CHAR_W * 0.5) / CHAR_W);

      for (let col = startCol; col <= endCol; col++) {
        const isEnd = col === startCol || col === endCol;
        const ch = isEnd ? '+' : col % 2 === 0 ? '@' : '#';
        markCell(col, row, ch);
      }
    } else if (isVertical) {
      const x = seg.a.x;
      const minY = Math.min(seg.a.y, seg.b.y);
      const maxY = Math.max(seg.a.y, seg.b.y);
      const col = Math.round((x - CHAR_W * 0.5) / CHAR_W);
      const startRow = Math.round((minY - CHAR_H * 0.5) / CHAR_H);
      const endRow = Math.round((maxY - CHAR_H * 0.5) / CHAR_H);

      for (let row = startRow; row <= endRow; row++) {
        const isEnd = row === startRow || row === endRow;
        const ch = isEnd ? '+' : row % 2 === 0 ? '@' : '#';
        markCell(col, row, ch);
      }
    }
  }

  // 3. 繪製對齊格線的 ASCII 牆字元
  ctx.font = '700 13px "IBM Plex Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const [key, ch] of gridChars.entries()) {
    const [colStr, rowStr] = key.split(',');
    const col = Number(colStr);
    const row = Number(rowStr);
    const cx = col * CHAR_W + CHAR_W * 0.5;
    const cy = row * CHAR_H + CHAR_H * 0.5 + 0.5;

    ctx.fillStyle =
      ch === '@'
        ? THEMES.room2.bright
        : ch === '#'
          ? THEMES.room2.main
          : THEMES.room2.dim;
    ctx.fillText(ch, cx, cy);
  }

  return off;
}

type DirectionKey = 'up' | 'down' | 'left' | 'right';
type ControlId = DirectionKey | 'jump';

const CONTROL_BUTTONS: Array<{
  id: ControlId;
  label: string;
  rect: Rect;
}> = [
  { id: 'up', label: '上', rect: RECTS.mazeBtnUp },
  { id: 'down', label: '下', rect: RECTS.mazeBtnDown },
  { id: 'left', label: '左', rect: RECTS.mazeBtnLeft },
  { id: 'right', label: '右', rect: RECTS.mazeBtnRight },
  { id: 'jump', label: '跳', rect: RECTS.mazeBtnJump },
];

export const MarbleMaze: React.FC<MarbleMazeProps> = ({
  rightArtImg,
  onReachGoal,
  showScene = true,
  interactive = true,
  paused = false,
  dimmed = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const staticMazeRef = useRef<HTMLCanvasElement | null>(null);
  const [jumpHintActive, setJumpHintActive] = useState(false);
  const [jumpBtnPressed, setJumpBtnPressed] = useState(false);
  const btnOverlayRefs = useRef<Partial<Record<DirectionKey, HTMLButtonElement | null>>>({});
  const pausedRef = useRef(paused);
  const dimmedRef = useRef(dimmed);
  pausedRef.current = paused;
  dimmedRef.current = dimmed;

  // 分別追蹤鍵盤方向與多點觸控指標
  const kbDirsRef = useRef<Record<DirectionKey, boolean>>({
    up: false,
    down: false,
    left: false,
    right: false,
  });
  const activePointersRef = useRef<Map<number, ControlId>>(new Map());
  const jumpHintActiveRef = useRef(false);

  const ballRef = useRef({
    x: START_POS.x,
    y: START_POS.y,
    vx: 0,
    vy: 0,
    currentLevel: 0 as 0 | 1 | 2,
    activeJump: null as ActiveJump | null,
    jumpBufferUntil: -10000,
    landBounceAt: -10000,
    goalReachedAt: null as number | null,
  });

  const onReachGoalRef = useRef(onReachGoal);
  onReachGoalRef.current = onReachGoal;

  // 右側方向鍵區以共用 AsciiScene (fps=0) 繪製 ART_r2_maze
  const drawRightArt = useCallback(
    (c: Ctx) => {
      c.save();
      c.beginPath();
      c.rect(MAZE_CANVAS_W, 0, 960 - MAZE_CANVAS_W, ROOM_HEIGHT);
      c.clip();
      c.drawImage(rightArtImg, 0, 0);
      c.restore();
    },
    [rightArtImg]
  );

  // 建立靜態迷宮層（純色高度 + 8×16 格線對齊 ASCII 牆）；字型載入後重建確保字元清晰
  useEffect(() => {
    staticMazeRef.current = buildMazeStaticLayer();
    let active = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (active) {
          staticMazeRef.current = buildMazeStaticLayer();
        }
      });
    }
    return () => {
      active = false;
    };
  }, []);

  const syncControlHighlight = useCallback(() => {
    const ptrs = Array.from(activePointersRef.current.values());
    for (const dir of ['up', 'down', 'left', 'right'] as DirectionKey[]) {
      const el = btnOverlayRefs.current[dir];
      if (!el) continue;
      const active = ptrs.includes(dir) || kbDirsRef.current[dir];
      el.style.backgroundColor = active
        ? hexToRgba(THEMES.room2.bright, 0.2)
        : 'transparent';
    }
  }, []);

  const getPressedDirs = (): Record<DirectionKey, boolean> => {
    const out: Record<DirectionKey, boolean> = {
      up: kbDirsRef.current.up,
      down: kbDirsRef.current.down,
      left: kbDirsRef.current.left,
      right: kbDirsRef.current.right,
    };
    for (const ctrl of activePointersRef.current.values()) {
      if (ctrl !== 'jump') out[ctrl] = true;
    }
    return out;
  };

  const resetBall = useCallback(() => {
    ballRef.current = {
      x: START_POS.x,
      y: START_POS.y,
      vx: 0,
      vy: 0,
      currentLevel: 0,
      activeJump: null,
      jumpBufferUntil: -10000,
      landBounceAt: -10000,
      goalReachedAt: null,
    };
    if (jumpHintActiveRef.current) {
      jumpHintActiveRef.current = false;
      setJumpHintActive(false);
    }
  }, []);

  const startZoneJump = useCallback((zone: JumpZone, now: number) => {
    const ball = ballRef.current;
    const landing = zone.getLanding(ball.x, ball.y);
    ball.activeJump = {
      kind: 'zone',
      startAt: now,
      duration: ZONE_JUMP_DURATION_MS,
      startX: ball.x,
      startY: ball.y,
      endX: landing.x,
      endY: landing.y,
      dirX: zone.dirX,
      dirY: zone.dirY,
      targetLevel: zone.targetLevel,
    };
    ball.jumpBufferUntil = -10000;
    ball.vx = 0;
    ball.vy = 0;
    retroAudio.play('jump');
    if (jumpHintActiveRef.current) {
      jumpHintActiveRef.current = false;
      setJumpHintActive(false);
    }
  }, []);

  const triggerJump = useCallback(() => {
    if (!interactive) return;
    retroAudio.ensureBgmRunning();
    const now = performance.now();
    const ball = ballRef.current;
    if (ball.goalReachedAt !== null) return;

    // 正在執行跳躍區弧線跳躍時忽略連按
    if (ball.activeJump?.kind === 'zone') return;

    const zone = findJumpZone(ball.x, ball.y, ball.currentLevel);
    if (zone) {
      startZoneJump(zone, now);
      return;
    }

    // 不在跳躍區：提早 0.3 秒緩衝 + 原地小跳（無懲罰）
    ball.jumpBufferUntil = now + JUMP_BUFFER_MS;
    if (!ball.activeJump) {
      ball.activeJump = {
        kind: 'hop',
        startAt: now,
        duration: INPLACE_HOP_DURATION_MS,
        startX: ball.x,
        startY: ball.y,
        endX: ball.x,
        endY: ball.y,
        dirX: 0,
        dirY: 0,
        targetLevel: ball.currentLevel,
      };
      retroAudio.play('jump');
    }
  }, [interactive, startZoneJump]);

  // 鍵盤控制：方向鍵支援斜向同時按、空白鍵跳躍
  useEffect(() => {
    if (!interactive) {
      kbDirsRef.current = { up: false, down: false, left: false, right: false };
      activePointersRef.current.clear();
      syncControlHighlight();
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        kbDirsRef.current.up = true;
        syncControlHighlight();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        kbDirsRef.current.down = true;
        syncControlHighlight();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        kbDirsRef.current.left = true;
        syncControlHighlight();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        kbDirsRef.current.right = true;
        syncControlHighlight();
      } else if (e.key === ' ' || e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) {
          setJumpBtnPressed(true);
          triggerJump();
          window.setTimeout(() => {
            setJumpBtnPressed(false);
          }, 140);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp') kbDirsRef.current.up = false;
      else if (e.key === 'ArrowDown') kbDirsRef.current.down = false;
      else if (e.key === 'ArrowLeft') kbDirsRef.current.left = false;
      else if (e.key === 'ArrowRight') kbDirsRef.current.right = false;
      syncControlHighlight();
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      kbDirsRef.current = { up: false, down: false, left: false, right: false };
      syncControlHighlight();
    };
  }, [interactive, triggerJump, syncControlHighlight]);

  const interactiveRef = useRef(interactive);
  interactiveRef.current = interactive;

  // 60fps 物理更新與左側迷宮繪圖迴圈
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      const ball = ballRef.current;

      if (pausedRef.current) {
        const shiftMs = Math.max(0, rawDt * 1000);
        if (ball.activeJump) ball.activeJump.startAt += shiftMs;
        if (ball.goalReachedAt !== null) ball.goalReachedAt += shiftMs;
        if (ball.jumpBufferUntil > 0) ball.jumpBufferUntil += shiftMs;
        if (ball.landBounceAt > 0) ball.landBounceAt += shiftMs;
      } else if (ball.goalReachedAt !== null) {
        if (now - ball.goalReachedAt >= 900) {
          resetBall();
        }
      } else if (interactiveRef.current) {
        const currentJump = ball.activeJump;

        if (currentJump && currentJump.kind === 'zone') {
          const t = Math.min(1, Math.max(0, (now - currentJump.startAt) / currentJump.duration));
          ball.x = currentJump.startX + (currentJump.endX - currentJump.startX) * t;
          ball.y = currentJump.startY + (currentJump.endY - currentJump.startY) * t;

          if (t >= 1) {
            ball.x = currentJump.endX;
            ball.y = currentJump.endY;
            ball.currentLevel = currentJump.targetLevel;
            ball.vx = currentJump.dirX * LAND_ROLL_SPEED;
            ball.vy = currentJump.dirY * LAND_ROLL_SPEED;
            ball.activeJump = null;
            ball.landBounceAt = now;
            retroAudio.play('land');
          }
        } else {
          if (currentJump && currentJump.kind === 'hop') {
            if (now - currentJump.startAt >= currentJump.duration) {
              ball.activeJump = null;
              ball.landBounceAt = now;
              retroAudio.play('land');
            }
          }

          const dirs = getPressedDirs();
          let ax = 0;
          let ay = 0;
          if (dirs.left) ax -= 1;
          if (dirs.right) ax += 1;
          if (dirs.up) ay -= 1;
          if (dirs.down) ay += 1;

          const hasInput = ax !== 0 || ay !== 0;
          if (ax !== 0 && ay !== 0) {
            const inv = 1 / Math.SQRT2;
            ax *= inv;
            ay *= inv;
          }

          if (hasInput) {
            const accel = 1850;
            const maxSpeed = 245;
            const moveDrag = Math.exp(-7.2 * dt);
            ball.vx = (ball.vx + ax * accel * dt) * moveDrag;
            ball.vy = (ball.vy + ay * accel * dt) * moveDrag;
            const sp = Math.hypot(ball.vx, ball.vy);
            if (sp > maxSpeed) {
              const s = maxSpeed / sp;
              ball.vx *= s;
              ball.vy *= s;
            }
          } else {
            const stopDrag = Math.exp(-10.5 * dt);
            ball.vx *= stopDrag;
            ball.vy *= stopDrag;
            if (Math.hypot(ball.vx, ball.vy) < 8) {
              ball.vx = 0;
              ball.vy = 0;
            }
          }

          const subSteps = 5;
          const subDt = dt / subSteps;
          const minDist = BALL_RADIUS + WALL_HALF;

          for (let s = 0; s < subSteps; s++) {
            ball.x += ball.vx * subDt;
            ball.y += ball.vy * subDt;

            ball.x = clamp(ball.x, 40 + minDist, 660 - minDist);
            ball.y = clamp(ball.y, 34 + minDist, 574 - minDist);

            for (const seg of WALL_SEGMENTS) {
              const cp = closestPointOnSegment(ball.x, ball.y, seg.a, seg.b);
              const dx = ball.x - cp.x;
              const dy = ball.y - cp.y;
              const distSq = dx * dx + dy * dy;

              if (distSq < minDist * minDist) {
                const dist = Math.sqrt(distSq);
                let nx = 1;
                let ny = 0;
                if (dist > 0.0001) {
                  nx = dx / dist;
                  ny = dy / dist;
                }
                const overlap = minDist - dist;
                ball.x += nx * overlap;
                ball.y += ny * overlap;

                const vn = ball.vx * nx + ball.vy * ny;
                if (vn < 0) {
                  ball.vx -= vn * nx;
                  ball.vy -= vn * ny;
                }
              }
            }

            if (ball.currentLevel === 0) {
              const maxL0X = 350 - BALL_RADIUS;
              if (ball.x > maxL0X) {
                ball.x = maxL0X;
                if (ball.vx > 0) ball.vx = 0;
              }
            } else if (ball.currentLevel === 1) {
              if (ball.x <= 350 - BALL_RADIUS) {
                ball.currentLevel = 0;
              } else {
                const maxL1Y = 304 - BALL_RADIUS;
                if (ball.y > maxL1Y) {
                  ball.y = maxL1Y;
                  if (ball.vy > 0) ball.vy = 0;
                }
              }
            } else {
              if (ball.x <= 350 - BALL_RADIUS) {
                ball.currentLevel = 0;
              } else if (ball.y <= 304 - BALL_RADIUS) {
                ball.currentLevel = 1;
              }
            }
          }

          const zoneNow = findJumpZone(ball.x, ball.y, ball.currentLevel);
          if (zoneNow && now <= ball.jumpBufferUntil) {
            startZoneJump(zoneNow, now);
          }

          const shouldHint = Boolean(zoneNow && ball.activeJump?.kind !== 'zone');
          if (shouldHint !== jumpHintActiveRef.current) {
            jumpHintActiveRef.current = shouldHint;
            setJumpHintActive(shouldHint);
          }
        }

        if (ball.activeJump?.kind !== 'zone') {
          const distGoal = Math.hypot(ball.x - GOAL_POS.x, ball.y - GOAL_POS.y);
          if (distGoal <= GOAL_RADIUS) {
            ball.goalReachedAt = now;
            ball.vx = 0;
            ball.vy = 0;
            if (jumpHintActiveRef.current) {
              jumpHintActiveRef.current = false;
              setJumpHintActive(false);
            }
            onReachGoalRef.current();
          }
        }
      }

      // 繪製左側迷宮畫面
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = THEMES.room2.bg;
          ctx.fillRect(0, 0, MAZE_CANVAS_W, ROOM_HEIGHT);

          if (staticMazeRef.current) {
            ctx.drawImage(staticMazeRef.current, 0, 0);
          }

          // 黃色終點
          const goalCelebrating = ball.goalReachedAt !== null;
          const pulseScale = goalCelebrating
            ? 1 + Math.sin(((now - ball.goalReachedAt!) / 1000) * Math.PI * 2 * 2.0) * 0.12
            : 1;
          ctx.save();
          ctx.translate(GOAL_POS.x, GOAL_POS.y);
          ctx.scale(pulseScale, pulseScale);
          ctx.beginPath();
          ctx.arc(0, 0, GOAL_RADIUS, 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0, 0, GOAL_RADIUS - 6, 0, Math.PI * 2);
          ctx.fillStyle = '#F5C942';
          ctx.fill();
          ctx.restore();

          // 跳躍區提示
          const activeZone =
            ball.goalReachedAt === null && ball.activeJump?.kind !== 'zone'
              ? findJumpZone(ball.x, ball.y, ball.currentLevel)
              : null;

          const hintBlinkAlpha = 0.42 + 0.58 * ((Math.sin((now / 1000) * Math.PI * 2 * 1.5) + 1) / 2);

          if (activeZone) {
            ctx.save();
            ctx.globalAlpha = hintBlinkAlpha;
            ctx.fillStyle = ACCENT_COLORS.jumpYellow;
            ctx.font = '700 18px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (activeZone.arrowType === 'right') {
              ctx.fillText('>>>', activeZone.arrowX + 6, activeZone.arrowY);
            } else {
              ctx.fillText('v', activeZone.arrowX, activeZone.arrowY - 12);
              ctx.fillText('v', activeZone.arrowX, activeZone.arrowY + 4);
              ctx.fillText('v', activeZone.arrowX, activeZone.arrowY + 20);
            }
            ctx.restore();
          }

          // 白色彈珠
          let arc = 0;
          let maxScaleBonus = 0;
          let maxLift = 0;
          let showShadow = false;

          if (ball.activeJump) {
            const p = clamp((now - ball.activeJump.startAt) / ball.activeJump.duration, 0, 1);
            arc = Math.sin(p * Math.PI);
            showShadow = true;
            if (ball.activeJump.kind === 'zone') {
              maxScaleBonus = 0.4;
              maxLift = 24;
            } else {
              maxScaleBonus = 0.2;
              maxLift = 12;
            }
          } else {
            const landElapsed = now - ball.landBounceAt;
            if (landElapsed >= 0 && landElapsed < LAND_BOUNCE_DURATION_MS) {
              const lp = landElapsed / LAND_BOUNCE_DURATION_MS;
              arc = Math.sin(lp * Math.PI) * (1 - lp * 0.45);
              maxScaleBonus = 0.12;
              maxLift = 7;
              showShadow = true;
            }
          }

          if (showShadow && arc > 0.01) {
            const shadowScale = 1 - 0.46 * arc;
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(
              ball.x + 2 * arc,
              ball.y + 8 + 4 * arc,
              BALL_RADIUS * 0.96 * shadowScale,
              BALL_RADIUS * 0.56 * shadowScale,
              0,
              0,
              Math.PI * 2
            );
            ctx.fillStyle = hexToRgba(THEMES.room2.bg, 0.42 - 0.12 * arc);
            ctx.fill();
            ctx.restore();
          }

          const drawRadius = BALL_RADIUS * (1 + maxScaleBonus * arc);
          const drawY = ball.y - maxLift * arc;

          ctx.save();
          ctx.beginPath();
          ctx.arc(ball.x, drawY, drawRadius, 0, Math.PI * 2);
          ctx.fillStyle = THEMES.room2.bright;
          ctx.fill();
          ctx.lineWidth = 1.2;
          ctx.strokeStyle =
            arc > 0.05 ? THEMES.room2.main : hexToRgba(THEMES.room2.bg, 0.28);
          ctx.stroke();
          ctx.restore();

          if (activeZone) {
            const bobY = Math.sin((now / 1000) * Math.PI * 2 * 1.8) * 5;
            const labelY = drawY - drawRadius - 20 + bobY;
            ctx.save();
            ctx.font = '700 20px "Noto Sans TC", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = ACCENT_COLORS.jumpYellow;
            ctx.fillText('跳！', ball.x, labelY + 1);
            ctx.restore();
          }

          if (dimmedRef.current) {
            ctx.fillStyle = hexToRgba(THEMES.room2.bg, 0.68);
            ctx.fillRect(0, 0, MAZE_CANVAS_W, ROOM_HEIGHT);
          }

          if (DEBUG) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 224, 102, 0.85)';
            ctx.fillStyle = 'rgba(255, 224, 102, 0.12)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([5, 4]);
            ctx.font = '600 11px "IBM Plex Mono", monospace';
            for (const z of JUMP_ZONES) {
              ctx.strokeRect(z.rect.x, z.rect.y, z.rect.w, z.rect.h);
              ctx.fillStyle = '#FFE066';
              ctx.fillText(`ZONE ${z.id}`, z.rect.x + 4, z.rect.y + 4);
            }
            ctx.restore();
          }
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [resetBall, startZoneJump]);

  const handleControlPointerDown = (id: ControlId) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!interactive) return;
    retroAudio.ensureBgmRunning();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    activePointersRef.current.set(e.pointerId, id);
    syncControlHighlight();
    if (id === 'jump') {
      setJumpBtnPressed(true);
      triggerJump();
    }
  };

  const handleControlPointerEnd = (id: ControlId) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.delete(e.pointerId);
    }
    if (id === 'jump') {
      const stillHoldingJump = Array.from(activePointersRef.current.values()).includes('jump');
      setJumpBtnPressed(stillHoldingJump);
    }
    syncControlHighlight();
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none touch-none"
      style={{ backgroundColor: THEMES.room2.bg }}
    >
      {/* 右側 ASCII 方向鍵背景（只用一個 AsciiScene，fps=0） */}
      {showScene && (
        <AsciiScene
          key="r2_maze"
          draw={drawRightArt}
          theme={THEMES.room2}
          height={608}
          fps={0}
        />
      )}

      {/* 左側迷宮遊戲區（維持現有玩法與物理） */}
      <canvas
        ref={canvasRef}
        width={MAZE_CANVAS_W}
        height={ROOM_HEIGHT}
        className="absolute left-0 top-0 block"
      />

      {/* 右側變暗遮罩 */}
      {dimmed && (
        <div
          className="pointer-events-none absolute top-0 right-0 bottom-0"
          style={{
            left: MAZE_CANVAS_W,
            backgroundColor: hexToRgba(THEMES.room2.bg, 0.68),
          }}
        />
      )}

      {/* 右側虛擬控制按鈕（對應右側 ASCII 方向鍵與中央跳躍鍵座標，支援多點觸控） */}
      {CONTROL_BUTTONS.map((btn) =>
        btn.id === 'jump' ? (
          <button
            key={btn.id}
            type="button"
            aria-label="跳"
            onPointerDown={handleControlPointerDown('jump')}
            onPointerUp={handleControlPointerEnd('jump')}
            onPointerCancel={handleControlPointerEnd('jump')}
            className={`font-ui absolute flex items-center justify-center rounded-full border-4 text-[30px] font-bold tracking-[0.06em] cursor-pointer transition-colors duration-150 focus:outline-none focus-visible:ring-2 touch-none ${
              jumpHintActive
                ? 'shadow-[0_0_20px_rgba(250,204,21,0.55)]'
                : 'hover:brightness-125'
            }`}
            style={{
              left: btn.rect.x,
              top: btn.rect.y,
              width: btn.rect.w,
              height: btn.rect.h,
              backgroundColor: jumpHintActive
                ? hexToRgba(ACCENT_COLORS.jumpYellow, 0.88)
                : jumpBtnPressed
                  ? hexToRgba(THEMES.room2.main, 0.45)
                  : hexToRgba(THEMES.room2.bg, 0.65),
              borderColor: jumpHintActive
                ? '#FEF08A'
                : jumpBtnPressed
                  ? THEMES.room2.bright
                  : 'transparent',
              color: jumpHintActive ? THEMES.room2.bg : THEMES.room2.bright,
            }}
          >
            跳
          </button>
        ) : (
          <button
            key={btn.id}
            ref={(el) => {
              btnOverlayRefs.current[btn.id as DirectionKey] = el;
            }}
            type="button"
            aria-label={btn.label}
            onPointerDown={handleControlPointerDown(btn.id)}
            onPointerUp={handleControlPointerEnd(btn.id)}
            onPointerCancel={handleControlPointerEnd(btn.id)}
            className="absolute bg-transparent cursor-pointer transition-colors duration-75 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80 touch-none"
            style={{
              left: btn.rect.x,
              top: btn.rect.y,
              width: btn.rect.w,
              height: btn.rect.h,
              border: DEBUG ? '1px dashed #FFE066' : undefined,
            }}
          />
        )
      )}
    </div>
  );
};
