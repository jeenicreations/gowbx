export interface NavPatternMeta {
  id: number;
  num: string;
  paletteName: string;
  title: string;
  subtitle: string;
  accent: string;
  softBg: string;
  titleColor: string;
  examples: string[];
}

export const WARM_BASE = '#F2EFE9';
export const DEEP_TEAL = '#0B5E63';
export const SIP_GREEN = '#0A331E';
export const SIP_CREAM = '#FEF3D6';

export const NAV_PATTERNS: NavPatternMeta[] = [
  {
    id: 1,
    num: '01',
    paletteName: 'MATCHA',
    title: 'Tab bar.',
    subtitle: 'Your key screens, one tap away.',
    accent: '#4C5806',
    softBg: '#EFEEE9',
    titleColor: '#1A4625',
    examples: ['INSTAGRAM', 'WHATSAPP', 'SWIGGY'],
  },
  {
    id: 2,
    num: '02',
    paletteName: 'CARAMEL',
    title: 'Hamburger menu.',
    subtitle: 'The extras, neatly tucked away.',
    accent: '#C86008',
    softBg: '#FEE8C2',
    titleColor: '#582A14',
    examples: ['GMAIL', 'AMAZON', 'FLIPKART'],
  },
  {
    id: 3,
    num: '03',
    paletteName: 'STRAWBERRY',
    title: 'Top tabs.',
    subtitle: 'Flip views without leaving the page.',
    accent: '#C6130F',
    softBg: '#FEDEE3',
    titleColor: '#AC1538',
    examples: ['PLAY STORE', 'WHATSAPP', 'ZOMATO'],
  },
  {
    id: 4,
    num: '04',
    paletteName: 'DEEP TEAL',
    title: 'Bottom sheet.',
    subtitle: 'Make a pick, keep the map.',
    accent: '#0B5E63',
    softBg: '#E5F1F2',
    titleColor: '#0B5E63',
    examples: ['GOOGLE MAPS', 'UBER', 'RAPIDO'],
  },
  {
    id: 5,
    num: '05',
    paletteName: 'MANGO',
    title: 'Hub & spoke.',
    subtitle: 'One home that leads to every tool.',
    accent: '#E88A0A',
    softBg: '#FEF0A6',
    titleColor: '#B54407',
    examples: ['PHONEPE', 'PAYTM', 'GPAY'],
  },
  {
    id: 6,
    num: '06',
    paletteName: 'BERRY',
    title: 'Gesture nav.',
    subtitle: 'The swipe itself is the button.',
    accent: '#896BB6',
    softBg: '#EBE0FB',
    titleColor: '#463070',
    examples: ['REELS', 'SHORTS', 'TINDER'],
  },
  {
    id: 7,
    num: '07',
    paletteName: 'MOCHA',
    title: 'Stack nav.',
    subtitle: 'Go a level deeper, then step back.',
    accent: '#956647',
    softBg: '#F7E9E1',
    titleColor: '#3B2019',
    examples: ['SETTINGS', 'MAIL', 'NOTES'],
  },
];
