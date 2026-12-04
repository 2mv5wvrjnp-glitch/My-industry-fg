import React from 'react';
import { MapPin, X } from 'lucide-react';
import { LOTS_CONFIG } from '../data/gameConfig';
import { GameState, LotId } from '../types/game';
import { formatEuro } from '../utils/format';

interface LotPurchaseModalProps {
  lotId: LotId;
  state: GameState;
  onBuyLot: (id: LotId) => void;
  onClose: () => void;
}

export const LotPurchaseModal: React.FC<LotPurchaseModalProps> = ({
  lotId,
  state,
  onBuyLot,
  onClose,
}) => {
  const cfg = LOTS_CONFIG[lotId];
  const unlocked = state.lots[lotId].unlocked;
  const canAfford = state.cash + state.creditLimit >= cfg.cost;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/50 pointer-events-auto">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 text-slate-900">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                {cfg.name}
              </h3>
              <p className="text-xs text-slate-500">Espansione Polo Industriale</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-600 leading-relaxed">
          {cfg.bonusDesc}
        </p>

        <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-600">Prezzo Terreno</span>
          <span className="font-mono-num text-base font-bold text-slate-900">
            {formatEuro(cfg.cost)}
          </span>
        </div>

        <div className="mt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[44px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold cursor-pointer"
          >
            Annulla
          </button>
          {!unlocked && (
            <button
              type="button"
              disabled={!canAfford}
              onClick={() => onBuyLot(lotId)}
              className={`flex-1 min-h-[44px] rounded-xl text-sm font-bold text-white cursor-pointer transition-opacity ${
                canAfford ? 'hover:opacity-95' : 'opacity-45 cursor-not-allowed'
              }`}
              style={{ backgroundColor: state.corporateColor }}
            >
              {canAfford ? 'Acquista Lotto' : 'Fondi Insufficienti'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
