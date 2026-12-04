import React, { useState } from 'react';
import { Award, Building2, TrendingUp, Trophy, X } from 'lucide-react';
import { GameState } from '../types/game';
import { formatEuro, formatPercent } from '../utils/format';

interface CompetitorsModalProps {
  state: GameState;
  onClose: () => void;
}

type SortKey = 'valuation' | 'revenues' | 'reputation' | 'marketShare';

export const CompetitorsModal: React.FC<CompetitorsModalProps> = ({
  state,
  onClose,
}) => {
  const [sortBy, setSortBy] = useState<SortKey>('valuation');

  const entries = [
    {
      id: 'player',
      name: state.companyName,
      ownerName: 'Tu (CEO)',
      isPlayer: true,
      isOldFriend: false,
      color: state.corporateColor,
      revenues: Math.max(state.cumulativeRevenues, state.currentMonthLedger.revenues),
      valuation: state.valuation,
      reputation: Math.round(state.reputation),
      marketShare: state.marketShare,
    },
    ...state.competitors.map((c) => ({
      id: c.id,
      name: c.name,
      ownerName: c.ownerName,
      isPlayer: false,
      isOldFriend: Boolean(c.isOldFriend),
      color: c.color,
      revenues: c.revenues,
      valuation: c.valuation,
      reputation: Math.round(c.reputation),
      marketShare: c.marketShare,
    })),
  ].sort((a, b) => b[sortBy] - a[sortBy]);

  const sortButtons: Array<{ key: SortKey; label: string; color: string }> = [
    { key: 'valuation', label: 'Valutazione', color: 'bg-indigo-600 text-white' },
    { key: 'revenues', label: 'Fatturato', color: 'bg-emerald-600 text-white' },
    { key: 'reputation', label: 'Reputazione', color: 'bg-amber-500 text-slate-950' },
    { key: 'marketShare', label: 'Quota Mercato', color: 'bg-sky-600 text-white' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/60 pointer-events-auto">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-white border-2 border-slate-200 shadow-2xl text-slate-900 overflow-hidden">
        <div className="px-5 py-4 bg-gradient-to-r from-indigo-600 to-sky-600 text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg leading-tight">
                Classifica di Settore (Concorrenti AI)
              </h2>
              <p className="text-xs text-sky-100 mt-0.5">
                Confronta la tua crescita con i rivali della zona industriale
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi classifica"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/20 hover:bg-white/30 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filtri Classifica colorati */}
        <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center gap-2">
          {sortButtons.map((btn) => {
            const active = sortBy === btn.key;
            return (
              <button
                key={btn.key}
                type="button"
                onClick={() => setSortBy(btn.key)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-transform active:scale-95 cursor-pointer ${
                  active
                    ? `${btn.color} shadow-sm`
                    : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {btn.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto custom-scroll space-y-3">
          {entries.map((item, idx) => {
            const rank = idx + 1;
            const rankColor =
              rank === 1
                ? 'bg-amber-400 text-slate-950'
                : rank === 2
                  ? 'bg-slate-300 text-slate-900'
                  : rank === 3
                    ? 'bg-orange-300 text-slate-950'
                    : 'bg-slate-100 text-slate-600';

            return (
              <div
                key={item.id}
                className={`rounded-2xl border-2 p-4 transition-colors ${
                  item.isPlayer
                    ? 'border-blue-500 bg-blue-50/70'
                    : item.isOldFriend
                      ? 'border-sky-300 bg-sky-50/50'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl font-mono-num font-extrabold text-sm flex items-center justify-center shrink-0 ${rankColor}`}
                    >
                      #{rank}
                    </span>
                    <span
                      className="w-4 h-4 rounded-md shrink-0 border border-black/10"
                      style={{ backgroundColor: item.color }}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-bold text-sm sm:text-base text-slate-900 truncate">
                          {item.name}
                        </span>
                        {item.isPlayer && (
                          <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">
                            LA TUA AZIENDA
                          </span>
                        )}
                        {item.isOldFriend && (
                          <span className="px-2 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-bold">
                            VECCHIO AMICO
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                        <Building2 className="w-3 h-3" /> {item.ownerName}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3 pt-3 border-t border-slate-200/80 text-xs">
                  <div>
                    <div className="text-slate-500">Valutazione</div>
                    <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                      {formatEuro(item.valuation, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Fatturato</div>
                    <div className="font-mono-num font-bold text-emerald-700 mt-0.5">
                      {formatEuro(item.revenues, true)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Reputazione</div>
                    <div className="font-mono-num font-bold text-amber-700 mt-0.5 flex items-center gap-1">
                      <Award className="w-3.5 h-3.5" /> {item.reputation}%
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Quota Mercato</div>
                    <div className="font-mono-num font-bold text-sky-700 mt-0.5 flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" /> {formatPercent(item.marketShare)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer shadow-sm"
          >
            Torna in Azienda
          </button>
        </div>
      </div>
    </div>
  );
};
