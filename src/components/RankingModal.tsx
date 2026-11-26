import React from 'react';
import { Crown, Trophy, Users, X } from 'lucide-react';
import { RankingEntry } from '../game/types';

interface RankingModalProps {
  ranking: RankingEntry[];
  currentPlayerId: string;
  onlineCount: number;
  onClose: () => void;
}

export const RankingModal: React.FC<RankingModalProps> = ({
  ranking,
  currentPlayerId,
  onlineCount,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col bg-[#120c09] border border-amber-500/30 rounded-xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-800">
          <div className="flex items-center gap-3">
            <Trophy className="w-6 h-6 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl font-bold text-amber-50">
                Ranking de la Cantina
              </h2>
              <p className="text-xs text-stone-400">
                Los mejores jugadores por puntuación acumulada (Doble puntaje en PvP)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-950/50 border border-emerald-500/30 px-3 py-1.5 rounded-lg">
              <Users className="w-3.5 h-3.5" />
              <span className="tabular-nums">{onlineCount} en línea</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ranking"
              className="p-2 rounded-lg bg-stone-900 hover:bg-stone-800 border border-stone-700 text-stone-300 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-y-auto p-5">
          {ranking.length === 0 ? (
            <div className="text-center py-12 text-sm text-stone-400">
              Aún no hay partidas registradas. ¡Sé el primero en coronar la mesa!
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-800 text-[11px] uppercase tracking-wider text-stone-400">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Jugador</th>
                  <th className="py-2.5 px-3 text-right">Puntos</th>
                  <th className="py-2.5 px-3 text-right">Victorias</th>
                  <th className="py-2.5 px-3 text-right">Banca</th>
                  <th className="py-2.5 px-3 text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-800/70 text-sm">
                {ranking.map((entry, idx) => {
                  const isMe = entry.playerId === currentPlayerId;
                  return (
                    <tr
                      key={entry.playerId}
                      className={
                        isMe ? 'bg-amber-500/12 text-amber-50' : 'text-stone-200'
                      }
                    >
                      <td className="py-3 px-3 font-mono-nums font-bold">
                        {idx === 0 ? (
                          <span className="inline-flex items-center gap-1 text-amber-400">
                            <Crown className="w-4 h-4" />1
                          </span>
                        ) : (
                          idx + 1
                        )}
                      </td>
                      <td className="py-3 px-3 font-semibold">
                        {entry.name}
                        {isMe && (
                          <span className="ml-2 text-[11px] text-amber-400 font-normal">
                            (Tú)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-nums font-bold text-amber-300">
                        {entry.points}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-nums text-stone-300">
                        {entry.wins}/{entry.gamesPlayed}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-nums text-emerald-400">
                        ${entry.bankroll}
                      </td>
                      <td className="py-3 px-3 text-right text-xs">
                        {entry.online ? (
                          <span className="text-emerald-400 font-semibold">
                            En línea
                          </span>
                        ) : (
                          <span className="text-stone-500">Desconectado</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
