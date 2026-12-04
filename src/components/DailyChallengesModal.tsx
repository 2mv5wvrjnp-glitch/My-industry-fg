import React from 'react';
import { Award, Calendar, Check, Gift, Sparkles, X } from 'lucide-react';
import { GameState } from '../types/game';
import { formatEuro } from '../utils/format';

interface DailyChallengesModalProps {
  state: GameState;
  onClaim: (challengeId: string) => void;
  onClose: () => void;
}

export const DailyChallengesModal: React.FC<DailyChallengesModalProps> = ({
  state,
  onClaim,
  onClose,
}) => {
  const formattedDate = new Date().toLocaleDateString('it-IT', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/60 pointer-events-auto">
      <div className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-2xl bg-white border-2 border-amber-300 shadow-2xl text-slate-900 overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500 to-rose-500 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg leading-tight">
                Sfide del Giorno
              </h2>
              <p className="text-xs text-amber-50 mt-0.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {formattedDate} · Punti Prestigio:{' '}
                <strong className="font-mono-num">{state.prestigePoints}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi sfide"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto custom-scroll space-y-3.5">
          {state.dailyChallenges.map((ch) => {
            const pct = Math.min(100, Math.round((ch.progress / ch.target) * 100));
            return (
              <div
                key={ch.id}
                className={`rounded-2xl border-2 p-4 space-y-2.5 ${
                  ch.claimed
                    ? 'border-emerald-300 bg-emerald-50/70'
                    : ch.completed
                      ? 'border-amber-400 bg-amber-50'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display font-bold text-sm sm:text-base text-slate-900">
                      {ch.title}
                    </h3>
                    <p className="text-xs text-slate-600 mt-0.5 leading-snug">
                      {ch.description}
                    </p>
                  </div>

                  {ch.claimed ? (
                    <span className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1 shrink-0">
                      <Check className="w-3.5 h-3.5" /> Riscosso
                    </span>
                  ) : ch.completed ? (
                    <button
                      type="button"
                      onClick={() => onClaim(ch.id)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer shrink-0 transition-transform active:scale-95"
                    >
                      <Gift className="w-4 h-4" />
                      Riscuoti Premio
                    </button>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-mono-num text-xs font-bold shrink-0">
                      {ch.progress} / {ch.target}
                    </span>
                  )}
                </div>

                <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      ch.completed ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs pt-0.5">
                  <span className="font-mono-num font-bold text-emerald-700">
                    Premio: +{formatEuro(ch.cashReward)}
                  </span>
                  <span className="font-mono-num font-bold text-amber-700 flex items-center gap-1">
                    <Award className="w-3.5 h-3.5" /> +{ch.prestigeReward} Prestigio
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-6 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};
