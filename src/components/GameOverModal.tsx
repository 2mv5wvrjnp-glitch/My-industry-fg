import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { GameState } from '../types/game';
import { formatEuro, formatGameDate } from '../utils/format';

interface GameOverModalProps {
  state: GameState;
  onRestart: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  onRestart,
}) => {
  if (!state.gameOver) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 pointer-events-auto">
      <div className="w-full max-w-md rounded-2xl bg-white border border-rose-200 shadow-2xl p-6 sm:p-7 text-slate-900">
        <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center mb-4">
          <AlertTriangle className="w-6 h-6" />
        </div>

        <h2 className="text-2xl font-display font-extrabold text-slate-900">
          Bottega Chiusa (Soldi Esauriti)
        </h2>
        <p className="text-sm text-slate-600 mt-2 leading-relaxed">
          {state.gameOverReason ||
            'I soldi sono scesi oltre il limite concesso dalla banca a fine mese.'}
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
          <div>
            <div className="text-slate-500">Società</div>
            <div className="font-bold text-slate-900 mt-0.5 truncate">{state.companyName}</div>
          </div>
          <div>
            <div className="text-slate-500">Data Chiusura</div>
            <div className="font-mono-num font-bold text-slate-900 mt-0.5">
              {formatGameDate(state.day, state.month, state.year)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Fatturato Totale</div>
            <div className="font-mono-num font-bold text-slate-900 mt-0.5">
              {formatEuro(state.cumulativeRevenues)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Ordini Consegnati</div>
            <div className="font-mono-num font-bold text-slate-900 mt-0.5">
              {state.completedOrdersCount}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onRestart}
          className="mt-6 w-full min-h-[48px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          Fonda una Nuova Società
        </button>
      </div>
    </div>
  );
};
