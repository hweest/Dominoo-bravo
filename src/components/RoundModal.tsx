import React from 'react';
import { GameSnapshot } from '../game/types';

interface RoundModalProps {
  snap: GameSnapshot;
  waitingNextRound: boolean;
  onStartRoundWithBet: (extraBet: number) => void;
  onNextRound: () => void;
  onResume: () => void;
  onRestartMatch: () => void;
  onBackToTitle: () => void;
  onDrinkBeerBetweenRounds: () => void;
}

export const RoundModal: React.FC<RoundModalProps> = ({
  snap,
  waitingNextRound,
  onStartRoundWithBet,
  onNextRound,
  onResume,
  onRestartMatch,
  onBackToTitle,
  onDrinkBeerBetweenRounds,
}) => {
  if (snap.phase === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-sm bg-[#120c09] border border-amber-500/30 rounded-xl p-6 text-center shadow-2xl">
          <h2 className="font-display text-2xl font-bold text-amber-50">
            {snap.mode === 'multiplayer' ? 'Mesa Online' : 'Mesa en Pausa'}
          </h2>
          <p className="text-xs text-stone-400 mt-1.5">
            Ronda {snap.roundNumber} · {snap.rival.name}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer"
            >
              Volver a la Mesa
            </button>
            {snap.mode === 'solo' && (
              <button
                type="button"
                onClick={onRestartMatch}
                className="w-full py-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 font-semibold text-sm cursor-pointer"
              >
                Reiniciar Partida
              </button>
            )}
            <button
              type="button"
              onClick={onBackToTitle}
              className="w-full py-2.5 rounded-lg bg-transparent border border-stone-700 hover:border-stone-500 text-stone-300 font-medium text-sm cursor-pointer"
            >
              Salir al Lobby
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (snap.phase === 'betting') {
    const baseBuyIn = Math.min(snap.bankroll, snap.rival.buyIn);
    const highBet = Math.min(snap.bankroll, snap.rival.buyIn * 2);
    const freeBeer = snap.ownedItems.includes('skill_higado_acero');
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
        <div className="w-full max-w-md bg-[#120c09] border border-amber-500/30 rounded-xl p-6 shadow-2xl">
          <div className="text-xs text-amber-400 font-medium">
            Ronda {snap.roundNumber} · {snap.rival.name}
          </div>
          <h2 className="font-display text-2xl font-bold text-amber-50 mt-1">
            Apuesta de Apertura
          </h2>
          <p className="text-sm text-stone-300 mt-2">
            Pon tu dinero en el centro. Toma una cerveza antes de repartir si
            quieres arrancar con el Aura encendida.
          </p>

          <div className="mt-4 flex items-center justify-between text-xs bg-stone-900/90 border border-stone-800 rounded-lg px-4 py-3">
            <span className="text-stone-400">Tu Banca · Aura Actual</span>
            <span className="font-mono-nums font-bold text-amber-300">
              ${snap.bankroll} · {snap.aura}% Aura
            </span>
          </div>

          <div className="mt-4 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onStartRoundWithBet(baseBuyIn)}
              className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer"
            >
              Apostar Mesa Normal (${baseBuyIn})
            </button>
            {highBet > baseBuyIn && (
              <button
                type="button"
                onClick={() => onStartRoundWithBet(highBet)}
                className="w-full py-2.5 rounded-lg bg-amber-700/80 hover:bg-amber-600 text-amber-50 font-bold text-sm cursor-pointer"
              >
                Apuesta Brava (${highBet})
              </button>
            )}
            <button
              type="button"
              onClick={onDrinkBeerBetweenRounds}
              disabled={!freeBeer && snap.bankroll < 15 && snap.aura >= 100}
              className="w-full py-2.5 rounded-lg bg-stone-800 hover:bg-stone-700 border border-amber-500/30 text-amber-200 font-semibold text-sm cursor-pointer"
            >
              Tomar Cerveza antes de Repartir ({freeBeer ? '$0' : '$15'})
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (snap.phase === 'roundOver' && snap.roundSummary) {
    const s = snap.roundSummary;
    const playerWon = s.winner === 'player';
    const is2v2 = snap.matchFormat === '2v2';
    const isTrancado = s.reason === 'trancado';
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-md bg-[#120c09] border border-amber-500/35 rounded-xl p-6 shadow-2xl">
          {isTrancado ? (
            <div className="mb-1.5">
              <div className="text-xs font-extrabold tracking-wide text-orange-400">
                {s.trancadoMessage ?? '¡SE TRANCÓ ESTA PINGA!'}
              </div>
              <div className="text-[11px] text-stone-400">
                Nadie lleva ficha · Gana el puntaje más bajo en pintas
              </div>
            </div>
          ) : (
            <div className="text-xs font-medium text-amber-400">
              {s.reason === 'disconnect'
                ? 'DESCONEXIÓN EN LA MESA'
                : s.isCapicua
                ? '¡DOMINÓ CAPICÚA! (Doble Puntaje)'
                : '¡DOMINÓ! Mano Cerrada'}
            </div>
          )}

          <h2 className="font-display text-2xl font-bold text-amber-50 mt-0.5">
            {playerWon
              ? is2v2
                ? '¡Ganó Tu Pareja!'
                : '¡Ganaste la Mano!'
              : s.winner === 'tie'
              ? 'Empate en Pintas'
              : is2v2
              ? 'La Pareja Rival ganó la mano'
              : `${snap.rival.name} ganó la mano`}
          </h2>

          {s.seatBreakdown && s.seatBreakdown.length > 0 && (
            <div className="mt-3 space-y-1.5 text-xs bg-stone-950/80 border border-stone-800 rounded-lg p-3">
              <div className="text-[11px] font-bold text-amber-300 mb-1">
                Conteo de Pintas en Mano
              </div>
              {s.seatBreakdown.map((seat, idx) => (
                <div
                  key={`${seat.name}-${idx}`}
                  className="flex items-center justify-between"
                >
                  <span className="text-stone-300 truncate pr-2">
                    {seat.name}
                    {seat.isYou
                      ? ' (Tú)'
                      : seat.isPartner
                      ? ' (Tu Socio)'
                      : is2v2
                      ? ' (Rival)'
                      : ''}
                  </span>
                  <span className="font-mono-nums font-semibold text-stone-100 shrink-0">
                    {seat.pips} pts
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 space-y-2 text-sm bg-stone-900/90 border border-stone-800 rounded-lg p-4">
            <div className="flex justify-between">
              <span className="text-stone-400">
                {is2v2 ? 'Pintas de Tu Pareja' : 'Tus pintas restantes'}
              </span>
              <span className="font-mono-nums text-stone-100 font-semibold">
                {s.playerRemainingPips} pts
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">
                {is2v2 ? 'Pintas Pareja Rival' : 'Pintas del rival'}
              </span>
              <span className="font-mono-nums text-stone-100 font-semibold">
                {s.rivalRemainingPips} pts
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">Puntos al marcador</span>
              <span className="font-mono-nums font-bold text-amber-300">
                +{s.pointsAwarded} pts
              </span>
            </div>
            {playerWon && (
              <>
                <div className="border-t border-stone-800 pt-2 flex justify-between">
                  <span className="text-stone-400">
                    {is2v2 ? 'Bote total de mesa' : 'Bote base'}
                  </span>
                  <span className="font-mono-nums text-stone-200">
                    ${s.basePot}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Bono por Aura y Objetos</span>
                  <span className="font-mono-nums text-amber-400">
                    +${s.auraBonus}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-emerald-400">
                  <span>{is2v2 ? 'Cobro de Pareja' : 'Cobro Total'}</span>
                  <span className="font-mono-nums">+${s.totalPayout}</span>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            disabled={waitingNextRound}
            onClick={onNextRound}
            className="w-full mt-5 py-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-stone-800 disabled:text-stone-400 text-stone-950 font-bold text-sm cursor-pointer"
          >
            {waitingNextRound
              ? snap.statusText || 'Esperando a los jugadores...'
              : snap.mode === 'multiplayer'
              ? 'Listo — Siguiente Mano'
              : 'Siguiente Mano'}
          </button>
        </div>
      </div>
    );
  }

  if (snap.phase === 'gameOver') {
    const victory = snap.matchWinner === 'player';
    const disconnected = snap.roundSummary?.reason === 'disconnect';
    const is2v2 = snap.matchFormat === '2v2';
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
        <div className="w-full max-w-md bg-[#120c09] border border-amber-500/40 rounded-xl p-7 text-center shadow-2xl">
          <div className="text-xs font-semibold text-amber-400">
            {disconnected
              ? 'UN JUGADOR ABANDONÓ LA MESA'
              : victory
              ? is2v2
                ? 'PAREJA CAMPEONA'
                : 'MESA CONQUISTADA'
              : 'DERROTA EN LA CANTINA'}
          </div>
          <h2 className="font-display text-3xl font-extrabold text-amber-50 mt-1">
            {victory
              ? is2v2
                ? '¡Ganó Tu Pareja!'
                : '¡Eres el Rey de la Cantina!'
              : 'Perdiste la Partida'}
          </h2>
          <p className="text-sm text-stone-300 mt-2">
            Marcador Final: {is2v2 ? 'Tu Pareja' : 'Tú'} {snap.playerScore} —{' '}
            {is2v2 ? 'Rivales' : snap.rival.name} {snap.rivalScore} · Cervezas:{' '}
            {snap.beersDrunk} · Banca actual:{' '}
            <span className="text-amber-300 font-bold font-mono-nums">
              ${snap.bankroll}
            </span>
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            {snap.mode === 'solo' && (
              <button
                type="button"
                onClick={onRestartMatch}
                className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-sm cursor-pointer"
              >
                Jugar Otra Partida
              </button>
            )}
            <button
              type="button"
              onClick={onBackToTitle}
              className={`w-full py-3 rounded-lg font-bold text-sm cursor-pointer ${
                snap.mode === 'multiplayer'
                  ? 'bg-amber-500 hover:bg-amber-400 text-stone-950'
                  : 'bg-stone-800 hover:bg-stone-700 text-stone-200'
              }`}
            >
              Volver al Lobby (Tienda y Ranking)
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
