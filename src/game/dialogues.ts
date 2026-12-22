/**
 * 所有遊戲台詞集中於此檔案，方便日後直接修改。
 * 注意：
 * - 骷髏提示只能暗示「什麼和什麼有關」，不要直接說出答案。
 * - 錯誤視窗通用訊息不可以說出缺什麼道具。
 * - key_fake 在任何台詞與介面中都只能叫「鑰匙」，不可以透露真偽。
 */

export const SKELETON_HINTS = {
  /** 保險箱尚未解開時的提示 */
  beforeSafeSolved: [
    '嘎……右邊那個鐵箱子脾氣很硬，跟架子上的擺設有點緣分。',
    '別光盯著我，架子上排排站的東西好像藏著某種規律。',
    '上面那些骨頭、圈圈跟樹，下面那些格子……都在瞪著保險箱喔。',
    '四個數字而已，房間裡的擺設跟那個小鍵盤應該聊得來。',
  ],
  /** 密碼輸入正確，但還沒轉開轉盤 */
  safeCodeSolvedNotOpened: [
    '剛才好像聽到咔噠一聲……左邊那個大轉盤看起來想被轉一下。',
    '鎖好像鬆了，轉盤那邊可以試試看喔。',
  ],
  /** 保險箱打開，但裡面還有東西沒拿 */
  safeOpenedWithItemsLeft: [
    '鐵箱子打開啦？別急著走，裡面好像還躺著什麼東西。',
    '眼神放亮一點，空的才算真正搜刮完畢嘛。',
    '架子跟箱子都不會自己把東西塞進你口袋喔。',
  ],
  /** 保險箱三樣東西都拿完後 */
  afterSafeCleared: [
    '你拿到的那幾樣東西……感覺跟別的房間比較合拍。',
    '那張紙上的顏色跟圓圈，說不定跟你的種子有點關係。',
    '這把鑰匙跟那張紙，換個房間晃晃也許派得上用場。',
  ],
};

/** 玩家在 Room 1 閒置 5～8 秒時，骷髏自動講的冷笑話／諧音梗 */
export const SKELETON_IDLE_JOKES: string[] = [
  '你知道骷髏為什麼不吵架嗎？因為我們沒有膽量。',
  '我想去買件衣服，可是老闆說我沒有「肉」感。',
  '為什麼骨架特別容易冷？因為總是「骨」瘦如柴啊。',
  '剛才有人問我住幾樓，我說我住「骨」灰……沒事，冷到了吧。',
  '我最喜歡的樂器是排「骨」笛，聽起來很有韻味。',
  '這房間安靜到我都快「脫臼」啦。',
  '其實我超愛笑的，只是每次都笑到下巴快掉下來。',
  '你一直在發呆，是在幫我做「鈣」質補充嗎？',
  '不要覺得我可怕，我只是比較「骨骼清奇」。',
  '如果這裡有冷氣，那肯定是我講笑話吹出來的。',
];

/** 3 秒內被連點 4 次以上時，骷髏無言的吐槽 */
export const SKELETON_SPEECHLESS_LINES: string[] = [
  '……你點夠了沒？',
  '喂，我只剩骨頭了，輕一點啦。',
  '再點下去我頭都要歪掉了……',
];

/** 保險箱第一次打開後回到 Room 1 主畫面時，骷髏驚訝的台詞 */
export const SKELETON_SURPRISED_LINE = '咦！？你竟然真的把那鐵箱子打開了！';

/** 統一錯誤視窗的通用訊息（不可以透露缺什麼） */
export const GENERIC_ERROR_MESSAGES: string[] = [
  '好像少了什麼……',
  '似乎還差了一點什麼……',
  '這樣好像不太行……',
];

/** 保險箱密碼錯誤訊息 */
export const SAFE_ERROR_MESSAGES = {
  wrongCode: '密碼好像不太對……再想想看吧。',
  lockedDial: '好像少了什麼……',
  /** 輸入 PHONE_CORRECT (9527) 時的吐槽 */
  phoneCorrectQuip: '這是電話，不是密碼啦！',
  /** 輸入 PHONE_WRONG (9487, 7749) 時的吐槽 */
  phoneWrongQuips: {
    '9487': '這是電話，不是密碼啦……而且這支感覺會打不通。',
    '7749': '這是電話，不是密碼啦，別隨便亂撥喔。',
  } as Record<string, string>,
  phoneFallbackQuip: '這是電話，不是密碼啦。',
};

/** 互動字幕 */
export const SUBTITLES = {
  safeEntered: '一個沉重的保險箱。密碼似乎有四位數。',
  safeUnlocked: '咔噠一聲，鎖好像解開了。試著轉動左邊的轉盤吧。',
  safeOpened: '保險箱打開了！',
  safeAlreadyCleared: '保險箱裡已經空空如也。',
  pickupSeed: '獲得「花的種子」。',
  pickupRecipe: '獲得「配方」。點一下道具欄的「配方」可以放大查看。',
  pickupKey: '獲得「鑰匙」。',
  recipeViewed: '一張畫著奇怪顏色的配方，有些地方好像留白了……',
  roomNotOpen: '尚未開放',
  r2PhoneRead: (num: string) => `${num}`,
  r2CoinInserted: '投入了遊戲幣，彈珠台啟動了！',
  r2MarbleGoal: '抵達終點！獲得「彈珠」。',
  r2MarbleAlreadyTaken: '抵達終點！',
  r2SlotInserted: '彈珠順著軌道滾了下去……箱門打開了！',
  r2BoxNote: '箱子裡的紙條寫著一組數字。',
  // Room 3
  r3BottlesTaken: '獲得「空瓶」×3。',
  r3EyeTakenBlue: '獲得「藍色顏料」。',
  r3EyeTakenRed: '獲得「紅色顏料」。',
  r3EyeTakenYellow: '獲得「黃色顏料」。',
  r3EyeClosed: '這隻眼睛已經閉上了。',
  r3Poured: '把顏料倒進了調色桶。',
  r3MixedObtained: '獲得「混好的顏料」。',
  r3MixReset: '顏料已全部退回。',
  r3SeedPlanted: '把種子種進盆栽裡了。',
  r3WrongPaintError: '好像不太對……',
  r3Blooming: '花開始綻放了……',
  r3BloomKeyTaken: '獲得「鑰匙」。',
  // Room 4
  r4FakeKeyLaugh: '打不開……奇怪，哪裡傳來一陣笑聲。',
  r4CoinTaken: '獲得「遊戲幣」。',
  r4CoinDispensed: '叮噹一聲，退幣口掉出一枚東西！',
};

/** 初始選單四個「點我」的假按鈕訊息（錯誤訊息或冷笑話，不會開始遊戲） */
export const MENU_BAIT_MESSAGES: string[] = [
  '好像少了什麼……',
  '點錯地方啦，這裡只是裝飾而已。',
  '你知道為什麼方塊不會說謊嗎？因為它很有「角」度。',
  '不要亂點「點我」嘛，我也很困擾。',
  '再點一次也不會開始喔，真的。',
  '這顆按鈕的薪水只有零元，它不想上班。',
];

/** 選單「點我」超過隨機上限時的生氣台詞（跺腳） */
export const ERROR_STOMP_LINES: string[] = [
  '不要再點了！！',
  '你手很閒是不是！',
  '我都說了不是這個！！',
  '中間那個方塊才是啦！氣死我了！',
];

/** 選單「點我」超過隨機上限時的擺爛台詞（臥佛） */
export const ERROR_LIE_LINES: string[] = [
  '隨便你啦……',
  '我躺平了，你慢慢點。',
  '累了，毀滅吧，你自己找方塊。',
  '嗯……你高興就好……',
];

/** 通關畫面點擊跳舞小人時，小人頭上顯示的短台詞 */
export const WIN_DANCER_LINES: string[] = [
  '耶！',
  '你醒了！',
  '恭喜～',
  '再玩一次嘛',
  '跳起來！',
  '太棒啦！',
];
