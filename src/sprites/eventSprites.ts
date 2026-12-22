export const EVENT_SPRITE_SIZE = 11;

export interface EventSprite {
  /** 11 rows of 11 characters; '.' is transparent. */
  rows: string[];
  palette: Record<string, string>;
}

/** Pixel sprites for the diorama events, keyed by event id. */
export const EVENT_SPRITES: Record<string, EventSprite> = {
  // cloud raining bits
  data_rain: {
    palette: { c: '#5ff6ff', w: '#ffffff', d: '#0a8fa0', g: '#39ff14' },
    rows: [
      '...ccccc...',
      '..ccwwccc..',
      '.ccwwccccc.',
      'ccccccccccc',
      'ccccccccccc',
      '.ddddddddd.',
      '...........',
      '.g..g..g.g.',
      '....g..g...',
      '.g.......g.',
      '.g..g..g.g.',
    ],
  },
  // like heart
  viral_post: {
    palette: { m: '#ff2a85', w: '#ffd6ea' },
    rows: [
      '...........',
      '.mmm...mmm.',
      'mmwmm.mmmmm',
      'mwwmmmmmmmm',
      'mwmmmmmmmmm',
      'mmmmmmmmmmm',
      '.mmmmmmmmm.',
      '..mmmmmmm..',
      '...mmmmm...',
      '....mmm....',
      '.....m.....',
    ],
  },
  // chip with a lightning bolt
  overclock: {
    palette: { s: '#e8ecff', k: '#7a3d00', y: '#ffe14a' },
    rows: [
      '..s..s..s..',
      '.kkkkkkkkk.',
      'skkkkkyykks',
      '.kkkkyykkk.',
      '.kkkyykkkk.',
      'skkyyyyykks',
      '.kkkkyykkk.',
      '.kkkyykkkk.',
      'skkyykkkkks',
      '.kkkkkkkkk.',
      '..s..s..s..',
    ],
  },
  // sparking keyboard
  key_frenzy: {
    palette: { w: '#cfd5e6', g: '#1fb30b', l: '#39ff14' },
    rows: [
      '...........',
      '....l.l....',
      '..l..l..l..',
      '...........',
      'wwwwwwwwwww',
      'wgwgwgwgwgw',
      'wwwwwwwwwww',
      'wwgwgwgwgww',
      'wwwwwwwwwww',
      'wwwgggggwww',
      'wwwwwwwwwww',
    ],
  },
  // golden briefcase
  vc_pitch: {
    palette: { d: '#6b4526', b: '#b5762f', y: '#ffd24a', w: '#ffffff' },
    rows: [
      '...ddddd...',
      '...d...d...',
      'bbbbbbbbbbb',
      'bbbbbybbbbb',
      'bbbbyyybbbb',
      'yyyyywyyyyy',
      'bbbbyyybbbb',
      'bbbbbbbbbbb',
      'bbbbbbbbbbb',
      'ddddddddddd',
      '...........',
    ],
  },
  // red beetle
  critical_bug: {
    palette: { r: '#ff4d4d', k: '#6a1420', w: '#ffffff' },
    rows: [
      '..r.....r..',
      '...r...r...',
      '...kkkkk...',
      'r.kwkkkwk.r',
      '.rrrrkrrrr.',
      '..rrrkrrr..',
      'rrrkrkrkrrr',
      '..rrrkrrr..',
      '.rrkrkrkrr.',
      'r..rrkrr..r',
      '....rrr....',
    ],
  },
  // contract with a seal
  partnership: {
    palette: { w: '#f1eaff', v: '#8a4fd6', a: '#ffb000' },
    rows: [
      '..wwwwwww..',
      '..wvvvvvw..',
      '..wwwwwww..',
      '..wvvvvww..',
      '..wwwwwww..',
      '..wvvvvvw..',
      '..wwwwwww..',
      '..wvvwwaa..',
      '..wwwwaaaa.',
      '..wwwwwaa..',
      '......a..a.',
    ],
  },
  // flaming rock with silicon crystals
  silicon_meteor: {
    palette: { g: '#8b95b0', k: '#4a5270', c: '#00f0ff', o: '#ff7a1a', y: '#ffe14a' },
    rows: [
      '........o.y',
      '.....o.oyo.',
      '......oyyo.',
      '..gggoyyo..',
      '.ggkggyoo..',
      'gggggggo...',
      'gkggcggg...',
      'ggggggkg...',
      'ggcggggg...',
      '.ggggkg....',
      '..gggg.....',
    ],
  },
};
