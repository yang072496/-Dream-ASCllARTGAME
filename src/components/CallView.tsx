import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AsciiScene, THEMES, type Ctx } from '../game/asciiEngine';
import { drawOperator, type OperatorMood } from '../game/asciiScenes';
import { OperatorVoiceMood, retroAudio } from '../game/audio';
import {
  CALL_OPERATOR_LINES,
  CALL_QUESTIONS,
  CallQuestion,
} from '../game/callQuestions';
import { RECTS } from '../game/config';
import { hexToRgba } from '../game/themes';

interface CallViewProps {
  mode: 'trivia' | 'gossip';
  gossipText?: string;
  onWinCall: () => void;
  onHangUp: () => void;
  onSpeakingChange?: (speaking: boolean) => void;
  showScene?: boolean;
  interactive?: boolean;
  paused?: boolean;
  dimmed?: boolean;
}

interface DrawnRound {
  question: CallQuestion;
  optionA: { text: string; isCorrect: boolean };
  optionB: { text: string; isCorrect: boolean };
}

type CallPhase = 'asking' | 'speechless' | 'thanks' | 'gossip';

function shuffleIndices(count: number): number[] {
  const arr = Array.from({ length: count }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Room 4 通話畫面：使用共用 AsciiScene (960×608, 12 fps) + drawOperator。
 * 問問題 worry、選對 happy、選錯 speechless 停 3.5 秒後掛斷回按鍵畫面、打錯電話 gossip。
 */
export const CallView: React.FC<CallViewProps> = ({
  mode,
  gossipText = '',
  onWinCall,
  onHangUp,
  onSpeakingChange,
  showScene = true,
  interactive = true,
  paused = false,
  dimmed = false,
}) => {
  const deckRef = useRef<number[]>([]);
  const timerRef = useRef<number | null>(null);
  const typeTimerRef = useRef<number | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const drawNextRound = useCallback((): DrawnRound => {
    if (deckRef.current.length === 0) {
      deckRef.current = shuffleIndices(CALL_QUESTIONS.length);
    }
    const nextIndex = deckRef.current.pop()!;
    const question = CALL_QUESTIONS[nextIndex];
    const correctOnA = Math.random() < 0.5;
    return {
      question,
      optionA: correctOnA
        ? { text: question.correct, isCorrect: true }
        : { text: question.wrong, isCorrect: false },
      optionB: correctOnA
        ? { text: question.wrong, isCorrect: false }
        : { text: question.correct, isCorrect: true },
    };
  }, []);

  const [round, setRound] = useState<DrawnRound>(() => drawNextRound());
  const [phase, setPhase] = useState<CallPhase>(
    mode === 'gossip' ? 'gossip' : 'asking'
  );
  const [fullText, setFullText] = useState<string>(
    mode === 'gossip' ? gossipText : round.question.question
  );
  const [displayedText, setDisplayedText] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(true);
  const [lineToken, setLineToken] = useState<number>(0);

  const moodRef = useRef<OperatorMood>('worry');
  const speakingRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (typeTimerRef.current !== null) {
      window.clearTimeout(typeTimerRef.current);
      typeTimerRef.current = null;
    }
  }, []);

  const speakLine = useCallback((text: string) => {
    setFullText(text);
    setDisplayedText('');
    setIsTyping(true);
    setLineToken((n) => n + 1);
  }, []);

  useEffect(() => {
    retroAudio.play('ring');
    return () => clearTimers();
  }, [clearTimers]);

  useEffect(() => {
    onSpeakingChange?.(isTyping && phase !== 'speechless');
    return () => {
      onSpeakingChange?.(false);
    };
  }, [isTyping, phase, onSpeakingChange]);

  // 逐字打字效果（暫停時不推進）
  useEffect(() => {
    if (typeTimerRef.current !== null) {
      window.clearTimeout(typeTimerRef.current);
      typeTimerRef.current = null;
    }

    if (phase === 'speechless') {
      setIsTyping(false);
      return;
    }

    const chars = Array.from(fullText);
    if (chars.length === 0) {
      setDisplayedText('');
      setIsTyping(false);
      return;
    }

    const voiceMood: OperatorVoiceMood =
      phase === 'asking'
        ? 'worried'
        : phase === 'thanks'
          ? 'touched'
          : phase === 'gossip'
            ? 'gossip'
            : 'normal';

    const baseDelay =
      voiceMood === 'gossip' ? 34 : voiceMood === 'worried' ? 60 : voiceMood === 'touched' ? 48 : 52;
    const punctRegex = /[，。！？、…～：；·「」『』（）(),.!?\s—\-]/;

    let idx = 0;
    let nonPunctCount = 0;
    let nextVoiceAt = 2;
    setDisplayedText('');
    setIsTyping(true);

    const step = () => {
      if (pausedRef.current) {
        typeTimerRef.current = window.setTimeout(step, 120);
        return;
      }
      idx += 1;
      setDisplayedText(chars.slice(0, idx).join(''));
      const ch = chars[idx - 1];
      const isPunct = !ch || punctRegex.test(ch);

      if (!isPunct) {
        nonPunctCount += 1;
        if (nonPunctCount >= nextVoiceAt) {
          retroAudio.playOperatorVoice(voiceMood);
          nextVoiceAt = nonPunctCount + (Math.random() < 0.5 ? 2 : 3);
        }
      }

      if (idx < chars.length) {
        const delay = isPunct ? (voiceMood === 'gossip' ? 140 : 230) : baseDelay;
        typeTimerRef.current = window.setTimeout(step, delay);
      } else {
        typeTimerRef.current = null;
        setIsTyping(false);
      }
    };

    typeTimerRef.current = window.setTimeout(step, baseDelay);
    return () => {
      if (typeTimerRef.current !== null) {
        window.clearTimeout(typeTimerRef.current);
        typeTimerRef.current = null;
      }
    };
  }, [fullText, lineToken, phase]);

  // 回答完或打完字後的下一步時序
  useEffect(() => {
    if (isTyping || paused) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (phase === 'thanks') {
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        onWinCall();
      }, 1500);
    } else if (phase === 'speechless') {
      // 選錯：停 3.5 秒後掛斷回按鍵畫面
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        onHangUp();
      }, 3500);
    } else if (phase === 'gossip') {
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        onHangUp();
      }, 1100);
    }
  }, [isTyping, paused, phase, onWinCall, onHangUp]);

  const handleDialogueClick = () => {
    if (!interactive || phase === 'speechless' || !isTyping) return;
    if (typeTimerRef.current !== null) {
      window.clearTimeout(typeTimerRef.current);
      typeTimerRef.current = null;
    }
    setDisplayedText(fullText);
    setIsTyping(false);
  };

  const handleChoose = (option: { text: string; isCorrect: boolean }) => {
    if (!interactive || phase !== 'asking' || isTyping) return;

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (option.isCorrect) {
      retroAudio.play('success');
      setPhase('thanks');
      speakLine(CALL_OPERATOR_LINES.correctThanks);
    } else {
      retroAudio.play('error');
      setPhase('speechless');
      setDisplayedText('');
      setIsTyping(false);
    }
  };

  const operatorMood: OperatorMood =
    phase === 'gossip'
      ? 'gossip'
      : phase === 'thanks'
        ? 'happy'
        : phase === 'speechless'
          ? 'speechless'
          : 'worry';

  moodRef.current = operatorMood;
  speakingRef.current = isTyping && phase !== 'speechless';

  const draw = useCallback((c: Ctx, t: number) => {
    drawOperator(c, t, moodRef.current, speakingRef.current);
  }, []);

  const showOptions = mode === 'trivia' && phase === 'asking' && !isTyping;
  const theme = THEMES.call;

  return (
    <div
      className="relative w-full h-full overflow-hidden"
      style={{ backgroundColor: theme.bg }}
    >
      {showScene && (
        <AsciiScene key="r4_call" draw={draw} theme={theme} height={608} fps={12} />
      )}

      {/* 台詞框：420, 60, 500, 200（點一下可直接顯示整句） */}
      <button
        type="button"
        onClick={handleDialogueClick}
        disabled={!interactive}
        className={`absolute flex flex-col justify-center text-left border-2 px-7 py-5 focus:outline-none focus-visible:ring-2 ${
          isTyping ? 'cursor-pointer' : 'cursor-default'
        } ${dimmed ? 'opacity-40' : ''}`}
        style={{
          left: RECTS.r4CallDialogue.x,
          top: RECTS.r4CallDialogue.y,
          width: RECTS.r4CallDialogue.w,
          height: RECTS.r4CallDialogue.h,
          backgroundColor: hexToRgba(theme.bg, 0.94),
          borderColor: theme.main,
        }}
      >
        {phase === 'asking' && (
          <p
            className="font-ui text-[13px] tracking-[0.18em] mb-2"
            style={{ color: theme.dim }}
          >
            接線生 · {round.question.category}
          </p>
        )}
        {phase === 'gossip' && (
          <p
            className="font-ui text-[13px] tracking-[0.18em] mb-2"
            style={{ color: theme.dim }}
          >
            接線生
          </p>
        )}
        <p
          className="font-ui text-[24px] leading-[1.48] font-medium min-h-[1.5em]"
          style={{ color: theme.bright }}
        >
          {phase === 'speechless' ? '……' : displayedText}
        </p>
        {phase === 'speechless' && (
          <p
            className="font-ui text-[17px] leading-[1.45] mt-2"
            style={{ color: theme.main }}
          >
            {round.question.quip}
          </p>
        )}
      </button>

      {/* 選項 A、B */}
      {showOptions && (
        <>
          <button
            type="button"
            disabled={!interactive}
            onClick={() => handleChoose(round.optionA)}
            className={`font-ui absolute flex items-center text-left px-7 border-2 hover:brightness-125 transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 ${
              dimmed ? 'opacity-40' : ''
            }`}
            style={{
              left: RECTS.r4CallOptionA.x,
              top: RECTS.r4CallOptionA.y,
              width: RECTS.r4CallOptionA.w,
              height: RECTS.r4CallOptionA.h,
              backgroundColor: hexToRgba(theme.bg, 0.94),
              borderColor: theme.main,
              color: theme.bright,
            }}
          >
            <span className="font-ascii text-[22px] font-bold mr-5 shrink-0">A</span>
            <span className="text-[20px] leading-snug">{round.optionA.text}</span>
          </button>

          <button
            type="button"
            disabled={!interactive}
            onClick={() => handleChoose(round.optionB)}
            className={`font-ui absolute flex items-center text-left px-7 border-2 hover:brightness-125 transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 ${
              dimmed ? 'opacity-40' : ''
            }`}
            style={{
              left: RECTS.r4CallOptionB.x,
              top: RECTS.r4CallOptionB.y,
              width: RECTS.r4CallOptionB.w,
              height: RECTS.r4CallOptionB.h,
              backgroundColor: hexToRgba(theme.bg, 0.94),
              borderColor: theme.main,
              color: theme.bright,
            }}
          >
            <span className="font-ascii text-[22px] font-bold mr-5 shrink-0">B</span>
            <span className="text-[20px] leading-snug">{round.optionB.text}</span>
          </button>
        </>
      )}

      {/* 極淡靜態水平掃描線（不透明度 <= 6%，不閃爍） */}
      <div className="call-scanlines pointer-events-none absolute inset-0" />
    </div>
  );
};
