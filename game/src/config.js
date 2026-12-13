// Static data for EMBERWAKE: The Lantern Pass — terrain, unit classes, abilities, maps, boons.
export const TILE = 60;
export const COLS = 14;
export const ROWS = 10;
export const MAX_ROUNDS = 30;
export const GAME_NAME = 'EMBERWAKE';
export const GAME_SUB = 'The Lantern Pass';
export const PREMISE = 'Five lantern-wardens hold a mountain pass against the ash-born Cinder Host.';

// cost: movement points to enter; def: flat damage reduction; avoid: hit% reduction;
// high: high ground (+1 ATK, +10 hit vs low ground, +1 max range for bows/spells).
export const TERRAIN = {
  '.': { id: 'grass', name: 'Meadow', cost: 1, def: 0, avoid: 0 },
  '=': { id: 'road', name: 'Pilgrim Road', cost: 1, def: 0, avoid: 0, note: 'Swift footing' },
  'F': { id: 'forest', name: 'Pine Forest', cost: 2, def: 1, avoid: 20, note: 'Cover' },
  'H': { id: 'hill', name: 'High Ground', cost: 2, def: 0, avoid: 10, high: true, note: '+1 ATK, +range' },
  '~': { id: 'river', name: 'Icy River', cost: 99, def: 0, avoid: 0, block: true, note: 'Impassable' },
  '#': { id: 'cliff', name: 'Cliff Rock', cost: 99, def: 0, avoid: 0, block: true, note: 'Impassable' },
  'B': { id: 'bridge', name: 'Stone Bridge', cost: 1, def: 0, avoid: 0, note: 'Choke point' },
  'S': { id: 'shrine', name: 'Lantern Shrine', cost: 1, def: 2, avoid: 10, high: true, objective: true, note: 'Objective · heals 3' },
  'G': { id: 'gate', name: 'Ember Gate', cost: 1, def: 2, avoid: 10, objective: true, note: 'Fortified' },
  'W': { id: 'wall', name: 'Gate Wall', cost: 99, def: 0, avoid: 0, block: true, note: 'Impassable' },
};

export const ABILITIES = {
  shieldwall: { name: 'Shield Wall', cd: 3, kind: 'self', radius: 1, desc: 'Self and adjacent allies gain +3 DEF until your next phase.' },
  volley: { name: 'Volley', cd: 3, kind: 'line', rng: [2, 3], len: 3, power: 0.8, desc: 'Rain arrows on a 3-tile line. Always hits.' },
  embernova: { name: 'Ember Nova', cd: 3, kind: 'burst', rng: [1, 3], radius: 1, power: 0.9, magic: true, desc: 'Fire bursts on a tile and its 4 neighbours.' },
  mend: { name: 'Mend', cd: 2, kind: 'ally', rng: [0, 2], heal: 9, desc: 'Heal an ally 9 HP and cleanse hexes.' },
  charge: { name: 'Charge', cd: 2, kind: 'strike', rng: [1, 1], needMove: 4, power: 1.6, desc: 'After moving 4+ tiles: +60% damage, no counter.' },
  hexbolt: { name: 'Hex Bolt', cd: 3, kind: 'strike', rng: [1, 2], power: 0.8, magic: true, status: 'hex', desc: 'Curse: target -2 DEF for 2 rounds.' },
  slam: { name: 'Slag Slam', cd: 3, kind: 'strike', rng: [1, 1], power: 1.4, desc: 'Crushing blow, +40% damage, no counter.' },
  warcry: { name: 'Kiln Roar', cd: 3, kind: 'self', radius: 2, desc: 'Allies within 2 gain +2 ATK until next phase.' },
};

// Base stats at level 1. growth = % chance per stat per level-up.
export const CLASSES = {
  warden: { name: 'Warden', role: 'Spear Guard', side: 'player', hp: 28, atk: 7, def: 5, skl: 5, spd: 4, mov: 4, rng: [1, 1], ability: 'shieldwall', trait: 'Brace: counters +2 dmg', brace: 2, icon: 'shield', body: '#3d6fb6', trim: '#d9c27a', growth: { hp: 80, atk: 45, def: 60, skl: 35, spd: 30 } },
  fletcher: { name: 'Fletcher', role: 'Archer', side: 'player', hp: 21, atk: 6, def: 2, skl: 8, spd: 6, mov: 4, rng: [2, 3], ability: 'volley', trait: 'Cannot counter adjacent', icon: 'bow', body: '#3f8a5c', trim: '#c8e09a', growth: { hp: 55, atk: 50, def: 25, skl: 60, spd: 50 } },
  lampwright: { name: 'Lampwright', role: 'Lantern Mage', side: 'player', hp: 20, atk: 7, def: 1, skl: 6, spd: 5, mov: 4, rng: [1, 2], magic: true, ability: 'embernova', trait: 'Spells halve DEF', icon: 'flame', body: '#7a4fa8', trim: '#ffb347', growth: { hp: 50, atk: 60, def: 20, skl: 45, spd: 40 } },
  outrider: { name: 'Outrider', role: 'Rider', side: 'player', hp: 24, atk: 7, def: 4, skl: 6, spd: 7, mov: 6, rng: [1, 1], ability: 'charge', trait: 'Fast, high move', icon: 'horse', body: '#b5653a', trim: '#f0d9a8', growth: { hp: 65, atk: 50, def: 40, skl: 45, spd: 55 } },
  mender: { name: 'Mender', role: 'Healer', side: 'player', hp: 20, atk: 3, def: 2, skl: 5, spd: 5, mov: 4, rng: [1, 1], ability: 'mend', trait: 'Weak strikes', icon: 'cross', body: '#e8e2d0', trim: '#6fc3b8', growth: { hp: 55, atk: 25, def: 35, skl: 40, spd: 45 } },
  raider: { name: 'Ash Raider', role: 'Skirmisher', side: 'enemy', hp: 18, atk: 6, def: 3, skl: 5, spd: 5, mov: 5, rng: [1, 1], icon: 'axe', body: '#8c2f2a', trim: '#3a2a26' },
  bowman: { name: 'Cinder Bowman', role: 'Archer', side: 'enemy', hp: 15, atk: 6, def: 2, skl: 6, spd: 5, mov: 4, rng: [2, 3], icon: 'bow', body: '#9a4a1f', trim: '#2e2420' },
  brute: { name: 'Slagbrute', role: 'Brute', side: 'enemy', hp: 28, atk: 9, def: 4, skl: 3, spd: 2, mov: 4, rng: [1, 1], ability: 'slam', icon: 'fist', body: '#5a4038', trim: '#ff6a2a' },
  hexer: { name: 'Soot Hexer', role: 'Hexer', side: 'enemy', hp: 15, atk: 6, def: 1, skl: 6, spd: 4, mov: 4, rng: [1, 2], magic: true, ability: 'hexbolt', icon: 'eye', body: '#3b2c4a', trim: '#b46cff' },
  captain: { name: 'Kilnlord Vorrak', role: 'Siege Captain', side: 'enemy', hp: 36, atk: 10, def: 6, skl: 7, spd: 5, mov: 4, rng: [1, 1], ability: 'warcry', boss: true, icon: 'crown', body: '#2c2a30', trim: '#ffb000' },
};

export const PLAYER_NAMES = { warden: 'Hollis', fletcher: 'Wren', lampwright: 'Ysolde', outrider: 'Kestrel', mender: 'Brannoc' };
export const ENEMY_NAMES = ['Skarn', 'Vell', 'Orsk', 'Grit', 'Hask', 'Mordo', 'Ruk', 'Sable', 'Thrane', 'Cauter', 'Brisk', 'Ulm', 'Dask', 'Fenn'];
export const ROSTER = ['warden', 'fletcher', 'lampwright', 'outrider', 'mender'];

export const BOONS = [
  { id: 'stirrups', name: 'Swift Stirrups', icon: 'horse', desc: 'Outriders gain +1 Move.' },
  { id: 'oil', name: 'Lamp-Oil Reserves', icon: 'flame', desc: 'All ability cooldowns are 1 round shorter.' },
  { id: 'ward', name: 'Ward Charms', icon: 'shield', desc: 'Each battle, every warden starts with a Ward that blocks one hit.' },
  { id: 'whet', name: 'Whetstones', icon: 'axe', desc: '+1 ATK for the whole squad.' },
  { id: 'tea', name: 'Pine-Needle Tea', icon: 'cross', desc: '+4 max HP for the whole squad.' },
  { id: 'eyes', name: 'Owl-Eyed Scouts', icon: 'eye', desc: '+10 hit chance on every attack.' },
];

// Maps: 14 x 10. Deploy slots follow ROSTER order.
export const MAPS = [
  {
    id: 'bridge', name: 'Lanternbridge', chapter: 'I', objective: 'rout',
    objText: 'Rout the Cinder Host', intro: 'The old stone bridge is the only way across the thaw-river. Ash raiders are already on the far bank. Hold the crossing and drive them off.',
    grid: [
      '##FF..~~..FF##',
      '#F..H.~~.F..F#',
      '..F...~~...H..',
      '.....F~~F.....',
      '======BB======',
      '...H..BB..F...',
      '..F...~~...F..',
      '.F..#.~~.#..H.',
      '#....F~~....F#',
      '##F...BB...F##',
    ],
    deploy: [[3, 4], [2, 2], [2, 5], [1, 4], [1, 6]],
    enemies: [
      { cls: 'raider', x: 10, y: 4, lvl: 1 }, { cls: 'brute', x: 10, y: 3, lvl: 1 }, { cls: 'bowman', x: 11, y: 2, lvl: 1 },
      { cls: 'raider', x: 10, y: 5, lvl: 1 }, { cls: 'hexer', x: 12, y: 6, lvl: 1 }, { cls: 'raider', x: 11, y: 8, lvl: 2 },
    ],
    reinforce: [],
    decor: [
      { t: 'lantern', x: 5, y: 4 }, { t: 'lantern', x: 8, y: 4 }, { t: 'lantern', x: 5, y: 5 }, { t: 'lantern', x: 8, y: 5 },
      { t: 'lantern', x: 5, y: 9 }, { t: 'lantern', x: 8, y: 9 },
      { t: 'banner', x: 0, y: 3, side: 'player' }, { t: 'banner', x: 0, y: 5, side: 'player' },
      { t: 'banner', x: 13, y: 3, side: 'enemy' }, { t: 'banner', x: 13, y: 6, side: 'enemy' },
    ],
  },
  {
    id: 'shrine', name: 'Shrine Terrace', chapter: 'II', objective: 'hold', holdRounds: 5,
    objText: 'Hold the shrine 5 rounds', intro: 'The Lantern Shrine keeps the pass lit. If a Cinder soldier stands on it at the end of a round, its flame dies. Keep it clear for five rounds.',
    grid: [
      '#####..FF..###',
      '#..H#...F....#',
      '#.HHH#..==....',
      '..HSH.====F...',
      '..HHH==.....F.',
      '#..H...F..#...',
      '#F...#....##..',
      '#FF....F......',
      '##...H....F..#',
      '###..FF...####',
    ],
    shrine: [3, 3],
    deploy: [[5, 3], [3, 2], [2, 3], [5, 4], [3, 4]],
    enemies: [
      { cls: 'raider', x: 11, y: 2, lvl: 2, seek: true }, { cls: 'brute', x: 10, y: 4, lvl: 1 }, { cls: 'bowman', x: 12, y: 7, lvl: 1 },
      { cls: 'hexer', x: 13, y: 3, lvl: 1 }, { cls: 'raider', x: 12, y: 5, lvl: 1, seek: true }, { cls: 'raider', x: 11, y: 8, lvl: 1 },
    ],
    reinforce: [
      { round: 2, units: [{ cls: 'raider', x: 13, y: 2, lvl: 1, seek: true }] },
      { round: 4, units: [{ cls: 'brute', x: 13, y: 4, lvl: 2, seek: true }] },
    ],
    decor: [
      { t: 'lantern', x: 2, y: 2 }, { t: 'lantern', x: 4, y: 2 }, { t: 'lantern', x: 2, y: 4 }, { t: 'lantern', x: 4, y: 4 },
      { t: 'lantern', x: 7, y: 3 }, { t: 'banner', x: 1, y: 3, side: 'player' }, { t: 'banner', x: 12, y: 1, side: 'enemy' },
      { t: 'banner', x: 13, y: 7, side: 'enemy' },
    ],
  },
  {
    id: 'gate', name: 'The Ember Gate', chapter: 'III', objective: 'boss',
    objText: 'Defeat Kilnlord Vorrak', intro: 'The Host has the Ember Gate under siege. Sally out across the moat and bring down Kilnlord Vorrak, the siege captain, to break them.',
    grid: [
      'W#..FF...##..F',
      'W...F..H.....F',
      'W.......~~H...',
      'G=======BB====',
      'G=====..~~....',
      'W....F..~~.H..',
      'W..H....~~...F',
      'W....F..BB....',
      'W#..F...~~..##',
      'W##.....~~.###',
    ],
    deploy: [[2, 3], [1, 2], [1, 5], [2, 4], [1, 4]],
    enemies: [
      { cls: 'captain', x: 12, y: 4, lvl: 2 }, { cls: 'brute', x: 10, y: 3, lvl: 2 }, { cls: 'bowman', x: 11, y: 5, lvl: 2 },
      { cls: 'bowman', x: 10, y: 2, lvl: 1 }, { cls: 'raider', x: 5, y: 2, lvl: 1 }, { cls: 'raider', x: 6, y: 6, lvl: 1 },
      { cls: 'hexer', x: 12, y: 7, lvl: 2 },
    ],
    reinforce: [
      { round: 3, units: [{ cls: 'raider', x: 13, y: 1, lvl: 2 }] },
    ],
    decor: [
      { t: 'lantern', x: 0, y: 2 }, { t: 'lantern', x: 0, y: 5 }, { t: 'lantern', x: 7, y: 3 }, { t: 'lantern', x: 10, y: 3 },
      { t: 'lantern', x: 7, y: 7 }, { t: 'lantern', x: 10, y: 7 },
      { t: 'banner', x: 1, y: 1, side: 'player' }, { t: 'banner', x: 1, y: 6, side: 'player' },
      { t: 'banner', x: 13, y: 3, side: 'enemy' }, { t: 'banner', x: 12, y: 5, side: 'enemy' }, { t: 'banner', x: 13, y: 9, side: 'enemy' },
    ],
  },
];
