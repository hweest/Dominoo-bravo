import { useCallback, useEffect, useRef, useState } from 'react';
import { CharacterStudioModal } from './components/CharacterStudioModal';
import { GameHUD } from './components/GameHUD';
import { RankingModal } from './components/RankingModal';
import { RoundModal } from './components/RoundModal';
import { ShopModal } from './components/ShopModal';
import { TitleOverlay } from './components/TitleOverlay';
import { soundEngine } from './game/audio';
import { pickCubanLine, SlangEvent } from './game/cubanSlang';
import {
  applyTileToBoard,
  chooseRivalMove,
  createDominoSet,
  createEmptyBoard,
  findRecommendedMove,
  getValidSides,
  hasAnyValidMove,
  shuffleTiles,
  sumPips,
} from './game/dominoEngine';
import { DominoScene } from './game/DominoScene';
import {
  BoardState,
  CameraPreset,
  CharacterConfig,
  DEFAULT_CHARACTER,
  DominoTile,
  GameMode,
  GameSnapshot,
  getAuraTier,
  MultiplayerFormat,
  PlayerProfile,
  PlaySide,
  RankingEntry,
  RIVAL_PROFILES,
  RivalProfile,
  RoundSummary,
  SpeechBubble,
  TableSeatInfo,
} from './game/types';

interface InternalEngineState {
  mode: GameMode;
  matchFormat: MultiplayerFormat;
  phase: GameSnapshot['phase'];
  turn: 'player' | 'rival';
  playerHand: DominoTile[];
  rivalHand: DominoTile[];
  rivalTileCount: number;
  revealedRivalTiles: DominoTile[];
  revealedRivalIds: string[];
  pozo: DominoTile[];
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
  intimidateUsedThisRound: boolean;
  swapUsedThisRound: boolean;
  rivalRattled: boolean;
  consecutivePasses: number;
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

function createTitleBoard(): BoardState {
  let b = createEmptyBoard();
  const sample: [number, number, PlaySide][] = [
    [6, 6, 'right'],
    [6, 4, 'right'],
    [4, 4, 'right'],
    [4, 2, 'right'],
    [6, 3, 'left'],
    [3, 5, 'left'],
    [5, 5, 'left'],
  ];
  for (const [x, y, side] of sample) {
    b = applyTileToBoard(
      { id: `${x}-${y}`, a: x, b: y, isDouble: x === y, pipSum: x + y },
      side,
      b,
      'player'
    );
  }
  return b;
}

function makeInitialState(
  rival: RivalProfile,
  character: CharacterConfig,
  bankroll = 500,
  ownedItems: string[] = [],
  equippedProps: string[] = []
): InternalEngineState {
  return {
    mode: 'solo',
    matchFormat: '1v1',
    phase: 'title',
    turn: 'player',
    playerHand: [
      { id: '6-5', a: 5, b: 6, isDouble: false, pipSum: 11 },
      { id: '5-2', a: 2, b: 5, isDouble: false, pipSum: 7 },
      { id: '3-3', a: 3, b: 3, isDouble: true, pipSum: 6 },
      { id: '4-1', a: 1, b: 4, isDouble: false, pipSum: 5 },
      { id: '2-2', a: 2, b: 2, isDouble: true, pipSum: 4 },
      { id: '1-0', a: 0, b: 1, isDouble: false, pipSum: 1 },
      { id: '0-0', a: 0, b: 0, isDouble: true, pipSum: 0 },
    ],
    rivalHand: [],
    rivalTileCount: 7,
    revealedRivalTiles: [],
    revealedRivalIds: [],
    pozo: [],
    pozoCount: 0,
    board: createTitleBoard(),
    playerScore: 0,
    rivalScore: 0,
    targetScore: 100,
    bankroll,
    currentBet: rival.buyIn,
    pot: rival.buyIn * 2,
    aura: 25,
    empingue: 20,
    beersDrunk: 2,
    roundNumber: 1,
    selectedTileId: null,
    intimidateUsedThisRound: false,
    swapUsedThisRound: false,
    rivalRattled: false,
    consecutivePasses: 0,
    statusText: 'Mesa lista',
    lastEventBanner: null,
    roundSummary: null,
    rival,
    character,
    ownedItems,
    equippedProps,
    matchWinner: null,
  };
}

function toSnapshot(s: InternalEngineState): GameSnapshot {
  const recommended =
    s.phase === 'playing' && s.turn === 'player' && s.aura >= 20
      ? findRecommendedMove(s.playerHand, s.board)
      : null;

  const revealedRivalTiles =
    s.mode === 'multiplayer'
      ? s.revealedRivalTiles
      : s.rivalHand.filter((t) => s.revealedRivalIds.includes(t.id));

  return {
    mode: s.mode,
    matchFormat: s.matchFormat,
    phase: s.phase,
    turn: s.turn,
    playerHand: s.playerHand,
    rivalTileCount: s.mode === 'multiplayer' ? s.rivalTileCount : s.rivalHand.length,
    revealedRivalTiles,
    pozoCount: s.mode === 'multiplayer' ? s.pozoCount : s.pozo.length,
    board: s.board,
    playerScore: s.playerScore,
    rivalScore: s.rivalScore,
    targetScore: s.targetScore,
    bankroll: s.bankroll,
    currentBet: s.currentBet,
    pot: s.pot,
    aura: s.aura,
    empingue: s.empingue,
    beersDrunk: s.beersDrunk,
    roundNumber: s.roundNumber,
    selectedTileId: s.selectedTileId,
    recommendedTileId: recommended ? recommended.tile.id : null,
    intimidateUsedThisRound: s.intimidateUsedThisRound,
    swapUsedThisRound: s.swapUsedThisRound,
    rivalRattled: s.rivalRattled,
    statusText: s.statusText,
    lastEventBanner: s.lastEventBanner,
    roundSummary: s.roundSummary,
    rival: s.rival,
    partner: s.partner,
    leftRival: s.leftRival,
    rightRival: s.rightRival,
    character: s.character,
    ownedItems: s.ownedItems,
    equippedProps: s.equippedProps,
    matchWinner: s.matchWinner,
  };
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<DominoScene | null>(null);
  const playerBubbleRef = useRef<HTMLDivElement | null>(null);
  const rivalBubbleRef = useRef<HTMLDivElement | null>(null);

  const sessionTokenRef = useRef<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const wsReconnectTimerRef = useRef<number>(0);

  const bannerTimeoutRef = useRef<number>(0);
  const rivalTimerRef = useRef<number>(0);
  const playerSpeechTimerRef = useRef<number>(0);
  const rivalSpeechTimerRef = useRef<number>(0);
  const bubbleIdRef = useRef<number>(1);
  const soloRoundStartBankrollRef = useRef<number>(500);

  const stateRef = useRef<InternalEngineState>(
    makeInitialState(RIVAL_PROFILES[0], DEFAULT_CHARACTER)
  );
  const [snapshot, setSnapshot] = useState<GameSnapshot>(() =>
    toSnapshot(stateRef.current)
  );
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('table');
  const [muted, setMuted] = useState(false);
  const [playerBubble, setPlayerBubble] = useState<SpeechBubble | null>(null);
  const [rivalBubble, setRivalBubble] = useState<SpeechBubble | null>(null);

  // Persistent Player Profile, Online Presence, Shop & Ranking UI State
  const [playerId, setPlayerId] = useState<string>('');
  const [points, setPoints] = useState<number>(0);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [queueCount, setQueueCount] = useState<number>(0);
  const [queue1v1Count, setQueue1v1Count] = useState<number>(0);
  const [queue2v2Count, setQueue2v2Count] = useState<number>(0);
  const [ranking, setRanking] = useState<RankingEntry[]>([]);
  const [multiplayerStake, setMultiplayerStake] = useState<number>(60);
  const [multiplayerFormat, setMultiplayerFormat] = useState<MultiplayerFormat>('1v1');
  const [waitingNextRound, setWaitingNextRound] = useState<boolean>(false);

  const [shopOpen, setShopOpen] = useState<boolean>(false);
  const [shopInitialTab, setShopInitialTab] = useState<'shop' | 'inventory'>('shop');
  const [buyingItemId, setBuyingItemId] = useState<string | null>(null);
  const [equippingItemId, setEquippingItemId] = useState<string | null>(null);
  const [lastPurchasedId, setLastPurchasedId] = useState<string | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);
  const [rankingOpen, setRankingOpen] = useState<boolean>(false);

  const commitState = useCallback(() => {
    const snap = toSnapshot(stateRef.current);
    setSnapshot(snap);
    sceneRef.current?.syncState(snap);
  }, []);

  const showBubbleText = useCallback(
    (speaker: 'player' | 'rival', text: string, isEmpingao: boolean) => {
      const id = ++bubbleIdRef.current;
      const bubble: SpeechBubble = { id, speaker, text, isEmpingao };
      if (speaker === 'player') {
        setPlayerBubble(bubble);
        window.clearTimeout(playerSpeechTimerRef.current);
        playerSpeechTimerRef.current = window.setTimeout(() => {
          setPlayerBubble((cur) => (cur?.id === id ? null : cur));
        }, 3200);
      } else {
        setRivalBubble(bubble);
        window.clearTimeout(rivalSpeechTimerRef.current);
        rivalSpeechTimerRef.current = window.setTimeout(() => {
          setRivalBubble((cur) => (cur?.id === id ? null : cur));
        }, 2900);
      }
    },
    []
  );

  const sayCubanLine = useCallback(
    (speaker: 'player' | 'rival', event: SlangEvent, forceEmpingao = false) => {
      const emp = stateRef.current.empingue;
      const text = pickCubanLine(event, forceEmpingao ? Math.max(70, emp) : emp);
      showBubbleText(speaker, text, emp >= 55 || forceEmpingao);
    },
    [showBubbleText]
  );

  const flashBanner = useCallback(
    (msg: string) => {
      stateRef.current.lastEventBanner = msg;
      commitState();
      window.clearTimeout(bannerTimeoutRef.current);
      bannerTimeoutRef.current = window.setTimeout(() => {
        if (stateRef.current.lastEventBanner === msg) {
          stateRef.current.lastEventBanner = null;
          commitState();
        }
      }, 2400);
    },
    [commitState]
  );

  const applyProfileFromServer = useCallback(
    (profile: PlayerProfile) => {
      setPlayerId(profile.playerId);
      setPoints(profile.points);
      stateRef.current.character = profile.character;
      stateRef.current.ownedItems = profile.ownedItems;
      stateRef.current.equippedProps = Array.isArray(profile.equippedProps)
        ? profile.equippedProps
        : profile.ownedItems;
      if (
        stateRef.current.phase === 'title' ||
        stateRef.current.phase === 'studio' ||
        stateRef.current.phase === 'matchmaking' ||
        stateRef.current.mode === 'multiplayer'
      ) {
        stateRef.current.bankroll = profile.bankroll;
      }
      commitState();
    },
    [commitState]
  );

  const syncProfileWithServer = useCallback(
    async (charToSave?: CharacterConfig) => {
      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (sessionTokenRef.current) {
          headers.Authorization = `Bearer ${sessionTokenRef.current}`;
        }
        const res = await fetch('/api/profile/sync', {
          method: 'POST',
          headers,
          credentials: 'include',
          body: JSON.stringify(charToSave ? { character: charToSave } : {}),
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data.sessionToken) {
          sessionTokenRef.current = data.sessionToken;
        }
        if (typeof data.onlineCount === 'number') setOnlineCount(data.onlineCount);
        if (Array.isArray(data.ranking)) setRanking(data.ranking);
        if (data.profile) applyProfileFromServer(data.profile as PlayerProfile);
        return data.sessionToken as string | undefined;
      } catch {
        return null;
      }
    },
    [applyProfileFromServer]
  );

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  // Boot: Sync profile + Connect auto-reconnecting WebSocket
  useEffect(() => {
    let cancelled = false;

    const connectWs = (token: string) => {
      if (cancelled) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'hello', sessionToken: token }));
      };

      ws.onmessage = (ev) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(ev.data));
        } catch {
          return;
        }

        if (msg.type === 'lobby:update') {
          if (typeof msg.onlineCount === 'number') setOnlineCount(msg.onlineCount);
          if (typeof msg.queueCount === 'number') setQueueCount(msg.queueCount);
          if (typeof msg.queue1v1Count === 'number') setQueue1v1Count(msg.queue1v1Count);
          if (typeof msg.queue2v2Count === 'number') setQueue2v2Count(msg.queue2v2Count);
          if (Array.isArray(msg.ranking)) setRanking(msg.ranking as RankingEntry[]);
          return;
        }

        if (msg.type === 'room:speech') {
          const speaker = msg.speaker === 'rival' ? 'rival' : 'player';
          const text = typeof msg.text === 'string' ? msg.text : '';
          const isEmp = Boolean(msg.isEmpingao);
          if (text) showBubbleText(speaker, text, isEmp);
          return;
        }

        if (msg.type === 'room:state') {
          const prev = stateRef.current;
          const nextBoard = msg.board as BoardState;
          const prevPlaced = prev.board.placed.length;
          const nextPlaced = nextBoard.placed.length;
          const nextRound = Number(msg.roundNumber ?? 1);
          const nextPhase = msg.phase as GameSnapshot['phase'];
          const nextBeers = Number(msg.beersDrunk ?? 0);

          if (nextPlaced > prevPlaced && nextRound === prev.roundNumber) {
            const latest = nextBoard.placed[nextPlaced - 1];
            soundEngine.playTileSlam(latest.tile.isDouble, Number(msg.aura ?? 15));
            sceneRef.current?.triggerImpactJuice(
              latest.tile.isDouble || Number(msg.aura ?? 0) >= 60
            );
          }
          if (nextBeers > prev.beersDrunk) {
            soundEngine.playBeerDrink(getAuraTier(Number(msg.aura ?? 15)).tier);
          }
          let trancadoBanner: string | null =
            nextPhase === 'playing' && prev.phase !== 'playing'
              ? null
              : prev.lastEventBanner;
          if (
            (nextPhase === 'roundOver' || nextPhase === 'gameOver') &&
            prev.phase === 'playing'
          ) {
            const summary = msg.roundSummary as RoundSummary | null;
            if (summary?.reason === 'trancado') {
              trancadoBanner = summary.trancadoMessage ?? '¡SE TRANCÓ ESTA PINGA!';
            }
            if (summary?.winner === 'player') {
              soundEngine.playWinHand(summary.isCapicua);
            } else if (summary?.winner === 'rival') {
              soundEngine.playLoseHand();
            }
            setWaitingNextRound(false);
          }

          if (prev.phase === 'matchmaking' || prev.phase === 'title') {
            setPlayerBubble(null);
            setRivalBubble(null);
            sceneRef.current?.setCameraPreset('table');
            setCameraPreset('table');
          }

          const prof = msg.profile as PlayerProfile | undefined;
          if (prof) {
            setPoints(prof.points);
          }

          const playerHand = msg.playerHand as DominoTile[];
          const stillSelected = playerHand.some(
            (t) => t.id === prev.selectedTileId
          )
            ? prev.selectedTileId
            : null;

          // Keep paused modal visible only if player paused locally during playing
          const effectivePhase =
            prev.phase === 'paused' && nextPhase === 'playing'
              ? 'paused'
              : nextPhase;

          stateRef.current = {
            ...prev,
            mode: 'multiplayer',
            matchFormat: msg.matchFormat === '2v2' ? '2v2' : '1v1',
            phase: effectivePhase,
            turn: msg.turn as 'player' | 'rival',
            playerHand,
            rivalHand: [],
            rivalTileCount: Number(msg.rivalTileCount ?? 0),
            revealedRivalTiles: (msg.revealedRivalTiles as DominoTile[]) ?? [],
            revealedRivalIds: [],
            pozo: [],
            pozoCount: Number(msg.pozoCount ?? 0),
            board: nextBoard,
            playerScore: Number(msg.playerScore ?? 0),
            rivalScore: Number(msg.rivalScore ?? 0),
            targetScore: Number(msg.targetScore ?? 100),
            bankroll: Number(msg.bankroll ?? prev.bankroll),
            currentBet: Number(msg.currentBet ?? 60),
            pot: Number(msg.pot ?? 0),
            aura: Number(msg.aura ?? 15),
            empingue: Number(msg.empingue ?? 10),
            beersDrunk: nextBeers,
            roundNumber: nextRound,
            selectedTileId: stillSelected,
            intimidateUsedThisRound: Boolean(msg.intimidateUsedThisRound),
            swapUsedThisRound: Boolean(msg.swapUsedThisRound),
            rivalRattled: Boolean(msg.rivalRattled),
            statusText: String(msg.statusText ?? ''),
            lastEventBanner: trancadoBanner,
            roundSummary: (msg.roundSummary as RoundSummary | null) ?? null,
            rival: (msg.rival as RivalProfile) ?? prev.rival,
            partner: (msg.partner as TableSeatInfo | undefined) ?? undefined,
            leftRival: (msg.leftRival as TableSeatInfo | undefined) ?? undefined,
            rightRival: (msg.rightRival as TableSeatInfo | undefined) ?? undefined,
            character: prof ? prof.character : prev.character,
            ownedItems: prof ? prof.ownedItems : prev.ownedItems,
            equippedProps: prof
              ? Array.isArray(prof.equippedProps)
                ? prof.equippedProps
                : prof.ownedItems
              : prev.equippedProps,
            matchWinner: (msg.matchWinner as 'player' | 'rival' | null) ?? null,
          };
          commitState();
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        window.clearTimeout(wsReconnectTimerRef.current);
        wsReconnectTimerRef.current = window.setTimeout(() => {
          if (sessionTokenRef.current) {
            connectWs(sessionTokenRef.current);
          }
        }, 2000);
      };
    };

    syncProfileWithServer().then((token) => {
      if (token && !cancelled) {
        connectWs(token);
      }
    });

    return () => {
      cancelled = true;
      window.clearTimeout(wsReconnectTimerRef.current);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [commitState, showBubbleText, syncProfileWithServer]);

  const recordSoloResult = useCallback(
    async (
      pointsEarned: number,
      bankrollDelta: number,
      matchFinished: boolean,
      matchWon: boolean
    ) => {
      if (!sessionTokenRef.current) return;
      try {
        const res = await fetch('/api/solo/record', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionTokenRef.current}`,
          },
          credentials: 'include',
          body: JSON.stringify({
            pointsEarned,
            bankrollDelta,
            matchFinished,
            matchWon,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.profile) {
          setPoints(data.profile.points);
          stateRef.current.bankroll = data.profile.bankroll;
          commitState();
        }
        if (Array.isArray(data.ranking)) {
          setRanking(data.ranking);
        }
      } catch {
        // Ignore transient offline error
      }
    },
    [commitState]
  );

  const syncAuraReveals = useCallback((s: InternalEngineState) => {
    const eagleBonus = s.ownedItems.includes('skill_vista_aguila') ? 1 : 0;
    const targetRevealCount =
      (s.aura >= 85 ? 3 : s.aura >= 60 ? 2 : s.aura >= 40 ? 1 : 0) + eagleBonus;
    while (
      s.revealedRivalIds.length < targetRevealCount &&
      s.revealedRivalIds.length < s.rivalHand.length
    ) {
      const hidden = s.rivalHand.find(
        (t) => !s.revealedRivalIds.includes(t.id)
      );
      if (!hidden) break;
      s.revealedRivalIds.push(hidden.id);
    }
  }, []);

  const finishRound = useCallback(
    (
      winner: 'player' | 'rival' | 'tie',
      reason: RoundSummary['reason'],
      isCapicua: boolean,
      doubleFinishBonus = false
    ) => {
      const s = stateRef.current;
      window.clearTimeout(rivalTimerRef.current);

      const playerPips = sumPips(s.playerHand);
      const rivalPips = sumPips(s.rivalHand);

      let pointsAwarded = 0;
      if (winner === 'player') {
        const heavyMult =
          doubleFinishBonus && s.ownedItems.includes('skill_mano_pesada')
            ? 1.25
            : 1;
        pointsAwarded = Math.round(
          rivalPips * (isCapicua ? 2 : 1) * heavyMult
        );
        s.playerScore += pointsAwarded;
      } else if (winner === 'rival') {
        pointsAwarded = playerPips * (isCapicua ? 2 : 1);
        s.rivalScore += pointsAwarded;
      }

      const auraTier = getAuraTier(s.aura);
      const imperialBonus = s.ownedItems.includes('prop_marfil_imperial')
        ? 0.1
        : 0;
      const basePot = s.pot;
      const totalPayout =
        winner === 'player'
          ? Math.round(basePot * (auraTier.payoutMultiplier + imperialBonus))
          : winner === 'tie'
          ? Math.round(basePot / 2)
          : 0;
      const auraBonus =
        winner === 'player' ? Math.max(0, totalPayout - basePot) : 0;

      if (winner === 'player') {
        s.bankroll += totalPayout;
        soundEngine.playWinHand(isCapicua);
        if (reason === 'trancado') {
          showBubbleText('player', '¡SE TRANCÓ ESTA PINGA!', true);
        } else {
          sayCubanLine('player', 'win', true);
        }
      } else if (winner === 'tie') {
        s.bankroll += totalPayout;
        if (reason === 'trancado') {
          showBubbleText('player', '¡SE TRANCÓ ESTA PINGA!', true);
        }
      } else {
        soundEngine.playLoseHand();
        if (reason === 'trancado') {
          showBubbleText('player', '¡SE TRANCÓ ESTA PINGA!', true);
        } else {
          sayCubanLine('player', 'lose', s.empingue >= 40);
        }
      }

      if (reason === 'trancado') {
        s.lastEventBanner = '¡SE TRANCÓ ESTA PINGA! Contando pintas...';
      }

      s.roundSummary = {
        winner,
        reason,
        isCapicua,
        playerRemainingPips: playerPips,
        rivalRemainingPips: rivalPips,
        pointsAwarded,
        basePot,
        auraBonus,
        totalPayout,
        trancadoMessage:
          reason === 'trancado' ? '¡SE TRANCÓ ESTA PINGA!' : undefined,
        seatBreakdown:
          reason === 'trancado'
            ? [
                {
                  name: s.character.name.trim() || 'El Asere',
                  team: 'A',
                  pips: playerPips,
                  isYou: true,
                },
                {
                  name: s.rival.name,
                  team: 'B',
                  pips: rivalPips,
                },
              ]
            : undefined,
      };

      let matchFinished = false;
      let matchWon = false;
      if (s.playerScore >= s.targetScore) {
        s.phase = 'gameOver';
        s.matchWinner = 'player';
        matchFinished = true;
        matchWon = true;
      } else if (s.rivalScore >= s.targetScore || s.bankroll < 20) {
        s.phase = 'gameOver';
        s.matchWinner = 'rival';
        matchFinished = true;
        matchWon = false;
      } else {
        s.phase = 'roundOver';
      }

      const delta = s.bankroll - soloRoundStartBankrollRef.current;
      soloRoundStartBankrollRef.current = s.bankroll;
      void recordSoloResult(
        winner === 'player' ? pointsAwarded : 0,
        delta,
        matchFinished,
        matchWon
      );

      commitState();
    },
    [commitState, recordSoloResult, sayCubanLine, showBubbleText]
  );

  const checkBlockedOrEnd = useCallback((): boolean => {
    const s = stateRef.current;
    const playerCan = hasAnyValidMove(s.playerHand, s.board);
    const rivalCan = hasAnyValidMove(s.rivalHand, s.board);
    if (!playerCan && !rivalCan) {
      const pSum = sumPips(s.playerHand);
      const rSum = sumPips(s.rivalHand);
      const winner = pSum < rSum ? 'player' : rSum < pSum ? 'rival' : 'tie';
      finishRound(winner, 'trancado', false);
      return true;
    }
    return false;
  }, [finishRound]);

  const scheduleRivalTurn = useCallback(() => {
    window.clearTimeout(rivalTimerRef.current);
    rivalTimerRef.current = window.setTimeout(() => {
      const s = stateRef.current;
      if (s.mode !== 'solo' || s.phase !== 'playing' || s.turn !== 'rival') {
        return;
      }

      const move = chooseRivalMove(
        s.rivalHand,
        s.board,
        s.rival.difficulty,
        s.rivalRattled
      );

      if (move) {
        const { tile, side } = move;
        s.rivalHand = s.rivalHand.filter((t) => t.id !== tile.id);
        s.revealedRivalIds = s.revealedRivalIds.filter((id) => id !== tile.id);
        s.board = applyTileToBoard(tile, side, s.board, 'rival');
        s.consecutivePasses = 0;
        soundEngine.playTileSlam(tile.isDouble, 10);
        sceneRef.current?.triggerImpactJuice(tile.isDouble);

        if (Math.random() < 0.55) {
          sayCubanLine('rival', 'rivalPlay', false);
        }

        if (s.rivalHand.length === 0) {
          finishRound('rival', 'domino', false);
          return;
        }

        s.turn = 'player';
        const playerCan = hasAnyValidMove(s.playerHand, s.board);
        s.statusText = playerCan
          ? `Tu turno · Puntas ${s.board.leftEnd} y ${s.board.rightEnd}`
          : 'No llevas ficha — pasa turno';
        commitState();
        checkBlockedOrEnd();
      } else {
        s.consecutivePasses += 1;
        s.turn = 'player';
        s.statusText = `${s.rival.name} pasó · Tu turno`;
        showBubbleText('rival', 'Paso, no llevo', false);
        flashBanner(`${s.rival.name} pasa turno`);
        commitState();
        checkBlockedOrEnd();
      }
    }, 820);
  }, [
    checkBlockedOrEnd,
    commitState,
    finishRound,
    flashBanner,
    sayCubanLine,
    showBubbleText,
  ]);

  const executePlayerMove = useCallback(
    (tile: DominoTile, side: PlaySide) => {
      const s = stateRef.current;
      if (s.phase !== 'playing' || s.turn !== 'player') return;

      const validSides = getValidSides(tile, s.board);
      if (!validSides.includes(side)) return;

      if (s.mode === 'multiplayer') {
        s.selectedTileId = null;
        commitState();
        sendWs({ type: 'game:play', tileId: tile.id, side });
        return;
      }

      const wasCapicuaCandidate =
        s.playerHand.length === 1 &&
        s.board.placed.length > 0 &&
        validSides.length === 2;

      s.playerHand = s.playerHand.filter((t) => t.id !== tile.id);
      s.selectedTileId = null;
      s.board = applyTileToBoard(tile, side, s.board, 'player');
      s.consecutivePasses = 0;

      if (tile.isDouble) {
        s.empingue = Math.min(100, s.empingue + 10);
      }

      const heavy = tile.isDouble || s.aura >= 60;
      soundEngine.playTileSlam(tile.isDouble, s.aura);
      sceneRef.current?.triggerImpactJuice(heavy);

      if (tile.isDouble) {
        sayCubanLine('player', 'double', s.empingue >= 45);
      } else if (s.empingue >= 35 || Math.random() < 0.65) {
        sayCubanLine('player', 'slam', false);
      }

      if (tile.isDouble && s.aura >= 40 && s.playerHand.length > 0) {
        s.rivalRattled = true;
        const hidden = s.rivalHand.find(
          (t) => !s.revealedRivalIds.includes(t.id)
        );
        if (hidden) {
          s.revealedRivalIds.push(hidden.id);
        }
        flashBanner('¡Golpe Duro! Doble en mesa · Rival tambaleado');
      }

      if (s.playerHand.length === 0) {
        finishRound('player', 'domino', wasCapicuaCandidate, tile.isDouble);
        return;
      }

      s.turn = 'rival';
      s.statusText = `Turno de ${s.rival.name}...`;
      commitState();

      if (!checkBlockedOrEnd()) {
        scheduleRivalTurn();
      }
    },
    [
      checkBlockedOrEnd,
      commitState,
      finishRound,
      flashBanner,
      sayCubanLine,
      scheduleRivalTurn,
      sendWs,
    ]
  );

  const handleSelectTile = useCallback(
    (tileId: string) => {
      const s = stateRef.current;
      if (s.phase !== 'playing' || s.turn !== 'player') return;

      const tile = s.playerHand.find((t) => t.id === tileId);
      if (!tile) return;

      const validSides = getValidSides(tile, s.board);
      if (validSides.length === 0) {
        soundEngine.playTileHover();
        s.selectedTileId = s.ownedItems.includes('skill_tranca_maestra') && !s.swapUsedThisRound
          ? tileId
          : null;
        s.statusText =
          s.board.placed.length === 0
            ? 'Elige una ficha para abrir'
            : `No conecta (${tile.a}-${tile.b}). Necesitas ${s.board.leftEnd} o ${s.board.rightEnd}.`;
        commitState();
        return;
      }

      if (s.selectedTileId === tileId && validSides.length === 1) {
        executePlayerMove(tile, validSides[0]);
        return;
      }

      soundEngine.playTileHover();
      s.selectedTileId = tileId;
      s.statusText =
        validSides.length === 1
          ? `Ficha [${tile.a}|${tile.b}] lista · Clic en mesa o en Tirar`
          : `Ficha [${tile.a}|${tile.b}] · Elige Izquierda o Derecha en la mesa`;
      commitState();
    },
    [commitState, executePlayerMove]
  );

  const handlePlaySide = useCallback(
    (side: PlaySide) => {
      const s = stateRef.current;
      if (!s.selectedTileId) return;
      const tile = s.playerHand.find((t) => t.id === s.selectedTileId);
      if (!tile) return;
      executePlayerMove(tile, side);
    },
    [executePlayerMove]
  );

  const handleDrawPozo = useCallback(() => {
    // Pozo drawing removed: players pass when they have no valid move
  }, []);

  const handlePassTurn = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.turn !== 'player') return;
    if (s.mode === 'multiplayer') {
      sendWs({ type: 'game:pass' });
      return;
    }
    if (hasAnyValidMove(s.playerHand, s.board)) return;

    s.consecutivePasses += 1;
    s.turn = 'rival';
    s.statusText = `Pasaste turno · Turno de ${s.rival.name}`;
    showBubbleText('player', 'Paso, no llevo', false);
    commitState();

    if (!checkBlockedOrEnd()) {
      scheduleRivalTurn();
    }
  }, [checkBlockedOrEnd, commitState, scheduleRivalTurn, sendWs, showBubbleText]);

  const handleSwapTile = useCallback(() => {
    const s = stateRef.current;
    if (
      s.phase !== 'playing' ||
      s.turn !== 'player' ||
      !s.ownedItems.includes('skill_tranca_maestra') ||
      s.swapUsedThisRound
    ) {
      return;
    }
    if (s.mode === 'multiplayer') {
      sendWs({ type: 'game:swapTile' });
      return;
    }
    const hidden = s.rivalHand.find((t) => !s.revealedRivalIds.includes(t.id));
    if (hidden) {
      s.revealedRivalIds.push(hidden.id);
      flashBanner(`Tranca Maestra: viste [${hidden.a}|${hidden.b}] del rival`);
    } else {
      flashBanner('Tranca Maestra: ya ves todas las fichas del rival');
    }
    s.swapUsedThisRound = true;
    soundEngine.playTileHover();
    commitState();
  }, [commitState, flashBanner, sendWs]);

  const handleDrinkBeer = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing' && s.phase !== 'betting') return;
    if (s.mode === 'multiplayer') {
      sendWs({ type: 'game:beer' });
      return;
    }

    const freeBeer = s.ownedItems.includes('skill_higado_acero');
    const cost = freeBeer ? 0 : s.bankroll >= 15 ? 15 : 0;
    s.bankroll -= cost;
    s.beersDrunk += 1;
    const prevTier = getAuraTier(s.aura).tier;
    const auraGain =
      (freeBeer ? 30 : 22) +
      (s.ownedItems.includes('prop_tarro_maestro') ? 8 : 0);
    s.aura = Math.min(100, s.aura + auraGain);
    s.empingue = Math.min(100, s.empingue + 24);
    const nextTier = getAuraTier(s.aura);

    syncAuraReveals(s);
    soundEngine.playBeerDrink(nextTier.tier);
    sayCubanLine('player', 'drink', s.empingue >= 50);

    if (nextTier.tier > prevTier) {
      flashBanner(
        `¡Aura Nivel ${nextTier.tier}: ${nextTier.name}! (${nextTier.perkSummary})`
      );
    } else {
      flashBanner(
        `¡Salud! +${auraGain} Aura (${s.aura}%) · Empingue ${s.empingue}%`
      );
    }
    commitState();
  }, [commitState, flashBanner, sayCubanLine, sendWs, syncAuraReveals]);

  const handleEmpingueShout = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing') return;
    if (s.mode === 'multiplayer') {
      soundEngine.playIntimidate();
      sceneRef.current?.triggerEmpingueAnim();
      sendWs({ type: 'game:empingue' });
      return;
    }
    s.empingue = Math.min(100, s.empingue + 15);
    soundEngine.playIntimidate();
    sceneRef.current?.triggerEmpingueAnim();
    sayCubanLine('player', 'empingue', true);
    commitState();
  }, [commitState, sayCubanLine, sendWs]);

  const handleRaiseBet = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== 'playing' || s.bankroll < 50) return;
    if (s.mode === 'multiplayer') {
      soundEngine.playChipBet();
      sendWs({ type: 'game:raise' });
      return;
    }
    s.bankroll -= 50;
    s.currentBet += 50;
    s.pot += 100;
    s.empingue = Math.min(100, s.empingue + 8);
    soundEngine.playChipBet();
    flashBanner(`Subiste la apuesta +$50 · Pozo en $${s.pot}`);
    commitState();
  }, [commitState, flashBanner, sendWs]);

  const handleIntimidate = useCallback(() => {
    const s = stateRef.current;
    if (
      s.phase !== 'playing' ||
      s.turn !== 'player' ||
      s.aura < 85 ||
      s.intimidateUsedThisRound
    ) {
      return;
    }
    if (s.mode === 'multiplayer') {
      soundEngine.playIntimidate();
      sceneRef.current?.triggerEmpingueAnim();
      sendWs({ type: 'game:intimidate' });
      return;
    }
    s.intimidateUsedThisRound = true;
    s.rivalRattled = true;
    s.empingue = 100;
    s.pot += 50;

    for (let i = 0; i < 2; i++) {
      const hidden = s.rivalHand.find(
        (t) => !s.revealedRivalIds.includes(t.id)
      );
      if (hidden) s.revealedRivalIds.push(hidden.id);
    }

    soundEngine.playIntimidate();
    sceneRef.current?.triggerEmpingueAnim();
    sayCubanLine('player', 'intimidate', true);
    flashBanner('¡INTIMIDACIÓN! Rival asustado · +$50 al pozo y 2 fichas reveladas');
    commitState();
  }, [commitState, flashBanner, sayCubanLine, sendWs]);

  const dealNewRound = useCallback(
    (betAmount: number) => {
      const s = stateRef.current;
      soloRoundStartBankrollRef.current = s.bankroll;
      const actualBet = Math.min(s.bankroll, betAmount);
      s.bankroll -= actualBet;
      s.currentBet = actualBet;
      s.pot = actualBet * 2;

      const deck = shuffleTiles(createDominoSet());
      s.playerHand = deck.slice(0, 7).sort((a, b) => b.pipSum - a.pipSum);
      s.rivalHand = deck.slice(7, 14);
      s.pozo = [];
      s.revealedRivalIds = [];
      s.board = createEmptyBoard();
      s.selectedTileId = null;
      s.intimidateUsedThisRound = false;
      s.swapUsedThisRound = false;
      s.rivalRattled = false;
      s.consecutivePasses = 0;
      s.lastEventBanner = null;
      s.roundSummary = null;
      s.phase = 'playing';

      if (s.ownedItems.includes('prop_habano')) {
        s.aura = Math.min(100, s.aura + 10);
      }

      syncAuraReveals(s);
      soundEngine.playChipBet();

      let playerBestDouble = -1;
      let rivalBestDouble = -1;
      for (const t of s.playerHand) {
        if (t.isDouble && t.a > playerBestDouble) playerBestDouble = t.a;
      }
      for (const t of s.rivalHand) {
        if (t.isDouble && t.a > rivalBestDouble) rivalBestDouble = t.a;
      }

      if (rivalBestDouble > playerBestDouble) {
        s.turn = 'rival';
        s.statusText = `${s.rival.name} abre la mano con doble-${rivalBestDouble}...`;
        commitState();
        scheduleRivalTurn();
      } else {
        s.turn = 'player';
        s.statusText = 'Tu turno · Elige una ficha para abrir la mesa';
        commitState();
      }
    },
    [commitState, scheduleRivalTurn, syncAuraReveals]
  );

  const handleStartSolo = useCallback(() => {
    const s = stateRef.current;
    const fresh = makeInitialState(
      s.rival,
      s.character,
      s.bankroll,
      s.ownedItems,
      s.equippedProps
    );
    fresh.mode = 'solo';
    fresh.phase = 'betting';
    fresh.aura = 15;
    fresh.empingue = 10;
    fresh.beersDrunk = 0;
    fresh.board = createEmptyBoard();
    fresh.playerHand = [];
    fresh.rivalHand = [];
    fresh.pozo = [];
    fresh.pot = 0;
    soloRoundStartBankrollRef.current = fresh.bankroll;
    stateRef.current = fresh;
    setPlayerBubble(null);
    setRivalBubble(null);
    sceneRef.current?.setCameraPreset('table');
    setCameraPreset('table');
    commitState();
  }, [commitState]);

  const handleJoinMultiplayerQueue = useCallback(async () => {
    await syncProfileWithServer(stateRef.current.character);
    stateRef.current.phase = 'matchmaking';
    stateRef.current.mode = 'multiplayer';
    stateRef.current.matchFormat = multiplayerFormat;
    commitState();
    sendWs({
      type: 'queue:join',
      stake: multiplayerStake,
      format: multiplayerFormat,
    });
  }, [commitState, multiplayerFormat, multiplayerStake, sendWs, syncProfileWithServer]);

  const handleCancelMatchmaking = useCallback(() => {
    sendWs({ type: 'queue:leave' });
    stateRef.current.phase = 'title';
    stateRef.current.mode = 'solo';
    commitState();
  }, [commitState, sendWs]);

  const handleNextRound = useCallback(() => {
    const s = stateRef.current;
    if (s.mode === 'multiplayer') {
      setWaitingNextRound(true);
      sendWs({ type: 'game:nextRound' });
      return;
    }
    s.roundNumber += 1;
    s.phase = 'betting';
    s.board = createEmptyBoard();
    s.playerHand = [];
    s.rivalHand = [];
    s.pozo = [];
    s.pot = 0;
    s.roundSummary = null;
    commitState();
  }, [commitState, sendWs]);

  const handleRestartMatch = useCallback(() => {
    window.clearTimeout(rivalTimerRef.current);
    handleStartSolo();
  }, [handleStartSolo]);

  const handleBackToTitle = useCallback(() => {
    window.clearTimeout(rivalTimerRef.current);
    if (stateRef.current.mode === 'multiplayer') {
      sendWs({ type: 'game:leave' });
    }
    setWaitingNextRound(false);
    setPlayerBubble(null);
    setRivalBubble(null);
    stateRef.current = makeInitialState(
      stateRef.current.rival,
      stateRef.current.character,
      stateRef.current.bankroll,
      stateRef.current.ownedItems,
      stateRef.current.equippedProps
    );
    commitState();
    void syncProfileWithServer();
  }, [commitState, sendWs, syncProfileWithServer]);

  const handleSelectRival = useCallback(
    (rival: RivalProfile) => {
      stateRef.current.rival = rival;
      stateRef.current.currentBet = rival.buyIn;
      stateRef.current.pot = rival.buyIn * 2;
      commitState();
    },
    [commitState]
  );

  const handleChangeCharacter = useCallback(
    (character: CharacterConfig) => {
      stateRef.current.character = character;
      commitState();
    },
    [commitState]
  );

  const handleOpenStudio = useCallback(() => {
    stateRef.current.phase = 'studio';
    commitState();
  }, [commitState]);

  const handleSaveStudio = useCallback(async () => {
    await syncProfileWithServer(stateRef.current.character);
    stateRef.current.phase = 'title';
    commitState();
  }, [commitState, syncProfileWithServer]);

  const handleBuyShopItem = useCallback(
    async (itemId: string) => {
      if (!sessionTokenRef.current) return;
      setBuyingItemId(itemId);
      setShopError(null);
      setLastPurchasedId(null);
      try {
        const res = await fetch('/api/shop/buy', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionTokenRef.current}`,
          },
          credentials: 'include',
          body: JSON.stringify({ itemId }),
        });
        const data = await res.json();
        if (!res.ok) {
          setShopError(data.error ?? 'Error al comprar');
        } else if (data.profile) {
          applyProfileFromServer(data.profile as PlayerProfile);
          setLastPurchasedId(itemId);
          soundEngine.playChipBet();
        }
      } catch {
        setShopError('Error de conexión con la tienda');
      } finally {
        setBuyingItemId(null);
      }
    },
    [applyProfileFromServer]
  );

  const handleToggleEquipItem = useCallback(
    async (itemId: string, equip: boolean) => {
      if (!sessionTokenRef.current) return;
      setEquippingItemId(itemId);
      setShopError(null);
      try {
        const res = await fetch('/api/inventory/equip', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${sessionTokenRef.current}`,
          },
          credentials: 'include',
          body: JSON.stringify({ itemId, equip }),
        });
        const data = await res.json();
        if (!res.ok) {
          setShopError(data.error ?? 'Error al equipar');
        } else if (data.profile) {
          applyProfileFromServer(data.profile as PlayerProfile);
          soundEngine.playTileHover();
        }
      } catch {
        setShopError('Error de conexión con el inventario');
      } finally {
        setEquippingItemId(null);
      }
    },
    [applyProfileFromServer]
  );

  const handleOpenRanking = useCallback(async () => {
    setRankingOpen(true);
    try {
      const res = await fetch('/api/ranking');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.ranking)) setRanking(data.ranking);
        if (typeof data.onlineCount === 'number') setOnlineCount(data.onlineCount);
      }
    } catch {
      // Keep cached ranking
    }
  }, []);

  const handleChangeCamera = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  // Mount Three.js Scene once
  useEffect(() => {
    if (!mountRef.current) return;
    const dominoScene = new DominoScene(mountRef.current, {
      onSelectTile: (id) => handleSelectTile(id),
      onPlaySide: (side) => handlePlaySide(side),
      onDrinkBeer: () => handleDrinkBeer(),
      onDrawPozo: () => handleDrawPozo(),
    });
    sceneRef.current = dominoScene;
    dominoScene.setSpeechBubbleElements(
      playerBubbleRef.current,
      rivalBubbleRef.current
    );
    dominoScene.syncState(toSnapshot(stateRef.current));

    return () => {
      window.clearTimeout(bannerTimeoutRef.current);
      window.clearTimeout(rivalTimerRef.current);
      window.clearTimeout(playerSpeechTimerRef.current);
      window.clearTimeout(rivalSpeechTimerRef.current);
      dominoScene.dispose();
      sceneRef.current = null;
    };
  }, [handleDrinkBeer, handleDrawPozo, handlePlaySide, handleSelectTile]);

  useEffect(() => {
    sceneRef.current?.setSpeechBubbleElements(
      playerBubbleRef.current,
      rivalBubbleRef.current
    );
  });

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }

      const s = stateRef.current;
      if (s.phase === 'title' || s.phase === 'studio' || s.phase === 'matchmaking') {
        return;
      }

      if (e.key === 'Escape') {
        if (s.phase === 'playing') {
          s.phase = 'paused';
          commitState();
        } else if (s.phase === 'paused') {
          s.phase = 'playing';
          commitState();
          if (s.mode === 'solo' && s.turn === 'rival') scheduleRivalTurn();
        }
        return;
      }

      if (e.key === 'b' || e.key === 'B') {
        handleDrinkBeer();
      } else if (e.key === 'r' || e.key === 'R') {
        handleRaiseBet();
      } else if (e.key === 'e' || e.key === 'E') {
        handleEmpingueShout();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commitState,
    handleDrinkBeer,
    handleEmpingueShout,
    handleRaiseBet,
    scheduleRivalTurn,
  ]);

  const showLobbyOrMatchmaking =
    snapshot.phase === 'title' || snapshot.phase === 'matchmaking';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0d0907]">
      <div ref={mountRef} className="w-full h-full" />

      {showLobbyOrMatchmaking && (
        <TitleOverlay
          phase={snapshot.phase}
          selectedRival={snapshot.rival}
          character={snapshot.character}
          bankroll={snapshot.bankroll}
          points={points}
          ownedCount={snapshot.ownedItems.length}
          onlineCount={onlineCount}
          queueCount={queueCount}
          queue1v1Count={queue1v1Count}
          queue2v2Count={queue2v2Count}
          multiplayerStake={multiplayerStake}
          multiplayerFormat={multiplayerFormat}
          onSelectRival={handleSelectRival}
          onSelectStake={setMultiplayerStake}
          onSelectFormat={setMultiplayerFormat}
          onOpenStudio={handleOpenStudio}
          onOpenShop={() => {
            setShopError(null);
            setLastPurchasedId(null);
            setShopInitialTab('shop');
            setShopOpen(true);
          }}
          onOpenInventory={() => {
            setShopError(null);
            setLastPurchasedId(null);
            setShopInitialTab('inventory');
            setShopOpen(true);
          }}
          onOpenRanking={handleOpenRanking}
          onStartSolo={handleStartSolo}
          onJoinMultiplayerQueue={handleJoinMultiplayerQueue}
          onCancelMatchmaking={handleCancelMatchmaking}
        />
      )}

      {snapshot.phase === 'studio' && (
        <CharacterStudioModal
          character={snapshot.character}
          ownedItems={snapshot.ownedItems}
          onChangeCharacter={handleChangeCharacter}
          onRotateStudio={(delta) =>
            sceneRef.current?.rotateStudioCharacter(delta)
          }
          onSaveAndClose={handleSaveStudio}
          onOpenShop={() => {
            setShopError(null);
            setLastPurchasedId(null);
            setShopInitialTab('shop');
            setShopOpen(true);
          }}
          onOpenInventory={() => {
            setShopError(null);
            setLastPurchasedId(null);
            setShopInitialTab('inventory');
            setShopOpen(true);
          }}
        />
      )}

      {!showLobbyOrMatchmaking && snapshot.phase !== 'studio' && (
        <>
          <GameHUD
            snap={snapshot}
            cameraPreset={cameraPreset}
            muted={muted}
            playerBubble={playerBubble}
            rivalBubble={rivalBubble}
            playerBubbleRef={playerBubbleRef}
            rivalBubbleRef={rivalBubbleRef}
            onChangeCamera={handleChangeCamera}
            onDrinkBeer={handleDrinkBeer}
            onRaiseBet={handleRaiseBet}
            onDrawPozo={handleDrawPozo}
            onPassTurn={handlePassTurn}
            onPlaySide={handlePlaySide}
            onSwapTile={handleSwapTile}
            onIntimidate={handleIntimidate}
            onEmpingueShout={handleEmpingueShout}
            onToggleMute={handleToggleMute}
            onPause={() => {
              if (stateRef.current.phase === 'playing') {
                stateRef.current.phase = 'paused';
                commitState();
              }
            }}
          />

          <RoundModal
            snap={snapshot}
            waitingNextRound={waitingNextRound}
            onStartRoundWithBet={dealNewRound}
            onNextRound={handleNextRound}
            onResume={() => {
              stateRef.current.phase = 'playing';
              commitState();
              if (
                stateRef.current.mode === 'solo' &&
                stateRef.current.turn === 'rival'
              ) {
                scheduleRivalTurn();
              }
            }}
            onRestartMatch={handleRestartMatch}
            onBackToTitle={handleBackToTitle}
            onDrinkBeerBetweenRounds={handleDrinkBeer}
          />
        </>
      )}

      {shopOpen && (
        <ShopModal
          initialTab={shopInitialTab}
          bankroll={snapshot.bankroll}
          character={snapshot.character}
          ownedItems={snapshot.ownedItems}
          equippedProps={snapshot.equippedProps}
          buyingItemId={buyingItemId}
          equippingItemId={equippingItemId}
          errorMsg={shopError}
          lastPurchasedId={lastPurchasedId}
          onBuyItem={handleBuyShopItem}
          onToggleEquip={handleToggleEquipItem}
          onClose={() => setShopOpen(false)}
        />
      )}

      {rankingOpen && (
        <RankingModal
          ranking={ranking}
          currentPlayerId={playerId}
          onlineCount={onlineCount}
          onClose={() => setRankingOpen(false)}
        />
      )}
    </div>
  );
}
