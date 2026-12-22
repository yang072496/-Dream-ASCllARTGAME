/**
 * DREAM? 全遊戲 Web Audio API 即時合成音效與原創音樂引擎
 * - 共用單一 AudioContext，主輸出掛載 DynamicsCompressorNode 防破音限幅器
 * - 預設 BGM=100%、FX=100%（使用新版 localStorage key，不沿用舊設定）
 * - 三首原創無縫循環音樂（音量已平衡，100% 時峰值約 50–60%）：
 *   1. choir/menu（輕快神祕 8-bit）：126 BPM，A 小調 Am–F–C–G，16 小節無縫循環，彈跳八分音符低音 + 清脆方波主旋律 + 輕巧鼓組
 *   2. daily（平淡日常）：90 BPM，C 大調，稀疏三角波撥奏 + 輕柔低音，16 小節循環（旋律不變）
 *   3. celebration（歡樂慶典）：140 BPM，C 大調，開頭勝利號角 + 方波主旋律 + 跳躍低音 + 8-bit 鼓點（旋律不變）
 * - 支援 0.8 秒淡出 / 0.8 秒淡入切換（不重疊）、說話/視窗時音樂降至 60% 並於 0.5 秒內恢復
 */

export type MusicTrack = 'choir' | 'daily' | 'celebration' | 'panic';

export type OperatorVoiceMood = 'normal' | 'worried' | 'touched' | 'gossip';

export type SoundEffect =
  | 'click'
  | 'key'
  | 'pickup'
  | 'error'
  | 'popupMystery'
  | 'success'
  | 'door'
  | 'jump'
  | 'land'
  | 'bounce'
  | 'laugh'
  | 'bloom'
  | 'bloodDrip'
  | 'ring'
  | 'talkSkull'
  | 'laughSkull'
  | 'talkOperator';

// 儲存設定使用新 key，避免載入舊版 70% / 80% 預設
const AUDIO_STORAGE_KEY = 'dream_audio_settings_v2';

// 移除舊版「音樂為音效 1/3」規則：
// 100% BGM 時目標峰值 ~50–60%；100% FX 時目標峰值 ~80%，主輸出加壓縮限幅器防止破音
const MUSIC_BASE_VOL = 0.68;
const SFX_BASE_VOL = 1.65;
const DUCK_FACTOR = 0.6;
const DUCK_RECOVER_SEC = 0.45;
const FADE_SEC = 0.8;

const NOTE_FREQ: Record<string, number> = {
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77, C6: 1046.5,
};

// ------------------------------------------------------------------
// 1. 選單與載入：原創 8-bit 輕快帶神祕感旋律（126 BPM，A 小調，Am–F–C–G，16 小節循環）
// ------------------------------------------------------------------
const MENU_STEP_SEC = 60 / 126 / 2; // 八分音符 ≈ 0.2381 秒，16 小節 = 128 步 ≈ 30.48 秒

// 16 小節 × 8 個八分音符（俏皮、有律動、微神祕不陰沉）
const MENU_MELODY: Array<Array<string | null>> = [
  // A 段（前 4 小節：主題亮相）
  ['A4', null, 'C5', 'E5', 'D5', null, 'C5', 'B4'],   // 1 Am
  ['C5', null, 'A4', null, 'F4', 'A4', 'C5', null],   // 2 F
  ['E5', null, 'G5', 'E5', 'D5', null, 'C5', 'E5'],   // 3 C
  ['D5', null, 'B4', null, 'G4', null, 'B4', 'C5'],   // 4 G
  // A' 段（5–8 小節：俏皮跳躍變化）
  ['A4', 'B4', 'C5', 'E5', 'A5', null, 'G5', 'E5'],   // 5 Am
  ['F5', null, 'C5', null, 'A4', 'C5', 'F5', 'E5'],   // 6 F
  ['G5', null, 'E5', 'C5', 'G4', null, 'E5', 'D5'],   // 7 C
  ['B4', null, 'D5', 'G5', 'D5', null, null, 'E5'],   // 8 G
  // B 段（9–12 小節：稍微神祕的呼應樂句）
  ['C5', null, 'E5', null, 'A5', 'G5', 'E5', null],   // 9 Am
  ['F5', 'E5', 'D5', 'C5', 'A4', null, 'C5', null],   // 10 F
  ['E5', null, 'C5', 'G4', 'C5', 'E5', 'G5', null],   // 11 C
  ['G5', 'F5', 'E5', 'D5', 'B4', null, 'G4', 'B4'],   // 12 G
  // 收尾銜接段（13–16 小節：滑順回到第 1 小節）
  ['A4', null, 'E5', 'C5', 'A5', null, 'E5', 'C5'],   // 13 Am
  ['F5', null, 'C5', 'A4', 'F5', 'E5', 'D5', 'C5'],   // 14 F
  ['E5', 'G5', 'C6', null, 'G5', 'E5', 'C5', 'E5'],   // 15 C
  ['D5', null, 'B4', 'G4', 'B4', 'D5', 'E5', null],   // 16 G → Am
];

// 彈跳八分音符低音（每小節對應 Am–F–C–G，八度/五度跳動）
const MENU_BASS: Array<Array<string>> = [
  ['A2', 'A3', 'E2', 'A3', 'A2', 'A3', 'E3', 'A2'],   // Am
  ['F2', 'F3', 'C2', 'F3', 'F2', 'F3', 'C3', 'F2'],   // F
  ['C2', 'C3', 'G2', 'C3', 'C2', 'C3', 'G2', 'C3'],   // C
  ['G2', 'G3', 'D2', 'G3', 'G2', 'G3', 'B2', 'G2'],   // G
];

// 輕柔和聲點綴（長三角波襯底，增加豐富度不搶戲）
const MENU_PAD_CHORDS: Array<[string, string, string]> = [
  ['A3', 'C4', 'E4'], // Am
  ['F3', 'A3', 'C4'], // F
  ['C3', 'E3', 'G3'], // C
  ['G3', 'B3', 'D4'], // G
];

// ------------------------------------------------------------------
// 2. 平淡日常（90 BPM，C 大調，16 小節稀疏撥奏旋律 + 輕柔低音）
// ------------------------------------------------------------------
const DAILY_STEP_SEC = 60 / 90 / 2; // 八分音符 = 0.3333 秒，16 小節 = 128 步 ≈ 42.67 秒

// 16 小節，每小節 8 個八分音符（null = 留白休止）
const DAILY_MELODY: Array<Array<string | null>> = [
  ['E4', null, null, 'G4', null, null, null, null],        // 1 C
  ['A4', null, null, null, 'G4', null, 'E4', null],        // 2 Am
  ['F4', null, null, null, 'A4', null, null, null],        // 3 F
  ['G4', null, null, 'D4', null, null, null, null],        // 4 G
  ['E4', null, 'C4', null, null, null, 'G4', null],        // 5 C
  ['B4', null, null, null, 'G4', null, null, null],        // 6 Em
  ['A4', null, null, 'E4', null, 'C5', null, null],        // 7 Am
  ['F4', null, null, null, null, null, null, null],        // 8 F (留白呼吸)
  ['D4', null, null, 'F4', null, null, 'A4', null],        // 9 Dm
  ['G4', null, null, null, 'F4', null, 'E4', null],        // 10 G
  ['E4', null, null, null, 'G4', null, 'B4', null],        // 11 Em
  ['A4', null, 'E4', null, null, null, null, null],        // 12 Am
  ['F4', null, null, 'A4', null, null, 'C5', null],        // 13 F
  ['B4', null, null, 'G4', null, 'D4', null, null],        // 14 G
  ['E4', null, null, 'G4', null, null, 'C5', null],        // 15 C
  [null, null, null, null, 'G4', null, null, null],        // 16 C (尾韻留白)
];

const DAILY_BASS: Array<string | null> = [
  'C3', 'A2', 'F2', 'G2',
  'C3', 'E2', 'A2', 'F2',
  'D3', 'G2', 'E2', 'A2',
  'F2', 'G2', 'C3', 'C3',
];

// ------------------------------------------------------------------
// 3. 歡樂慶典（140 BPM，C 大調，開頭勝利號角 + 8 小節歡樂循環）
// ------------------------------------------------------------------
const CELEB_STEP_SEC = 60 / 140 / 2; // 八分音符 ≈ 0.2143 秒

const CELEB_FANFARE: Array<{ note: string; harmony: string; dur: number; offset: number }> = [
  { note: 'C5', harmony: 'E4', dur: 0.14, offset: 0 },
  { note: 'E5', harmony: 'G4', dur: 0.14, offset: 0.16 },
  { note: 'G5', harmony: 'C5', dur: 0.14, offset: 0.32 },
  { note: 'C6', harmony: 'E5', dur: 0.56, offset: 0.48 },
];

// 8 小節 × 8 個八分音符
const CELEB_MELODY: Array<Array<string | null>> = [
  ['C5', 'E5', 'G5', 'E5', 'C5', null, 'G5', null],
  ['A5', 'G5', 'F5', 'E5', 'D5', null, 'G5', null],
  ['E5', 'G5', 'C6', 'B5', 'A5', null, 'G5', null],
  ['F5', 'A5', 'G5', 'F5', 'E5', null, 'D5', null],
  ['C5', 'D5', 'E5', 'G5', 'A5', null, 'G5', 'E5'],
  ['F5', 'E5', 'D5', 'C5', 'G5', null, 'A5', 'B5'],
  ['C6', 'B5', 'A5', 'G5', 'F5', 'E5', 'D5', 'G5'],
  ['E5', null, 'G5', null, 'C6', null, null, null],
];

const CELEB_BASS_ROOTS: Array<[string, string]> = [
  ['C3', 'G3'], ['F3', 'C4'], ['C3', 'G3'], ['D3', 'G3'],
  ['C3', 'G3'], ['F3', 'G3'], ['A3', 'G3'], ['C3', 'G3'],
];

class RetroAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private mysteryDelayInput: DelayNode | null = null;

  private muted = false;
  private bgmVolume = 1.0; // 預設 100%
  private fxVolume = 1.0; // 預設 100%
  private unlocked = false;
  private duckCount = 0; // > 0 代表有角色說話或錯誤視窗打開
  private desiredTrack: MusicTrack | null = null;
  private pendingTrack: MusicTrack | null = null;
  private currentTrack: MusicTrack | null = null;
  private activeTrackGain: GainNode | null = null;
  private activeTrackStop: (() => void) | null = null;
  private activeDroneStop: (() => void) | null = null;
  private transitionTimer: number | null = null;
  private transitionToken = 0;
  private pendingMysteryTimer: number | null = null;

  constructor() {
    this.loadSettings();
  }

  private loadSettings(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<{
        bgm: number;
        fx: number;
        muted: boolean;
      }>;
      if (typeof parsed.bgm === 'number' && Number.isFinite(parsed.bgm)) {
        this.bgmVolume = Math.max(0, Math.min(1, parsed.bgm));
      }
      if (typeof parsed.fx === 'number' && Number.isFinite(parsed.fx)) {
        this.fxVolume = Math.max(0, Math.min(1, parsed.fx));
      }
      if (typeof parsed.muted === 'boolean') {
        this.muted = parsed.muted;
      }
    } catch {
      // 儲存讀取失敗時維持預設值，不當掉
    }
  }

  private saveSettings(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(
        AUDIO_STORAGE_KEY,
        JSON.stringify({
          bgm: this.bgmVolume,
          fx: this.fxVolume,
          muted: this.muted,
        })
      );
    } catch {
      // 儲存失敗時忽略，不影響遊戲執行
    }
  }

  public getBgmVolume(): number {
    return this.bgmVolume;
  }

  public getFxVolume(): number {
    return this.fxVolume;
  }

  public setBgmVolume(vol: number): void {
    const next = Math.max(0, Math.min(1, Math.round(vol * 10) / 10));
    this.bgmVolume = next;
    this.saveSettings();
    this.syncMusicDuck();
  }

  public setFxVolume(vol: number, playPreview = true): void {
    const next = Math.max(0, Math.min(1, Math.round(vol * 10) / 10));
    this.fxVolume = next;
    this.saveSettings();
    this.syncSfxGain();
    if (playPreview && !this.muted && next > 0) {
      this.play('pickup');
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.saveSettings();
    this.syncMasterGain();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.saveSettings();
    this.syncMasterGain();
    if (!this.muted) {
      this.unlock();
    }
    return this.muted;
  }

  /**
   * 首次點擊或按鍵時解鎖 AudioContext，並立刻開始播放目前畫面的音樂
   */
  public unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    if (this.desiredTrack && this.currentTrack !== this.desiredTrack && this.transitionTimer === null) {
      this.startTrackTransition(this.desiredTrack);
    }
  }

  public ensureBgmRunning(): void {
    this.unlock();
  }

  /**
   * 說話或錯誤視窗開啟時，暫時把音樂音量降到 60%，結束後於 0.5 秒內平滑恢復
   */
  public setDucked(ducked: boolean): void {
    const nextCount = ducked ? 1 : 0;
    if (this.duckCount === nextCount) return;
    this.duckCount = nextCount;
    this.syncMusicDuck();
  }

  /**
   * 設定目前畫面應該播放的音樂軌道（同一首不會重頭播放）
   */
  public setMusicTrack(track: MusicTrack | null, immediate = false): void {
    this.desiredTrack = track;
    if (!this.unlocked) return;
    if (!immediate && track === this.currentTrack && this.transitionTimer === null) return;
    if (!immediate && track === this.pendingTrack && this.transitionTimer !== null) return;
    this.stopDrone();
    this.startTrackTransition(track, immediate);
  }

  public stopDrone(): void {
    if (this.activeDroneStop) {
      this.activeDroneStop();
      this.activeDroneStop = null;
    }
  }

  public stopBgm(): void {
    this.transitionToken += 1;
    this.pendingTrack = null;
    if (this.transitionTimer !== null) {
      window.clearTimeout(this.transitionTimer);
      this.transitionTimer = null;
    }
    if (this.pendingMysteryTimer !== null) {
      window.clearTimeout(this.pendingMysteryTimer);
      this.pendingMysteryTimer = null;
    }
    if (this.activeTrackStop) {
      this.activeTrackStop();
      this.activeTrackStop = null;
    }
    this.stopDrone();
    this.activeTrackGain = null;
    this.currentTrack = null;
  }

  /**
   * 先播錯誤「噔噔」，0.4 秒後再播神祕音效，避免兩個音效疊在一起
   */
  public playErrorWithPopup(): void {
    this.play('error');
    if (this.pendingMysteryTimer !== null) {
      window.clearTimeout(this.pendingMysteryTimer);
    }
    this.pendingMysteryTimer = window.setTimeout(() => {
      this.pendingMysteryTimer = null;
      this.play('popupMystery');
    }, 400);
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // 主輸出限幅壓縮器，避免任何峰值破音
      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.setValueAtTime(-3, this.ctx.currentTime);
      this.limiter.knee.setValueAtTime(6, this.ctx.currentTime);
      this.limiter.ratio.setValueAtTime(12, this.ctx.currentTime);
      this.limiter.attack.setValueAtTime(0.003, this.ctx.currentTime);
      this.limiter.release.setValueAtTime(0.15, this.ctx.currentTime);
      this.limiter.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 1, this.ctx.currentTime);
      this.masterGain.connect(this.limiter);

      this.musicBus = this.ctx.createGain();
      const initMusic =
        MUSIC_BASE_VOL * this.bgmVolume * (this.duckCount > 0 ? DUCK_FACTOR : 1);
      this.musicBus.gain.setValueAtTime(initMusic, this.ctx.currentTime);
      this.musicBus.connect(this.masterGain);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.setValueAtTime(
        SFX_BASE_VOL * this.fxVolume,
        this.ctx.currentTime
      );
      this.sfxBus.connect(this.masterGain);

      // 建立神祕音效專用的短回音延遲迴路
      const delay = this.ctx.createDelay(0.6);
      delay.delayTime.setValueAtTime(0.14, this.ctx.currentTime);
      const fb = this.ctx.createGain();
      fb.gain.setValueAtTime(0.36, this.ctx.currentTime);
      const wet = this.ctx.createGain();
      wet.gain.setValueAtTime(0.45, this.ctx.currentTime);
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(this.sfxBus);
      this.mysteryDelayInput = delay;
    }

    return this.ctx;
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.03);
  }

  private syncSfxGain(): void {
    if (!this.ctx || !this.sfxBus) return;
    const now = this.ctx.currentTime;
    this.sfxBus.gain.cancelScheduledValues(now);
    this.sfxBus.gain.setTargetAtTime(SFX_BASE_VOL * this.fxVolume, now, 0.03);
  }

  private syncMusicDuck(): void {
    if (!this.ctx || !this.musicBus) return;
    const target =
      MUSIC_BASE_VOL * this.bgmVolume * (this.duckCount > 0 ? DUCK_FACTOR : 1);
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now);
    if (this.duckCount > 0) {
      this.musicBus.gain.linearRampToValueAtTime(target, now + 0.12);
    } else {
      // 講完話後 0.5 秒內平滑恢復
      this.musicBus.gain.linearRampToValueAtTime(target, now + DUCK_RECOVER_SEC);
    }
  }

  /**
   * 切換音樂：先 0.8 秒淡出並完全停止舊曲，再 0.8 秒淡入新曲（保證不重疊播放）
   */
  private startTrackTransition(nextTrack: MusicTrack | null, immediate = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus) return;

    const token = ++this.transitionToken;
    this.pendingTrack = nextTrack;
    if (this.transitionTimer !== null) {
      window.clearTimeout(this.transitionTimer);
      this.transitionTimer = null;
    }

    const beginNext = () => {
      if (token !== this.transitionToken) return;
      this.pendingTrack = null;
      if (this.activeTrackStop) {
        this.activeTrackStop();
        this.activeTrackStop = null;
      }
      this.activeTrackGain = null;
      this.currentTrack = nextTrack;

      if (!nextTrack) return;

      const trackGain = ctx.createGain();
      const now = ctx.currentTime;
      if (immediate) {
        trackGain.gain.setValueAtTime(0.0001, now);
        trackGain.gain.linearRampToValueAtTime(1, now + 0.04);
      } else {
        trackGain.gain.setValueAtTime(0.0001, now);
        trackGain.gain.linearRampToValueAtTime(1, now + FADE_SEC);
      }
      trackGain.connect(this.musicBus!);
      this.activeTrackGain = trackGain;

      if (nextTrack === 'choir') {
        this.activeTrackStop = this.startMenuLoop(ctx, trackGain);
      } else if (nextTrack === 'daily') {
        this.activeTrackStop = this.startDailyLoop(ctx, trackGain);
      } else if (nextTrack === 'panic') {
        this.activeTrackStop = this.startPanicLoop(ctx, trackGain);
      } else {
        this.activeTrackStop = this.startCelebrationLoop(ctx, trackGain);
      }
    };

    if (!immediate && this.activeTrackGain && this.activeTrackStop) {
      const fadingGain = this.activeTrackGain;
      const now = ctx.currentTime;
      fadingGain.gain.cancelScheduledValues(now);
      fadingGain.gain.setValueAtTime(Math.max(0.0001, fadingGain.gain.value), now);
      fadingGain.gain.linearRampToValueAtTime(0.0001, now + FADE_SEC);

      this.transitionTimer = window.setTimeout(() => {
        this.transitionTimer = null;
        beginNext();
      }, FADE_SEC * 1000 + 30);
    } else {
      beginNext();
    }
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec = 0.14): AudioBuffer {
    const noiseLen = Math.floor(ctx.sampleRate * durationSec);
    const noiseBuf = ctx.createBuffer(1, noiseLen, ctx.sampleRate);
    const nData = noiseBuf.getChannelData(0);
    for (let i = 0; i < noiseLen; i++) {
      nData[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }

  /**
   * 音樂 1（選單／載入）：126 BPM，A 小調 Am–F–C–G，16 小節無縫循環原創 8-bit 旋律
   * 含彈跳八分音符低音、清脆方波主旋律、輕柔襯底和弦與輕巧鼓組
   */
  private startMenuLoop(ctx: AudioContext, dest: AudioNode): () => void {
    const norm = ctx.createGain();
    norm.gain.setValueAtTime(1.0, ctx.currentTime);
    norm.connect(dest);

    const melLp = ctx.createBiquadFilter();
    melLp.type = 'lowpass';
    melLp.frequency.setValueAtTime(3400, ctx.currentTime);
    melLp.connect(norm);

    const noiseBuf = this.createNoiseBuffer(ctx, 0.12);

    const playKick = (at: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, at);
      osc.frequency.exponentialRampToValueAtTime(46, at + 0.095);
      g.gain.setValueAtTime(0.36, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.115);
      osc.connect(g);
      g.connect(norm);
      osc.start(at);
      osc.stop(at + 0.125);
    };

    const playSnare = (at: number) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1850, at);
      bp.Q.setValueAtTime(1.1, at);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.085);
      src.connect(bp);
      bp.connect(g);
      g.connect(norm);
      src.start(at);
      src.stop(at + 0.095);
    };

    const playHiHat = (at: number) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(5200, at);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.075, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.042);
      src.connect(hp);
      hp.connect(g);
      g.connect(norm);
      src.start(at);
      src.stop(at + 0.05);
    };

    let stopped = false;
    let stepIdx = 0;
    let nextStepTime = ctx.currentTime + 0.02;
    let timerId: number | null = null;

    const scheduleStep = (step: number, at: number) => {
      const bar = Math.floor(step / 8) % 16;
      const sub = step % 8;
      const chordIdx = bar % 4;

      // 1. 清脆方波主旋律
      const mNote = MENU_MELODY[bar][sub];
      if (mNote) {
        const freq = NOTE_FREQ[mNote];
        if (Number.isFinite(freq)) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(freq, at);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(0.16, at + 0.01);
          g.gain.setValueAtTime(0.13, at + MENU_STEP_SEC * 0.55);
          g.gain.exponentialRampToValueAtTime(0.0001, at + MENU_STEP_SEC * 0.92);
          osc.connect(g);
          g.connect(melLp);
          osc.start(at);
          osc.stop(at + MENU_STEP_SEC + 0.015);
        }
      }

      // 2. 彈跳八分音符低音（每步一音，Am–F–C–G）
      const bNote = MENU_BASS[chordIdx][sub];
      const bFreq = bNote ? NOTE_FREQ[bNote] : NaN;
      if (Number.isFinite(bFreq)) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bFreq, at);
        const accent = sub % 2 === 0 ? 0.30 : 0.21;
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(accent, at + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, at + MENU_STEP_SEC * 0.86);
        osc.connect(g);
        g.connect(norm);
        osc.start(at);
        osc.stop(at + MENU_STEP_SEC + 0.015);
      }

      // 3. 每小節首拍輕柔長三角波和聲襯底（微神祕色彩）
      if (sub === 0) {
        const pad = MENU_PAD_CHORDS[chordIdx];
        for (const n of pad) {
          const pFreq = NOTE_FREQ[n];
          if (!Number.isFinite(pFreq)) continue;
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(pFreq, at);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(0.055, at + 0.06);
          g.gain.exponentialRampToValueAtTime(0.0001, at + MENU_STEP_SEC * 7.6);
          osc.connect(g);
          g.connect(melLp);
          osc.start(at);
          osc.stop(at + MENU_STEP_SEC * 7.8);
        }
      }

      // 4. 輕巧鼓組：大鼓每拍、小鼓第 2 & 4 拍、踩鈸反拍
      if (sub % 2 === 0) playKick(at);
      if (sub === 2 || sub === 6) playSnare(at);
      if (sub % 2 === 1) playHiHat(at);
    };

    // 前瞻排程（lookahead）確保 16 小節循環精準無縫
    const pump = () => {
      if (stopped) return;
      const horizon = ctx.currentTime + 0.14;
      while (nextStepTime < horizon) {
        scheduleStep(stepIdx, nextStepTime);
        stepIdx = (stepIdx + 1) % (16 * 8);
        nextStepTime += MENU_STEP_SEC;
      }
    };

    pump();
    timerId = window.setInterval(pump, 35);

    return () => {
      stopped = true;
      if (timerId !== null) window.clearInterval(timerId);
      try {
        melLp.disconnect();
        norm.disconnect();
      } catch {
        // 忽略
      }
    };
  }

  /**
   * 音樂 2：平淡日常（90 BPM，C 大調，稀疏三角波撥奏 + 輕柔低音，16 小節無縫循環；旋律不變，音量與選單／慶典平衡）
   */
  private startDailyLoop(ctx: AudioContext, dest: AudioNode): () => void {
    const norm = ctx.createGain();
    norm.gain.setValueAtTime(2.05, ctx.currentTime);
    norm.connect(dest);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, ctx.currentTime);
    lp.connect(norm);

    let stepIdx = 0;
    let nextStepTime = ctx.currentTime + 0.02;
    let timerId: number | null = null;
    let stopped = false;

    const scheduleStep = (step: number, at: number) => {
      const bar = Math.floor(step / 8) % 16;
      const beatInBar = step % 8;

      const noteName = DAILY_MELODY[bar][beatInBar];
      if (noteName) {
        const freq = NOTE_FREQ[noteName];
        if (Number.isFinite(freq)) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, at);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(0.24, at + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 1.15);
          osc.connect(g);
          g.connect(lp);
          osc.start(at);
          osc.stop(at + 1.2);
        }
      }

      if (beatInBar === 0) {
        const bassName = DAILY_BASS[bar];
        const bassFreq = bassName ? NOTE_FREQ[bassName] : NaN;
        if (Number.isFinite(bassFreq)) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(bassFreq, at);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(0.22, at + 0.08);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 2.3);
          osc.connect(g);
          g.connect(lp);
          osc.start(at);
          osc.stop(at + 2.35);
        }
      }
    };

    const pump = () => {
      if (stopped) return;
      const horizon = ctx.currentTime + 0.16;
      while (nextStepTime < horizon) {
        scheduleStep(stepIdx, nextStepTime);
        stepIdx = (stepIdx + 1) % (16 * 8);
        nextStepTime += DAILY_STEP_SEC;
      }
    };

    pump();
    timerId = window.setInterval(pump, 40);

    return () => {
      stopped = true;
      if (timerId !== null) window.clearInterval(timerId);
      try {
        lp.disconnect();
        norm.disconnect();
      } catch {
        // 忽略
      }
    };
  }

  /**
   * 音樂 3：歡樂慶典（140 BPM，C 大調，開頭勝利號角 + 方波主旋律 + 跳躍低音 + 8-bit 鼓點；旋律不變，音量已平衡）
   */
  private startCelebrationLoop(ctx: AudioContext, dest: AudioNode): () => void {
    const norm = ctx.createGain();
    norm.gain.setValueAtTime(1.32, ctx.currentTime);
    norm.connect(dest);

    const melLp = ctx.createBiquadFilter();
    melLp.type = 'lowpass';
    melLp.frequency.setValueAtTime(3200, ctx.currentTime);
    melLp.connect(norm);

    let stopped = false;
    let timerId: number | null = null;
    let fanfareTimer: number | null = null;

    const noiseBuf = this.createNoiseBuffer(ctx, 0.14);

    const playKick = (at: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(150, at);
      osc.frequency.exponentialRampToValueAtTime(44, at + 0.1);
      g.gain.setValueAtTime(0.32, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.12);
      osc.connect(g);
      g.connect(norm);
      osc.start(at);
      osc.stop(at + 0.13);
    };

    const playSnare = (at: number) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'highpass';
      bp.frequency.setValueAtTime(1200, at);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.09);
      src.connect(bp);
      bp.connect(g);
      g.connect(norm);
      src.start(at);
      src.stop(at + 0.1);
    };

    // 1. 開頭上行的勝利號角
    const fanfareStart = ctx.currentTime + 0.04;
    for (const f of CELEB_FANFARE) {
      const at = fanfareStart + f.offset;
      for (const n of [f.note, f.harmony]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(NOTE_FREQ[n], at);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(0.13, at + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, at + f.dur);
        osc.connect(g);
        g.connect(melLp);
        osc.start(at);
        osc.stop(at + f.dur + 0.03);
      }
    }

    // 2. 號角結束後無縫接 8 小節慶典循環
    let stepIdx = 0;
    const startLoop = () => {
      if (stopped) return;
      let nextStepTime = ctx.currentTime + 0.01;
      const scheduleStep = (step: number, at: number) => {
        const bar = Math.floor(step / 8) % 8;
        const sub = step % 8;

        const mNote = CELEB_MELODY[bar][sub];
        const mFreq = mNote ? NOTE_FREQ[mNote] : NaN;
        if (Number.isFinite(mFreq)) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(mFreq, at);
          g.gain.setValueAtTime(0.0001, at);
          g.gain.linearRampToValueAtTime(0.11, at + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, at + CELEB_STEP_SEC * 0.92);
          osc.connect(g);
          g.connect(melLp);
          osc.start(at);
          osc.stop(at + CELEB_STEP_SEC + 0.02);
        }

        if (sub % 2 === 0) {
          const [root, fifth] = CELEB_BASS_ROOTS[bar];
          const bName = sub % 4 === 0 ? root : fifth;
          const bFreq = NOTE_FREQ[bName];
          if (Number.isFinite(bFreq)) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(bFreq, at);
            g.gain.setValueAtTime(0.24, at);
            g.gain.exponentialRampToValueAtTime(0.001, at + CELEB_STEP_SEC * 1.4);
            osc.connect(g);
            g.connect(norm);
            osc.start(at);
            osc.stop(at + CELEB_STEP_SEC * 1.5);
          }
        }

        if (sub === 0 || sub === 4) playKick(at);
        if (sub === 2 || sub === 6) playSnare(at);
      };

      const pump = () => {
        if (stopped) return;
        const horizon = ctx.currentTime + 0.14;
        while (nextStepTime < horizon) {
          scheduleStep(stepIdx, nextStepTime);
          stepIdx = (stepIdx + 1) % (8 * 8);
          nextStepTime += CELEB_STEP_SEC;
        }
      };

      pump();
      timerId = window.setInterval(pump, 35);
    };

    fanfareTimer = window.setTimeout(startLoop, 1080);

    return () => {
      stopped = true;
      if (fanfareTimer !== null) window.clearTimeout(fanfareTimer);
      if (timerId !== null) window.clearInterval(timerId);
      try {
        melLp.disconnect();
        norm.disconnect();
      } catch {
        // 忽略
      }
    };
  }

  private playTone(
    ctx: AudioContext,
    dest: AudioNode,
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    startTime: number
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);
    }

    gain.gain.setValueAtTime(Math.max(0.0001, volume), startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(dest);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  /**
   * 跺腳低沉的「咚」聲（搭配選單生氣跺腳節拍）
   */
  public playStomp(): void {
    this.unlock();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    this.playTone(ctx, this.sfxBus, 128, 38, 0.16, 'sine', 0.36, now);
    this.playTone(ctx, this.sfxBus, 86, 36, 0.12, 'triangle', 0.22, now);
  }

  /**
   * 臥佛擺爛往下滑的懶洋洋音效
   */
  public playLieSlide(): void {
    this.unlock();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(102, now + 0.65);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.04);
    g.gain.setValueAtTime(0.18, now + 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.75);
  }

  /**
   * 音樂 4（小人追逐彩蛋）：170 BPM 急促緊張的 8-bit 追逐旋律
   */
  private startPanicLoop(ctx: AudioContext, dest: AudioNode): () => void {
    const stepSec = 60 / 170 / 2; // 八分音符 ≈ 0.1765 秒
    const norm = ctx.createGain();
    norm.gain.setValueAtTime(0.95, ctx.currentTime);
    norm.connect(dest);

    const melLp = ctx.createBiquadFilter();
    melLp.type = 'lowpass';
    melLp.frequency.setValueAtTime(3600, ctx.currentTime);
    melLp.connect(norm);

    const noiseBuf = this.createNoiseBuffer(ctx, 0.1);
    const leadPattern = [
      ['A4', 'C5', 'E5', 'D#5', 'E5', 'A5', 'G#5', 'E5'],
      ['F4', 'A4', 'C5', 'B4', 'C5', 'F5', 'E5', 'C5'],
      ['D4', 'F4', 'A4', 'G#4', 'A4', 'D5', 'C5', 'A4'],
      ['E4', 'G#4', 'B4', 'C5', 'B4', 'G#4', 'F4', 'E4'],
    ];
    const bassPattern = [
      ['A2', 'A2', 'E2', 'A2', 'A2', 'A2', 'G#2', 'A2'],
      ['F2', 'F2', 'C2', 'F2', 'F2', 'F2', 'E2', 'F2'],
      ['D2', 'D2', 'A2', 'D2', 'D2', 'D2', 'C2', 'D2'],
      ['E2', 'E2', 'B2', 'E2', 'E2', 'E2', 'F2', 'G#2'],
    ];
    const freqs: Record<string, number> = {
      ...NOTE_FREQ,
      'D#5': 622.25,
      'G#4': 415.3,
      'G#5': 830.61,
      'G#2': 103.83,
    };

    let stopped = false;
    let stepIdx = 0;
    let nextStepTime = ctx.currentTime + 0.015;

    const playKick = (at: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, at);
      osc.frequency.exponentialRampToValueAtTime(42, at + 0.08);
      g.gain.setValueAtTime(0.36, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.095);
      osc.connect(g);
      g.connect(norm);
      osc.start(at);
      osc.stop(at + 0.105);
    };

    const playSnare = (at: number) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2100, at);
      bp.Q.setValueAtTime(1.1, at);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.2, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.065);
      src.connect(bp);
      bp.connect(g);
      g.connect(norm);
      src.start(at);
      src.stop(at + 0.075);
    };

    const playHat = (at: number) => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(5600, at);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.07, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.032);
      src.connect(hp);
      hp.connect(g);
      g.connect(norm);
      src.start(at);
      src.stop(at + 0.04);
    };

    const scheduleStep = (step: number, at: number) => {
      const bar = Math.floor(step / 8) % 4;
      const sub = step % 8;
      const mFreq = freqs[leadPattern[bar][sub]];
      if (Number.isFinite(mFreq)) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(mFreq, at);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.linearRampToValueAtTime(0.15, at + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, at + stepSec * 0.85);
        osc.connect(g);
        g.connect(melLp);
        osc.start(at);
        osc.stop(at + stepSec + 0.01);
      }

      const bFreq = freqs[bassPattern[bar][sub]];
      if (Number.isFinite(bFreq)) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(560, at);
        osc.frequency.setValueAtTime(bFreq, at);
        g.gain.setValueAtTime(0.24, at);
        g.gain.exponentialRampToValueAtTime(0.001, at + stepSec * 0.82);
        osc.connect(lp);
        lp.connect(g);
        g.connect(norm);
        osc.start(at);
        osc.stop(at + stepSec + 0.01);
      }

      if (sub === 0 || sub === 2 || sub === 4 || sub === 6) playKick(at);
      if (sub === 2 || sub === 6) playSnare(at);
      playHat(at);
    };

    const pump = () => {
      if (stopped) return;
      const horizon = ctx.currentTime + 0.12;
      while (nextStepTime < horizon) {
        scheduleStep(stepIdx, nextStepTime);
        stepIdx = (stepIdx + 1) % (4 * 8);
        nextStepTime += stepSec;
      }
    };

    pump();
    const timerId = window.setInterval(pump, 30);

    return () => {
      stopped = true;
      window.clearInterval(timerId);
      try {
        melLp.disconnect();
        norm.disconnect();
      } catch {
        // 忽略
      }
    };
  }

  /**
   * 'stare' 階段：像唱片刮到一樣突然停止音樂，並留下很輕的低頻嗡聲
   */
  public playRecordScratchStop(): void {
    this.unlock();
    this.desiredTrack = null;
    if (this.transitionTimer !== null) {
      window.clearTimeout(this.transitionTimer);
      this.transitionTimer = null;
    }
    if (this.activeTrackStop) {
      this.activeTrackStop();
      this.activeTrackStop = null;
    }
    this.activeTrackGain = null;
    this.currentTrack = null;
    this.stopDrone();

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus || !this.musicBus) return;
    const now = ctx.currentTime;

    if (!this.muted) {
      // 唱片刮停短促滑音 + 細碎噪音
      this.playTone(ctx, this.sfxBus, 780, 68, 0.14, 'sawtooth', 0.24, now);
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(ctx, 0.16);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400, now);
      bp.frequency.exponentialRampToValueAtTime(220, now + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxBus);
      src.start(now);
      src.stop(now + 0.16);
    }

    // 很輕的低頻嗡聲（全場安靜緊張感）
    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.0001, now + 0.08);
    droneGain.gain.linearRampToValueAtTime(0.11, now + 0.45);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(150, now);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(55, now);
    osc2.frequency.setValueAtTime(110.5, now);
    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(droneGain);
    droneGain.connect(this.musicBus);
    osc1.start(now);
    osc2.start(now);

    this.activeDroneStop = () => {
      try {
        osc1.stop();
        osc2.stop();
        osc1.disconnect();
        osc2.disconnect();
        lp.disconnect();
        droneGain.disconnect();
      } catch {
        // 忽略
      }
    };
  }

  /**
   * 'panic' 階段：立即切換至急促緊張的 170 BPM 8-bit 追逐音樂
   */
  public startPanicMusic(): void {
    this.unlock();
    this.stopDrone();
    this.setMusicTrack('panic', true);
  }

  /**
   * 'end' 階段：停止音樂，播放很低沉的長音
   */
  public startEndDrone(): void {
    this.unlock();
    this.desiredTrack = null;
    if (this.transitionTimer !== null) {
      window.clearTimeout(this.transitionTimer);
      this.transitionTimer = null;
    }
    if (this.activeTrackStop) {
      this.activeTrackStop();
      this.activeTrackStop = null;
    }
    this.activeTrackGain = null;
    this.currentTrack = null;
    this.stopDrone();

    const ctx = this.ensureContext();
    if (!ctx || !this.musicBus) return;
    const now = ctx.currentTime;

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.0001, now);
    droneGain.gain.linearRampToValueAtTime(0.28, now + 0.55);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(125, now);

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'sawtooth';
    osc3.type = 'triangle';
    osc1.frequency.setValueAtTime(41.2, now);   // E1
    osc2.frequency.setValueAtTime(55.0, now);   // A1 微不諧和
    osc3.frequency.setValueAtTime(82.4, now);   // E2
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.32, now);
    const g3 = ctx.createGain();
    g3.gain.setValueAtTime(0.18, now);

    osc1.connect(lp);
    osc2.connect(g2);
    g2.connect(lp);
    osc3.connect(g3);
    g3.connect(lp);
    lp.connect(droneGain);
    droneGain.connect(this.musicBus);
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    this.activeDroneStop = () => {
      try {
        osc1.stop();
        osc2.stop();
        osc3.stop();
        osc1.disconnect();
        osc2.disconnect();
        osc3.disconnect();
        g2.disconnect();
        g3.disconnect();
        lp.disconnect();
        droneGain.disconnect();
      } catch {
        // 忽略
      }
    };
  }

  /**
   * 'stare' / 'panic' 被戳到時：短促發抖的「咿！」，音高往上
   */
  public playShiverEek(basePitchHz = 460): void {
    this.unlock();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const dur = 0.18;

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const g = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(basePitchHz * 0.9, now);
    osc.frequency.exponentialRampToValueAtTime(basePitchHz * 1.55, now + dur);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(34, now);
    lfoGain.gain.setValueAtTime(28, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.02);
    lfo.stop(now + dur + 0.02);
  }

  /**
   * 小人被拍扁：濕潤的「啪嘰」（短促低音 + 一小段濾波噪音，約 0.25 秒）
   */
  public playSplat(): void {
    this.unlock();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;

    // 低音悶響
    this.playTone(ctx, this.sfxBus, 185, 48, 0.15, 'sine', 0.34, now);
    this.playTone(ctx, this.sfxBus, 140, 62, 0.09, 'triangle', 0.22, now);

    // 濕潤噴濺噪音（約 0.25 秒）
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.25);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(240, now + 0.23);
    bp.Q.setValueAtTime(1.6, now);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    src.start(now);
    src.stop(now + 0.26);
  }

  /**
   * 'panic' 逃命期間：隨機小人的小聲尖叫（音量要小）
   */
  public playPanicScream(): void {
    this.unlock();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const base = 660 + Math.random() * 340;
    const dur = 0.16 + Math.random() * 0.08;

    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(base * 0.9, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + dur * 0.45);
    osc.frequency.exponentialRampToValueAtTime(base * 0.85, now + dur);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1500, now);
    bp.Q.setValueAtTime(1.5, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.052, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /**
   * 選單下方小人被點到：8-bit「啊！」，約 0.3 秒，音高先往上再往下
   * 六種編號音高各不相同（約 300、360、430、500、590、700 Hz）
   */
  public playMenuShout(index: number): void {
    this.unlock();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const pitches = [300, 360, 430, 500, 590, 700];
    const base = pitches[((index % 6) + 6) % 6];
    const now = ctx.currentTime;
    const dur = 0.3;

    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(base * 0.92, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.32, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + dur);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1350, now);
    bp.Q.setValueAtTime(1.3, now);

    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.17, now + 0.018);
    g.gain.setValueAtTime(0.15, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /**
   * 通關畫面小人 8-bit 說話聲（約 0.5 秒、5～7 個快音節）＋ 輕巧「啵」聲
   */
  public playDancerTalk(basePitchHz: number): void {
    this.unlock();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const out = this.sfxBus;

    // 輕巧「啵」聲（彩帶爆開感）
    this.playTone(ctx, out, 280, 690, 0.075, 'sine', 0.18, now);

    // 5～7 個快速 8-bit 音節，總長約 0.5 秒
    const syllables = 5 + Math.floor(Math.random() * 3);
    const step = 0.48 / syllables;
    for (let i = 0; i < syllables; i++) {
      const at = now + 0.03 + i * step;
      const ratio = 0.9 + Math.random() * 0.28;
      const f = basePitchHz * ratio;
      this.playTone(ctx, out, f, f * (0.94 + Math.random() * 0.16), step * 0.72, 'square', 0.11, at);
    }
  }

  /**
   * 開花動畫期間播放的上行音階
   */
  public playBloomScale(): void {
    this.unlock();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    const notes = [329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(ctx, this.sfxBus!, f, f * 1.01, 0.34, 'triangle', 0.15, now + i * 0.28);
    });
  }

  /**
   * 花開完成、鑰匙出現時的清脆「叮」聲
   */
  public playKeyDing(): void {
    this.unlock();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;
    const now = ctx.currentTime;
    this.playTone(ctx, this.sfxBus, 1320, 1320, 0.65, 'sine', 0.24, now);
    this.playTone(ctx, this.sfxBus, 1980, 1980, 0.56, 'sine', 0.14, now);
    this.playTone(ctx, this.sfxBus, 2640, 2640, 0.42, 'sine', 0.08, now);
  }

  /**
   * 播放接線生 8-bit 電話說話聲（方波 300～450 Hz，依情緒偏移音高）
   */
  public playOperatorVoice(mood: OperatorVoiceMood = 'normal'): void {
    this.unlock();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;

    const now = ctx.currentTime;
    let minF = 330;
    let maxF = 430;
    if (mood === 'worried') {
      minF = 275;
      maxF = 340;
    } else if (mood === 'touched') {
      minF = 405;
      maxF = 495;
    } else if (mood === 'gossip') {
      minF = 360;
      maxF = 455;
    }

    const pitch = minF + Math.random() * (maxF - minF);
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.linearRampToValueAtTime(pitch * (0.96 + Math.random() * 0.1), now + 0.05);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1150, now);
    bp.Q.setValueAtTime(1.8, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  public play(sfx: SoundEffect): void {
    this.unlock();
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return;

    const now = ctx.currentTime;
    const out = this.sfxBus;

    switch (sfx) {
      case 'click': {
        this.playTone(ctx, out, 680, 620, 0.026, 'sine', 0.095, now);
        break;
      }
      case 'key': {
        this.playTone(ctx, out, 780, 740, 0.028, 'sine', 0.09, now);
        break;
      }
      case 'pickup':
      case 'success': {
        this.playTone(ctx, out, 1320, 1320, 0.5, 'sine', 0.18, now);
        this.playTone(ctx, out, 1980, 1980, 0.46, 'sine', 0.11, now);
        break;
      }
      case 'error': {
        this.playTone(ctx, out, 160, 156, 0.13, 'square', 0.14, now);
        this.playTone(ctx, out, 120, 116, 0.13, 'square', 0.14, now + 0.19);
        break;
      }
      case 'popupMystery': {
        const freqs = [293.66, 311.13, 329.63, 349.23, 369.99];
        freqs.forEach((f, i) => {
          const at = now + i * 0.13;
          for (const det of [-6, 6]) {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, at);
            osc.detune.setValueAtTime(det, at);
            g.gain.setValueAtTime(0.0001, at);
            g.gain.linearRampToValueAtTime(0.105, at + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
            osc.connect(g);
            g.connect(out);
            if (this.mysteryDelayInput) {
              g.connect(this.mysteryDelayInput);
            }
            osc.start(at);
            osc.stop(at + 0.3);
          }
        });
        break;
      }
      case 'door': {
        this.playTone(ctx, out, 150, 95, 0.18, 'sawtooth', 0.11, now);
        this.playTone(ctx, out, 115, 70, 0.28, 'triangle', 0.16, now + 0.12);
        this.playTone(ctx, out, 320, 440, 0.09, 'square', 0.08, now + 0.34);
        break;
      }
      case 'jump': {
        this.playTone(ctx, out, 260, 620, 0.13, 'square', 0.09, now);
        break;
      }
      case 'land': {
        this.playTone(ctx, out, 185, 88, 0.09, 'triangle', 0.14, now);
        this.playTone(ctx, out, 120, 68, 0.06, 'square', 0.05, now + 0.02);
        break;
      }
      case 'bounce': {
        this.playTone(ctx, out, 220, 120, 0.11, 'triangle', 0.12, now);
        break;
      }
      case 'laugh': {
        const voices = [
          { start: 0, pitches: [520, 440, 490, 400, 460, 360], type: 'square' as OscillatorType, vol: 0.065 },
          { start: 0.04, pitches: [640, 560, 610, 510, 580, 480], type: 'triangle' as OscillatorType, vol: 0.075 },
          { start: 0.09, pitches: [390, 340, 370, 310, 350, 290], type: 'sawtooth' as OscillatorType, vol: 0.05 },
        ];
        for (const v of voices) {
          v.pitches.forEach((f, i) => {
            const t = now + v.start + i * 0.135;
            this.playTone(ctx, out, f, f * 0.82, 0.1, v.type, v.vol, t);
          });
        }
        break;
      }
      case 'bloom': {
        this.playBloomScale();
        break;
      }
      case 'bloodDrip': {
        const base = 175 + Math.random() * 40;
        this.playTone(ctx, out, base, base * 0.42, 0.11, 'sine', 0.16, now);
        this.playTone(ctx, out, base * 0.65, base * 0.35, 0.07, 'triangle', 0.09, now + 0.05);
        break;
      }
      case 'ring': {
        this.playTone(ctx, out, 880, 880, 0.09, 'square', 0.075, now);
        this.playTone(ctx, out, 1108, 1108, 0.09, 'square', 0.075, now + 0.11);
        this.playTone(ctx, out, 880, 880, 0.09, 'square', 0.075, now + 0.28);
        this.playTone(ctx, out, 1108, 1108, 0.09, 'square', 0.075, now + 0.39);
        break;
      }
      case 'talkSkull': {
        const startF = 152 + Math.random() * 18;
        const osc = ctx.createOscillator();
        const lp = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(startF, now);
        osc.frequency.exponentialRampToValueAtTime(86 + Math.random() * 10, now + 0.09);

        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(360, now);
        lp.Q.setValueAtTime(2.6, now);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.24, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);

        osc.connect(lp);
        lp.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.1);
        break;
      }
      case 'laughSkull': {
        for (let i = 0; i < 5; i++) {
          const at = now + i * 0.08;
          const startF = 178 + (i % 2 === 0 ? 18 : 0);
          const osc = ctx.createOscillator();
          const lp = ctx.createBiquadFilter();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(startF, at);
          osc.frequency.exponentialRampToValueAtTime(92, at + 0.068);
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(380, at);
          lp.Q.setValueAtTime(2.4, at);
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.linearRampToValueAtTime(0.2, at + 0.008);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
          osc.connect(lp);
          lp.connect(gain);
          gain.connect(out);
          osc.start(at);
          osc.stop(at + 0.08);
        }
        break;
      }
      case 'talkOperator': {
        this.playOperatorVoice('normal');
        break;
      }
    }
  }
}

export const retroAudio = new RetroAudioEngine();
