export interface DominoTile {
  id: string;
  a: number;
  b: number;
  isDouble: boolean;
  pipSum: number;
}

export type PlaySide = 'left' | 'right';

export interface PlacedTile {
  tile: DominoTile;
  x: number;
  z: number;
  angleY: number;
  leftVal: number;
  rightVal: number;
  owner: 'player' | 'rival' | 'partner' | 'rivalLeft' | 'rivalRight';
  isFirst: boolean;
}

export interface BoardAnchor {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  openVal: number;
  lastWasDouble?: boolean;
}

export interface BoardState {
  placed: PlacedTile[];
  leftEnd: number | null;
  rightEnd: number | null;
  leftAnchor: BoardAnchor | null;
  rightAnchor: BoardAnchor | null;
}

export type GamePhase =
  | 'title'
  | 'studio'
  | 'matchmaking'
  | 'betting'
  | 'playing'
  | 'roundOver'
  | 'gameOver'
  | 'paused';

export type GameMode = 'solo' | 'multiplayer';
export type MultiplayerFormat = '1v1' | '2v2';

export type CameraPreset = 'table' | 'hand' | 'overhead';

export type HatStyle = 'panama' | 'cap' | 'fade' | 'bald' | 'fedora_gold';
export type ShirtStyle =
  | 'guayabera_white'
  | 'guayabera_blue'
  | 'red_brava'
  | 'vest_black'
  | 'silk_gold'
  | 'suit_don';
export type FacialHairStyle = 'none' | 'mustache' | 'goatee';

export interface CharacterConfig {
  name: string;
  skinColor: string;
  pantsColor: string;
  hatStyle: HatStyle;
  shirtStyle: ShirtStyle;
  facialHair: FacialHairStyle;
  glasses: boolean;
  vipGlasses: boolean;
  goldChain: boolean;
  goldWatch: boolean;
  cigar: boolean;
}

export interface ShopItem {
  id: string;
  name: string;
  category: 'ropa' | 'objetos' | 'habilidades';
  price: number;
  description: string;
  perkText: string;
}

export interface PlayerProfile {
  playerId: string;
  name: string;
  bankroll: number;
  points: number;
  wins: number;
  gamesPlayed: number;
  ownedItems: string[];
  equippedProps: string[];
  character: CharacterConfig;
}

export interface RankingEntry {
  playerId: string;
  name: string;
  points: number;
  wins: number;
  gamesPlayed: number;
  bankroll: number;
  hatStyle: HatStyle;
  online: boolean;
}

export interface SpeechBubble {
  id: number;
  speaker: 'player' | 'rival';
  text: string;
  isEmpingao: boolean;
}

export interface AuraTierInfo {
  tier: number;
  name: string;
  subtitle: string;
  minAura: number;
  payoutMultiplier: number;
  colorHex: string;
  perkSummary: string;
}

export interface RivalProfile {
  id: string;
  name: string;
  nickname: string;
  buyIn: number;
  difficulty: number;
  flavor: string;
  avatar: CharacterConfig;
}

export interface SeatPipBreakdown {
  name: string;
  team: 'A' | 'B';
  pips: number;
  isYou?: boolean;
  isPartner?: boolean;
}

export interface RoundSummary {
  winner: 'player' | 'rival' | 'tie';
  reason: 'domino' | 'trancado' | 'fold' | 'disconnect';
  isCapicua: boolean;
  playerRemainingPips: number;
  rivalRemainingPips: number;
  pointsAwarded: number;
  basePot: number;
  auraBonus: number;
  totalPayout: number;
  trancadoMessage?: string;
  seatBreakdown?: SeatPipBreakdown[];
}

export interface TableSeatInfo {
  name: string;
  tileCount: number;
  avatar: CharacterConfig;
}

export interface GameSnapshot {
  mode: GameMode;
  matchFormat: MultiplayerFormat;
  phase: GamePhase;
  turn: 'player' | 'rival';
  playerHand: DominoTile[];
  rivalTileCount: number;
  revealedRivalTiles: DominoTile[];
  pozoCount: number;
  board: BoardState;
  playerScore: number;
  rivalScore: number;
  targetScore: number;
  bankroll: number;
  currentBet: number;
  pot: number;
  aura: number;
  empingue: number;
  beersDrunk: number;
  roundNumber: number;
  selectedTileId: string | null;
  recommendedTileId: string | null;
  intimidateUsedThisRound: boolean;
  swapUsedThisRound: boolean;
  rivalRattled: boolean;
  statusText: string;
  lastEventBanner: string | null;
  roundSummary: RoundSummary | null;
  rival: RivalProfile;
  partner?: TableSeatInfo;
  leftRival?: TableSeatInfo;
  rightRival?: TableSeatInfo;
  character: CharacterConfig;
  ownedItems: string[];
  equippedProps: string[];
  matchWinner: 'player' | 'rival' | null;
}

export const DEFAULT_CHARACTER: CharacterConfig = {
  name: 'El Asere',
  skinColor: '#c68652',
  pantsColor: '#1e293b',
  hatStyle: 'panama',
  shirtStyle: 'guayabera_white',
  facialHair: 'mustache',
  glasses: true,
  vipGlasses: false,
  goldChain: true,
  goldWatch: false,
  cigar: false,
};

export const AURA_TIERS: AuraTierInfo[] = [
  {
    tier: 1,
    name: 'Fresco',
    subtitle: 'Trago inicial',
    minAura: 0,
    payoutMultiplier: 1.0,
    colorHex: '#a8a29e',
    perkSummary: 'Juego base sin bonos activos',
  },
  {
    tier: 2,
    name: 'Entonado',
    subtitle: 'Ojo Clínico',
    minAura: 20,
    payoutMultiplier: 1.15,
    colorHex: '#fbbf24',
    perkSummary: '+15% premio · Marca la mejor jugada',
  },
  {
    tier: 3,
    name: 'Encendido',
    subtitle: 'Golpe Duro',
    minAura: 40,
    payoutMultiplier: 1.35,
    colorHex: '#f59e0b',
    perkSummary: '+35% premio · Los dobles revelan 1 ficha rival',
  },
  {
    tier: 4,
    name: 'Intocable',
    subtitle: 'Suerte de Cantina',
    minAura: 60,
    payoutMultiplier: 1.6,
    colorHex: '#fb923c',
    perkSummary: '+60% premio · 2 fichas rivales reveladas',
  },
  {
    tier: 5,
    name: 'Leyenda',
    subtitle: 'Mano de Hierro',
    minAura: 85,
    payoutMultiplier: 2.0,
    colorHex: '#facc15',
    perkSummary: 'x2.0 premio · Desbloquea Intimidar y aura máxima',
  },
];

export const RIVAL_PROFILES: RivalProfile[] = [
  {
    id: 'flaco',
    name: 'El Flaco Morales',
    nickname: 'Mesa Chica',
    buyIn: 60,
    difficulty: 0.45,
    flavor: 'Rápido para apostar, nervioso cuando subes el ritmo.',
    avatar: {
      name: 'El Flaco Morales',
      skinColor: '#d89b6c',
      pantsColor: '#1e293b',
      hatStyle: 'cap',
      shirtStyle: 'guayabera_blue',
      facialHair: 'none',
      glasses: false,
      vipGlasses: false,
      goldChain: false,
      goldWatch: false,
      cigar: false,
    },
  },
  {
    id: 'patrona',
    name: 'La Patrona Vega',
    nickname: 'Mesa Brava',
    buyIn: 120,
    difficulty: 0.72,
    flavor: 'Cuenta cada pinta y castiga los pases sin piedad.',
    avatar: {
      name: 'La Patrona Vega',
      skinColor: '#9f633a',
      pantsColor: '#292524',
      hatStyle: 'fade',
      shirtStyle: 'red_brava',
      facialHair: 'none',
      glasses: true,
      vipGlasses: false,
      goldChain: true,
      goldWatch: true,
      cigar: false,
    },
  },
  {
    id: 'hierro',
    name: 'Don Hierro',
    nickname: 'Mesa Mayor',
    buyIn: 200,
    difficulty: 0.92,
    flavor: 'El rey de la cantina. Solo cae ante un aura imparable.',
    avatar: {
      name: 'Don Hierro',
      skinColor: '#6f4228',
      pantsColor: '#09090b',
      hatStyle: 'fedora_gold',
      shirtStyle: 'suit_don',
      facialHair: 'goatee',
      glasses: false,
      vipGlasses: true,
      goldChain: true,
      goldWatch: true,
      cigar: true,
    },
  },
];

export function getAuraTier(aura: number): AuraTierInfo {
  for (let i = AURA_TIERS.length - 1; i >= 0; i--) {
    if (aura >= AURA_TIERS[i].minAura) {
      return AURA_TIERS[i];
    }
  }
  return AURA_TIERS[0];
}
