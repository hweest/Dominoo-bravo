import React, { useState } from 'react';
import {
  Backpack,
  Check,
  Globe,
  Share2,
  ShoppingBag,
  Trophy,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  CharacterConfig,
  GameMode,
  GamePhase,
  MultiplayerFormat,
  RIVAL_PROFILES,
  RivalProfile,
} from '../game/types';

interface TitleOverlayProps {
  phase: GamePhase;
  selectedRival: RivalProfile;
  character: CharacterConfig;
  bankroll: number;
  points: number;
  ownedCount: number;
  onlineCount: number;
  queueCount: number;
  queue1v1Count: number;
  queue2v2Count: number;
  multiplayerStake: number;
  multiplayerFormat: MultiplayerFormat;
  onSelectRival: (rival: RivalProfile) => void;
  onSelectStake: (stake: number) => void;
  onSelectFormat: (format: MultiplayerFormat) => void;
  onOpenStudio: () => void;
  onOpenShop: () => void;
  onOpenInventory: () => void;
  onOpenRanking: () => void;
  onStartSolo: () => void;
  onJoinMultiplayerQueue: () => void;
  onCancelMatchmaking: () => void;
}

const STAKES = [
  { amount: 60, label: 'Mesa Chica', desc: 'Apuesta suave' },
  { amount: 120, label: 'Mesa Brava', desc: 'Sabor de barrio' },
  { amount: 200, label: 'Mesa Mayor', desc: 'Para los duros' },
];

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  phase,
  selectedRival,
  character,
  bankroll,
  points,
  ownedCount,
  onlineCount,
  queueCount,
  queue1v1Count,
  queue2v2Count,
  multiplayerStake,
  multiplayerFormat,
  onSelectRival,
  onSelectStake,
  onSelectFormat,
  onOpenStudio,
  onOpenShop,
  onOpenInventory,
  onOpenRanking,
  onStartSolo,
  onJoinMultiplayerQueue,
  onCancelMatchmaking,
}) => {
  const [modeTab, setModeTab] = useState<GameMode>('multiplayer');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const handleCopyInvite = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Dominó Bravo 3D',
          text: '¡Éntrale a la mesa de Dominó Bravo 3D! Vamos a jugar una mano.',
          url: shareUrl,
        });
        return;
      }
    } catch {
      // Fallback to clipboard
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2600);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  if (phase === 'matchmaking') {
    const is2v2 = multiplayerFormat === '2v2';
    const needed = is2v2 ? 4 : 2;
    const formatQueue = is2v2 ? queue2v2Count : queue1v1Count;
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-md bg-[#120c09] border border-amber-500/35 rounded-xl p-7 text-center shadow-2xl">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-amber-500/15 border border-amber-400/40 mb-3">
            <Globe className="w-6 h-6 text-amber-400 animate-spin" />
          </div>
          <h2 className="font-display text-2xl font-bold text-amber-50">
            {is2v2 ? 'Buscando Mesa 2v2 En Pareja...' : 'Buscando Rival 1v1...'}
          </h2>
          <p className="text-sm text-stone-300 mt-2">
            Mesa <span className="text-amber-300 font-bold font-mono-nums">${multiplayerStake}</span> ·{' '}
            En línea: <span className="text-emerald-400 font-bold font-mono-nums">{onlineCount}</span> ·{' '}
            Cola {is2v2 ? '2v2' : '1v1'}:{' '}
            <span className="text-amber-300 font-bold font-mono-nums">
              {formatQueue}/{needed}
            </span>
          </p>
          <p className="text-xs text-stone-400 mt-2">
            {is2v2
              ? `Cuando entren ${needed} jugadores en mesa de $${multiplayerStake} (2 parejas), arrancará la partida al instante.`
              : 'Cuando entre otro jugador con la misma apuesta, la partida arrancará al instante.'}
          </p>
          <button
            type="button"
            onClick={handleCopyInvite}
            className="mt-5 w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {copiedInvite ? (
              <>
                <Check className="w-4 h-4" />
                ¡Enlace Copiado! Mándalo a tus amigos
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                Invitar Amigos (Copiar Enlace)
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onCancelMatchmaking}
            className="mt-2.5 w-full py-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-stone-700 text-stone-200 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <X className="w-4 h-4" />
            Cancelar Búsqueda ({queueCount} en cola)
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-5 md:p-9 pointer-events-none">
      {/* Top Bar: Identity + Quick Actions (Studio, Shop, Ranking, Online) */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl w-full pointer-events-auto bg-[#0f0a08]/92 border border-amber-500/25 rounded-xl p-6 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-3.5">
              <svg
                width="46"
                height="46"
                viewBox="0 0 64 64"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
                className="shrink-0"
              >
                <rect
                  x="8"
                  y="6"
                  width="28"
                  height="52"
                  rx="5"
                  fill="#F5ECD8"
                  stroke="#D9A441"
                  strokeWidth="2.5"
                />
                <line
                  x1="12"
                  y1="32"
                  x2="32"
                  y2="32"
                  stroke="#78350F"
                  strokeWidth="2.5"
                />
                <circle cx="22" cy="19" r="3.5" fill="#991B1B" />
                <circle cx="16" cy="41" r="2.6" fill="#18181B" />
                <circle cx="28" cy="49" r="2.6" fill="#18181B" />
                <path
                  d="M40 24H54V48C54 51.3137 51.3137 54 48 54H46C42.6863 54 40 51.3137 40 48V24Z"
                  fill="#D97706"
                  stroke="#FDE68A"
                  strokeWidth="2"
                />
                <path
                  d="M54 29H57C59.2091 29 61 30.7909 61 33V41C61 43.2091 59.2091 45 57 45H54"
                  stroke="#FDE68A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <path
                  d="M39 24C39 20.5 42 18 47 18C52 18 55 20.5 55 24H39Z"
                  fill="#FFFBEB"
                />
              </svg>

              <div>
                <h1 className="font-display text-2xl md:text-3xl font-extrabold tracking-tight text-amber-50 leading-none">
                  DOMINÓ BRAVO
                </h1>
                <p className="text-xs text-amber-300/85 mt-1 tracking-wide">
                  {character.name || 'El Asere'} · Banca{' '}
                  <span className="font-mono-nums font-bold">${bankroll}</span> ·{' '}
                  <span className="font-mono-nums font-bold">{points} pts</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/55 border border-emerald-500/30 rounded-lg px-2.5 py-1.5">
              <Users className="w-3.5 h-3.5" />
              <span className="tabular-nums">{onlineCount} en línea</span>
            </div>
          </div>

          {/* Primary Menu Buttons: Crear Personaje (3D), Tienda, Inventario, Ranking */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
            <button
              type="button"
              onClick={onOpenStudio}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-amber-500/35 text-amber-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <User className="w-3.5 h-3.5 text-amber-400" />
              Personaje 3D
            </button>
            <button
              type="button"
              onClick={onOpenShop}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-amber-500/35 text-amber-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-400" />
              Tienda
            </button>
            <button
              type="button"
              onClick={onOpenInventory}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-amber-500/35 text-amber-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <Backpack className="w-3.5 h-3.5 text-amber-300" />
              Inventario ({ownedCount})
            </button>
            <button
              type="button"
              onClick={onOpenRanking}
              className="flex items-center justify-center gap-1.5 py-2.5 px-2.5 rounded-lg bg-stone-900 hover:bg-stone-800 border border-amber-500/35 text-amber-200 text-xs font-bold cursor-pointer transition-colors"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              Ranking
            </button>
          </div>

          {/* Mode Selector Tabs: Multiplayer Online vs Solo Cantina */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-stone-900 rounded-lg border border-stone-800 mb-4">
            <button
              type="button"
              onClick={() => setModeTab('multiplayer')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                modeTab === 'multiplayer'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-300 hover:text-amber-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Multijugador Aleatorio
            </button>
            <button
              type="button"
              onClick={() => setModeTab('solo')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                modeTab === 'solo'
                  ? 'bg-amber-500 text-stone-950'
                  : 'text-stone-300 hover:text-amber-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              Solo vs Cantina AI
            </button>
          </div>

          {modeTab === 'multiplayer' ? (
            <>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <button
                  type="button"
                  onClick={() => onSelectFormat('1v1')}
                  className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                    multiplayerFormat === '1v1'
                      ? 'bg-amber-500/18 border-amber-400 text-amber-50'
                      : 'bg-stone-900/80 border-stone-700/70 text-stone-300 hover:border-amber-500/45'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-amber-300">1 vs 1</span>
                    <span className="font-mono-nums text-[10px] text-stone-400">
                      {queue1v1Count} en cola
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    Mano a mano · Sin pozo
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectFormat('2v2')}
                  className={`p-2.5 rounded-lg border text-left cursor-pointer transition-colors ${
                    multiplayerFormat === '2v2'
                      ? 'bg-amber-500/18 border-amber-400 text-amber-50'
                      : 'bg-stone-900/80 border-stone-700/70 text-stone-300 hover:border-amber-500/45'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-amber-300">2 vs 2 · Parejas</span>
                    <span className="font-mono-nums text-[10px] text-stone-400">
                      {queue2v2Count} en cola
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    4 jugadores · 7 fichas c/u
                  </div>
                </button>
              </div>

              <p className="text-xs text-stone-300 leading-relaxed mb-3">
                Emparejamiento en vivo contra jugadores en la cantina. Las victorias en línea dan{' '}
                <span className="text-amber-300 font-semibold">x2 puntos</span> para el Ranking.
              </p>
              <div className="grid grid-cols-3 gap-2.5 mb-4">
                {STAKES.map((s) => {
                  const active = multiplayerStake === s.amount;
                  return (
                    <button
                      key={s.amount}
                      type="button"
                      onClick={() => onSelectStake(s.amount)}
                      className={`text-left p-3 rounded-lg border cursor-pointer transition-colors ${
                        active
                          ? 'bg-amber-500/18 border-amber-400 text-amber-50'
                          : 'bg-stone-900/80 border-stone-700/70 text-stone-300 hover:border-amber-500/50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-amber-300">
                        {s.label}
                      </div>
                      <div className="text-base font-bold font-mono-nums text-stone-100 mt-0.5">
                        ${s.amount}
                      </div>
                      <div className="text-[11px] text-stone-400 mt-0.5">
                        {s.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={onJoinMultiplayerQueue}
                  className="flex-1 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 font-bold text-sm tracking-wide transition-colors cursor-pointer shadow-lg"
                >
                  {multiplayerFormat === '2v2'
                    ? `Buscar Mesa 2v2 ($${multiplayerStake})`
                    : `Buscar Rival 1v1 ($${multiplayerStake})`}
                </button>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="px-4 py-3 rounded-lg bg-stone-900 hover:bg-stone-800 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors shrink-0"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-4 h-4" />
                      ¡Copiado!
                    </>
                  ) : (
                    <>
                      <Share2 className="w-4 h-4" />
                      Invitar Amigos
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="text-xs font-medium text-stone-400 mb-2">
                Elige rival de la cantina y apuesta base
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
                {RIVAL_PROFILES.map((rival) => {
                  const active = rival.id === selectedRival.id;
                  return (
                    <button
                      key={rival.id}
                      type="button"
                      onClick={() => onSelectRival(rival)}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500/18 border-amber-400 text-amber-50'
                          : 'bg-stone-900/80 border-stone-700/70 text-stone-300 hover:border-amber-500/50'
                      }`}
                    >
                      <div className="text-xs font-semibold text-amber-300 truncate">
                        {rival.nickname}
                      </div>
                      <div className="text-sm font-bold text-stone-100 mt-0.5 truncate">
                        {rival.name}
                      </div>
                      <div className="text-xs font-mono-nums text-stone-400 mt-1">
                        Mesa ${rival.buyIn}
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={onStartSolo}
                className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-stone-950 font-bold text-sm tracking-wide transition-colors cursor-pointer shadow-lg"
              >
                Sentarse a la Mesa (Solo)
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bottom single-line control hint */}
      <div className="flex justify-center">
        <div className="bg-[#0f0a08]/88 border border-stone-800 rounded-lg px-4 py-2 text-xs text-stone-300 tracking-wide">
          Clic en Ficha · Arrastrar Cámara · B Cerveza · E Empingarse · R Subir Apuesta · Esc Pausa
        </div>
      </div>
    </div>
  );
};
