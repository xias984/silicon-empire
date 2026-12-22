import { compose, Grid, layer } from './palette';

// ---------- shared portrait layers (16x16) ----------
const BODY: Grid = layer({
  3: '.....ffffff.....',
  4: '....ffffffff....',
  5: '....ffffffff....',
  6: '....ffffffff....',
  7: '....ffffffff....',
  8: '....fFffffFf....',
  9: '.....ffffff.....',
  10: '......FffF......',
  11: '...QQQQffQQQQ...',
  12: '..QQQQQQQQQQQQ..',
  13: '.QQQQQQQQQQQQQQ.',
  14: '.QQQQQQQQQQQQQQ.',
  15: '.QQQQQQQQQQQQQQ.',
});

const EYES: Grid = layer({ 6: '.....EE..EE.....' });
const MOUTH_SMILE: Grid = layer({ 8: '......k..k......', 9: '.......kk.......' });
const MOUTH_GRIN: Grid = layer({ 8: '......kwwk......' });
const MOUTH_FLAT: Grid = layer({ 8: '......kkkk......' });
const MOUTH_SMIRK: Grid = layer({ 8: '........kk......', 9: '.......k........' });

const HAIR_SHORT: Grid = layer({
  2: '.....HHHHHH.....',
  3: '....HHHHHHHH....',
  4: '....HH....HH....',
  5: '....H......H....',
});
const HAIR_SPIKY: Grid = layer({
  1: '....H.H.H.H.....',
  2: '....HHHHHHHH....',
  3: '....HHHHHHHH....',
  4: '....HHH..HHH....',
});
const HAIR_MESSY: Grid = layer({
  1: '.....H..H.H.....',
  2: '....HHHHHHHH....',
  3: '...HHHHHHHHHH...',
  4: '...HHH.HH.HHH...',
  5: '...H........H...',
});
const HAIR_LONG: Grid = layer({
  2: '.....HHHHHH.....',
  3: '....HHHHHHHH....',
  4: '...HHH....HHH...',
  5: '...H........H...',
  6: '...H........H...',
  7: '...H........H...',
  8: '...H........H...',
  9: '...HH......HH...',
  10: '....H......H....',
});
const HAIR_BUN: Grid = layer({
  0: '.......HH.......',
  1: '......HHHH......',
  2: '.....HHHHHH.....',
  3: '....HHHHHHHH....',
  4: '....H......H....',
});
const HAIR_MOHAWK: Grid = layer({
  0: '.......HH.......',
  1: '.......HH.......',
  2: '......HHHH......',
  3: '......HHHH......',
});
const HAIR_AFRO: Grid = layer({
  0: '....HHHHHHHH....',
  1: '...HHHHHHHHHH...',
  2: '..HHHHHHHHHHHH..',
  3: '..HHH......HHH..',
  4: '..HH........HH..',
  5: '..HH........HH..',
  6: '..HH........HH..',
  7: '...H........H...',
});

const GLASSES: Grid = layer({ 6: '....kXXkkXXk....' });
const SUNGLASSES: Grid = layer({ 6: '....kkkkkkkk....', 7: '.....kk..kk.....' });
const VISOR: Grid = layer({ 5: '...kkkkkkkkkk...', 6: '...kXXXXXXXXk...', 7: '...kkkkkkkkkk...' });
const HEADSET: Grid = layer({
  2: '....kkkkkkkk....',
  3: '...k........k...',
  4: '...k........k...',
  5: '..kk........kk..',
  6: '..kk........kk..',
  7: '..kk........kk..',
  8: '...k...kk.......',
  9: '...kkkk.........',
});
const BEARD: Grid = layer({ 8: '....HHffffHH....', 9: '.....HHHHHH.....', 10: '......HHHH......' });
const TIE: Grid = layer({ 11: '......wXXw......', 12: '.......XX.......', 13: '.......XX.......', 14: '......XXXX......', 15: '.......XX.......' });
const HOODIE: Grid = layer({ 10: '...QQ......QQ...', 12: '......w..w......', 13: '......w..w......' });
const ANTENNA: Grid = layer({ 0: '........r.......', 1: '........k.......', 2: '........k.......' });
const CHEST_LOGO: Grid = layer({ 13: '......XXXX......', 14: '.......XX.......' });
const BADGE: Grid = layer({ 12: '..........aa....', 13: '..........aa....' });
const COLLAR: Grid = layer({ 11: '......w..w......', 12: '......ww.ww.....', 13: '.......w.w......' });
const HEADPHONES: Grid = layer({
  1: '....kkkkkkkk....',
  2: '...k........k...',
  3: '...k........k...',
  4: '..XX........XX..',
  5: '..XX........XX..',
  6: '..XX........XX..',
});
const COFFEE: Grid = layer({ 11: '............ww..', 12: '...........kwwkk', 13: '...........knnk.', 14: '...........knnk.', 15: '............kk..' });
const CRT: Grid = layer({ 11: 'kkkkk...........', 12: 'kgGgk...........', 13: 'kGgGk...........', 14: 'kkkkk...........', 15: '.kkk............' });
const HELMET: Grid = layer({
  0: '....ssssssss....',
  1: '...s........s...',
  2: '..s..........s..',
  3: '..s..........s..',
  4: '.s............s.',
  5: '.s............s.',
  6: '.s............s.',
  7: '.s............s.',
  8: '.s............s.',
  9: '..s..........s..',
  10: '..ssssssssssss..',
});
const SUIT_STRIPES: Grid = layer({ 12: '..XQQQQQQQQQQX..', 13: '.QXQQQQQQQQQQXQ.', 14: '.QQXQQQQQQQQXQQ.' });
const CROWN: Grid = layer({ 0: '...y..y..y..y...', 1: '...yy.yyyy.yy...', 2: '...yyyyyyyyyy...', 3: '...ayaayyaaya...' });
const SCARF: Grid = layer({
  1: '.....XXXXXX.....',
  2: '....XXXXXXXX....',
  3: '...XXXHHHHXXX...',
  4: '...XXH....HXX...',
  5: '...XX......XX...',
  6: '...XX......XX...',
  7: '...XX......XX...',
  8: '...XX......XX...',
  9: '....XXFffFXX....',
  10: '.....XXXXXX.....',
  11: '......XyyX......',
});
/** Golden quantum relays orbiting the head. */
const RELAYS: Grid = layer({
  0: '.y............y.',
  1: 'ycy..........ycy',
  2: '.y............y.',
  6: '.c............c.',
  8: 'c..............c',
  9: '.y............y.',
});
/** Concentric arcs of light above the head. */
const MIND_RINGS: Grid = layer({
  0: '...pppppppppp...',
  1: '..p..cccccc..p..',
  2: '.p..c......c..p.',
  3: '.p.c........c.p.',
  4: '.p.c........c.p.',
  5: '..p..........p..',
});
/** Falling code on both sides of the portrait. */
const CODE_RAIN: Grid = layer({
  1: 'g..............g',
  3: 'gg............g.',
  4: '.g............gg',
  6: 'g.g..........g.g',
  7: 'g..............g',
  9: '.gg..........gg.',
  10: 'g..............g',
});

// ---------- managers ----------
export interface PortraitDef {
  grid: Grid;
  palette: Record<string, string>;
  bg: string;
}

export const MANAGER_PORTRAITS: PortraitDef[] = [
  { grid: compose(BODY, HAIR_SPIKY, EYES, GLASSES, MOUTH_GRIN, HOODIE), palette: { H: '#6b3e1e', Q: '#1f8a0b', X: '#00f0ff' }, bg: '#123018' },
  { grid: compose(BODY, HAIR_LONG, EYES, GLASSES, MOUTH_SMIRK), palette: { H: '#ff2a85', Q: '#5a2a9a', X: '#fff35c', f: '#ffd7b5' }, bg: '#2b1236' },
  { grid: compose(BODY, EYES, BEARD, MOUTH_FLAT, TIE), palette: { H: '#8b95b0', Q: '#1c3a8a', X: '#ff4d4d', f: '#e9b48a' }, bg: '#121c3a' },
  { grid: compose(BODY, HAIR_SHORT, EYES, MOUTH_SMILE, HEADSET), palette: { H: '#ff8a3d', Q: '#3d7bff' }, bg: '#0f2340' },
  { grid: compose(BODY, HAIR_BUN, EYES, GLASSES, MOUTH_SMILE, CHEST_LOGO), palette: { H: '#2b1d14', Q: '#0a7f8a', X: '#b06bff', f: '#c98e66', F: '#9a6a48' }, bg: '#0d2a2e' },
  { grid: compose(BODY, HAIR_SHORT, EYES, VISOR, MOUTH_GRIN), palette: { H: '#0a0d16', Q: '#ff8a3d', X: '#ffb000' }, bg: '#3a2410' },
  { grid: compose(BODY, HAIR_MOHAWK, EYES, SUNGLASSES, MOUTH_SMIRK, TIE), palette: { H: '#ff4d4d', Q: '#4a5470', X: '#ffb000', f: '#e9b48a' }, bg: '#22262f' },
  { grid: compose(BODY, HAIR_AFRO, EYES, VISOR, MOUTH_SMILE), palette: { H: '#2b1d14', Q: '#e8e8f0', X: '#00f0ff', f: '#8a5a3a', F: '#5a3a22' }, bg: '#2e0f22' },
  { grid: compose(BODY, HAIR_SHORT, EYES, SUNGLASSES, MOUTH_FLAT, TIE), palette: { H: '#e8e8f0', Q: '#1c3a8a', X: '#ffb000' }, bg: '#0a1530' },
  { grid: compose(BODY, ANTENNA, EYES, MOUTH_GRIN, CHEST_LOGO), palette: { f: '#8b95b0', F: '#4a5470', E: '#ff4d4d', Q: '#2a3352', X: '#39ff14' }, bg: '#1a1a2e' },
  { grid: compose(BODY, HAIR_LONG, EYES, VISOR, MOUTH_SMILE, SUIT_STRIPES, BADGE), palette: { H: '#7da2ff', Q: '#16296b', X: '#ffd24a', f: '#e9b48a' }, bg: '#050d2a' },
  { grid: compose(BODY, SCARF, EYES, MOUTH_SMILE, CHEST_LOGO), palette: { H: '#e8e8f0', Q: '#6a2fc0', X: '#ff4f8b', f: '#ffd7b5' }, bg: '#1d0b3a' },
  { grid: compose(BODY, HAIR_MESSY, EYES, GLASSES, BEARD, MOUTH_FLAT, TIE), palette: { H: '#f4f4ff', Q: '#0b3b2a', X: '#5dffb0', f: '#c98e66', F: '#9a6a48' }, bg: '#04160f' },
];

// ---------- protagonist: Marco "Byte" Ferri ----------
export interface ProtagonistPortrait extends PortraitDef {
  aura: string | null;
  stars: boolean;
}

const MARCO_HAIR = { H: '#4a2a14' };

export const PROTAGONIST_PORTRAITS: ProtagonistPortrait[] = [
  // 1. Dev da Garage — felpa scura, cuffie, monitor CRT
  {
    grid: compose(BODY, HAIR_MESSY, EYES, MOUTH_SMILE, HOODIE, HEADPHONES, CRT),
    palette: { ...MARCO_HAIR, Q: '#2a3352', X: '#ff2a85' },
    bg: '#141a2c',
    aura: null,
    stars: false,
  },
  // 2. Founder Indie — t-shirt startup, caffè, occhiali
  {
    grid: compose(BODY, HAIR_MESSY, EYES, GLASSES, MOUTH_GRIN, CHEST_LOGO, COFFEE),
    palette: { ...MARCO_HAIR, Q: '#1f8a0b', X: '#39ff14' },
    bg: '#122a18',
    aura: null,
    stars: false,
  },
  // 3. CEO Startup — giacca smart, badge, aura cyan
  {
    grid: compose(BODY, HAIR_SHORT, EYES, MOUTH_SMIRK, COLLAR, BADGE),
    palette: { ...MARCO_HAIR, Q: '#1c3a8a' },
    bg: '#0c2033',
    aura: '#00f0ff',
    stars: false,
  },
  // 4. Magnate AI — completo futuristico, visore neurale, aura neon
  {
    grid: compose(BODY, HAIR_SHORT, EYES, VISOR, MOUTH_SMIRK, SUIT_STRIPES),
    palette: { ...MARCO_HAIR, Q: '#0a0d16', X: '#ff2a85' },
    bg: '#200a24',
    aura: '#ff2a85',
    stars: false,
  },
  // 5. Visionario Orbitale — tuta spaziale executive, sfondo stellato
  {
    grid: compose(BODY, HAIR_SHORT, EYES, MOUTH_SMILE, HELMET, SUIT_STRIPES, BADGE),
    palette: { ...MARCO_HAIR, Q: '#e8e8f0', X: '#ff8a3d' },
    bg: '#05070f',
    aura: '#00f0ff',
    stars: true,
  },
  // 6. Architetto della Sfera di Dyson — corona energetica, aura dorata/magenta
  {
    grid: compose(BODY, HAIR_MESSY, CROWN, EYES, MOUTH_GRIN, SUIT_STRIPES),
    palette: { ...MARCO_HAIR, Q: '#8a1247', X: '#ffb000', E: '#00f0ff' },
    bg: '#1a0820',
    aura: '#ffb000',
    stars: true,
  },
  // 7. Navigatore Interstellare — visore a curvatura, relè quantici in orbita
  {
    grid: compose(BODY, HAIR_SHORT, RELAYS, EYES, VISOR, MOUTH_SMIRK, SUIT_STRIPES, BADGE),
    palette: { ...MARCO_HAIR, Q: '#1f3a94', X: '#ffd24a' },
    bg: '#040a24',
    aura: '#7da2ff',
    stars: true,
  },
  // 8. Mente Matrioshka — pelle di luce, archi concentrici di pensiero
  {
    grid: compose(BODY, HAIR_SHORT, MIND_RINGS, EYES, MOUTH_SMILE, CHEST_LOGO),
    palette: { H: '#f3e3ff', Q: '#4a1f9e', X: '#6fe9ff', E: '#00d8ff', f: '#cdbcff', F: '#9a82e0' },
    bg: '#160830',
    aura: '#c58bff',
    stars: true,
  },
  // 9. Custode della Simulazione — corona di codice, realtà che scorre attorno
  {
    grid: compose(BODY, HAIR_MESSY, CODE_RAIN, CROWN, EYES, MOUTH_SMILE, HOODIE, CHEST_LOGO),
    palette: { H: '#ffffff', Q: '#0f8a5a', X: '#fff1a8', E: '#0b5a3c', f: '#d9ffec', F: '#8fe0bb', y: '#fff1a8', a: '#5dffb0' },
    bg: '#02100b',
    aura: '#5dffb0',
    stars: true,
  },
];

export const STARFIELD: Grid = layer({
  0: '.w..........c...',
  2: '..............w.',
  4: 'c...............',
  7: '...............w',
  9: 'w...............',
  12: '...............c',
  14: '.c..............',
});
