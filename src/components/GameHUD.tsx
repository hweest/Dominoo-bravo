import React, { useState } from 'react';
import {
  Beer,
  ChevronDown,
  ChevronUp,
  Coins,
  Eye,
  Flame,
  Megaphone,
  Pause,
  RefreshCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getEmpingueLabel } from '../game/cubanSlang';
import { getValidSides } from '../game/dominoEngine';
import {
  CameraPreset,
  GameSnapshot,
  getAuraTier,
  PlaySide,
  SpeechBubble,
} from '../game/types';

interface GameHUDProps {
  snap: GameSnapshot;
  cameraPreset: CameraPreset;
  muted: boolean;
  playerBubble: SpeechBubble | null;
  rivalBubble: SpeechBubble | null;
  playerBubbleRef: React.RefObject<HTMLDivElement | null>;
  rivalBubbleRef: React.RefObject<HTMLDivElement | null>;
  onChangeCamera: (preset: CameraPreset) => void;
  onDrinkBeer: () => void;
  onRaiseBet: () => void;
  onDrawPozo: () => void;
  onPassTurn: () => void;
  onPlaySide: (side: PlaySide) => void;
  onSwapTile: () => void;
  onIntimidate: () => void;
  onEmpingueShout: () => void;
  onToggleMute: () => void;
  onPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  snap,
  cameraPreset,
  muted,
  playerBubble,
  rivalBubble,
  playerBubbleRef,
  rivalBubbleRef,
  onChangeCamera,
  onDrinkBeer,
  onRaiseBet,
  onDrawPozo,
  onPassTurn,
  onPlaySide,
  onSwapTile,
  onIntimidate,
  onEmpingueShout,
  onToggleMute,
  onPause,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);

  const auraTier = getAuraTier(snap.aura);
  const empingueLabel = getEmpingueLabel(snap.empingue);
  const playerName = snap.character.name.trim() || 'El Asere';

  const freeBeer = snap.ownedItems.includes('skill_higado_acero');
  const beerCost = freeBeer ? 0 : 15;
  const beerAuraGain =
    (freeBeer ? 30 : 22) +
    (snap.ownedItems.includes('prop_tarro_maestro') ? 8 : 0);

  const selectedTile = snap.playerHand.find((t) => t.id === snap.selectedTileId);
  const selectedValidSides = selectedTile
    ? getValidSides(selectedTile, snap.board)
    : [];
  const hasPlayableTile = snap.playerHand.some(
    (t) => getValidSides(t, snap.board).length > 0
  );
  const isPlayerTurn = snap.phase === 'playing' && snap.turn === 'player';

  const canUseSwap =
    isPlayerTurn &&
    snap.ownedItems.includes('skill_tranca_maestra') &&
    !snap.swapUsedThisRound;

  return (
    <>
      {/* 3D-Projected Floating Cuban Speech Bubbles */}
      <div
        ref={playerBubbleRef}
        className="fixed top-0 left-0 z-20 pointer-events-none transition-opacity duration-150"
        style={{ display: playerBubble ? 'block' : 'none' }}
      >
        {playerBubble && (
          <div
            className={`max-w-[260px] rounded-xl px-3.5 py-2 text-xs font-bold shadow-2xl border ${
              playerBubble.isEmpingao
                ? 'bg-[#2a0a07] border-orange-500 text-amber-100'
                : 'bg-[#16100c] border-amber-400/70 text-amber-50'
            }`}
          >
            <div className="text-[10px] font-semibold text-amber-400 mb-0.5">
              {playerName}
            </div>
            <div className="leading-snug">{playerBubble.text}</div>
          </div>
        )}
      </div>

      <div
        ref={rivalBubbleRef}
        className="fixed top-0 left-0 z-20 pointer-events-none transition-opacity duration-150"
        style={{ display: rivalBubble ? 'block' : 'none' }}
      >
        {rivalBubble && (
          <div className="max-w-[240px] rounded-xl px-3.5 py-2 text-xs font-semibold bg-[#130f0c] border border-stone-600 text-stone-100 shadow-2xl">
            <div className="text-[10px] font-medium text-stone-400 mb-0.5">
              {snap.rival.name}
            </div>
            <div className="leading-snug">{rivalBubble.text}</div>
          </div>
        )}
      </div>

      <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4">
        {/* Top Perimeter Clusters */}
        <div className="flex items-start justify-between gap-4">
          {/* Top-Left: Bankroll, Pot, Match Score */}
          <div className="pointer-events-auto bg-[#110b08]/88 border border-amber-500/20 rounded-lg px-4 py-2.5 flex flex-wrap items-center gap-4 shadow-lg">
            <div>
              <div className="text-[11px] text-stone-400">{playerName}</div>
              <div className="text-base font-bold font-mono-nums text-amber-300">
                ${snap.bankroll}
              </div>
            </div>
            <div className="h-7 w-px bg-stone-800" />
            <div>
              <div className="text-[11px] text-stone-400">Bote en Mesa</div>
              <div className="text-base font-bold font-mono-nums text-emerald-400">
                ${snap.pot}
              </div>
            </div>
            <div className="h-7 w-px bg-stone-800" />
            <div>
              <div className="text-[11px] text-stone-400">
                {snap.matchFormat === '2v2'
                  ? '2v2 En Pareja · '
                  : snap.mode === 'multiplayer'
                  ? 'En Línea · '
                  : ''}
                Ronda {snap.roundNumber} · Meta {snap.targetScore}
              </div>
              <div className="text-sm font-semibold font-mono-nums text-stone-100">
                {snap.matchFormat === '2v2' ? 'Tu Pareja' : playerName}{' '}
                {snap.playerScore} <span className="text-stone-500">/</span>{' '}
                {snap.matchFormat === '2v2'
                  ? 'Rivales'
                  : snap.rival.name.split(' ')[0]}{' '}
                {snap.rivalScore}
              </div>
              {snap.matchFormat === '2v2' && snap.partner && (
                <div className="text-[10px] text-amber-300/90 mt-0.5 truncate max-w-[240px]">
                  Socio: {snap.partner.name} ({snap.partner.tileCount} fichas)
                </div>
              )}
            </div>
          </div>

          {/* Top-Right: Aura + Empingue Gauge + Audio/Pause */}
          <div className="pointer-events-auto flex items-center gap-2.5">
            <div className="bg-[#110b08]/88 border border-amber-500/25 rounded-lg px-4 py-2.5 min-w-[260px] shadow-lg">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-amber-200 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  Aura {snap.aura}% · {auraTier.name}
                </span>
                <span className="font-mono-nums text-amber-400 font-bold">
                  x{auraTier.payoutMultiplier.toFixed(2)}
                </span>
              </div>
              <div className="w-full h-2 bg-stone-800 rounded-sm overflow-hidden mt-1.5">
                <div
                  className="h-full transition-transform duration-200 origin-left"
                  style={{
                    transform: `scaleX(${Math.max(0.02, snap.aura / 100)})`,
                    backgroundColor: auraTier.colorHex,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] mt-1 gap-2">
                <span className="text-stone-400 truncate">
                  {auraTier.perkSummary}
                </span>
                <span className="text-orange-400 font-semibold whitespace-nowrap tabular-nums">
                  {empingueLabel} ({snap.empingue}%)
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Activar sonido' : 'Silenciar'}
              className="p-2.5 rounded-lg bg-[#110b08]/88 border border-stone-700/80 hover:border-amber-500/60 text-stone-200 transition-colors cursor-pointer"
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-stone-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-amber-300" />
              )}
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="Menú de mesa"
              className="p-2.5 rounded-lg bg-[#110b08]/88 border border-stone-700/80 hover:border-amber-500/60 text-stone-200 transition-colors cursor-pointer"
            >
              <Pause className="w-4 h-4 text-stone-200" />
            </button>
          </div>
        </div>

        {/* Transient Event Toast */}
        {snap.lastEventBanner && (
          <div className="self-center bg-[#140d09]/92 border border-amber-400/50 rounded-lg px-5 py-2 text-sm font-semibold text-amber-200 shadow-xl">
            {snap.lastEventBanner}
          </div>
        )}

        {/* Collapsible Bottom Control Dock */}
        <div className="flex flex-col items-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="pointer-events-auto flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#110b08]/90 border border-b-0 border-stone-700/80 text-[11px] font-medium text-stone-300 hover:text-amber-200 cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Mostrar Controles
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Ocultar Controles
              </>
            )}
          </button>

          {!dockCollapsed && (
            <div className="pointer-events-auto bg-[#110b08]/92 border border-amber-500/25 rounded-xl px-4 py-2.5 shadow-2xl max-w-[95vw] flex flex-wrap items-center justify-center gap-2.5">
              <div className="text-xs text-stone-300 pr-2 border-r border-stone-800 max-w-[210px] truncate">
                {snap.statusText}
              </div>

              {isPlayerTurn && selectedTile && selectedValidSides.length > 0 && (
                <div className="flex items-center gap-1.5">
                  {selectedValidSides.includes('left') && (
                    <button
                      type="button"
                      onClick={() => onPlaySide('left')}
                      className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                    >
                      Tirar Izq ({snap.board.leftEnd ?? selectedTile.a})
                    </button>
                  )}
                  {selectedValidSides.includes('right') && (
                    <button
                      type="button"
                      onClick={() => onPlaySide('right')}
                      className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                    >
                      Tirar Der ({snap.board.rightEnd ?? selectedTile.b})
                    </button>
                  )}
                </div>
              )}

              {isPlayerTurn && !hasPlayableTile && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onPassTurn}
                    className="px-3.5 py-1.5 rounded-md bg-orange-600 hover:bg-orange-500 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Pasar Turno (No llevo)
                  </button>
                </div>
              )}

              {canUseSwap && (
                <button
                  type="button"
                  onClick={onSwapTile}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-stone-950 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tranca Maestra
                </button>
              )}

              <button
                type="button"
                onClick={onDrinkBeer}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-600/90 hover:bg-amber-500 text-stone-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Beer className="w-3.5 h-3.5" />
                Cerveza (${beerCost} · +{beerAuraGain} Aura)
              </button>

              <button
                type="button"
                onClick={onEmpingueShout}
                disabled={snap.phase !== 'playing'}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-orange-600/90 hover:bg-orange-500 disabled:opacity-40 text-stone-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Megaphone className="w-3.5 h-3.5" />
                Empingarse (E)
              </button>

              <button
                type="button"
                onClick={onRaiseBet}
                disabled={snap.bankroll < 50 || snap.phase !== 'playing'}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-stone-800 hover:bg-stone-700 disabled:opacity-40 border border-amber-500/30 text-amber-200 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Coins className="w-3.5 h-3.5 text-amber-400" />
                Subir +$50
              </button>

              {snap.aura >= 85 && (
                <button
                  type="button"
                  onClick={onIntimidate}
                  disabled={snap.intimidateUsedThisRound || !isPlayerTurn}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-red-600/90 hover:bg-red-500 disabled:opacity-40 text-white font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {snap.intimidateUsedThisRound
                    ? 'Intimidado'
                    : 'Intimidar (+$50)'}
                </button>
              )}

              <div className="flex items-center gap-1 pl-2 border-l border-stone-800">
                {(
                  [
                    ['table', 'Mesa'],
                    ['hand', 'Mano'],
                    ['overhead', 'Cenital'],
                  ] as [CameraPreset, string][]
                ).map(([preset, label]) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onChangeCamera(preset)}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      cameraPreset === preset
                        ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                        : 'text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
