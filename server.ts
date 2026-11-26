import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { Request, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  applyTileToBoard,
  chooseRivalMove,
  createDominoSet,
  createEmptyBoard,
  getValidSides,
  hasAnyValidMove,
  shuffleTiles,
  sumPips,
} from './src/game/dominoEngine.ts';
import { pickCubanLine, SlangEvent } from './src/game/cubanSlang.ts';
import { getShopItem, SHOP_CATALOG } from './src/game/shopCatalog.ts';
import {
  BoardState,
  CharacterConfig,
  DEFAULT_CHARACTER,
  DominoTile,
  getAuraTier,
  MultiplayerFormat,
  PlacedTile,
  PlayerProfile,
  PlaySide,
  RankingEntry,
  RoundSummary,
  SeatPipBreakdown,
} from './src/game/types.ts';

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'cantina-db.json');

interface StoredDB {
  profiles: Record<string, PlayerProfile>;
  tokens: Record<string, string>; // sessionToken -> playerId
}

interface RoomPlayerState {
  playerId: string;
  hand: DominoTile[];
  revealedIds: string[];
  score: number;
  aura: number;
  empingue: number;
  beersDrunk: number;
  intimidateUsed: boolean;
  swapUsed: boolean;
  rattled: boolean;
}

interface MultiplayerRoom {
  id: string;
  format: MultiplayerFormat;
  stake: number;
  roundNumber: number;
  targetScore: number;
  phase: 'playing' | 'roundOver' | 'gameOver';
  turnPlayerId: string;
  playerIds: string[]; // 2 for 1v1, 4 for 2v2 (Team A = [0,2], Team B = [1,3])
  players: Record<string, RoomPlayerState>;
  placedSeatByTileId: Record<string, number>;
  pozo: DominoTile[];
  board: BoardState;
  pot: number;
  consecutivePasses: number;
  statusText: string;
  roundSummary: RoundSummary | null;
  winnerTeam: 'A' | 'B' | 'tie' | null;
  matchWinnerTeam: 'A' | 'B' | null;
  readyNext: Set<string>;
}

// Ensure data directory and safe DB load/save
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadDB(): StoredDB {
  if (!DB_PATH.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid DB path');
  }
  try {
    if (fs.existsSync(DB_PATH)) {
      const raw = fs.readFileSync(DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as StoredDB;
      if (parsed && typeof parsed === 'object' && parsed.profiles && parsed.tokens) {
        return parsed;
      }
    }
  } catch {
    // Start fresh if corrupted
  }
  return { profiles: {}, tokens: {} };
}

let db: StoredDB = loadDB();
let saveTimer: NodeJS.Timeout | null = null;

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      if (!DB_PATH.startsWith(DATA_DIR + path.sep)) return;
      const tmp = path.resolve(DATA_DIR, `cantina-db.${process.pid}.tmp`);
      fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf-8');
      fs.renameSync(tmp, DB_PATH);
    } catch {
      // Ignore transient fs errors
    }
  }, 150);
}

// Active WebSocket connections & Matchmaking Queue
const onlineSockets = new Map<string, Set<WebSocket>>(); // playerId -> sockets
const socketToPlayer = new Map<WebSocket, string>();
const playerRoomMap = new Map<string, string>(); // playerId -> roomId
const rooms = new Map<string, MultiplayerRoom>();
const matchmakingQueue: {
  playerId: string;
  stake: number;
  format: MultiplayerFormat;
}[] = [];

const VALID_HATS = new Set(['panama', 'cap', 'fade', 'bald', 'fedora_gold']);
const VALID_SHIRTS = new Set([
  'guayabera_white',
  'guayabera_blue',
  'red_brava',
  'vest_black',
  'silk_gold',
  'suit_don',
]);
const VALID_FACIAL = new Set(['none', 'mustache', 'goatee']);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeName(input: unknown): string {
  if (typeof input !== 'string') return 'El Asere';
  const cleaned = input.replace(/[\u0000-\u001F<>]/g, '').trim().slice(0, 18);
  return cleaned.length > 0 ? cleaned : 'El Asere';
}

function sanitizeCharacter(
  raw: unknown,
  ownedItems: string[]
): CharacterConfig {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Partial<CharacterConfig>;
  const hat =
    typeof c.hatStyle === 'string' && VALID_HATS.has(c.hatStyle)
      ? c.hatStyle
      : DEFAULT_CHARACTER.hatStyle;
  const shirt =
    typeof c.shirtStyle === 'string' && VALID_SHIRTS.has(c.shirtStyle)
      ? c.shirtStyle
      : DEFAULT_CHARACTER.shirtStyle;
  const facial =
    typeof c.facialHair === 'string' && VALID_FACIAL.has(c.facialHair)
      ? c.facialHair
      : DEFAULT_CHARACTER.facialHair;

  // Enforce ownership for premium shop cosmetics
  const allowedHat =
    hat === 'fedora_gold' && !ownedItems.includes('hat_fedora_gold')
      ? 'panama'
      : hat;
  const allowedShirt =
    (shirt === 'silk_gold' && !ownedItems.includes('shirt_silk_gold')) ||
    (shirt === 'suit_don' && !ownedItems.includes('shirt_suit_don'))
      ? 'guayabera_white'
      : shirt;

  return {
    name: sanitizeName(c.name),
    skinColor:
      typeof c.skinColor === 'string' && HEX_COLOR_RE.test(c.skinColor)
        ? c.skinColor
        : DEFAULT_CHARACTER.skinColor,
    pantsColor:
      typeof c.pantsColor === 'string' && HEX_COLOR_RE.test(c.pantsColor)
        ? c.pantsColor
        : DEFAULT_CHARACTER.pantsColor,
    hatStyle: allowedHat as CharacterConfig['hatStyle'],
    shirtStyle: allowedShirt as CharacterConfig['shirtStyle'],
    facialHair: facial as CharacterConfig['facialHair'],
    glasses: Boolean(c.glasses),
    vipGlasses: Boolean(c.vipGlasses) && ownedItems.includes('acc_vip_glasses'),
    goldChain: Boolean(c.goldChain),
    goldWatch: Boolean(c.goldWatch) && ownedItems.includes('acc_gold_watch'),
    cigar: Boolean(c.cigar) && ownedItems.includes('prop_habano'),
  };
}

function createOrGetProfileByToken(token: string | undefined): {
  profile: PlayerProfile;
  sessionToken: string;
} {
  if (token && db.tokens[token]) {
    const pid = db.tokens[token];
    const existing = db.profiles[pid];
    if (existing) {
      return { profile: existing, sessionToken: token };
    }
  }
  const newToken = crypto.randomBytes(24).toString('hex');
  const newPlayerId = `p_${crypto.randomBytes(8).toString('hex')}`;
  const profile: PlayerProfile = {
    playerId: newPlayerId,
    name: 'El Asere',
    bankroll: 500,
    points: 0,
    wins: 0,
    gamesPlayed: 0,
    ownedItems: [],
    equippedProps: [],
    character: { ...DEFAULT_CHARACTER },
  };
  db.profiles[newPlayerId] = profile;
  db.tokens[newToken] = newPlayerId;
  scheduleSave();
  return { profile, sessionToken: newToken };
}

function parseBearerToken(req: Request): string | undefined {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  // Fallback: HttpOnly cookie if present
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const [k, ...rest] = part.trim().split('=');
      if (k === 'domino_sid') {
        return decodeURIComponent(rest.join('='));
      }
    }
  }
  return undefined;
}

function getRankingList(): RankingEntry[] {
  return Object.values(db.profiles)
    .filter((p) => p.points > 0 || p.gamesPlayed > 0 || onlineSockets.has(p.playerId))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || b.bankroll - a.bankroll)
    .slice(0, 25)
    .map((p) => ({
      playerId: p.playerId,
      name: p.name,
      points: p.points,
      wins: p.wins,
      gamesPlayed: p.gamesPlayed,
      bankroll: p.bankroll,
      hatStyle: p.character.hatStyle,
      online: (onlineSockets.get(p.playerId)?.size ?? 0) > 0,
    }));
}

function getOnlineCount(): number {
  let count = 0;
  for (const set of onlineSockets.values()) {
    if (set.size > 0) count++;
  }
  return count;
}

function sendToPlayer(playerId: string, payload: unknown) {
  const sockets = onlineSockets.get(playerId);
  if (!sockets) return;
  const msg = JSON.stringify(payload);
  for (const ws of sockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(msg);
    }
  }
}

function getQueueCounts() {
  let q1 = 0;
  let q2 = 0;
  for (const item of matchmakingQueue) {
    if (item.format === '2v2') q2++;
    else q1++;
  }
  return { queueCount: matchmakingQueue.length, queue1v1Count: q1, queue2v2Count: q2 };
}

function broadcastPresenceAndRanking() {
  const counts = getQueueCounts();
  const payload = JSON.stringify({
    type: 'lobby:update',
    onlineCount: getOnlineCount(),
    ...counts,
    ranking: getRankingList(),
  });
  for (const sockets of onlineSockets.values()) {
    for (const ws of sockets) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(payload);
      }
    }
  }
}

function getPlayerTeam(room: MultiplayerRoom, pid: string): 'A' | 'B' {
  const idx = room.playerIds.indexOf(pid);
  return idx % 2 === 0 ? 'A' : 'B';
}

function getOpponentIds(room: MultiplayerRoom, pid: string): string[] {
  const myTeam = getPlayerTeam(room, pid);
  return room.playerIds.filter((id) => getPlayerTeam(room, id) !== myTeam);
}

function syncRoomAuraReveals(room: MultiplayerRoom, pid: string) {
  const ps = room.players[pid];
  const oppIds = getOpponentIds(room, pid);
  const targetOpp = room.players[oppIds[0]];
  const prof = db.profiles[pid];
  const eagleBonus = prof?.ownedItems.includes('skill_vista_aguila') ? 1 : 0;
  const target =
    (ps.aura >= 85 ? 3 : ps.aura >= 60 ? 2 : ps.aura >= 40 ? 1 : 0) +
    eagleBonus;

  while (
    ps.revealedIds.length < target &&
    ps.revealedIds.length < targetOpp.hand.length
  ) {
    const hidden = targetOpp.hand.find((t) => !ps.revealedIds.includes(t.id));
    if (!hidden) break;
    ps.revealedIds.push(hidden.id);
  }
}

function dealMultiplayerRound(room: MultiplayerRoom) {
  const deck = shuffleTiles(createDominoSet());
  room.pozo = [];
  room.board = createEmptyBoard();
  room.placedSeatByTileId = {};
  room.consecutivePasses = 0;
  room.roundSummary = null;
  room.winnerTeam = null;
  room.phase = 'playing';
  room.readyNext.clear();

  let actualPot = 0;
  room.playerIds.forEach((pid, idx) => {
    const prof = db.profiles[pid];
    const bet = Math.min(prof.bankroll, room.stake);
    prof.bankroll -= bet;
    actualPot += bet;

    const ps = room.players[pid];
    ps.hand = deck.slice(idx * 7, idx * 7 + 7).sort((a, b) => b.pipSum - a.pipSum);
    ps.revealedIds = [];
    ps.intimidateUsed = false;
    ps.swapUsed = false;
    ps.rattled = false;
    if (prof.ownedItems.includes('prop_habano')) {
      ps.aura = Math.min(100, Math.max(ps.aura, 15) + 10);
    }
  });
  room.pot = actualPot;

  // Determine starter by highest double
  let bestVal = -1;
  let starterId = room.playerIds[0];
  for (const pid of room.playerIds) {
    for (const t of room.players[pid].hand) {
      if (t.isDouble && t.a > bestVal) {
        bestVal = t.a;
        starterId = pid;
      }
    }
  }
  room.turnPlayerId = starterId;
  const starterName = db.profiles[starterId].name;
  room.statusText = `Ronda ${room.roundNumber} · Abre ${starterName}`;

  for (const pid of room.playerIds) {
    syncRoomAuraReveals(room, pid);
  }
  scheduleSave();
}

function broadcastRoomState(room: MultiplayerRoom) {
  const seatCount = room.playerIds.length;
  for (let myIdx = 0; myIdx < seatCount; myIdx++) {
    const myId = room.playerIds[myIdx];
    const myTeam = getPlayerTeam(room, myId);
    const me = room.players[myId];
    const myProf = db.profiles[myId];

    const relOwner = (seatIdx: number): PlacedTile['owner'] => {
      if (seatCount === 2) {
        return seatIdx === myIdx ? 'player' : 'rival';
      }
      const diff = (seatIdx - myIdx + 4) % 4;
      if (diff === 0) return 'player';
      if (diff === 1) return 'rivalRight';
      if (diff === 2) return 'partner';
      return 'rivalLeft';
    };

    const perspectiveBoard: BoardState = {
      ...room.board,
      placed: room.board.placed.map((p) => {
        const seatIdx = room.placedSeatByTileId[p.tile.id] ?? 0;
        return { ...p, owner: relOwner(seatIdx) };
      }),
    };

    const oppIds = getOpponentIds(room, myId);
    const primaryOppId = oppIds[0];
    const primaryOpp = room.players[primaryOppId];
    const primaryOppProf = db.profiles[primaryOppId];

    const revealedRivalTiles = primaryOpp.hand.filter((t) =>
      me.revealedIds.includes(t.id)
    );

    let partnerInfo;
    let leftRivalInfo;
    let rightRivalInfo;
    if (room.format === '2v2') {
      const rightId = room.playerIds[(myIdx + 1) % 4];
      const partnerId = room.playerIds[(myIdx + 2) % 4];
      const leftId = room.playerIds[(myIdx + 3) % 4];
      partnerInfo = {
        name: db.profiles[partnerId].name,
        tileCount: room.players[partnerId].hand.length,
        avatar: db.profiles[partnerId].character,
      };
      rightRivalInfo = {
        name: db.profiles[rightId].name,
        tileCount: room.players[rightId].hand.length,
        avatar: db.profiles[rightId].character,
      };
      leftRivalInfo = {
        name: db.profiles[leftId].name,
        tileCount: room.players[leftId].hand.length,
        avatar: db.profiles[leftId].character,
      };
    }

    let perspectiveSummary = room.roundSummary;
    if (perspectiveSummary && room.winnerTeam) {
      const winner =
        room.winnerTeam === 'tie'
          ? 'tie'
          : room.winnerTeam === myTeam
          ? 'player'
          : 'rival';

      const myTeamPips = room.playerIds
        .filter((id) => getPlayerTeam(room, id) === myTeam)
        .reduce((acc, id) => acc + sumPips(room.players[id].hand), 0);
      const oppTeamPips = room.playerIds
        .filter((id) => getPlayerTeam(room, id) !== myTeam)
        .reduce((acc, id) => acc + sumPips(room.players[id].hand), 0);

      const personalizedBreakdown: SeatPipBreakdown[] | undefined =
        perspectiveSummary.seatBreakdown?.map((entry, idx) => {
          const seatPid = room.playerIds[idx];
          return {
            ...entry,
            isYou: seatPid === myId,
            isPartner:
              room.format === '2v2' &&
              seatPid !== myId &&
              getPlayerTeam(room, seatPid) === myTeam,
          };
        });

      perspectiveSummary = {
        ...perspectiveSummary,
        winner,
        playerRemainingPips: myTeamPips,
        rivalRemainingPips: oppTeamPips,
        seatBreakdown: personalizedBreakdown,
      };
    }

    const matchWinner =
      room.matchWinnerTeam === null
        ? null
        : room.matchWinnerTeam === myTeam
        ? 'player'
        : 'rival';

    sendToPlayer(myId, {
      type: 'room:state',
      roomId: room.id,
      matchFormat: room.format,
      phase: room.phase,
      turn: room.turnPlayerId === myId ? 'player' : 'rival',
      playerHand: me.hand,
      rivalTileCount: primaryOpp.hand.length,
      revealedRivalTiles,
      pozoCount: room.pozo.length,
      board: perspectiveBoard,
      playerScore: me.score,
      rivalScore: primaryOpp.score,
      targetScore: room.targetScore,
      bankroll: myProf.bankroll,
      currentBet: room.stake,
      pot: room.pot,
      aura: me.aura,
      empingue: me.empingue,
      beersDrunk: me.beersDrunk,
      roundNumber: room.roundNumber,
      intimidateUsedThisRound: me.intimidateUsed,
      swapUsedThisRound: me.swapUsed,
      rivalRattled: primaryOpp.rattled,
      statusText: room.statusText,
      roundSummary: perspectiveSummary,
      matchWinner,
      partner: partnerInfo,
      leftRival: leftRivalInfo,
      rightRival: rightRivalInfo,
      rival: {
        id: primaryOppId,
        name:
          room.format === '2v2'
            ? `${primaryOppProf.name} y Pareja`
            : primaryOppProf.name,
        nickname: room.format === '2v2' ? 'Pareja Rival' : 'Rival En Línea',
        buyIn: room.stake,
        difficulty: 1,
        flavor: 'Jugadores reales conectados en la mesa.',
        avatar: primaryOppProf.character,
      },
      profile: myProf,
    });
  }
}

function finishMultiplayerRound(
  room: MultiplayerRoom,
  winnerTeam: 'A' | 'B' | 'tie',
  reason: RoundSummary['reason'],
  isCapicua: boolean,
  doubleFinishBonus = false,
  closerId?: string
) {
  const teamAIds = room.playerIds.filter((id) => getPlayerTeam(room, id) === 'A');
  const teamBIds = room.playerIds.filter((id) => getPlayerTeam(room, id) === 'B');
  const teamAPips = teamAIds.reduce((s, id) => s + sumPips(room.players[id].hand), 0);
  const teamBPips = teamBIds.reduce((s, id) => s + sumPips(room.players[id].hand), 0);

  const seatBreakdown: SeatPipBreakdown[] = room.playerIds.map((pid) => ({
    name: db.profiles[pid].name,
    team: getPlayerTeam(room, pid),
    pips: sumPips(room.players[pid].hand),
  }));

  let pointsAwarded = 0;
  let totalPayout = 0;
  let auraBonus = 0;

  if (winnerTeam !== 'tie') {
    const winIds = winnerTeam === 'A' ? teamAIds : teamBIds;
    const loseIds = winnerTeam === 'A' ? teamBIds : teamAIds;
    const loserPips = winnerTeam === 'A' ? teamBPips : teamAPips;

    const leadWinId = closerId && winIds.includes(closerId) ? closerId : winIds[0];
    const leadProf = db.profiles[leadWinId];
    const heavyBonus =
      doubleFinishBonus && leadProf.ownedItems.includes('skill_mano_pesada')
        ? 1.25
        : 1;
    pointsAwarded = Math.round(loserPips * (isCapicua ? 2 : 1) * heavyBonus);

    const perWinnerBase = Math.round(room.pot / winIds.length);
    for (const wid of winIds) {
      const wState = room.players[wid];
      const wProf = db.profiles[wid];
      wState.score += pointsAwarded;
      const auraMult = getAuraTier(wState.aura).payoutMultiplier;
      const itemMult = wProf.ownedItems.includes('prop_marfil_imperial') ? 0.1 : 0;
      const wPayout = Math.round(perWinnerBase * (auraMult + itemMult));
      wProf.bankroll += wPayout;
      wProf.points += pointsAwarded * 2;
      if (wid === leadWinId) {
        totalPayout = wPayout;
        auraBonus = Math.max(0, wPayout - perWinnerBase);
      }
    }

    if (reason === 'disconnect') {
      for (const wid of winIds) {
        db.profiles[wid].wins += 1;
        db.profiles[wid].gamesPlayed += 1;
      }
      for (const lid of loseIds) {
        db.profiles[lid].gamesPlayed += 1;
      }
    }
  } else {
    const split = Math.round(room.pot / room.playerIds.length);
    for (const pid of room.playerIds) {
      db.profiles[pid].bankroll += split;
    }
    totalPayout = split;
  }

  room.winnerTeam = winnerTeam;
  room.roundSummary = {
    winner: winnerTeam === 'tie' ? 'tie' : winnerTeam === 'A' ? 'player' : 'rival',
    reason,
    isCapicua,
    playerRemainingPips: teamAPips,
    rivalRemainingPips: teamBPips,
    pointsAwarded,
    basePot: room.pot,
    auraBonus,
    totalPayout,
    trancadoMessage: reason === 'trancado' ? '¡SE TRANCÓ ESTA PINGA!' : undefined,
    seatBreakdown,
  };

  const aScore = room.players[teamAIds[0]].score;
  const bScore = room.players[teamBIds[0]].score;
  if (
    reason === 'disconnect' ||
    aScore >= room.targetScore ||
    bScore >= room.targetScore
  ) {
    room.phase = 'gameOver';
    room.matchWinnerTeam =
      winnerTeam === 'tie'
        ? null
        : reason === 'disconnect'
        ? winnerTeam
        : aScore >= room.targetScore
        ? 'A'
        : 'B';
    if (reason !== 'disconnect') {
      for (const pid of room.playerIds) {
        db.profiles[pid].gamesPlayed += 1;
        if (room.matchWinnerTeam && getPlayerTeam(room, pid) === room.matchWinnerTeam) {
          db.profiles[pid].wins += 1;
        }
      }
    }
  } else {
    room.phase = 'roundOver';
  }

  scheduleSave();
  broadcastRoomState(room);
  broadcastPresenceAndRanking();
}

function resolveTrancadoTeam(room: MultiplayerRoom): 'A' | 'B' | 'tie' {
  const teamAPips = room.playerIds
    .filter((id) => getPlayerTeam(room, id) === 'A')
    .reduce((s, id) => s + sumPips(room.players[id].hand), 0);
  const teamBPips = room.playerIds
    .filter((id) => getPlayerTeam(room, id) === 'B')
    .reduce((s, id) => s + sumPips(room.players[id].hand), 0);
  if (teamAPips < teamBPips) return 'A';
  if (teamBPips < teamAPips) return 'B';
  return 'tie';
}

function createRoomWithPlayers(
  playerIds: string[],
  stake: number,
  format: MultiplayerFormat
) {
  const roomId = `room_${crypto.randomBytes(6).toString('hex')}`;
  const players: Record<string, RoomPlayerState> = {};
  for (const pid of playerIds) {
    players[pid] = {
      playerId: pid,
      hand: [],
      revealedIds: [],
      score: 0,
      aura: 15,
      empingue: 10,
      beersDrunk: 0,
      intimidateUsed: false,
      swapUsed: false,
      rattled: false,
    };
  }

  const room: MultiplayerRoom = {
    id: roomId,
    format,
    stake,
    roundNumber: 1,
    targetScore: 100,
    phase: 'playing',
    turnPlayerId: playerIds[0],
    playerIds,
    players,
    placedSeatByTileId: {},
    pozo: [],
    board: createEmptyBoard(),
    pot: 0,
    consecutivePasses: 0,
    statusText: '',
    roundSummary: null,
    winnerTeam: null,
    matchWinnerTeam: null,
    readyNext: new Set(),
  };

  rooms.set(roomId, room);
  for (const pid of playerIds) {
    playerRoomMap.set(pid, roomId);
  }
  dealMultiplayerRound(room);
  broadcastRoomState(room);
  broadcastPresenceAndRanking();
}

function tryMatchmake() {
  // 1) Try 2v2 matches first (4 players per match)
  for (const stake of [60, 120, 200]) {
    const candidates = matchmakingQueue.filter(
      (q) => q.format === '2v2' && q.stake === stake
    );
    if (candidates.length >= 4) {
      const pickedIds = candidates.slice(0, 4).map((c) => c.playerId);
      for (const pid of pickedIds) {
        const idx = matchmakingQueue.findIndex((q) => q.playerId === pid);
        if (idx !== -1) matchmakingQueue.splice(idx, 1);
      }
      createRoomWithPlayers(pickedIds, stake, '2v2');
    }
  }

  // 2) Try 1v1 matches (2 players per match)
  for (const stake of [60, 120, 200]) {
    const candidates = matchmakingQueue.filter(
      (q) => q.format === '1v1' && q.stake === stake
    );
    while (candidates.length >= 2) {
      const p1 = candidates.shift()!.playerId;
      const p2 = candidates.shift()!.playerId;
      for (const pid of [p1, p2]) {
        const idx = matchmakingQueue.findIndex((q) => q.playerId === pid);
        if (idx !== -1) matchmakingQueue.splice(idx, 1);
      }
      createRoomWithPlayers([p1, p2], stake, '1v1');
    }
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '128kb' }));

  // Origin/Host check helper for state-changing requests
  const verifySameOrigin = (req: Request, res: Response): boolean => {
    const origin = req.headers.origin;
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    if (origin && host) {
      try {
        const originHost = new URL(origin).host;
        if (originHost !== host) {
          res.status(403).json({ error: 'Forbidden origin' });
          return false;
        }
      } catch {
        res.status(403).json({ error: 'Invalid origin' });
        return false;
      }
    }
    return true;
  };

  // Create/Restore Player Session & Sync Character
  app.post('/api/profile/sync', (req: Request, res: Response) => {
    if (!verifySameOrigin(req, res)) return;
    const incomingToken = parseBearerToken(req);
    const { profile, sessionToken } = createOrGetProfileByToken(incomingToken);

    if (!Array.isArray(profile.equippedProps)) {
      profile.equippedProps = [...profile.ownedItems];
      scheduleSave();
    }

    if (req.body && req.body.character) {
      const cleanChar = sanitizeCharacter(req.body.character, profile.ownedItems);
      profile.character = cleanChar;
      profile.name = cleanChar.name;
      scheduleSave();
    }

    res.cookie('domino_sid', sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production' || req.protocol === 'https',
      sameSite: 'none',
      partitioned: true,
      maxAge: 1000 * 60 * 60 * 24 * 30,
    });

    res.json({
      sessionToken,
      profile,
      onlineCount: getOnlineCount(),
      ranking: getRankingList(),
    });
  });

  // Global Ranking Endpoint
  app.get('/api/ranking', (_req: Request, res: Response) => {
    res.json({
      ranking: getRankingList(),
      onlineCount: getOnlineCount(),
      queueCount: matchmakingQueue.length,
    });
  });

  // Authoritative Shop Purchase Endpoint
  app.post('/api/shop/buy', (req: Request, res: Response) => {
    if (!verifySameOrigin(req, res)) return;
    const token = parseBearerToken(req);
    if (!token || !db.tokens[token]) {
      res.status(401).json({ error: 'Sesión no válida' });
      return;
    }
    const profile = db.profiles[db.tokens[token]];
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId : '';
    const item = getShopItem(itemId);
    if (!item) {
      res.status(400).json({ error: 'Artículo no encontrado' });
      return;
    }
    if (profile.ownedItems.includes(item.id)) {
      res.json({ profile });
      return;
    }
    if (profile.bankroll < item.price) {
      res.status(400).json({ error: 'No tienes suficiente dinero en banca' });
      return;
    }

    profile.bankroll -= item.price;
    profile.ownedItems.push(item.id);
    if (!Array.isArray(profile.equippedProps)) {
      profile.equippedProps = [];
    }
    if (!profile.equippedProps.includes(item.id)) {
      profile.equippedProps.push(item.id);
    }

    // Auto-equip cosmetic if it's clothing/accessory
    if (item.id === 'hat_fedora_gold') profile.character.hatStyle = 'fedora_gold';
    if (item.id === 'shirt_silk_gold') profile.character.shirtStyle = 'silk_gold';
    if (item.id === 'shirt_suit_don') profile.character.shirtStyle = 'suit_don';
    if (item.id === 'acc_vip_glasses') {
      profile.character.vipGlasses = true;
      profile.character.glasses = false;
    }
    if (item.id === 'acc_gold_watch') profile.character.goldWatch = true;
    if (item.id === 'prop_habano') profile.character.cigar = true;

    scheduleSave();
    broadcastPresenceAndRanking();
    res.json({ profile });
  });

  // Equip / Unequip Owned Item in Inventory
  app.post('/api/inventory/equip', (req: Request, res: Response) => {
    if (!verifySameOrigin(req, res)) return;
    const token = parseBearerToken(req);
    if (!token || !db.tokens[token]) {
      res.status(401).json({ error: 'Sesión no válida' });
      return;
    }
    const profile = db.profiles[db.tokens[token]];
    const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId : '';
    const equip = req.body?.equip !== false;
    const item = getShopItem(itemId);
    if (!item || !profile.ownedItems.includes(itemId)) {
      res.status(400).json({ error: 'No tienes este artículo en tu inventario' });
      return;
    }

    if (!Array.isArray(profile.equippedProps)) {
      profile.equippedProps = [];
    }

    if (item.id === 'hat_fedora_gold') {
      profile.character.hatStyle = equip ? 'fedora_gold' : 'panama';
    } else if (item.id === 'shirt_silk_gold') {
      profile.character.shirtStyle = equip ? 'silk_gold' : 'guayabera_white';
    } else if (item.id === 'shirt_suit_don') {
      profile.character.shirtStyle = equip ? 'suit_don' : 'guayabera_white';
    } else if (item.id === 'acc_vip_glasses') {
      profile.character.vipGlasses = equip;
      if (equip) profile.character.glasses = false;
    } else if (item.id === 'acc_gold_watch') {
      profile.character.goldWatch = equip;
    } else if (item.id === 'prop_habano') {
      profile.character.cigar = equip;
    }

    if (equip) {
      if (!profile.equippedProps.includes(item.id)) {
        profile.equippedProps.push(item.id);
      }
    } else {
      profile.equippedProps = profile.equippedProps.filter((id) => id !== item.id);
    }

    scheduleSave();
    broadcastPresenceAndRanking();
    res.json({ profile });
  });

  // Solo Mode Match/Round Persistence (Bounded Server Validation)
  app.post('/api/solo/record', (req: Request, res: Response) => {
    if (!verifySameOrigin(req, res)) return;
    const token = parseBearerToken(req);
    if (!token || !db.tokens[token]) {
      res.status(401).json({ error: 'Sesión no válida' });
      return;
    }
    const profile = db.profiles[db.tokens[token]];
    const rawPoints = Number(req.body?.pointsEarned ?? 0);
    const rawBankrollDelta = Number(req.body?.bankrollDelta ?? 0);
    const matchFinished = Boolean(req.body?.matchFinished);
    const matchWon = Boolean(req.body?.matchWon);

    if (!Number.isFinite(rawPoints) || !Number.isFinite(rawBankrollDelta)) {
      res.status(400).json({ error: 'Datos inválidos' });
      return;
    }

    const safePoints = Math.max(0, Math.min(350, Math.round(rawPoints)));
    const safeDelta = Math.max(-600, Math.min(2500, Math.round(rawBankrollDelta)));

    profile.points += safePoints;
    profile.bankroll = Math.max(100, profile.bankroll + safeDelta);
    if (matchFinished) {
      profile.gamesPlayed += 1;
      if (matchWon) profile.wins += 1;
    }

    scheduleSave();
    broadcastPresenceAndRanking();
    res.json({ profile, ranking: getRankingList() });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = msg.type;
      if (type === 'hello') {
        const token =
          typeof msg.sessionToken === 'string' ? msg.sessionToken : undefined;
        if (!token || !db.tokens[token]) {
          ws.send(JSON.stringify({ type: 'error', message: 'Sesión expirada' }));
          return;
        }
        const playerId = db.tokens[token];
        socketToPlayer.set(ws, playerId);
        if (!onlineSockets.has(playerId)) {
          onlineSockets.set(playerId, new Set());
        }
        onlineSockets.get(playerId)!.add(ws);

        ws.send(
          JSON.stringify({
            type: 'lobby:update',
            onlineCount: getOnlineCount(),
            ...getQueueCounts(),
            ranking: getRankingList(),
          })
        );
        broadcastPresenceAndRanking();
        return;
      }

      const playerId = socketToPlayer.get(ws);
      if (!playerId) return;
      const profile = db.profiles[playerId];
      if (!profile) return;

      if (type === 'queue:join') {
        if (playerRoomMap.has(playerId)) return;
        const stake = Number(msg.stake ?? 60);
        const safeStake = [60, 120, 200].includes(stake) ? stake : 60;
        const format: MultiplayerFormat = msg.format === '2v2' ? '2v2' : '1v1';
        const existingIdx = matchmakingQueue.findIndex((q) => q.playerId === playerId);
        if (existingIdx !== -1) matchmakingQueue.splice(existingIdx, 1);
        matchmakingQueue.push({ playerId, stake: safeStake, format });
        broadcastPresenceAndRanking();
        tryMatchmake();
        return;
      }

      if (type === 'queue:leave') {
        const idx = matchmakingQueue.findIndex((q) => q.playerId === playerId);
        if (idx !== -1) {
          matchmakingQueue.splice(idx, 1);
          broadcastPresenceAndRanking();
        }
        return;
      }

      const roomId = playerRoomMap.get(playerId);
      if (!roomId) return;
      const room = rooms.get(roomId);
      if (!room) return;

      const mySeatIdx = room.playerIds.indexOf(playerId);
      const nextSeatId = room.playerIds[(mySeatIdx + 1) % room.playerIds.length];
      const oppIds = getOpponentIds(room, playerId);
      const primaryOppId = oppIds[0];
      const me = room.players[playerId];
      const primaryOpp = room.players[primaryOppId];

      const emitCustomSpeech = (speakerId: string, text: string, isEmpingao: boolean) => {
        for (const pid of room.playerIds) {
          sendToPlayer(pid, {
            type: 'room:speech',
            speaker: pid === speakerId ? 'player' : 'rival',
            text,
            isEmpingao,
          });
        }
      };

      const emitSpeech = (speakerId: string, event: SlangEvent, forceEmp = false) => {
        const emp = room.players[speakerId].empingue;
        const text = pickCubanLine(event, forceEmp ? Math.max(70, emp) : emp);
        emitCustomSpeech(speakerId, text, emp >= 55 || forceEmp);
      };

      if (type === 'game:leave') {
        if (room.phase === 'playing') {
          const oppTeam = getPlayerTeam(room, playerId) === 'A' ? 'B' : 'A';
          finishMultiplayerRound(room, oppTeam, 'disconnect', false);
        }
        for (const pid of room.playerIds) {
          playerRoomMap.delete(pid);
        }
        rooms.delete(roomId);
        return;
      }

      if (type === 'game:beer') {
        const freeBeer = profile.ownedItems.includes('skill_higado_acero');
        const cost = freeBeer ? 0 : profile.bankroll >= 15 ? 15 : 0;
        profile.bankroll -= cost;
        me.beersDrunk += 1;
        const auraGain =
          (freeBeer ? 30 : 22) +
          (profile.ownedItems.includes('prop_tarro_maestro') ? 8 : 0);
        me.aura = Math.min(100, me.aura + auraGain);
        me.empingue = Math.min(100, me.empingue + 24);
        syncRoomAuraReveals(room, playerId);
        emitSpeech(playerId, 'drink', me.empingue >= 50);
        scheduleSave();
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:empingue') {
        me.empingue = Math.min(100, me.empingue + 15);
        emitSpeech(playerId, 'empingue', true);
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:raise') {
        if (room.phase !== 'playing' || profile.bankroll < 50) return;
        const oppProf = db.profiles[primaryOppId];
        const oppContribution = Math.min(50, oppProf.bankroll);
        profile.bankroll -= 50;
        oppProf.bankroll -= oppContribution;
        room.pot += 50 + oppContribution;
        me.empingue = Math.min(100, me.empingue + 8);
        room.statusText = `${profile.name} subió la apuesta +$50`;
        scheduleSave();
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:nextRound') {
        if (room.phase !== 'roundOver') return;
        room.readyNext.add(playerId);
        if (room.readyNext.size >= room.playerIds.length) {
          room.roundNumber += 1;
          dealMultiplayerRound(room);
          broadcastRoomState(room);
        } else {
          room.statusText = `${profile.name} listo (${room.readyNext.size}/${room.playerIds.length})...`;
          broadcastRoomState(room);
        }
        return;
      }

      if (room.phase !== 'playing' || room.turnPlayerId !== playerId) return;

      if (type === 'game:play') {
        const tileId = typeof msg.tileId === 'string' ? msg.tileId : '';
        const side = msg.side === 'left' || msg.side === 'right' ? (msg.side as PlaySide) : null;
        if (!side) return;

        const tile = me.hand.find((t) => t.id === tileId);
        if (!tile) return;
        const validSides = getValidSides(tile, room.board);
        if (!validSides.includes(side)) return;

        const wasCapicua =
          me.hand.length === 1 &&
          room.board.placed.length > 0 &&
          validSides.length === 2;

        me.hand = me.hand.filter((t) => t.id !== tile.id);
        for (const pid of room.playerIds) {
          room.players[pid].revealedIds = room.players[pid].revealedIds.filter(
            (id) => id !== tile.id
          );
        }
        room.placedSeatByTileId[tile.id] = mySeatIdx;
        room.board = applyTileToBoard(tile, side, room.board, 'player');
        room.consecutivePasses = 0;

        if (tile.isDouble) {
          me.empingue = Math.min(100, me.empingue + 10);
          if (me.aura >= 40 && me.hand.length > 0) {
            primaryOpp.rattled = true;
            const hidden = primaryOpp.hand.find((t) => !me.revealedIds.includes(t.id));
            if (hidden) me.revealedIds.push(hidden.id);
          }
          emitSpeech(playerId, 'double', me.empingue >= 45);
        } else if (me.empingue >= 35 || Math.random() < 0.6) {
          emitSpeech(playerId, 'slam', false);
        }

        if (me.hand.length === 0) {
          emitSpeech(playerId, 'win', true);
          const myTeam = getPlayerTeam(room, playerId);
          finishMultiplayerRound(room, myTeam, 'domino', wasCapicua, tile.isDouble, playerId);
          return;
        }

        // Check blocked (nobody can play)
        const allBlocked =
          room.pozo.length === 0 &&
          room.playerIds.every((pid) => !hasAnyValidMove(room.players[pid].hand, room.board));
        if (allBlocked) {
          emitCustomSpeech(playerId, '¡SE TRANCÓ ESTA PINGA!', true);
          room.statusText = '¡SE TRANCÓ ESTA PINGA! Contando puntos...';
          finishMultiplayerRound(room, resolveTrancadoTeam(room), 'trancado', false);
          return;
        }

        room.turnPlayerId = nextSeatId;
        room.statusText = `Turno de ${db.profiles[nextSeatId].name}`;
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:draw') {
        // Pozo draw disabled by rule: players pass if they have no playable tile
        return;
      }

      if (type === 'game:pass') {
        if (hasAnyValidMove(me.hand, room.board)) return;
        room.consecutivePasses += 1;
        const allBlocked = room.playerIds.every(
          (pid) => !hasAnyValidMove(room.players[pid].hand, room.board)
        );
        if (allBlocked || room.consecutivePasses >= room.playerIds.length) {
          emitCustomSpeech(playerId, '¡SE TRANCÓ ESTA PINGA!', true);
          room.statusText = '¡SE TRANCÓ ESTA PINGA! Contando puntos...';
          finishMultiplayerRound(room, resolveTrancadoTeam(room), 'trancado', false);
          return;
        }
        emitCustomSpeech(playerId, 'Paso, no llevo', false);
        room.turnPlayerId = nextSeatId;
        room.statusText = `${profile.name} pasó · Turno de ${db.profiles[nextSeatId].name}`;
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:swapTile') {
        if (!profile.ownedItems.includes('skill_tranca_maestra') || me.swapUsed) {
          return;
        }
        const hidden = primaryOpp.hand.find((t) => !me.revealedIds.includes(t.id));
        if (hidden) {
          me.revealedIds.push(hidden.id);
        }
        me.swapUsed = true;
        room.statusText = `${profile.name} usó Tranca Maestra y vio 1 ficha rival`;
        broadcastRoomState(room);
        return;
      }

      if (type === 'game:intimidate') {
        if (me.aura < 85 || me.intimidateUsed) return;
        me.intimidateUsed = true;
        primaryOpp.rattled = true;
        me.empingue = 100;
        room.pot += 50;
        for (let i = 0; i < 2; i++) {
          const hidden = primaryOpp.hand.find((t) => !me.revealedIds.includes(t.id));
          if (hidden) me.revealedIds.push(hidden.id);
        }
        emitSpeech(playerId, 'intimidate', true);
        room.statusText = `${profile.name} intimidó a la mesa (+$50)`;
        broadcastRoomState(room);
      }
    });

    ws.on('close', () => {
      const playerId = socketToPlayer.get(ws);
      socketToPlayer.delete(ws);
      if (!playerId) return;

      const set = onlineSockets.get(playerId);
      if (set) {
        set.delete(ws);
        if (set.size === 0) onlineSockets.delete(playerId);
      }

      const qIdx = matchmakingQueue.findIndex((q) => q.playerId === playerId);
      if (qIdx !== -1) matchmakingQueue.splice(qIdx, 1);

      // If no other sockets for this player, clean up active room
      if (!onlineSockets.has(playerId)) {
        const roomId = playerRoomMap.get(playerId);
        if (roomId) {
          const room = rooms.get(roomId);
          if (room) {
            if (room.phase === 'playing') {
              const oppTeam = getPlayerTeam(room, playerId) === 'A' ? 'B' : 'A';
              finishMultiplayerRound(room, oppTeam, 'disconnect', false);
            }
            for (const pid of room.playerIds) {
              playerRoomMap.delete(pid);
            }
            rooms.delete(roomId);
          }
        }
      }

      broadcastPresenceAndRanking();
    });
  });

  // Avoid unused import warning while keeping AI helper available
  void chooseRivalMove;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Domino Bravo 3D server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
