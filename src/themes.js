// Curated low-saturation gentle color palettes (light & dark paired).
// Default palette 'sage' matches :root and html[data-theme="dark"] in styles.css.

export const DEFAULT_PALETTE = 'sage';

export const PALETTES = [
  {
    id: 'sage',
    name: '鼠尾草绿',
    desc: '自然舒缓',
    lightBg: '#F7F5F0',
    darkBg: '#141715',
    lightAccent: '#5F8B76',
    darkAccent: '#7FB098',
  },
  {
    id: 'mist',
    name: '晨雾蓝',
    desc: '清冷克制',
    lightBg: '#F3F5F7',
    darkBg: '#13161A',
    lightAccent: '#6A86A0',
    darkAccent: '#8FAAC4',
  },
  {
    id: 'oat',
    name: '燕麦奶咖',
    desc: '纸感温柔',
    lightBg: '#F6F1EA',
    darkBg: '#171411',
    lightAccent: '#A3836A',
    darkAccent: '#C7A68B',
  },
  {
    id: 'celadon',
    name: '青瓷绿',
    desc: '通透护眼',
    lightBg: '#F1F5F3',
    darkBg: '#121716',
    lightAccent: '#5E9690',
    darkAccent: '#86BDB6',
  },
  {
    id: 'rose',
    name: '莫兰迪粉',
    desc: '柔和克制',
    lightBg: '#F7F2F2',
    darkBg: '#181314',
    lightAccent: '#B07D86',
    darkAccent: '#D3A1A9',
  },
  {
    id: 'lotus',
    name: '藕荷紫',
    desc: '静谧淡雅',
    lightBg: '#F4F2F6',
    darkBg: '#151319',
    lightAccent: '#8C7FA6',
    darkAccent: '#B3A6CE',
  },
  {
    id: 'stone',
    name: '石墨灰',
    desc: '极简中性',
    lightBg: '#F4F4F2',
    darkBg: '#141515',
    lightAccent: '#6F7672',
    darkAccent: '#A3AAA6',
  },
];

export const PALETTE_IDS = PALETTES.map((p) => p.id);

export function getPalette(id) {
  return PALETTES.find((p) => p.id === id) || PALETTES[0];
}
