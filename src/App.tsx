import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HelpPanel, VolumePanel } from './components/AsciiPanels';
import { CallView } from './components/CallView';
import { ErrorPopup } from './components/ErrorPopup';
import { InventoryBar, InventoryEntry } from './components/InventoryBar';
import { LoadingScreen } from './components/LoadingScreen';
import { MarbleMaze } from './components/MarbleMaze';
import { MenuScreen } from './components/MenuScreen';
import { NumericKeypad } from './components/NumericKeypad';
import { SubtitleBar } from './components/SubtitleBar';
import { AsciiScene, THEMES, type Ctx, type Draw, type Theme } from './game/asciiEngine';
import {
  BLEED_SECONDS,
  BLOOM_SECONDS,
  drawBloom,
  drawEyesScene,
  drawItem,
  drawRoomEyes,
  drawSkull,
  type ErrorMood,
  type Pigment,
  type SkullMood,
} from './game/asciiScenes';
import { RED_THEME, WinParty, type PartyStage } from './game/asciiParty';
import { retroAudio } from './game/audio';
import { CALL_OPERATOR_LINES } from './game/callQuestions';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  DEBUG,
  EMPTY_MIX,
  ITEMS,
  ItemId,
  OBJECT_LABELS,
  PHONE_CORRECT,
  PHONE_WRONG,
  PaintMix,
  R2_PHONES,
  RECTS,
  ROOM_HEIGHT,
  ROOM_ORDER,
  Rect,
  RoomId,
  SAFE_CODE,
  SKELETON_IDLE_MAX_MS,
  SKELETON_IDLE_MIN_MS,
  SUBTITLE_DURATION_MS,
  SubView,
  getMixColor,
} from './game/config';
import {
  ERROR_LIE_LINES,
  ERROR_STOMP_LINES,
  GENERIC_ERROR_MESSAGES,
  MENU_BAIT_MESSAGES,
  SAFE_ERROR_MESSAGES,
  SKELETON_HINTS,
  SKELETON_IDLE_JOKES,
  SKELETON_SPEECHLESS_LINES,
  SKELETON_SURPRISED_LINE,
  SUBTITLES,
  WIN_DANCER_LINES,
} from './game/dialogues';
import { preloadGameImages, type GameImages } from './game/images';
import { getSceneTheme, hexToRgba } from './game/themes';

type ScreenMode = 'menu' | 'loading' | 'playing' | 'win';

interface Hotspot {
  id: string;
  rect: Rect;
  label: string;
  enabled?: boolean;
  onClick: () => void;
}

interface GameState {
  currentRoom: RoomId;
  subView: SubView;
  returnRoom: RoomId;
  returnSubView: SubView;
  inventory: InventoryEntry[];
  selectedItemId: ItemId | null;
  // Room 1 狀態
  safeCodeSolved: boolean;
  safeOpened: boolean;
  r1SurprisedDone: boolean;
  takenItems: {
    seed: boolean;
    recipe: boolean;
    key_fake: boolean;
  };
  safeInput: string;
  // Room 2 狀態
  r2MazeUnlocked: boolean;
  r2MarbleAwarded: boolean;
  r2BoxOpened: boolean;
  // Room 3 狀態
  r3BottlesTaken: boolean;
  r3EyesTaken: {
    blue: boolean;
    red: boolean;
    yellow: boolean;
  };
  r3BucketColors: PaintMix;
  r3MixedColors: PaintMix;
  r3SeedPlanted: boolean;
  r3Bloomed: boolean;
  r3KeyRealTaken: boolean;
  // Room 4 狀態
  r4PhoneInput: string;
  r4CoinDispensed: boolean;
  r4CoinTaken: boolean;
  // 通關
  gameCleared: boolean;
}

function createInitialGameState(): GameState {
  return {
    currentRoom: 1,
    subView: null,
    returnRoom: 1,
    returnSubView: null,
    inventory: [],
    selectedItemId: null,
    safeCodeSolved: false,
    safeOpened: false,
    r1SurprisedDone: false,
    takenItems: {
      seed: false,
      recipe: false,
      key_fake: false,
    },
    safeInput: '',
    r2MazeUnlocked: false,
    r2MarbleAwarded: false,
    r2BoxOpened: false,
    r3BottlesTaken: false,
    r3EyesTaken: {
      blue: false,
      red: false,
      yellow: false,
    },
    r3BucketColors: { ...EMPTY_MIX },
    r3MixedColors: { ...EMPTY_MIX },
    r3SeedPlanted: false,
    r3Bloomed: false,
    r3KeyRealTaken: false,
    r4PhoneInput: '',
    r4CoinDispensed: false,
    r4CoinTaken: false,
    gameCleared: false,
  };
}

interface ErrorPopupState {
  message: string;
  mood?: ErrorMood;
  isMenuAngry?: boolean;
  showResetButton?: boolean;
}

function hasAnyPaint(mix: PaintMix): boolean {
  return mix.blue || mix.red || mix.yellow;
}

function isAllThreePaints(mix: PaintMix): boolean {
  return mix.blue && mix.red && mix.yellow;
}

const EYE_COLORS: Pigment[] = ['blue', 'red', 'yellow'];

const WIN_DANCER_POS: Array<[number, number, number]> = [
  [170, 330, 0.95],
  [790, 330, 0.95],
  [110, 560, 1.1],
  [330, 565, 1.1],
  [630, 565, 1.1],
  [850, 560, 1.1],
];
const WIN_DANCER_PITCHES = [260, 310, 370, 440, 520, 620];

const rollBaitThreshold = () => 7 + Math.floor(Math.random() * 4); // 7..10

export default function App() {
  const [images, setImages] = useState<GameImages | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);

  const [screenMode, setScreenMode] = useState<ScreenMode>('menu');
  const [game, setGame] = useState<GameState>(() => createInitialGameState());
  const [scale, setScale] = useState(1);
  const [muted, setMuted] = useState(() => retroAudio.isMuted());
  const [bgmVolume, setBgmVolume] = useState(() => retroAudio.getBgmVolume());
  const [fxVolume, setFxVolume] = useState(() => retroAudio.getFxVolume());
  const [activePanel, setActivePanel] = useState<'volume' | 'help' | null>(null);
  const [errorPopup, setErrorPopup] = useState<ErrorPopupState | null>(null);
  const [subtitleText, setSubtitleText] = useState<string | null>(null);
  const [subtitleVisible, setSubtitleVisible] = useState(false);

  // Room 1 骷髏對話狀態
  const [skullFullText, setSkullFullText] = useState<string | null>(null);
  const [skullDisplayedText, setSkullDisplayedText] = useState<string>('');
  const [skullIsTyping, setSkullIsTyping] = useState(false);
  const [skullLineToken, setSkullLineToken] = useState(0);
  const [skullLineKind, setSkullLineKind] = useState<
    'hint' | 'joke' | 'speechless' | 'surprised' | null
  >(null);
  const [skullBaseMood, setSkullBaseMood] = useState<Exclude<SkullMood, 'talk'>>('idle');

  // Room 4 通話狀態
  const [r4CallMode, setR4CallMode] = useState<'trivia' | 'gossip'>('trivia');
  const [r4GossipText, setR4GossipText] = useState<string>('');
  const [operatorSpeaking, setOperatorSpeaking] = useState(false);

  // 投入口彈珠滾落動畫
  const [slotDropping, setSlotDropping] = useState(false);
  const [wrongPaintFlash, setWrongPaintFlash] = useState(false);

  // 開花首次動畫狀態
  const [r3BloomPlaying, setR3BloomPlaying] = useState(false);

  // 物件名稱提示（滑鼠移入 / 鍵盤聚焦 / 點擊後 1.5 秒淡出）
  const [hoverObjTip, setHoverObjTip] = useState<{ label: string; rect: Rect } | null>(null);
  const [clickObjTip, setClickObjTip] = useState<{
    label: string;
    rect: Rect;
    visible: boolean;
  } | null>(null);

  // 通關畫面小人頭上短台詞與彩蛋階段
  const [winSpeech, setWinSpeech] = useState<{
    idx: number;
    text: string;
    id: number;
  } | null>(null);
  const [winStage, setWinStage] = useState<PartyStage>('dance');
  const [winEndTextChanged, setWinEndTextChanged] = useState(false);

  const subtitleTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const skullTypeTimerRef = useRef<number | null>(null);
  const skullExprTimerRef = useRef<number | null>(null);
  const skullClicksRef = useRef<number[]>([]);
  const speechlessIndexRef = useRef<number>(0);
  const idleTimerRef = useRef<number | null>(null);
  const hintIndexRef = useRef<Record<string, number>>({});
  const lastJokeIndexRef = useRef<number>(-1);
  const safeEvalTimerRef = useRef<number | null>(null);
  const phoneEvalTimerRef = useRef<number | null>(null);
  const wrongPaintTimerRef = useRef<number | null>(null);
  const slotDropTimerRef = useRef<number | null>(null);
  const chatIndexRef = useRef(0);
  const clickObjTipTimerRef = useRef<number | null>(null);
  const clickObjTipClearRef = useRef<number | null>(null);
  const winSpeechTimerRef = useRef<number | null>(null);

  // 選單「點我」生氣計數（共用一組，每輪隨機 7～10 次為上限）
  const menuBaitClicksRef = useRef(0);
  const menuBaitLimitRef = useRef(rollBaitThreshold());

  // 動畫專用 refs（不放進 React state，避免每格重新渲染）
  const skullMoodRef = useRef<SkullMood>('idle');
  const r3BottlesTakenRef = useRef(game.r3BottlesTaken);
  const r3MouseRef = useRef<[number, number]>([CANVAS_WIDTH / 2, ROOM_HEIGHT / 2]);
  const r3EyesStateRef = useRef<Partial<Record<Pigment, number | 'gone'>>>({});
  const r3EyesDripCountRef = useRef<Partial<Record<Pigment, number>>>({});
  const r3EyesLastTRef = useRef<number | null>(null);
  const r3BloomStartRef = useRef<number | null>(null);
  const r3BloomDoneRef = useRef(false);
  const winPartyRef = useRef<WinParty | null>(null);
  const winStageRef = useRef<PartyStage>('dance');
  const panicScreamTimerRef = useRef<number | null>(null);
  const winEndTextTimerRef = useRef<number | null>(null);
  const winContainerRef = useRef<HTMLDivElement | null>(null);
  const isPausedRef = useRef(false);
  const roomContainerRef = useRef<HTMLDivElement | null>(null);

  skullMoodRef.current = skullIsTyping ? 'talk' : skullBaseMood;
  r3BottlesTakenRef.current = game.r3BottlesTaken;

  // 所有圖片先載入完成再顯示畫面
  useEffect(() => {
    let active = true;
    preloadGameImages()
      .then((loaded) => {
        if (active) setImages(loaded);
      })
      .catch((err) => {
        if (active) setImageError(err instanceof Error ? err.message : '圖片載入失敗');
      });
    return () => {
      active = false;
    };
  }, []);

  // 等比例縮放置中 960×720 畫面
  useEffect(() => {
    const updateScale = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const next = Math.min(vw / CANVAS_WIDTH, vh / CANVAS_HEIGHT);
      setScale(Math.max(0.25, next));
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  // 依目前畫面切換音樂軌道
  useEffect(() => {
    if (screenMode === 'menu' || screenMode === 'loading') {
      retroAudio.setMusicTrack('choir');
    } else if (screenMode === 'win') {
      retroAudio.setMusicTrack('celebration');
    } else {
      retroAudio.setMusicTrack('daily');
    }
  }, [screenMode]);

  // 首次使用者互動時解鎖音訊
  useEffect(() => {
    const unlockAudio = () => {
      retroAudio.unlock();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  // 清除計時器與背景音樂
  useEffect(() => {
    return () => {
      if (subtitleTimerRef.current !== null) window.clearTimeout(subtitleTimerRef.current);
      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
      if (skullTypeTimerRef.current !== null) window.clearTimeout(skullTypeTimerRef.current);
      if (skullExprTimerRef.current !== null) window.clearTimeout(skullExprTimerRef.current);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      if (safeEvalTimerRef.current !== null) window.clearTimeout(safeEvalTimerRef.current);
      if (phoneEvalTimerRef.current !== null) window.clearTimeout(phoneEvalTimerRef.current);
      if (wrongPaintTimerRef.current !== null) window.clearTimeout(wrongPaintTimerRef.current);
      if (slotDropTimerRef.current !== null) window.clearTimeout(slotDropTimerRef.current);
      if (clickObjTipTimerRef.current !== null) window.clearTimeout(clickObjTipTimerRef.current);
      if (clickObjTipClearRef.current !== null) window.clearTimeout(clickObjTipClearRef.current);
      if (winSpeechTimerRef.current !== null) window.clearTimeout(winSpeechTimerRef.current);
      if (panicScreamTimerRef.current !== null) window.clearTimeout(panicScreamTimerRef.current);
      if (winEndTextTimerRef.current !== null) window.clearTimeout(winEndTextTimerRef.current);
      retroAudio.stopBgm();
    };
  }, []);

  // 切換房間或子畫面時清除殘留的物件提示
  useEffect(() => {
    setHoverObjTip(null);
    setClickObjTip(null);
    if (clickObjTipTimerRef.current !== null) {
      window.clearTimeout(clickObjTipTimerRef.current);
      clickObjTipTimerRef.current = null;
    }
    if (clickObjTipClearRef.current !== null) {
      window.clearTimeout(clickObjTipClearRef.current);
      clickObjTipClearRef.current = null;
    }
  }, [game.currentRoom, game.subView]);

  const showClickObjTip = useCallback((label: string, rect: Rect) => {
    if (clickObjTipTimerRef.current !== null) window.clearTimeout(clickObjTipTimerRef.current);
    if (clickObjTipClearRef.current !== null) window.clearTimeout(clickObjTipClearRef.current);
    setClickObjTip({ label, rect, visible: true });
    clickObjTipTimerRef.current = window.setTimeout(() => {
      clickObjTipTimerRef.current = null;
      setClickObjTip((prev) => (prev ? { ...prev, visible: false } : null));
      clickObjTipClearRef.current = window.setTimeout(() => {
        clickObjTipClearRef.current = null;
        setClickObjTip(null);
      }, 260);
    }, 1500);
  }, []);

  const showSubtitle = useCallback((text: string, duration = SUBTITLE_DURATION_MS) => {
    if (subtitleTimerRef.current !== null) {
      window.clearTimeout(subtitleTimerRef.current);
    }
    setSubtitleText(text);
    setSubtitleVisible(true);
    subtitleTimerRef.current = window.setTimeout(() => {
      setSubtitleVisible(false);
    }, duration);
  }, []);

  const clearSkullExprTimer = useCallback(() => {
    if (skullExprTimerRef.current !== null) {
      window.clearTimeout(skullExprTimerRef.current);
      skullExprTimerRef.current = null;
    }
  }, []);

  const showSkullBubble = useCallback(
    (
      text: string,
      kind: 'hint' | 'joke' | 'speechless' | 'surprised' = 'hint'
    ) => {
      if (bubbleTimerRef.current !== null) {
        window.clearTimeout(bubbleTimerRef.current);
        bubbleTimerRef.current = null;
      }
      if (skullTypeTimerRef.current !== null) {
        window.clearTimeout(skullTypeTimerRef.current);
        skullTypeTimerRef.current = null;
      }
      setSkullFullText(text);
      setSkullDisplayedText('');
      setSkullLineKind(kind);
      setSkullIsTyping(true);
      setSkullLineToken((n) => n + 1);
    },
    []
  );

  const hideSkullBubble = useCallback(() => {
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
    if (skullTypeTimerRef.current !== null) {
      window.clearTimeout(skullTypeTimerRef.current);
      skullTypeTimerRef.current = null;
    }
    clearSkullExprTimer();
    setSkullFullText(null);
    setSkullDisplayedText('');
    setSkullIsTyping(false);
    setSkullLineKind(null);
    setSkullBaseMood('idle');
  }, [clearSkullExprTimer]);

  // 骷髏對話框逐字顯示
  useEffect(() => {
    if (!skullFullText) return;
    if (skullTypeTimerRef.current !== null) {
      window.clearTimeout(skullTypeTimerRef.current);
      skullTypeTimerRef.current = null;
    }

    const chars = Array.from(skullFullText);
    const punctRegex = /[，。！？、…～：；·「」『』（）(),.!?\s—\-]/;
    let idx = 0;
    let nonPunctCount = 0;
    let nextVoiceAt = 2;
    setSkullDisplayedText('');
    setSkullIsTyping(true);

    const step = () => {
      if (isPausedRef.current) {
        skullTypeTimerRef.current = window.setTimeout(step, 100);
        return;
      }
      idx += 1;
      setSkullDisplayedText(chars.slice(0, idx).join(''));
      const ch = chars[idx - 1];
      const isPunct = !ch || punctRegex.test(ch);

      if (!isPunct) {
        nonPunctCount += 1;
        if (nonPunctCount >= nextVoiceAt) {
          retroAudio.play('talkSkull');
          nextVoiceAt = nonPunctCount + (Math.random() < 0.5 ? 2 : 3);
        }
      }

      if (idx < chars.length) {
        skullTypeTimerRef.current = window.setTimeout(step, isPunct ? 240 : 58);
      } else {
        skullTypeTimerRef.current = null;
        setSkullIsTyping(false);
      }
    };

    skullTypeTimerRef.current = window.setTimeout(step, 58);
    return () => {
      if (skullTypeTimerRef.current !== null) {
        window.clearTimeout(skullTypeTimerRef.current);
        skullTypeTimerRef.current = null;
      }
    };
  }, [skullFullText, skullLineToken]);

  // 骷髏講完話後的表情維持與泡泡關閉時序
  useEffect(() => {
    if (!skullFullText || skullIsTyping) return;

    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }

    if (skullLineKind === 'joke') {
      // 講完笑話 laugh 1.5 秒
      clearSkullExprTimer();
      retroAudio.play('laughSkull');
      setSkullBaseMood('laugh');
      skullExprTimerRef.current = window.setTimeout(() => {
        skullExprTimerRef.current = null;
        setSkullBaseMood('idle');
      }, 1500);
      bubbleTimerRef.current = window.setTimeout(() => {
        bubbleTimerRef.current = null;
        setSkullFullText(null);
        setSkullDisplayedText('');
        setSkullLineKind(null);
      }, 3400);
    } else if (skullLineKind === 'speechless') {
      bubbleTimerRef.current = window.setTimeout(() => {
        bubbleTimerRef.current = null;
        setSkullFullText(null);
        setSkullDisplayedText('');
        setSkullLineKind(null);
        setSkullBaseMood('idle');
      }, 3200);
    } else {
      bubbleTimerRef.current = window.setTimeout(() => {
        bubbleTimerRef.current = null;
        setSkullFullText(null);
        setSkullDisplayedText('');
        setSkullLineKind(null);
      }, 3600);
    }
  }, [skullFullText, skullIsTyping, skullLineKind, clearSkullExprTimer]);

  const handleSkullBubbleClick = useCallback(() => {
    if (!skullFullText || !skullIsTyping) return;
    if (skullTypeTimerRef.current !== null) {
      window.clearTimeout(skullTypeTimerRef.current);
      skullTypeTimerRef.current = null;
    }
    setSkullDisplayedText(skullFullText);
    setSkullIsTyping(false);
  }, [skullFullText, skullIsTyping]);

  const triggerError = useCallback((customMessage?: string, showResetButton = false) => {
    retroAudio.playErrorWithPopup();
    const msg =
      customMessage ??
      GENERIC_ERROR_MESSAGES[Math.floor(Math.random() * GENERIC_ERROR_MESSAGES.length)];
    setErrorPopup({ message: msg, showResetButton });
  }, []);

  const addItem = useCallback((id: ItemId, amount = 1) => {
    setGame((prev) => {
      const existing = prev.inventory.find((entry) => entry.id === id);
      const nextInventory: InventoryEntry[] = existing
        ? prev.inventory.map((entry) =>
            entry.id === id ? { ...entry, count: entry.count + amount } : entry
          )
        : [...prev.inventory, { id, count: amount }];
      return {
        ...prev,
        inventory: nextInventory,
        takenItems:
          id === 'seed' || id === 'recipe' || id === 'key_fake'
            ? { ...prev.takenItems, [id]: true }
            : prev.takenItems,
      };
    });
  }, []);

  const consumeItem = useCallback((id: ItemId, amount = 1) => {
    setGame((prev) => {
      const existing = prev.inventory.find((entry) => entry.id === id);
      if (!existing) return prev;
      const remaining = existing.count - amount;
      const nextInventory: InventoryEntry[] =
        remaining > 0
          ? prev.inventory.map((entry) =>
              entry.id === id ? { ...entry, count: remaining } : entry
            )
          : prev.inventory.filter((entry) => entry.id !== id);
      const stillHas = nextInventory.some((entry) => entry.id === id);
      return {
        ...prev,
        inventory: nextInventory,
        selectedItemId:
          prev.selectedItemId === id && !stillHas ? null : prev.selectedItemId,
      };
    });
  }, []);

  const handleResetAllPaints = useCallback(() => {
    setGame((prev) => {
      const refundBlue = prev.r3BucketColors.blue || prev.r3MixedColors.blue;
      const refundRed = prev.r3BucketColors.red || prev.r3MixedColors.red;
      const refundYellow = prev.r3BucketColors.yellow || prev.r3MixedColors.yellow;

      let nextInventory = prev.inventory.filter((entry) => entry.id !== 'paint_mixed');
      const ensurePaint = (id: 'paint_blue' | 'paint_red' | 'paint_yellow') => {
        if (!nextInventory.some((entry) => entry.id === id)) {
          nextInventory = [...nextInventory, { id, count: 1 }];
        }
      };

      if (refundBlue) ensurePaint('paint_blue');
      if (refundRed) ensurePaint('paint_red');
      if (refundYellow) ensurePaint('paint_yellow');

      return {
        ...prev,
        inventory: nextInventory,
        selectedItemId:
          prev.selectedItemId === 'paint_mixed' ? null : prev.selectedItemId,
        r3BucketColors: { ...EMPTY_MIX },
        r3MixedColors: { ...EMPTY_MIX },
      };
    });
    showSubtitle(SUBTITLES.r3MixReset);
  }, [showSubtitle]);

  const isPopupOpen = errorPopup !== null;
  const isPaused = isPopupOpen || activePanel !== null;
  const isDimmed = isPopupOpen || activePanel !== null;
  const isOverlayBlocking = screenMode !== 'playing' || isPaused || game.gameCleared;

  isPausedRef.current = isPaused;

  // 錯誤視窗打開或角色說話時暫時降低 BGM
  useEffect(() => {
    retroAudio.setDucked(isPopupOpen || skullIsTyping || operatorSpeaking);
  }, [isPopupOpen, skullIsTyping, operatorSpeaking]);

  // 錯誤視窗打開時重設眼睛動畫的 lastT，關閉恢復後不跳幀
  useEffect(() => {
    if (isPopupOpen) {
      r3EyesLastTRef.current = null;
    }
  }, [isPopupOpen]);

  // 骷髏閒置冷笑話計時器（5～8 秒隨機）
  const resetIdleTimer = useCallback(() => {
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (
      screenMode !== 'playing' ||
      game.currentRoom !== 1 ||
      game.subView !== null ||
      isOverlayBlocking
    ) {
      return;
    }
    const delay =
      SKELETON_IDLE_MIN_MS +
      Math.random() * (SKELETON_IDLE_MAX_MS - SKELETON_IDLE_MIN_MS);

    idleTimerRef.current = window.setTimeout(() => {
      let nextIdx = Math.floor(Math.random() * SKELETON_IDLE_JOKES.length);
      if (SKELETON_IDLE_JOKES.length > 1 && nextIdx === lastJokeIndexRef.current) {
        nextIdx = (nextIdx + 1) % SKELETON_IDLE_JOKES.length;
      }
      lastJokeIndexRef.current = nextIdx;
      showSkullBubble(SKELETON_IDLE_JOKES[nextIdx], 'joke');
      resetIdleTimer();
    }, delay);
  }, [screenMode, game.currentRoom, game.subView, isOverlayBlocking, showSkullBubble]);

  // 保險箱第一次打開後回到 Room 1 主畫面：shock 1 秒再說話
  useEffect(() => {
    if (
      screenMode !== 'playing' ||
      game.currentRoom !== 1 ||
      game.subView !== null ||
      isOverlayBlocking ||
      !game.safeOpened ||
      game.r1SurprisedDone
    ) {
      return;
    }

    setGame((prev) => ({ ...prev, r1SurprisedDone: true }));
    clearSkullExprTimer();
    setSkullFullText(null);
    setSkullDisplayedText('');
    setSkullIsTyping(false);
    setSkullLineKind(null);
    setSkullBaseMood('shock');
    skullExprTimerRef.current = window.setTimeout(() => {
      skullExprTimerRef.current = null;
      setSkullBaseMood('idle');
      showSkullBubble(SKELETON_SURPRISED_LINE, 'surprised');
    }, 1000);
  }, [
    screenMode,
    game.currentRoom,
    game.subView,
    game.safeOpened,
    game.r1SurprisedDone,
    isOverlayBlocking,
    clearSkullExprTimer,
    showSkullBubble,
  ]);

  useEffect(() => {
    resetIdleTimer();
    if (
      screenMode !== 'playing' ||
      game.currentRoom !== 1 ||
      game.subView !== null ||
      game.gameCleared
    ) {
      hideSkullBubble();
    }
    return () => {
      if (idleTimerRef.current !== null) {
        window.clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, [
    screenMode,
    game.currentRoom,
    game.subView,
    game.gameCleared,
    isOverlayBlocking,
    resetIdleTimer,
    hideSkullBubble,
  ]);

  // ---------- Room 1 互動 ----------
  const handleSkullClick = useCallback(() => {
    retroAudio.play('click');
    resetIdleTimer();

    // 3 秒內被點 4 次：meh
    const now = Date.now();
    const recent = skullClicksRef.current.filter((t) => now - t <= 3000);
    recent.push(now);
    skullClicksRef.current = recent;

    if (recent.length >= 4) {
      skullClicksRef.current = [];
      clearSkullExprTimer();
      setSkullBaseMood('meh');
      const line =
        SKELETON_SPEECHLESS_LINES[
          speechlessIndexRef.current % SKELETON_SPEECHLESS_LINES.length
        ];
      speechlessIndexRef.current += 1;
      showSkullBubble(line, 'speechless');
      return;
    }

    clearSkullExprTimer();
    setSkullBaseMood('idle');

    const { safeCodeSolved, safeOpened, takenItems } = game;
    const allTaken = takenItems.seed && takenItems.recipe && takenItems.key_fake;

    let stageKey = 'beforeSafeSolved';
    let pool = SKELETON_HINTS.beforeSafeSolved;

    if (allTaken) {
      stageKey = 'afterSafeCleared';
      pool = SKELETON_HINTS.afterSafeCleared;
    } else if (safeOpened) {
      stageKey = 'safeOpenedWithItemsLeft';
      pool = SKELETON_HINTS.safeOpenedWithItemsLeft;
    } else if (safeCodeSolved) {
      stageKey = 'safeCodeSolvedNotOpened';
      pool = SKELETON_HINTS.safeCodeSolvedNotOpened;
    }

    const currentIdx = hintIndexRef.current[stageKey] ?? 0;
    const hint = pool[currentIdx % pool.length];
    hintIndexRef.current[stageKey] = (currentIdx + 1) % pool.length;
    showSkullBubble(hint, 'hint');
  }, [game, resetIdleTimer, clearSkullExprTimer, showSkullBubble]);

  const handleSafeClick = useCallback(() => {
    retroAudio.play('click');
    hideSkullBubble();
    setGame((prev) => ({
      ...prev,
      subView: prev.safeOpened ? 'r1_safe_open' : 'r1_safe',
    }));

    if (game.safeOpened) {
      const allTaken =
        game.takenItems.seed && game.takenItems.recipe && game.takenItems.key_fake;
      if (allTaken) {
        showSubtitle(SUBTITLES.safeAlreadyCleared);
      }
    } else if (game.safeCodeSolved) {
      showSubtitle(SUBTITLES.safeUnlocked);
    } else {
      showSubtitle(SUBTITLES.safeEntered);
    }
  }, [game.safeOpened, game.safeCodeSolved, game.takenItems, hideSkullBubble, showSubtitle]);

  const handleSafeDigit = useCallback(
    (digit: string) => {
      if (game.subView !== 'r1_safe' || game.safeCodeSolved || isOverlayBlocking) return;
      if (game.safeInput.length >= 4) return;

      retroAudio.play('key');
      const nextCode = game.safeInput + digit;
      setGame((prev) => ({ ...prev, safeInput: nextCode }));

      if (nextCode.length === 4) {
        if (safeEvalTimerRef.current !== null) {
          window.clearTimeout(safeEvalTimerRef.current);
        }
        safeEvalTimerRef.current = window.setTimeout(() => {
          safeEvalTimerRef.current = null;
          if (nextCode === SAFE_CODE) {
            retroAudio.play('success');
            setGame((prev) => ({ ...prev, safeCodeSolved: true }));
            showSubtitle(SUBTITLES.safeUnlocked, 4200);
          } else if (nextCode === PHONE_CORRECT) {
            setGame((prev) => ({ ...prev, safeInput: '' }));
            triggerError(SAFE_ERROR_MESSAGES.phoneCorrectQuip);
          } else if (PHONE_WRONG.includes(nextCode)) {
            setGame((prev) => ({ ...prev, safeInput: '' }));
            triggerError(
              SAFE_ERROR_MESSAGES.phoneWrongQuips[nextCode] ??
                SAFE_ERROR_MESSAGES.phoneFallbackQuip
            );
          } else {
            setGame((prev) => ({ ...prev, safeInput: '' }));
            triggerError(SAFE_ERROR_MESSAGES.wrongCode);
          }
        }, 120);
      }
    },
    [game.subView, game.safeCodeSolved, game.safeInput, isOverlayBlocking, showSubtitle, triggerError]
  );

  const handleSafeBackspace = useCallback(() => {
    if (game.subView !== 'r1_safe' || game.safeCodeSolved || isOverlayBlocking) return;
    if (game.safeInput.length === 0) return;
    retroAudio.play('key');
    setGame((prev) => ({ ...prev, safeInput: prev.safeInput.slice(0, -1) }));
  }, [game.subView, game.safeCodeSolved, game.safeInput.length, isOverlayBlocking]);

  const handleDialClick = useCallback(() => {
    if (!game.safeCodeSolved) {
      triggerError(SAFE_ERROR_MESSAGES.lockedDial);
      return;
    }
    retroAudio.play('door');
    setGame((prev) => ({
      ...prev,
      safeOpened: true,
      subView: 'r1_safe_open',
    }));
    showSubtitle(SUBTITLES.safeOpened);
  }, [game.safeCodeSolved, triggerError, showSubtitle]);

  // ---------- Room 2 互動 ----------
  const handleR2TableClick = useCallback(() => {
    if (game.r2MazeUnlocked) {
      retroAudio.play('click');
      setGame((prev) => ({ ...prev, subView: 'r2_maze' }));
      return;
    }

    const hasCoin = game.inventory.some((entry) => entry.id === 'coin' && entry.count > 0);
    if (game.selectedItemId === 'coin' && hasCoin) {
      consumeItem('coin');
      retroAudio.play('success');
      setGame((prev) => ({
        ...prev,
        r2MazeUnlocked: true,
        subView: 'r2_maze',
      }));
      showSubtitle(SUBTITLES.r2CoinInserted);
      return;
    }

    triggerError();
  }, [game.r2MazeUnlocked, game.inventory, game.selectedItemId, consumeItem, showSubtitle, triggerError]);

  const handleR2WallDeviceClick = useCallback(() => {
    retroAudio.play('click');
    setGame((prev) => ({
      ...prev,
      subView: prev.r2BoxOpened ? 'r2_box_open' : 'r2_slot',
    }));
    if (game.r2BoxOpened) {
      showSubtitle(SUBTITLES.r2BoxNote);
    }
  }, [game.r2BoxOpened, showSubtitle]);

  const handleMazeGoal = useCallback(() => {
    if (!game.r2MarbleAwarded) {
      retroAudio.play('pickup');
      setGame((prev) => {
        if (prev.r2MarbleAwarded) return prev;
        const existing = prev.inventory.find((entry) => entry.id === 'marble');
        const nextInventory: InventoryEntry[] = existing
          ? prev.inventory.map((entry) =>
              entry.id === 'marble' ? { ...entry, count: entry.count + 1 } : entry
            )
          : [...prev.inventory, { id: 'marble', count: 1 }];
        return {
          ...prev,
          inventory: nextInventory,
          r2MarbleAwarded: true,
        };
      });
      showSubtitle(SUBTITLES.r2MarbleGoal, 4200);
    } else {
      retroAudio.play('success');
      showSubtitle(SUBTITLES.r2MarbleAlreadyTaken, 2400);
    }
  }, [game.r2MarbleAwarded, showSubtitle]);

  const handleSlotHoleClick = useCallback(() => {
    if (slotDropping) return;

    const hasMarble = game.inventory.some((entry) => entry.id === 'marble' && entry.count > 0);
    if (game.selectedItemId !== 'marble' || !hasMarble) {
      triggerError();
      return;
    }

    consumeItem('marble');
    retroAudio.play('click');
    setSlotDropping(true);

    if (slotDropTimerRef.current !== null) {
      window.clearTimeout(slotDropTimerRef.current);
    }
    slotDropTimerRef.current = window.setTimeout(() => {
      slotDropTimerRef.current = null;
      setSlotDropping(false);
      retroAudio.play('door');
      setGame((prev) => ({
        ...prev,
        r2BoxOpened: true,
        subView: 'r2_box_open',
      }));
      showSubtitle(SUBTITLES.r2SlotInserted, 3600);
    }, 640);
  }, [slotDropping, game.inventory, game.selectedItemId, consumeItem, triggerError, showSubtitle]);

  // ---------- Room 3 互動 ----------
  const handleR3BottlesClick = useCallback(() => {
    if (game.r3BottlesTaken) return;
    retroAudio.play('pickup');
    setGame((prev) => ({ ...prev, r3BottlesTaken: true }));
    addItem('empty_bottle', 3);
    showSubtitle(SUBTITLES.r3BottlesTaken);
  }, [game.r3BottlesTaken, addItem, showSubtitle]);

  const handleR3EyeClick = useCallback(
    (color: Pigment) => {
      const curState = r3EyesStateRef.current[color];
      if (curState === 'gone' || typeof curState === 'number' || game.r3EyesTaken[color]) {
        return;
      }
      // 一次只播一顆眼睛的流血動畫
      const anyBleeding = EYE_COLORS.some(
        (c) => typeof r3EyesStateRef.current[c] === 'number'
      );
      if (anyBleeding) return;

      const hasEmptyBottle = game.inventory.some(
        (entry) => entry.id === 'empty_bottle' && entry.count > 0
      );
      if (!hasEmptyBottle) {
        triggerError();
        return;
      }

      retroAudio.play('pickup');
      const paintItemId: ItemId =
        color === 'blue' ? 'paint_blue' : color === 'red' ? 'paint_red' : 'paint_yellow';
      consumeItem('empty_bottle', 1);
      addItem(paintItemId, 1);
      r3EyesStateRef.current[color] = 0;
      r3EyesDripCountRef.current[color] = 0;
      setGame((prev) => ({
        ...prev,
        r3EyesTaken: { ...prev.r3EyesTaken, [color]: true },
      }));
      showSubtitle(
        color === 'blue'
          ? SUBTITLES.r3EyeTakenBlue
          : color === 'red'
            ? SUBTITLES.r3EyeTakenRed
            : SUBTITLES.r3EyeTakenYellow
      );
    },
    [game.r3EyesTaken, game.inventory, consumeItem, addItem, triggerError, showSubtitle]
  );

  const handleR3PourPaint = useCallback(
    (color: Pigment) => {
      const paintId: ItemId =
        color === 'blue' ? 'paint_blue' : color === 'red' ? 'paint_red' : 'paint_yellow';
      const hasPaint = game.inventory.some((entry) => entry.id === paintId && entry.count > 0);
      if (!hasPaint) return;

      retroAudio.play('key');
      consumeItem(paintId, 1);
      setGame((prev) => ({
        ...prev,
        r3BucketColors: { ...prev.r3BucketColors, [color]: true },
      }));
      showSubtitle(SUBTITLES.r3Poured);
    },
    [game.inventory, consumeItem, showSubtitle]
  );

  const handleR3StirBucket = useCallback(() => {
    if (!hasAnyPaint(game.r3BucketColors)) {
      triggerError();
      return;
    }

    retroAudio.play('pickup');
    setGame((prev) => {
      const merged: PaintMix = {
        blue: prev.r3MixedColors.blue || prev.r3BucketColors.blue,
        red: prev.r3MixedColors.red || prev.r3BucketColors.red,
        yellow: prev.r3MixedColors.yellow || prev.r3BucketColors.yellow,
      };
      const hasMixed = prev.inventory.some((entry) => entry.id === 'paint_mixed');
      const nextInventory: InventoryEntry[] = hasMixed
        ? prev.inventory
        : [...prev.inventory, { id: 'paint_mixed', count: 1 }];
      return {
        ...prev,
        inventory: nextInventory,
        r3BucketColors: { ...EMPTY_MIX },
        r3MixedColors: merged,
      };
    });
    showSubtitle(SUBTITLES.r3MixedObtained);
  }, [game.r3BucketColors, triggerError, showSubtitle]);

  const handleR3PotClick = useCallback(() => {
    if (game.r3Bloomed) {
      retroAudio.play('click');
      setGame((prev) => ({ ...prev, subView: 'r3_bloom' }));
      return;
    }

    if (!game.r3SeedPlanted) {
      const hasSeed = game.inventory.some((entry) => entry.id === 'seed' && entry.count > 0);
      if (game.selectedItemId === 'seed' && hasSeed) {
        retroAudio.play('success');
        consumeItem('seed', 1);
        setGame((prev) => ({ ...prev, r3SeedPlanted: true }));
        showSubtitle(SUBTITLES.r3SeedPlanted);
        return;
      }
      triggerError();
      return;
    }

    const hasMixed = game.inventory.some(
      (entry) => entry.id === 'paint_mixed' && entry.count > 0
    );
    if (game.selectedItemId !== 'paint_mixed' || !hasMixed) {
      triggerError();
      return;
    }

    if (isAllThreePaints(game.r3MixedColors)) {
      consumeItem('paint_mixed', 1);
      r3BloomStartRef.current = null;
      r3BloomDoneRef.current = false;
      setR3BloomPlaying(true);
      retroAudio.playBloomScale();
      setGame((prev) => ({
        ...prev,
        r3MixedColors: { ...EMPTY_MIX },
        r3Bloomed: true,
        subView: 'r3_bloom',
      }));
      showSubtitle(SUBTITLES.r3Blooming, 3200);
    } else {
      retroAudio.play('error');
      setWrongPaintFlash(true);
      if (wrongPaintTimerRef.current !== null) {
        window.clearTimeout(wrongPaintTimerRef.current);
      }
      wrongPaintTimerRef.current = window.setTimeout(() => {
        wrongPaintTimerRef.current = null;
        setWrongPaintFlash(false);
        retroAudio.play('popupMystery');
        setErrorPopup({
          message: SUBTITLES.r3WrongPaintError,
          showResetButton: true,
        });
      }, 880);
    }
  }, [
    game.r3Bloomed,
    game.r3SeedPlanted,
    game.r3MixedColors,
    game.inventory,
    game.selectedItemId,
    consumeItem,
    triggerError,
    showSubtitle,
  ]);

  // ---------- Room 4 互動 ----------
  const handleR4DoorClick = useCallback(() => {
    if (game.selectedItemId === 'key_real') {
      retroAudio.play('door');
      window.setTimeout(() => {
        retroAudio.play('success');
      }, 280);
      setGame((prev) => ({ ...prev, gameCleared: true }));
      winStageRef.current = 'dance';
      setWinStage('dance');
      setWinEndTextChanged(false);
      setWinSpeech(null);
      winPartyRef.current = new WinParty();
      setScreenMode('win');
      return;
    }

    if (game.selectedItemId === 'key_fake') {
      retroAudio.play('laugh');
      showSubtitle(SUBTITLES.r4FakeKeyLaugh, 3600);
      return;
    }

    triggerError();
  }, [game.selectedItemId, showSubtitle, triggerError]);

  const handleR4PhoneDigit = useCallback(
    (digit: string) => {
      if (game.subView !== 'r4_phone' || isOverlayBlocking) return;
      if (game.r4PhoneInput.length >= 4) return;

      retroAudio.play('key');
      const nextCode = game.r4PhoneInput + digit;
      setGame((prev) => ({ ...prev, r4PhoneInput: nextCode }));

      if (nextCode.length === 4) {
        if (phoneEvalTimerRef.current !== null) {
          window.clearTimeout(phoneEvalTimerRef.current);
        }
        phoneEvalTimerRef.current = window.setTimeout(() => {
          phoneEvalTimerRef.current = null;
          setGame((prev) => ({ ...prev, r4PhoneInput: '' }));

          if (nextCode === PHONE_CORRECT) {
            if (game.r4CoinDispensed) {
              const line =
                CALL_OPERATOR_LINES.alreadyClaimedChats[
                  chatIndexRef.current % CALL_OPERATOR_LINES.alreadyClaimedChats.length
                ];
              chatIndexRef.current += 1;
              retroAudio.play('ring');
              showSubtitle(line, 4400);
            } else {
              setR4CallMode('trivia');
              setR4GossipText('');
              setGame((prev) => ({ ...prev, subView: 'r4_call' }));
            }
          } else if (PHONE_WRONG.includes(nextCode)) {
            const gossip =
              CALL_OPERATOR_LINES.wrongPhoneGossip[nextCode] ??
              CALL_OPERATOR_LINES.emptyNumber;
            setR4CallMode('gossip');
            setR4GossipText(gossip);
            setGame((prev) => ({ ...prev, subView: 'r4_call' }));
          } else {
            retroAudio.play('error');
            showSubtitle(CALL_OPERATOR_LINES.emptyNumber, 3000);
          }
        }, 160);
      }
    },
    [game.subView, game.r4PhoneInput, game.r4CoinDispensed, isOverlayBlocking, showSubtitle]
  );

  const handleR4PhoneBackspace = useCallback(() => {
    if (game.subView !== 'r4_phone' || isOverlayBlocking) return;
    if (game.r4PhoneInput.length === 0) return;
    retroAudio.play('key');
    setGame((prev) => ({ ...prev, r4PhoneInput: prev.r4PhoneInput.slice(0, -1) }));
  }, [game.subView, game.r4PhoneInput.length, isOverlayBlocking]);

  const handleWinCall = useCallback(() => {
    setGame((prev) => ({
      ...prev,
      subView: 'r4_phone',
      r4CoinDispensed: true,
    }));
    retroAudio.play('pickup');
    showSubtitle(SUBTITLES.r4CoinDispensed, 3800);
  }, [showSubtitle]);

  const handleCallHangUp = useCallback(() => {
    setGame((prev) => ({ ...prev, subView: 'r4_phone' }));
  }, []);

  const handleTakeR4Coin = useCallback(() => {
    if (!game.r4CoinDispensed || game.r4CoinTaken) return;
    retroAudio.play('pickup');
    addItem('coin', 1);
    setGame((prev) => ({ ...prev, r4CoinTaken: true }));
    showSubtitle(SUBTITLES.r4CoinTaken);
  }, [game.r4CoinDispensed, game.r4CoinTaken, addItem, showSubtitle]);

  // ---------- 房間切換與共用導覽 ----------
  const clearPendingAsync = () => {
    if (safeEvalTimerRef.current !== null) {
      window.clearTimeout(safeEvalTimerRef.current);
      safeEvalTimerRef.current = null;
    }
    if (phoneEvalTimerRef.current !== null) {
      window.clearTimeout(phoneEvalTimerRef.current);
      phoneEvalTimerRef.current = null;
    }
    if (wrongPaintTimerRef.current !== null) {
      window.clearTimeout(wrongPaintTimerRef.current);
      wrongPaintTimerRef.current = null;
      setWrongPaintFlash(false);
    }
    if (slotDropTimerRef.current !== null) {
      window.clearTimeout(slotDropTimerRef.current);
      slotDropTimerRef.current = null;
      setSlotDropping(false);
    }
  };

  const finalizeBleedingEyes = useCallback(() => {
    for (const color of EYE_COLORS) {
      if (typeof r3EyesStateRef.current[color] === 'number') {
        r3EyesStateRef.current[color] = 'gone';
      }
    }
    r3EyesLastTRef.current = null;
  }, []);

  const handlePrevOrBack = useCallback(() => {
    retroAudio.play('click');
    clearPendingAsync();

    if (game.subView !== null) {
      if (game.subView === 'r1_recipe') {
        setGame((prev) => ({
          ...prev,
          currentRoom: prev.returnRoom,
          subView: prev.returnSubView,
          selectedItemId: prev.selectedItemId === 'recipe' ? null : prev.selectedItemId,
        }));
      } else if (game.subView === 'r4_call') {
        setGame((prev) => ({ ...prev, subView: 'r4_phone' }));
      } else {
        if (game.subView === 'r3_eyes') {
          finalizeBleedingEyes();
        }
        if (game.subView === 'r3_bloom') {
          setR3BloomPlaying(false);
        }
        setGame((prev) => ({ ...prev, subView: null }));
      }
      return;
    }

    const idx = ROOM_ORDER.indexOf(game.currentRoom);
    const prevRoom = ROOM_ORDER[(idx - 1 + ROOM_ORDER.length) % ROOM_ORDER.length];
    setGame((prev) => ({ ...prev, currentRoom: prevRoom, subView: null }));
    hideSkullBubble();
  }, [game.subView, game.currentRoom, finalizeBleedingEyes, hideSkullBubble]);

  const handleNextRoom = useCallback(() => {
    if (game.subView !== null) return;
    retroAudio.play('click');
    clearPendingAsync();
    const idx = ROOM_ORDER.indexOf(game.currentRoom);
    const nextRoom = ROOM_ORDER[(idx + 1) % ROOM_ORDER.length];
    setGame((prev) => ({ ...prev, currentRoom: nextRoom, subView: null }));
    hideSkullBubble();
  }, [game.subView, game.currentRoom, hideSkullBubble]);

  const handleSelectItem = useCallback(
    (itemId: ItemId) => {
      retroAudio.play('click');
      const meta = ITEMS[itemId];

      if (meta.inspectView === 'r1_recipe') {
        if (game.subView === 'r1_recipe') {
          setGame((prev) => ({
            ...prev,
            currentRoom: prev.returnRoom,
            subView: prev.returnSubView,
            selectedItemId: null,
          }));
        } else {
          if (game.subView === 'r3_eyes') {
            finalizeBleedingEyes();
          }
          hideSkullBubble();
          setGame((prev) => ({
            ...prev,
            returnRoom: prev.currentRoom,
            returnSubView: prev.subView,
            subView: 'r1_recipe',
            selectedItemId: itemId,
          }));
          showSubtitle(SUBTITLES.recipeViewed);
        }
        return;
      }

      setGame((prev) => ({
        ...prev,
        selectedItemId: prev.selectedItemId === itemId ? null : itemId,
      }));
    },
    [game.subView, finalizeBleedingEyes, hideSkullBubble, showSubtitle]
  );

  const handleChangeBgm = useCallback((vol: number) => {
    retroAudio.unlock();
    retroAudio.setBgmVolume(vol);
    setBgmVolume(retroAudio.getBgmVolume());
  }, []);

  const handleChangeFx = useCallback((vol: number) => {
    retroAudio.unlock();
    retroAudio.setFxVolume(vol, true);
    setFxVolume(retroAudio.getFxVolume());
  }, []);

  const handleToggleMute = useCallback(() => {
    retroAudio.unlock();
    const nextMuted = retroAudio.toggleMute();
    setMuted(nextMuted);
    if (!nextMuted) {
      retroAudio.play('click');
    }
  }, []);

  const handleOpenVolume = useCallback(() => {
    retroAudio.unlock();
    retroAudio.play('click');
    setActivePanel((p) => (p === 'volume' ? null : 'volume'));
  }, []);

  const handleOpenHelp = useCallback(() => {
    retroAudio.unlock();
    retroAudio.play('click');
    setActivePanel((p) => (p === 'help' ? null : 'help'));
  }, []);

  const handleMenuStart = useCallback(() => {
    retroAudio.play('click');
    retroAudio.ensureBgmRunning();
    menuBaitClicksRef.current = 0;
    menuBaitLimitRef.current = rollBaitThreshold();
    setErrorPopup(null);
    setActivePanel(null);
    setScreenMode('loading');
  }, []);

  const handleMenuBaitClick = useCallback(() => {
    menuBaitClicksRef.current += 1;
    if (menuBaitClicksRef.current > menuBaitLimitRef.current) {
      const mood: ErrorMood = Math.random() < 0.5 ? 'stomp' : 'lie';
      const pool = mood === 'stomp' ? ERROR_STOMP_LINES : ERROR_LIE_LINES;
      const msg = pool[Math.floor(Math.random() * pool.length)];
      setErrorPopup({ message: msg, mood, isMenuAngry: true });
      return;
    }
    const msg =
      MENU_BAIT_MESSAGES[Math.floor(Math.random() * MENU_BAIT_MESSAGES.length)];
    triggerError(msg);
  }, [triggerError]);

  const handleLoadingComplete = useCallback(() => {
    setScreenMode('playing');
  }, []);

  const clearWinEggTimers = useCallback(() => {
    if (panicScreamTimerRef.current !== null) {
      window.clearTimeout(panicScreamTimerRef.current);
      panicScreamTimerRef.current = null;
    }
    if (winEndTextTimerRef.current !== null) {
      window.clearTimeout(winEndTextTimerRef.current);
      winEndTextTimerRef.current = null;
    }
  }, []);

  const bindWinPartyCallbacks = useCallback(
    (party: WinParty) => {
      party.onStage = (stage) => {
        winStageRef.current = stage;
        if (stage === 'stare') {
          clearWinEggTimers();
          if (winSpeechTimerRef.current !== null) {
            window.clearTimeout(winSpeechTimerRef.current);
            winSpeechTimerRef.current = null;
          }
          setWinSpeech(null);
          retroAudio.playRecordScratchStop();
          setWinStage('stare');
          return;
        }
        if (stage === 'panic') {
          clearWinEggTimers();
          retroAudio.startPanicMusic();
          setWinStage('panic');
          const scheduleScream = () => {
            const delay = 400 + Math.random() * 500;
            panicScreamTimerRef.current = window.setTimeout(() => {
              panicScreamTimerRef.current = null;
              if (winStageRef.current !== 'panic') return;
              if (!isPausedRef.current) {
                retroAudio.playPanicScream();
              }
              scheduleScream();
            }, delay);
          };
          scheduleScream();
          return;
        }
        if (stage === 'end') {
          clearWinEggTimers();
          retroAudio.startEndDrone();
          setWinStage('end');
          winEndTextTimerRef.current = window.setTimeout(() => {
            winEndTextTimerRef.current = null;
            if (winStageRef.current === 'end') {
              setWinEndTextChanged(true);
            }
          }, 2000);
        }
      };
    },
    [clearWinEggTimers]
  );

  // 進入通關畫面時建立全新的 WinParty，離開時完整復原
  useEffect(() => {
    if (screenMode === 'win') {
      clearWinEggTimers();
      winStageRef.current = 'dance';
      setWinStage('dance');
      setWinEndTextChanged(false);
      setWinSpeech(null);
      if (!winPartyRef.current) {
        winPartyRef.current = new WinParty();
      }
      bindWinPartyCallbacks(winPartyRef.current);
      return () => {
        clearWinEggTimers();
        winPartyRef.current = null;
      };
    }
    clearWinEggTimers();
    winPartyRef.current = null;
    winStageRef.current = 'dance';
    setWinStage('dance');
    setWinEndTextChanged(false);
  }, [screenMode, clearWinEggTimers, bindWinPartyCallbacks]);

  const handleWinPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isDimmed || !winPartyRef.current) return;
      const el = winContainerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
      const y = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
      winPartyRef.current.look(x, y);
    },
    [isDimmed]
  );

  const handleRestartToMenu = useCallback(() => {
    clearPendingAsync();
    if (subtitleTimerRef.current !== null) {
      window.clearTimeout(subtitleTimerRef.current);
      subtitleTimerRef.current = null;
    }
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = null;
    }
    if (skullTypeTimerRef.current !== null) {
      window.clearTimeout(skullTypeTimerRef.current);
      skullTypeTimerRef.current = null;
    }
    if (skullExprTimerRef.current !== null) {
      window.clearTimeout(skullExprTimerRef.current);
      skullExprTimerRef.current = null;
    }
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
    if (winSpeechTimerRef.current !== null) {
      window.clearTimeout(winSpeechTimerRef.current);
      winSpeechTimerRef.current = null;
    }
    clearWinEggTimers();
    retroAudio.stopDrone();
    winPartyRef.current = null;
    winStageRef.current = 'dance';
    setWinStage('dance');
    setWinEndTextChanged(false);
    setErrorPopup(null);
    setActivePanel(null);
    setSubtitleVisible(false);
    setSubtitleText(null);
    setSkullFullText(null);
    setSkullDisplayedText('');
    setSkullIsTyping(false);
    setSkullLineKind(null);
    setSkullBaseMood('idle');
    setR4CallMode('trivia');
    setR4GossipText('');
    setOperatorSpeaking(false);
    skullClicksRef.current = [];
    speechlessIndexRef.current = 0;
    setWrongPaintFlash(false);
    setR3BloomPlaying(false);
    r3BloomStartRef.current = null;
    r3BloomDoneRef.current = false;
    r3EyesStateRef.current = {};
    r3EyesDripCountRef.current = {};
    r3EyesLastTRef.current = null;
    setWinSpeech(null);
    menuBaitClicksRef.current = 0;
    menuBaitLimitRef.current = rollBaitThreshold();
    hintIndexRef.current = {};
    lastJokeIndexRef.current = -1;
    chatIndexRef.current = 0;
    setGame(createInitialGameState());
    setScreenMode('menu');
  }, [clearWinEggTimers]);

  const handleWinPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isDimmed || !winPartyRef.current) return;
      const el = winContainerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const x = ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH;
      const y = ((e.clientY - rect.top) / rect.height) * CANVAS_HEIGHT;
      const hit = winPartyRef.current.click(x, y);

      if (hit.type === 'cube') {
        handleRestartToMenu();
        return;
      }
      if (hit.type === 'poke') {
        const pitch = WIN_DANCER_PITCHES[hit.index] ?? 440;
        if (hit.stage === 'dance') {
          retroAudio.playDancerTalk(pitch);
          const line = WIN_DANCER_LINES[Math.floor(Math.random() * WIN_DANCER_LINES.length)];
          if (winSpeechTimerRef.current !== null) {
            window.clearTimeout(winSpeechTimerRef.current);
          }
          setWinSpeech({ idx: hit.index, text: line, id: Date.now() });
          winSpeechTimerRef.current = window.setTimeout(() => {
            winSpeechTimerRef.current = null;
            setWinSpeech(null);
          }, 1500);
        } else {
          retroAudio.playShiverEek(pitch);
        }
        return;
      }
      if (hit.type === 'splat') {
        retroAudio.playSplat();
      }
    },
    [isDimmed, handleRestartToMenu]
  );

  // 鍵盤玩家在通關畫面按 Enter 可直接回到選單
  useEffect(() => {
    if (screenMode !== 'win' || isDimmed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'INPUT')) {
        return;
      }
      e.preventDefault();
      handleRestartToMenu();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screenMode, isDimmed, handleRestartToMenu]);

  // 滑鼠座標更新（只寫入 ref，不觸發重新渲染）
  const handleRoomMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = roomContainerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    r3MouseRef.current = [
      ((e.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      ((e.clientY - rect.top) / rect.height) * ROOM_HEIGHT,
    ];
  }, []);

  // ---------- 各畫面 draw 回呼（fps=0 的一律 useCallback，道具狀態改變才更新） ----------
  const bucketLiquidColor = getMixColor(game.r3BucketColors);
  const mixedPaintItemColor = getMixColor(game.r3MixedColors);
  const hasBluePaint = game.inventory.some((e) => e.id === 'paint_blue' && e.count > 0);
  const hasRedPaint = game.inventory.some((e) => e.id === 'paint_red' && e.count > 0);
  const hasYellowPaint = game.inventory.some((e) => e.id === 'paint_yellow' && e.count > 0);
  const showR4Coin = game.r4CoinDispensed && !game.r4CoinTaken;

  const drawWinParty = useCallback<Draw>((c) => {
    winPartyRef.current?.draw(c);
  }, []);

  const drawR1 = useCallback<Draw>(
    (c: Ctx, t: number) => {
      if (!images) return;
      c.drawImage(images.BG_r1, 0, 0);
      drawSkull(c, t, skullMoodRef.current);
    },
    [images]
  );

  const drawR1Safe = useCallback<Draw>(
    (c: Ctx) => {
      if (!images) return;
      c.drawImage(images.ART_r1_safe, 0, 0);
    },
    [images]
  );

  const drawR1SafeOpen = useCallback<Draw>(
    (c: Ctx) => {
      if (!images) return;
      c.drawImage(images.BG_r1_safe_open, 0, 0);
      if (!game.takenItems.seed) {
        drawItem(c, images.ART_r1_safe_open, [366, 150, 208, 281]);
      }
      if (!game.takenItems.recipe) {
        drawItem(c, images.ART_r1_safe_open, [630, 98, 220, 162]);
      }
      if (!game.takenItems.key_fake) {
        drawItem(c, images.ART_r1_safe_open, [612, 292, 242, 136]);
      }
    },
    [images, game.takenItems.seed, game.takenItems.recipe, game.takenItems.key_fake]
  );

  const drawR1Recipe = useCallback<Draw>(
    (c: Ctx) => {
      if (!images) return;
      c.drawImage(images.ART_r1_recipe, 0, 0);
    },
    [images]
  );

  const drawR2 = useCallback<Draw>(
    (c: Ctx) => {
      if (!images) return;
      c.drawImage(images.ART_r2, 0, 0);
    },
    [images]
  );

  const drawR2Slot = useCallback<Draw>(
    (c: Ctx) => {
      if (!images) return;
      c.drawImage(images.ART_r2_slot, 0, 0);
    },
    [images]
  );

  const drawR2BoxOpen = useCallback<Draw>(
    (c: Ctx) => {
      if (!images) return;
      c.drawImage(images.ART_r2_box_open, 0, 0);
    },
    [images]
  );

  const drawR3 = useCallback<Draw>(
    (c: Ctx, t: number) => {
      if (!images) return;
      c.drawImage(images.BG_r3, 0, 0);
      if (!r3BottlesTakenRef.current) {
        drawItem(c, images.ART_r3, [562, 296, 202, 118]);
      }
      drawRoomEyes(c, t);
    },
    [images]
  );

  const drawR3Eyes = useCallback<Draw>(
    (c: Ctx, t: number) => {
      if (!images) return;
      const lastT = r3EyesLastTRef.current;
      const dt = lastT !== null && t >= lastT ? Math.min(0.25, t - lastT) : 0;
      r3EyesLastTRef.current = t;

      const state = r3EyesStateRef.current;
      for (const color of EYE_COLORS) {
        const cur = state[color];
        if (typeof cur === 'number' && !isPausedRef.current) {
          const next = cur + dt;
          const drips = r3EyesDripCountRef.current[color] ?? 0;
          if (next >= 0.4 && drips === 0) {
            r3EyesDripCountRef.current[color] = 1;
            retroAudio.play('bloodDrip');
          } else if (next >= 0.7 && drips === 1) {
            r3EyesDripCountRef.current[color] = 2;
            retroAudio.play('bloodDrip');
          } else if (next >= 1.0 && drips === 2) {
            r3EyesDripCountRef.current[color] = 3;
            retroAudio.play('bloodDrip');
          }
          state[color] = next >= BLEED_SECONDS ? 'gone' : next;
        }
      }

      drawEyesScene(c, t, images.BG_r3_eyes, state, r3MouseRef.current);
    },
    [images]
  );

  const drawR3Mix = useCallback<Draw>(
    (c: Ctx) => {
      if (!images) return;
      c.drawImage(images.BG_r3_mix, 0, 0);
      if (hasBluePaint) {
        drawItem(c, images.ART_r3_mix, [56, 280, 128, 218]);
      }
      if (hasRedPaint) {
        drawItem(c, images.ART_r3_mix, [196, 280, 128, 218]);
      }
      if (hasYellowPaint) {
        drawItem(c, images.ART_r3_mix, [336, 280, 128, 218]);
      }
      if (bucketLiquidColor) {
        c.fillStyle = bucketLiquidColor;
        c.fillRect(576, 390, 268, 146);
      }
    },
    [images, hasBluePaint, hasRedPaint, hasYellowPaint, bucketLiquidColor]
  );

  const drawR3Bloom = useCallback<Draw>(
    (c: Ctx) => {
      if (!images) return;
      c.drawImage(images.BG_r3_bloom, 0, 0);
      if (!game.r3KeyRealTaken) {
        drawItem(c, images.ART_r3_bloom, [406, 106, 148, 148]);
      }
    },
    [images, game.r3KeyRealTaken]
  );

  const drawR3BloomAnim = useCallback<Draw>((c: Ctx, t: number) => {
    if (r3BloomStartRef.current === null) {
      r3BloomStartRef.current = t;
    }
    const sec = Math.max(0, t - r3BloomStartRef.current);
    drawBloom(c, Math.min(BLOOM_SECONDS, sec));
    if (sec >= BLOOM_SECONDS && !r3BloomDoneRef.current) {
      r3BloomDoneRef.current = true;
      retroAudio.playKeyDing();
      setR3BloomPlaying(false);
    }
  }, []);

  const drawR4 = useCallback<Draw>(
    (c: Ctx) => {
      if (!images) return;
      c.drawImage(images.ART_r4, 0, 0);
    },
    [images]
  );

  const drawR4Phone = useCallback<Draw>(
    (c: Ctx) => {
      if (!images) return;
      c.drawImage(images.BG_r4_phone, 0, 0);
      if (showR4Coin) {
        drawItem(c, images.ART_r4_phone, [807, 479, 66, 66]);
      }
    },
    [images, showR4Coin]
  );

  // 進入眼睛特寫時同步永久消失狀態
  useEffect(() => {
    if (game.subView === 'r3_eyes') {
      r3EyesLastTRef.current = null;
      for (const color of EYE_COLORS) {
        if (game.r3EyesTaken[color] && typeof r3EyesStateRef.current[color] !== 'number') {
          r3EyesStateRef.current[color] = 'gone';
        }
      }
    }
  }, [game.subView, game.r3EyesTaken]);

  // 當前房間 / 放大畫面的 AsciiScene 與熱區設定
  const activeScene = useMemo<{
    key: string;
    draw: Draw;
    theme: Theme;
    fps: number;
    hotspots: Hotspot[];
  }>(() => {
    interface SceneConfig {
      key: string;
      draw: Draw;
      theme: Theme;
      fps: number;
      hotspots: Hotspot[];
    }

    if (game.subView === 'r1_safe') {
      return {
        key: 'r1_safe',
        draw: drawR1Safe,
        theme: THEMES.room1,
        fps: 0,
        hotspots: [
          {
            id: 'safe_dial',
            rect: RECTS.safeDial,
            label: OBJECT_LABELS.r1_safe.dial,
            onClick: handleDialClick,
          },
        ],
      } satisfies SceneConfig;
    }

    if (game.subView === 'r1_safe_open') {
      const hotspots: Hotspot[] = [];
      if (!game.takenItems.seed) {
        hotspots.push({
          id: 'item_seed',
          rect: RECTS.safeItemSeed,
          label: OBJECT_LABELS.r1_safe_open.seed,
          onClick: () => {
            retroAudio.play('pickup');
            addItem('seed');
            showSubtitle(SUBTITLES.pickupSeed);
          },
        });
      }
      if (!game.takenItems.recipe) {
        hotspots.push({
          id: 'item_recipe',
          rect: RECTS.safeItemRecipe,
          label: OBJECT_LABELS.r1_safe_open.recipe,
          onClick: () => {
            retroAudio.play('pickup');
            addItem('recipe');
            showSubtitle(SUBTITLES.pickupRecipe, 4200);
          },
        });
      }
      if (!game.takenItems.key_fake) {
        hotspots.push({
          id: 'item_key',
          rect: RECTS.safeItemKey,
          label: OBJECT_LABELS.r1_safe_open.key,
          onClick: () => {
            retroAudio.play('pickup');
            addItem('key_fake');
            showSubtitle(SUBTITLES.pickupKey);
          },
        });
      }
      return {
        key: 'r1_safe_open',
        draw: drawR1SafeOpen,
        theme: THEMES.room1,
        fps: 0,
        hotspots,
      } satisfies SceneConfig;
    }

    if (game.subView === 'r1_recipe') {
      return {
        key: 'r1_recipe',
        draw: drawR1Recipe,
        theme: THEMES.room1,
        fps: 0,
        hotspots: [],
      } satisfies SceneConfig;
    }

    if (game.subView === 'r2_slot') {
      return {
        key: 'r2_slot',
        draw: drawR2Slot,
        theme: THEMES.room2,
        fps: 0,
        hotspots: [
          {
            id: 'r2_slot_hole',
            rect: RECTS.r2SlotHole,
            label: OBJECT_LABELS.r2_slot.hole,
            enabled: !slotDropping,
            onClick: handleSlotHoleClick,
          },
        ],
      } satisfies SceneConfig;
    }

    if (game.subView === 'r2_box_open') {
      return {
        key: 'r2_box_open',
        draw: drawR2BoxOpen,
        theme: THEMES.room2,
        fps: 0,
        hotspots: [
          {
            id: 'r2_box_note',
            rect: RECTS.r2BoxNote,
            label: OBJECT_LABELS.r2_box_open.note,
            onClick: () => {
              retroAudio.play('click');
              showSubtitle(SUBTITLES.r2BoxNote);
            },
          },
        ],
      } satisfies SceneConfig;
    }

    if (game.subView === 'r3_eyes') {
      const hotspots: Hotspot[] = [];
      if (!game.r3EyesTaken.blue) {
        hotspots.push({
          id: 'r3_eye_blue',
          rect: RECTS.r3EyeBlue,
          label: OBJECT_LABELS.r3_eyes.blue,
          onClick: () => handleR3EyeClick('blue'),
        });
      }
      if (!game.r3EyesTaken.red) {
        hotspots.push({
          id: 'r3_eye_red',
          rect: RECTS.r3EyeRed,
          label: OBJECT_LABELS.r3_eyes.red,
          onClick: () => handleR3EyeClick('red'),
        });
      }
      if (!game.r3EyesTaken.yellow) {
        hotspots.push({
          id: 'r3_eye_yellow',
          rect: RECTS.r3EyeYellow,
          label: OBJECT_LABELS.r3_eyes.yellow,
          onClick: () => handleR3EyeClick('yellow'),
        });
      }
      return {
        key: 'r3_eyes',
        draw: drawR3Eyes,
        theme: THEMES.room3,
        fps: 12,
        hotspots,
      } satisfies SceneConfig;
    }

    if (game.subView === 'r3_mix') {
      const hotspots: Hotspot[] = [];
      if (hasBluePaint) {
        hotspots.push({
          id: 'mix_blue',
          rect: RECTS.r3BottleBlue,
          label: OBJECT_LABELS.r3_mix.blue,
          onClick: () => handleR3PourPaint('blue'),
        });
      }
      if (hasRedPaint) {
        hotspots.push({
          id: 'mix_red',
          rect: RECTS.r3BottleRed,
          label: OBJECT_LABELS.r3_mix.red,
          onClick: () => handleR3PourPaint('red'),
        });
      }
      if (hasYellowPaint) {
        hotspots.push({
          id: 'mix_yellow',
          rect: RECTS.r3BottleYellow,
          label: OBJECT_LABELS.r3_mix.yellow,
          onClick: () => handleR3PourPaint('yellow'),
        });
      }
      hotspots.push({
        id: 'mix_bucket',
        rect: RECTS.r3BucketArea,
        label: OBJECT_LABELS.r3_mix.bucket,
        onClick: handleR3StirBucket,
      });
      return {
        key: 'r3_mix',
        draw: drawR3Mix,
        theme: THEMES.room3,
        fps: 0,
        hotspots,
      } satisfies SceneConfig;
    }

    if (game.subView === 'r3_bloom') {
      if (r3BloomPlaying) {
        return {
          key: 'r3_bloom_anim',
          draw: drawR3BloomAnim,
          theme: THEMES.room3,
          fps: 12,
          hotspots: [],
        } satisfies SceneConfig;
      }
      return {
        key: 'r3_bloom',
        draw: drawR3Bloom,
        theme: THEMES.room3,
        fps: 0,
        hotspots: game.r3KeyRealTaken
          ? []
          : [
              {
                id: 'r3_bloom_key',
                rect: RECTS.r3BloomKey,
                label: OBJECT_LABELS.r3_bloom.key,
                onClick: () => {
                  retroAudio.play('pickup');
                  addItem('key_real');
                  setGame((prev) => ({ ...prev, r3KeyRealTaken: true }));
                  showSubtitle(SUBTITLES.r3BloomKeyTaken);
                },
              },
            ],
      } satisfies SceneConfig;
    }

    if (game.subView === 'r4_phone') {
      return {
        key: 'r4_phone',
        draw: drawR4Phone,
        theme: THEMES.room4,
        fps: 0,
        hotspots: showR4Coin
          ? [
              {
                id: 'r4_coin_pickup',
                rect: RECTS.r4CoinSlotHitbox,
                label: OBJECT_LABELS.r4_phone.coin,
                onClick: handleTakeR4Coin,
              },
            ]
          : [],
      } satisfies SceneConfig;
    }

    // 主房間
    if (game.currentRoom === 1) {
      return {
        key: 'r1',
        draw: drawR1,
        theme: THEMES.room1,
        fps: 12,
        hotspots: [
          {
            id: 'r1_skull',
            rect: RECTS.r1Skull,
            label: OBJECT_LABELS.r1.skull,
            onClick: handleSkullClick,
          },
          {
            id: 'r1_safe',
            rect: RECTS.r1Safe,
            label: OBJECT_LABELS.r1.safe,
            onClick: handleSafeClick,
          },
        ],
      } satisfies SceneConfig;
    }

    if (game.currentRoom === 2) {
      const r2Labels: Record<string, string> = {
        r2_phone_a: OBJECT_LABELS.r2.poster,
        r2_phone_b: OBJECT_LABELS.r2.tiltedPainting,
        r2_phone_c: OBJECT_LABELS.r2.slantedBook,
      };
      const phoneHotspots: Hotspot[] = R2_PHONES.map((phone) => ({
        id: phone.id,
        rect: phone.rect,
        label: r2Labels[phone.id] ?? phone.number,
        onClick: () => {
          retroAudio.play('click');
          showSubtitle(SUBTITLES.r2PhoneRead(phone.number));
        },
      }));
      return {
        key: 'r2',
        draw: drawR2,
        theme: THEMES.room2,
        fps: 0,
        hotspots: [
          ...phoneHotspots,
          {
            id: 'r2_table',
            rect: RECTS.r2Table,
            label: OBJECT_LABELS.r2.table,
            onClick: handleR2TableClick,
          },
          {
            id: 'r2_wall_device',
            rect: RECTS.r2WallDevice,
            label: OBJECT_LABELS.r2.wallDevice,
            onClick: handleR2WallDeviceClick,
          },
        ],
      } satisfies SceneConfig;
    }

    if (game.currentRoom === 3) {
      const hotspots: Hotspot[] = [
        {
          id: 'r3_eyes',
          rect: RECTS.r3Eyes,
          label: OBJECT_LABELS.r3.eyes,
          onClick: () => {
            retroAudio.play('click');
            setGame((prev) => ({ ...prev, subView: 'r3_eyes' }));
          },
        },
        {
          id: 'r3_mix_bucket',
          rect: RECTS.r3MixBucket,
          label: OBJECT_LABELS.r3.mixBucket,
          onClick: () => {
            retroAudio.play('click');
            setGame((prev) => ({ ...prev, subView: 'r3_mix' }));
          },
        },
        {
          id: 'r3_pot',
          rect: RECTS.r3Pot,
          label: OBJECT_LABELS.r3.pot,
          onClick: handleR3PotClick,
        },
      ];
      if (!game.r3BottlesTaken) {
        hotspots.push({
          id: 'r3_bottles',
          rect: RECTS.r3Bottles,
          label: OBJECT_LABELS.r3.bottles,
          onClick: handleR3BottlesClick,
        });
      }
      return {
        key: 'r3',
        draw: drawR3,
        theme: THEMES.room3,
        fps: 12,
        hotspots,
      } satisfies SceneConfig;
    }

    return {
      key: 'r4',
      draw: drawR4,
      theme: THEMES.room4,
      fps: 0,
      hotspots: [
        {
          id: 'r4_phone',
          rect: RECTS.r4Phone,
          label: OBJECT_LABELS.r4.phone,
          onClick: () => {
            retroAudio.play('click');
            setGame((prev) => ({
              ...prev,
              r4PhoneInput: '',
              subView: 'r4_phone',
            }));
          },
        },
        {
          id: 'r4_door',
          rect: RECTS.r4Door,
          label: OBJECT_LABELS.r4.door,
          onClick: handleR4DoorClick,
        },
      ],
    } satisfies SceneConfig;
  }, [
    game.subView,
    game.currentRoom,
    game.takenItems,
    game.r3BottlesTaken,
    game.r3EyesTaken,
    game.r3KeyRealTaken,
    r3BloomPlaying,
    slotDropping,
    hasBluePaint,
    hasRedPaint,
    hasYellowPaint,
    showR4Coin,
    drawR1,
    drawR1Safe,
    drawR1SafeOpen,
    drawR1Recipe,
    drawR2,
    drawR2Slot,
    drawR2BoxOpen,
    drawR3,
    drawR3Eyes,
    drawR3Mix,
    drawR3Bloom,
    drawR3BloomAnim,
    drawR4,
    drawR4Phone,
    handleDialClick,
    handleSkullClick,
    handleSafeClick,
    handleSlotHoleClick,
    handleR2TableClick,
    handleR2WallDeviceClick,
    handleR3BottlesClick,
    handleR3EyeClick,
    handleR3PourPaint,
    handleR3StirBucket,
    handleR3PotClick,
    handleR4DoorClick,
    handleTakeR4Coin,
    addItem,
    showSubtitle,
  ]);

  const currentTheme = useMemo(
    () =>
      screenMode === 'win' && winStage === 'end'
        ? RED_THEME
        : getSceneTheme(screenMode, game.currentRoom, game.subView),
    [screenMode, winStage, game.currentRoom, game.subView]
  );

  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--theme-bg', currentTheme.bg);
    root.setProperty('--theme-dim', currentTheme.dim);
    root.setProperty('--theme-main', currentTheme.main);
    root.setProperty('--theme-bright', currentTheme.bright);
  }, [currentTheme]);

  // 錯誤視窗開啟時卸載底下的 AsciiScene，保證同時只有一個在執行
  const showMainScene = !isPopupOpen;

  const isWinRed = screenMode === 'win' && winStage === 'end';

  return (
    <div
      className="w-screen h-screen flex items-center justify-center overflow-hidden theme-transition"
      style={{
        backgroundColor: currentTheme.bg,
        transition: isWinRed ? 'background-color 600ms ease, color 600ms ease' : undefined,
      }}
    >
      {/* 固定 960×720 畫布容器，等比例縮放置中 */}
      <div
        className="relative overflow-hidden shrink-0 theme-transition"
        style={{
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT,
          backgroundColor: currentTheme.bg,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          transition: isWinRed ? 'background-color 600ms ease, color 600ms ease' : undefined,
        }}
      >
        {!images ? (
          <div
            className="w-full h-full flex items-center justify-center font-ui text-[18px] tracking-widest"
            style={{ backgroundColor: THEMES.menu.bg, color: THEMES.menu.main }}
          >
            {imageError ?? '載入中…'}
          </div>
        ) : screenMode === 'menu' ? (
          <MenuScreen
            bgImg={images.BG_menu}
            onStart={handleMenuStart}
            onBaitClick={handleMenuBaitClick}
            showScene={showMainScene}
            dimmed={isDimmed}
            paused={isPaused}
          />
        ) : screenMode === 'loading' ? (
          <LoadingScreen
            bgImg={images.BG_loading}
            onComplete={handleLoadingComplete}
            showScene={showMainScene}
            paused={isPaused}
          />
        ) : screenMode === 'win' ? (
          <div
            ref={winContainerRef}
            className="relative w-full h-full overflow-hidden"
            style={{
              backgroundColor: isWinRed ? RED_THEME.bg : THEMES.menu.bg,
              transition: 'background-color 600ms ease',
            }}
          >
            {showMainScene && (
              <AsciiScene
                key="win"
                draw={drawWinParty}
                theme={isWinRed ? RED_THEME : THEMES.menu}
                height={720}
                fps={12}
              />
            )}
            {/* 變紅時的 0.6 秒柔和漸變（不閃爍） */}
            {isWinRed && (
              <div
                className="red-end-fade pointer-events-none absolute inset-0 z-[5]"
                style={{ backgroundColor: THEMES.menu.bg }}
              />
            )}
            <div
              className="pointer-events-none absolute left-0 right-0 z-[6] flex items-center justify-center"
              style={{ top: 430, height: 44 }}
            >
              <span
                className="font-ui text-[44px] font-bold leading-none select-none"
                style={{
                  color: isWinRed ? RED_THEME.bright : THEMES.menu.bright,
                  transition: 'color 600ms ease',
                }}
              >
                {winEndTextChanged ? '……你開心了嗎？' : '通關'}
              </span>
            </div>
            {/* 點到小人時頭上的短台詞（只在跳舞階段顯示 1.5 秒） */}
            {winStage === 'dance' && winSpeech && (() => {
              const pos = WIN_DANCER_POS[winSpeech.idx];
              if (!pos) return null;
              const [dx, dy, ds] = pos;
              const tipX = Math.max(76, Math.min(CANVAS_WIDTH - 76, dx));
              const tipY = Math.max(18, dy - 108 * ds);
              return (
                <div
                  key={winSpeech.id}
                  className="bubble-enter pointer-events-none font-ui absolute z-20 px-3 py-1.5 text-[16px] font-bold leading-none whitespace-nowrap border"
                  style={{
                    left: tipX,
                    top: tipY,
                    transform: 'translateX(-50%)',
                    backgroundColor: '#000000',
                    borderColor: THEMES.menu.main,
                    color: THEMES.menu.bright,
                  }}
                >
                  {winSpeech.text}
                </div>
              );
            })()}
            {/* 覆蓋整個畫面的點擊層（面板開啟時停用，支援觸控直接點擊） */}
            <div
              onPointerMove={handleWinPointerMove}
              onPointerDown={handleWinPointerDown}
              className={`absolute inset-0 z-10 touch-none ${
                isDimmed ? 'pointer-events-none' : 'cursor-pointer'
              }`}
            />
          </div>
        ) : (
          <>
            {/* 上方 960×608 房間顯示區 */}
            <div
              ref={roomContainerRef}
              className="relative overflow-hidden theme-transition"
              style={{
                width: CANVAS_WIDTH,
                height: ROOM_HEIGHT,
                backgroundColor: currentTheme.bg,
              }}
              onMouseMove={handleRoomMouseMove}
              onClick={() => {
                if (game.currentRoom === 1 && game.subView === null && !isOverlayBlocking) {
                  resetIdleTimer();
                }
              }}
            >
              {game.subView === 'r2_maze' ? (
                <MarbleMaze
                  rightArtImg={images.ART_r2_maze}
                  onReachGoal={handleMazeGoal}
                  showScene={showMainScene}
                  interactive={!isOverlayBlocking}
                  paused={isPaused}
                  dimmed={isDimmed}
                />
              ) : game.subView === 'r4_call' ? (
                <CallView
                  mode={r4CallMode}
                  gossipText={r4GossipText}
                  onWinCall={handleWinCall}
                  onHangUp={handleCallHangUp}
                  onSpeakingChange={setOperatorSpeaking}
                  showScene={showMainScene}
                  interactive={!isOverlayBlocking}
                  paused={isPaused}
                  dimmed={isDimmed}
                />
              ) : (
                <>
                  {showMainScene && (
                    <AsciiScene
                      key={activeScene.key}
                      draw={activeScene.draw}
                      theme={activeScene.theme}
                      height={608}
                      fps={activeScene.fps}
                    />
                  )}

                  {/* 可點擊範圍疊層（位置不變，滑鼠移入／聚焦／點擊顯示物件名稱） */}
                  {activeScene.hotspots
                    .filter((h) => h.enabled !== false)
                    .map((hs) => (
                      <button
                        key={hs.id}
                        type="button"
                        aria-label={hs.label}
                        disabled={isOverlayBlocking}
                        onMouseEnter={() => {
                          if (!isOverlayBlocking) setHoverObjTip({ label: hs.label, rect: hs.rect });
                        }}
                        onMouseLeave={() => setHoverObjTip(null)}
                        onFocus={() => {
                          if (!isOverlayBlocking) setHoverObjTip({ label: hs.label, rect: hs.rect });
                        }}
                        onBlur={() => setHoverObjTip(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isOverlayBlocking) return;
                          showClickObjTip(hs.label, hs.rect);
                          hs.onClick();
                        }}
                        style={{
                          left: hs.rect.x,
                          top: hs.rect.y,
                          width: hs.rect.w,
                          height: hs.rect.h,
                          border: DEBUG ? '1px dashed #FFE066' : undefined,
                          backgroundColor: DEBUG ? 'rgba(255,224,102,0.12)' : 'transparent',
                        }}
                        className={`absolute p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 ${
                          isOverlayBlocking ? 'cursor-default' : 'cursor-pointer'
                        }`}
                      />
                    ))}

                  {/* 物件名稱提示框（黑底細框，顏色跟目前房間相同，不擋點擊、不超出畫面） */}
                  {(() => {
                    const activeTip = !isOverlayBlocking
                      ? hoverObjTip
                        ? { label: hoverObjTip.label, rect: hoverObjTip.rect, visible: true }
                        : clickObjTip
                      : null;
                    if (!activeTip) return null;
                    const tipX = Math.max(
                      72,
                      Math.min(CANVAS_WIDTH - 72, activeTip.rect.x + activeTip.rect.w / 2)
                    );
                    const tipY = Math.max(8, activeTip.rect.y - 34);
                    return (
                      <div
                        className="pointer-events-none font-ui absolute z-40 px-2.5 py-1 text-[15px] font-medium leading-none whitespace-nowrap border transition-opacity duration-200"
                        style={{
                          left: tipX,
                          top: tipY,
                          transform: 'translateX(-50%)',
                          backgroundColor: '#000000',
                          borderColor: currentTheme.main,
                          color: currentTheme.bright,
                          opacity: activeTip.visible ? 1 : 0,
                        }}
                      >
                        {activeTip.label}
                      </div>
                    );
                  })()}

                  {/* 打開面板（非錯誤視窗）時的變暗遮罩 */}
                  {activePanel !== null && !isPopupOpen && (
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{ backgroundColor: hexToRgba(currentTheme.bg, 0.55) }}
                    />
                  )}
                </>
              )}

              {/* Room 1 骷髏白底對話框：236, 150, 270, 80 */}
              {game.currentRoom === 1 &&
                game.subView === null &&
                skullFullText &&
                !isOverlayBlocking && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSkullBubbleClick();
                    }}
                    className={`bubble-enter absolute border-2 px-4 py-2 flex items-center justify-center text-center shadow-[0_6px_18px_rgba(0,0,0,0.45)] focus:outline-none theme-transition ${
                      skullIsTyping ? 'cursor-pointer' : 'cursor-default'
                    }`}
                    style={{
                      left: RECTS.r1SpeechBubble.x,
                      top: RECTS.r1SpeechBubble.y,
                      width: RECTS.r1SpeechBubble.w,
                      height: RECTS.r1SpeechBubble.h,
                      backgroundColor: currentTheme.bright,
                      borderColor: currentTheme.main,
                      color: currentTheme.bg,
                    }}
                  >
                    <p
                      className="font-ui text-[15px] leading-[1.45] font-medium"
                      style={{ color: currentTheme.bg }}
                    >
                      {skullDisplayedText}
                    </p>
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-[11px] left-[18px] w-0 h-0 border-l-[10px] border-l-transparent border-r-[6px] border-r-transparent border-t-[11px]"
                      style={{ borderTopColor: currentTheme.bright }}
                    />
                  </button>
                )}

              {/* Room 1 保險箱特寫 */}
              {game.subView === 'r1_safe' && (
                <>
                  <div
                    className="pointer-events-none absolute flex items-center justify-center border-2 theme-transition"
                    style={{
                      left: RECTS.safeDisplay.x,
                      top: RECTS.safeDisplay.y,
                      width: RECTS.safeDisplay.w,
                      height: RECTS.safeDisplay.h,
                      backgroundColor: hexToRgba(currentTheme.bg, 0.94),
                      borderColor: currentTheme.main,
                    }}
                  >
                    <div className="font-ascii flex items-center justify-center gap-4 text-[44px] font-bold tracking-[0.12em]">
                      {[0, 1, 2, 3].map((slotIdx) => {
                        const ch = game.safeInput[slotIdx];
                        return (
                          <span
                            key={slotIdx}
                            className="w-[36px] text-center leading-none"
                            style={{
                              color: game.safeCodeSolved
                                ? '#7CE88B'
                                : ch
                                  ? currentTheme.bright
                                  : currentTheme.dim,
                            }}
                          >
                            {ch ?? '_'}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <NumericKeypad
                    firstX={RECTS.safeKeypadFirst.x}
                    firstY={RECTS.safeKeypadFirst.y}
                    buttonSize={RECTS.safeKeypadFirst.w}
                    gap={RECTS.safeKeypadGap}
                    enabled={!game.safeCodeSolved && !isOverlayBlocking}
                    theme={currentTheme}
                    onDigit={handleSafeDigit}
                    onBackspace={handleSafeBackspace}
                    onLabelShow={() =>
                      setHoverObjTip({
                        label: OBJECT_LABELS.r1_safe.keypad,
                        rect: RECTS.safeKeypadArea,
                      })
                    }
                    onLabelHide={() => setHoverObjTip(null)}
                    onLabelClick={() =>
                      showClickObjTip(OBJECT_LABELS.r1_safe.keypad, RECTS.safeKeypadArea)
                    }
                  />
                </>
              )}

              {/* Room 2 主畫面：三組綠色電話小字 */}
              {game.currentRoom === 2 && game.subView === null && !isOverlayBlocking && (
                <>
                  {R2_PHONES.map((phone) => {
                    const textRect =
                      phone.id === 'r2_phone_a'
                        ? RECTS.r2PhoneAText
                        : phone.id === 'r2_phone_b'
                          ? RECTS.r2PhoneBText
                          : RECTS.r2PhoneCText;
                    return (
                      <div
                        key={phone.id}
                        className="pointer-events-none absolute flex items-center justify-center"
                        style={{
                          left: textRect.x,
                          top: textRect.y,
                          width: textRect.w,
                          height: textRect.h,
                        }}
                      >
                        <span
                          className="font-ascii text-[15px] font-bold tracking-[0.14em] text-[#4ADE80] px-1.5 py-0.5 leading-none"
                          style={{ backgroundColor: hexToRgba(currentTheme.bg, 0.82) }}
                        >
                          {phone.number}
                        </span>
                      </div>
                    );
                  })}
                </>
              )}

              {/* Room 2 投入口 */}
              {game.subView === 'r2_slot' && (
                <>
                  {slotDropping && (
                    <div
                      className="pointer-events-none absolute rounded-full coin-roll-in"
                      style={{
                        left: 196,
                        top: 166,
                        width: 48,
                        height: 48,
                        backgroundColor: currentTheme.bright,
                      }}
                    />
                  )}
                  <div
                    className="pointer-events-none absolute flex items-center justify-center"
                    style={{
                      left: RECTS.r2SlotScreen.x,
                      top: RECTS.r2SlotScreen.y,
                      width: RECTS.r2SlotScreen.w,
                      height: RECTS.r2SlotScreen.h,
                    }}
                  >
                    <p
                      className="font-ui text-[32px] font-bold tracking-[0.14em] px-5 py-3"
                      style={{
                        color: currentTheme.bg,
                        backgroundColor: hexToRgba(currentTheme.bright, 0.94),
                      }}
                    >
                      請投入彈珠
                    </p>
                  </div>
                </>
              )}

              {/* Room 2 箱子打開 */}
              {game.subView === 'r2_box_open' && (
                <div
                  className="pointer-events-none absolute flex items-center justify-center"
                  style={{
                    left: RECTS.r2BoxNote.x,
                    top: RECTS.r2BoxNote.y,
                    width: RECTS.r2BoxNote.w,
                    height: RECTS.r2BoxNote.h,
                    transform: 'rotate(-3.5deg)',
                  }}
                >
                  <span
                    className="font-ascii text-[52px] font-bold tracking-[0.18em] px-4 py-1 leading-none"
                    style={{
                      color: currentTheme.bg,
                      backgroundColor: hexToRgba(currentTheme.bright, 0.94),
                    }}
                  >
                    {SAFE_CODE}
                  </span>
                </div>
              )}

              {/* Room 3 主畫面：已種下種子的小提示芽 */}
              {game.currentRoom === 3 &&
                game.subView === null &&
                game.r3SeedPlanted &&
                !game.r3Bloomed && (
                  <div
                    className="pointer-events-none absolute flex items-start justify-center"
                    style={{
                      left: RECTS.r3Pot.x,
                      top: RECTS.r3Pot.y - 10,
                      width: RECTS.r3Pot.w,
                      height: 40,
                    }}
                  >
                    <span
                      className="font-ascii text-[22px] font-bold px-2 leading-none"
                      style={{
                        color: currentTheme.bright,
                        backgroundColor: hexToRgba(currentTheme.bg, 0.65),
                      }}
                    >
                      \|/
                    </span>
                  </div>
                )}

              {/* Room 3 調色：重置按鈕 (60,50,200,70) */}
              {game.subView === 'r3_mix' && (
                <button
                  type="button"
                  onClick={() => {
                    retroAudio.play('click');
                    handleResetAllPaints();
                  }}
                  className="font-ui absolute flex items-center justify-center border-2 text-[22px] font-medium tracking-[0.18em] hover:brightness-125 active:scale-[0.97] transition-all theme-transition cursor-pointer focus:outline-none focus-visible:ring-2"
                  style={{
                    left: RECTS.r3MixResetBtn.x,
                    top: RECTS.r3MixResetBtn.y,
                    width: RECTS.r3MixResetBtn.w,
                    height: RECTS.r3MixResetBtn.h,
                    borderColor: currentTheme.main,
                    backgroundColor: hexToRgba(currentTheme.bg, 0.9),
                    color: currentTheme.bright,
                  }}
                >
                  重置
                </button>
              )}

              {/* Room 4 電話：顯示區與數字鍵盤 */}
              {game.subView === 'r4_phone' && (
                <>
                  <div
                    className="pointer-events-none absolute flex items-center justify-center border-2 theme-transition"
                    style={{
                      left: RECTS.r4PhoneDisplay.x,
                      top: RECTS.r4PhoneDisplay.y,
                      width: RECTS.r4PhoneDisplay.w,
                      height: RECTS.r4PhoneDisplay.h,
                      backgroundColor: hexToRgba(currentTheme.bg, 0.94),
                      borderColor: currentTheme.main,
                    }}
                  >
                    <div className="font-ascii flex items-center justify-center gap-6 text-[52px] font-bold tracking-[0.12em]">
                      {[0, 1, 2, 3].map((slotIdx) => {
                        const ch = game.r4PhoneInput[slotIdx];
                        return (
                          <span
                            key={slotIdx}
                            className="w-[42px] text-center leading-none"
                            style={{
                              color: ch ? currentTheme.bright : currentTheme.dim,
                            }}
                          >
                            {ch ?? '_'}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <NumericKeypad
                    firstX={RECTS.r4PhoneKeypadFirst.x}
                    firstY={RECTS.r4PhoneKeypadFirst.y}
                    buttonSize={RECTS.r4PhoneKeypadFirst.w}
                    gap={RECTS.r4PhoneKeypadGap}
                    enabled={!isOverlayBlocking}
                    theme={currentTheme}
                    onDigit={handleR4PhoneDigit}
                    onBackspace={handleR4PhoneBackspace}
                    onLabelShow={() =>
                      setHoverObjTip({
                        label: OBJECT_LABELS.r4_phone.keypad,
                        rect: RECTS.r4PhoneKeypadArea,
                      })
                    }
                    onLabelHide={() => setHoverObjTip(null)}
                    onLabelClick={() =>
                      showClickObjTip(OBJECT_LABELS.r4_phone.keypad, RECTS.r4PhoneKeypadArea)
                    }
                  />
                </>
              )}

              {/* 顏料錯誤閃爍效果 */}
              {wrongPaintFlash && (
                <div className="flash-wrong-paint pointer-events-none absolute inset-0 z-30 bg-[#E84C4C]" />
              )}

              {/* 字幕列：0, 552, 960, 56 */}
              <SubtitleBar
                text={subtitleText}
                visible={subtitleVisible && !isDimmed && !game.gameCleared}
                theme={currentTheme}
              />
            </div>

            {/* 下方 960×112 道具欄 */}
            <InventoryBar
              currentRoom={game.currentRoom}
              isZoomed={game.subView !== null}
              inventory={game.inventory}
              selectedItemId={game.selectedItemId}
              mixedPaintColor={mixedPaintItemColor}
              muted={muted}
              theme={currentTheme}
              onPrevOrBack={handlePrevOrBack}
              onNext={handleNextRoom}
              onSelectItem={handleSelectItem}
              onOpenVolume={handleOpenVolume}
              onOpenHelp={handleOpenHelp}
            />
          </>
        )}

        {/* 統一錯誤視窗（整頁 960×720，配色跟目前房間一樣） */}
        {images && errorPopup && (
          <ErrorPopup
            bgImg={images.BG_popup_error}
            message={errorPopup.message}
            mood={errorPopup.mood ?? 'dance'}
            theme={currentTheme}
            extraActionLabel={errorPopup.showResetButton ? '重置' : undefined}
            onExtraAction={
              errorPopup.showResetButton
                ? () => {
                    retroAudio.play('click');
                    handleResetAllPaints();
                    setErrorPopup(null);
                  }
                : undefined
            }
            onClose={() => {
              retroAudio.play('click');
              if (errorPopup.isMenuAngry) {
                menuBaitClicksRef.current = 0;
                menuBaitLimitRef.current = rollBaitThreshold();
              }
              setErrorPopup(null);
            }}
          />
        )}

        {/* 選單、載入、通關、錯誤視窗開啟時：右上角兩顆 44×44 ASCII 按鈕 */}
        {(screenMode !== 'playing' || isPopupOpen) && (
          <>
            <button
              type="button"
              onClick={handleOpenVolume}
              style={{
                left: 860,
                top: 8,
                width: 44,
                height: 44,
                borderColor: muted ? currentTheme.dim : currentTheme.main,
                color: muted ? currentTheme.dim : currentTheme.bright,
                backgroundColor: hexToRgba(currentTheme.bg, 0.85),
              }}
              className="font-ascii absolute z-[60] flex items-center justify-center border text-[13px] font-bold tracking-tight hover:brightness-125 transition-all theme-transition cursor-pointer focus:outline-none focus-visible:ring-2"
              aria-label="音量設定"
              title="音量"
            >
              {muted ? '<x' : '<))'}
            </button>
            <button
              type="button"
              onClick={handleOpenHelp}
              style={{
                left: 910,
                top: 8,
                width: 44,
                height: 44,
                borderColor: currentTheme.main,
                color: currentTheme.bright,
                backgroundColor: hexToRgba(currentTheme.bg, 0.85),
              }}
              className="font-ascii absolute z-[60] flex items-center justify-center border text-[18px] font-bold hover:brightness-125 transition-all theme-transition cursor-pointer focus:outline-none focus-visible:ring-2"
              aria-label="遊玩說明"
              title="遊玩說明"
            >
              ?
            </button>
          </>
        )}

        {/* 音量面板 */}
        {activePanel === 'volume' && (
          <VolumePanel
            bgmVolume={bgmVolume}
            fxVolume={fxVolume}
            muted={muted}
            theme={currentTheme}
            onChangeBgm={handleChangeBgm}
            onChangeFx={handleChangeFx}
            onToggleMute={handleToggleMute}
            onClose={() => setActivePanel(null)}
          />
        )}

        {/* 遊玩說明面板 */}
        {activePanel === 'help' && (
          <HelpPanel theme={currentTheme} onClose={() => setActivePanel(null)} />
        )}
      </div>
    </div>
  );
}
