import { ItemId } from './config';

/**
 * 供 React 渲染的彩色 ASCII 字元陣列（每個字元可帶獨立顏色）
 */
export interface ColoredAsciiChar {
  ch: string;
  color: string;
}

export const ITEM_ASCII_ROWS: Record<ItemId, ColoredAsciiChar[][]> = {
  seed: [
    ' .===. '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' |###| '.split('').map((ch) => ({ ch, color: '#CFCFCF' })),
    ' |@o@| '.split('').map((ch) => ({
      ch,
      color: ch === '@' ? '#E3E3E3' : ch === 'o' ? '#F5D05B' : '#CFCFCF',
    })),
    ' |\\|/| '.split('').map((ch) => ({
      ch,
      color: ch === ' ' ? '#CFCFCF' : '#B5B5B5',
    })),
    ' `---` '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
  ],
  recipe: [
    '+-----+'.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    '|o o o|'.split('').map((ch, i) => ({
      ch,
      color: i === 1 ? '#6B9EFF' : i === 3 ? '#F26666' : i === 5 ? '#B884FF' : '#E3E3E3',
    })),
    '|o o O|'.split('').map((ch, i) => ({
      ch,
      color: i === 1 ? '#B884FF' : i === 3 ? '#F5D05B' : i === 5 ? '#888888' : '#E3E3E3',
    })),
    '| === |'.split('').map((ch) => ({
      ch,
      color: ch === '=' ? '#888888' : '#E3E3E3',
    })),
    '+-----+'.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
  ],
  key_fake: [
    ' .---. '.split('').map((ch) => ({ ch, color: '#F5D05B' })),
    '(  O  )'.split('').map((ch) => ({ ch, color: '#F5D05B' })),
    ' `---+-'.split('').map((ch) => ({ ch, color: '#F5D05B' })),
    '    =| '.split('').map((ch) => ({ ch, color: '#F5D05B' })),
    '    `  '.split('').map((ch) => ({ ch, color: '#F5D05B' })),
  ],
  coin: [
    ' .---. '.split('').map((ch) => ({ ch, color: '#F5D05B' })),
    '/  $  \\'.split('').map((ch) => ({
      ch,
      color: ch === '$' ? '#FFF3B0' : '#F5D05B',
    })),
    '| ($) |'.split('').map((ch) => ({
      ch,
      color: ch === '$' ? '#FFF3B0' : '#E5B83E',
    })),
    '\\     /'.split('').map((ch) => ({ ch, color: '#E5B83E' })),
    ' `---` '.split('').map((ch) => ({ ch, color: '#C99B26' })),
  ],
  marble: [
    '  .-.  '.split('').map((ch) => ({ ch, color: '#FFFFFF' })),
    ' /@* \\ '.split('').map((ch) => ({
      ch,
      color: ch === '@' ? '#FFFFFF' : ch === '*' ? '#A5D8FF' : '#E3E3E3',
    })),
    '|#++o |'.split('').map((ch) => ({
      ch,
      color: ch === 'o' ? '#74C0FC' : '#CFCFCF',
    })),
    ' \\ : / '.split('').map((ch) => ({ ch, color: '#A5A5A5' })),
    '  `-`  '.split('').map((ch) => ({ ch, color: '#888888' })),
  ],
  key_real: [
    ' .---. '.split('').map((ch) => ({ ch, color: '#F5D05B' })),
    '(  O  )'.split('').map((ch) => ({ ch, color: '#F5D05B' })),
    ' `---+-'.split('').map((ch) => ({ ch, color: '#F5D05B' })),
    '    =| '.split('').map((ch) => ({ ch, color: '#F5D05B' })),
    '    `  '.split('').map((ch) => ({ ch, color: '#F5D05B' })),
  ],
  empty_bottle: [
    '  [=]  '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' .| |. '.split('').map((ch) => ({ ch, color: '#CFCFCF' })),
    ' |   | '.split('').map((ch) => ({ ch, color: '#B5B5B5' })),
    ' |   | '.split('').map((ch) => ({ ch, color: '#B5B5B5' })),
    ' `---` '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
  ],
  paint_blue: [
    '  [=]  '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' .| |. '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' |###| '.split('').map((ch) => ({
      ch,
      color: ch === '#' ? '#60A5FA' : '#E3E3E3',
    })),
    ' |@@@| '.split('').map((ch) => ({
      ch,
      color: ch === '@' ? '#3B82F6' : '#E3E3E3',
    })),
    ' `---` '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
  ],
  paint_red: [
    '  [=]  '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' .| |. '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' |###| '.split('').map((ch) => ({
      ch,
      color: ch === '#' ? '#F87171' : '#E3E3E3',
    })),
    ' |@@@| '.split('').map((ch) => ({
      ch,
      color: ch === '@' ? '#EF4444' : '#E3E3E3',
    })),
    ' `---` '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
  ],
  paint_yellow: [
    '  [=]  '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' .| |. '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' |###| '.split('').map((ch) => ({
      ch,
      color: ch === '#' ? '#FDE047' : '#E3E3E3',
    })),
    ' |@@@| '.split('').map((ch) => ({
      ch,
      color: ch === '@' ? '#FACC15' : '#E3E3E3',
    })),
    ' `---` '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
  ],
  paint_mixed: [
    '  [=]  '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' .| |. '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' |###| '.split('').map((ch) => ({
      ch,
      color: ch === '#' ? '#A5A5A5' : '#E3E3E3',
    })),
    ' |@@@| '.split('').map((ch) => ({
      ch,
      color: ch === '@' ? '#A5A5A5' : '#E3E3E3',
    })),
    ' `---` '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
  ],
};

export function getPaintMixedIconRows(fillColor: string): ColoredAsciiChar[][] {
  return [
    '  [=]  '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' .| |. '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
    ' |###| '.split('').map((ch) => ({
      ch,
      color: ch === '#' ? fillColor : '#E3E3E3',
    })),
    ' |@@@| '.split('').map((ch) => ({
      ch,
      color: ch === '@' ? fillColor : '#E3E3E3',
    })),
    ' `---` '.split('').map((ch) => ({ ch, color: '#E3E3E3' })),
  ];
}
