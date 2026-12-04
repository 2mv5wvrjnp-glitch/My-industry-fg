import React from 'react';
import { Award, Check, Crown, Gift, Lock, Sparkles, X } from 'lucide-react';
import { SEASON_MILESTONES } from '../data/gameConfig';
import { isMilestoneUnlocked } from '../engine/simulation';
import { GameState } from '../types/game';
import { formatEuro } from '../utils/format';

interface SeasonPassModalProps {
  state: GameState;
  onClaimMilestone: (id: string) => void;
  onClose: () => void;
}

const CHEST_COLORS: Record<
  'legno' | 'bronzo' | 'argento' | 'oro' | 'smeraldo' | 'leggendario',
  string
> = {
  legno: 'bg-amber-700 text-amber-100 border-amber-900',
  bronzo: 'bg-orange-500 text-white border-orange-800',
  argento: 'bg-slate-200 text-slate-900 border-slate-400',
  oro: 'bg-amber-400 text-amber-950 border-amber-600',
  smeraldo: 'bg-emerald-500 text-white border-emerald-800',
  leggendario: 'bg-violet-600 text-amber-200 border-violet-900',
};

export const SeasonPassModal: React.FC<SeasonPassModalProps> = ({
  state,
  onClaimMilestone,
  onClose,
}) => {
  const claimedCount = state.claimedMilestones.length;
  const maxTier = SEASON_MILESTONES.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="card-chunky w-full max-w-2xl max-h-[88vh] rounded-3xl bg-white text-slate-900 overflow-hidden flex flex-col">
        {/* Header Pass CEO */}
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-700 via-indigo-600 to-violet-600 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 text-amber-950 border-b-4 border-amber-600 flex items-center justify-center shadow">
              <Crown className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-lg sm:text-xl leading-tight">
                Pass Carriera CEO &amp; Trofei 3D
              </h2>
              <p className="text-xs text-indigo-100 mt-0.5">
                Scala da piccolo garage a Unicorno: apri i bauli e sblocca trofei davanti all’Ufficio CEO!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi Pass Carriera"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Riepilogo Progresso */}
        <div className="px-5 py-3 bg-indigo-50 border-b border-indigo-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <span className="text-slate-500 font-semibold">Fatturato Cumulato: </span>
            <span className="font-mono-num font-black text-indigo-800">
              {formatEuro(state.cumulativeRevenues)}
            </span>
          </div>
          <div>
            <span className="text-slate-500 font-semibold">Valutazione: </span>
            <span className="font-mono-num font-black text-emerald-700">
              {formatEuro(state.valuation)}
            </span>
          </div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-100 border border-amber-300 text-amber-900 font-bold">
            <Award className="w-3.5 h-3.5" />
            <span>
              Trofei sbloccati: {claimedCount}/{maxTier}
            </span>
          </div>
        </div>

        {/* Lista Traguardi con Bauli */}
        <div className="flex-1 overflow-y-auto custom-scroll p-5 space-y-3 bg-slate-50">
          {SEASON_MILESTONES.map((ms) => {
            const unlocked = isMilestoneUnlocked(state, ms.id);
            const claimed = state.claimedMilestones.includes(ms.id);
            const metric = ms.valuationTarget
              ? Math.max(state.cumulativeRevenues, state.valuation)
              : state.cumulativeRevenues;
            const pct = Math.min(100, Math.round((metric / ms.revenueTarget) * 100));

            return (
              <div
                key={ms.id}
                className={`card-chunky rounded-2xl p-4 transition-colors ${
                  claimed
                    ? 'bg-emerald-50/70 border-emerald-300'
                    : unlocked
                      ? 'bg-amber-50 border-amber-400'
                      : 'bg-white border-slate-200'
                }`}
              >
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl border-2 border-b-4 flex items-center justify-center shrink-0 ${
                        CHEST_COLORS[ms.chestTier]
                      }`}
                    >
                      {claimed ? (
                        <Check className="w-5 h-5" />
                      ) : unlocked ? (
                        <Gift className="w-5 h-5" />
                      ) : (
                        <Lock className="w-4 h-4 opacity-80" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-black uppercase">
                          Livello {ms.tier}
                        </span>
                        <h3 className="font-display font-extrabold text-sm text-slate-900">
                          {ms.title}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{ms.subtitle}</p>

                      <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px] font-bold">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 font-mono-num">
                          +{formatEuro(ms.cashReward)}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-mono-num">
                          +{ms.prestigeReward} Prestigio
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          Trofeo 3D: {ms.trophyName}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 w-full sm:w-auto flex flex-col items-end gap-1.5">
                    {claimed ? (
                      <span className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-extrabold inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Riscosso
                      </span>
                    ) : unlocked ? (
                      <button
                        type="button"
                        onClick={() => onClaimMilestone(ms.id)}
                        className="btn-chunky w-full sm:w-auto px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Gift className="w-4 h-4" />
                        Apri Baule!
                      </button>
                    ) : (
                      <span className="font-mono-num text-xs font-bold text-slate-500">
                        {pct}%
                      </span>
                    )}
                  </div>
                </div>

                {!claimed && (
                  <div className="progress-chunky w-full h-2.5 rounded-full bg-slate-200 overflow-hidden mt-3">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        unlocked ? 'bg-amber-500' : 'bg-indigo-600'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
