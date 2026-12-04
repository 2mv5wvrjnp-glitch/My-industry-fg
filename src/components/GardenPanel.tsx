import React from 'react';
import { ArrowUpCircle, Check, Lock, Move, Trees, X } from 'lucide-react';
import {
  GARDEN_BUILD_COST,
  GARDEN_LEVEL_COSTS,
  GARDEN_LEVEL_TITLES,
  GARDEN_STRUCTURES,
} from '../data/gameConfig';
import { getGardenBonuses } from '../engine/simulation';
import { GameState, GardenStructureId } from '../types/game';
import { formatEuro } from '../utils/format';

interface GardenPanelProps {
  state: GameState;
  onClose: () => void;
  onUpgradeGarden: () => void;
  onBuyStructure: (id: GardenStructureId) => void;
  onMoveStructure?: (id: GardenStructureId) => void;
  onMoveGarden?: () => void;
}

export const GardenPanel: React.FC<GardenPanelProps> = ({
  state,
  onClose,
  onUpgradeGarden,
  onBuyStructure,
  onMoveStructure,
  onMoveGarden,
}) => {
  const { level, structures } = state.garden;
  const isUnbuilt = level === 0;
  const bonuses = getGardenBonuses(state);
  const nextCost = isUnbuilt
    ? GARDEN_BUILD_COST
    : level < 4
      ? GARDEN_LEVEL_COSTS[level - 1]
      : 0;
  const canUpgrade = level < 4 && state.cash + state.creditLimit >= nextCost;
  const currentTitle = isUnbuilt
    ? 'Terreno Verde Libero (Da Costruire)'
    : GARDEN_LEVEL_TITLES[level - 1];

  return (
    <aside className="card-chunky fixed top-[72px] right-2.5 bottom-[74px] sm:bottom-[80px] z-30 w-[calc(100vw-20px)] sm:w-[400px] rounded-2xl bg-white flex flex-col text-slate-900 overflow-hidden pointer-events-auto">
      {/* Header */}
      <div className="px-4 py-3.5 border-b border-slate-200 bg-emerald-50 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
            <Trees className="w-4 h-4 shrink-0" />
            <span>Area Relax &amp; Welfare</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">
              {isUnbuilt ? 'Da Costruire' : `Livello ${level}/4`}
            </span>
          </div>
          <h2 className="font-display font-extrabold text-base sm:text-lg text-slate-900 mt-0.5 truncate">
            Giardino Interno Aziendale
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {currentTitle} · {structures.length}/6 strutture installate
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onMoveGarden && (
            <button
              type="button"
              onClick={onMoveGarden}
              title="Sposta Giardino sulla Griglia"
              className="btn-chunky min-h-[38px] px-2.5 rounded-xl bg-indigo-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <Move className="w-3.5 h-3.5" />
              Sposta
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi pannello giardino"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Costruzione / Espansione Giardino */}
      <div className="px-4 py-3 border-b border-slate-200 bg-white flex items-center justify-between gap-3">
        <div className="min-w-0">
          {level < 4 ? (
            <>
              <div className="text-xs font-bold text-slate-800">
                {isUnbuilt
                  ? `Costruisci: ${GARDEN_LEVEL_TITLES[0]}`
                  : `Espandi a Livello ${level + 1}: ${GARDEN_LEVEL_TITLES[level]}`}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                {isUnbuilt
                  ? 'Allestisci la prima area relax in 3D per ridurre lo stress'
                  : 'Sblocca nuove aree benessere e ingrandisce il parco in 3D'}
              </div>
            </>
          ) : (
            <div className="text-xs font-bold text-emerald-700">
              Parco Benessere al Livello Massimo
            </div>
          )}
        </div>

        {level < 4 && (
          <button
            type="button"
            disabled={!canUpgrade}
            onClick={onUpgradeGarden}
            className={`btn-chunky min-h-[42px] px-4 py-2 rounded-xl text-xs font-black text-white flex items-center gap-1.5 shrink-0 ${
              canUpgrade
                ? 'bg-emerald-500 text-slate-950 cursor-pointer'
                : 'bg-slate-300 text-slate-600 cursor-not-allowed'
            }`}
          >
            <ArrowUpCircle className="w-4 h-4" />
            <span>{isUnbuilt ? 'Costruisci ·' : 'Espandi ·'}</span>
            <span className="font-mono-num">{formatEuro(nextCost)}</span>
          </button>
        )}
      </div>

      {/* Impatto Psicologico Totale + Catalogo Strutture */}
      <div className="flex-1 overflow-y-auto custom-scroll p-4 space-y-4">
        <div className="grid grid-cols-2 gap-2.5 rounded-xl border-2 border-emerald-200 bg-emerald-50 p-3.5 text-xs">
          <div>
            <div className="text-slate-600 font-medium">Stress Ridotto</div>
            <div className="font-mono-num text-base font-extrabold text-emerald-700 mt-0.5">
              -{bonuses.stressReduction} pt
            </div>
          </div>
          <div>
            <div className="text-slate-600 font-medium">Felicità Bonus</div>
            <div className="font-mono-num text-base font-extrabold text-emerald-700 mt-0.5">
              +{bonuses.happinessBonus} pt
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Costruisci attrazioni nel giardino interno e spostale liberamente in 3D: appariranno subito e i dipendenti le useranno in pausa!
        </p>

        <div className="space-y-2.5">
          {GARDEN_STRUCTURES.map((item) => {
            const built = structures.includes(item.id);
            const levelOk = level >= item.requiredGardenLevel;
            const cashOk = state.cash + state.creditLimit >= item.cost;

            return (
              <div
                key={item.id}
                className="rounded-xl border-2 border-slate-200 p-3.5 bg-white space-y-2"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">
                      {item.name}
                    </div>
                    <div className="text-[11px] font-semibold text-emerald-700 mt-0.5">
                      -{item.stressReduction} Stress · +{item.happinessBonus} Felicità
                    </div>
                  </div>

                  {built ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onMoveStructure && (
                        <button
                          type="button"
                          onClick={() => onMoveStructure(item.id)}
                          className="btn-chunky px-2.5 py-1 rounded-xl bg-indigo-500 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer"
                        >
                          <Move className="w-3 h-3" />
                          Sposta
                        </button>
                      )}
                      <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-xs font-bold text-emerald-800 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Ok
                      </span>
                    </div>
                  ) : !levelOk ? (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-[11px] font-bold text-slate-500 flex items-center gap-1 shrink-0">
                      <Lock className="w-3 h-3" /> Giardino Lv.{item.requiredGardenLevel}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!cashOk}
                      onClick={() => onBuyStructure(item.id)}
                      className={`btn-chunky min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-black font-mono-num shrink-0 ${
                        cashOk
                          ? 'bg-teal-500 text-slate-950 cursor-pointer'
                          : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      Costruisci · {formatEuro(item.cost)}
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-slate-500 leading-snug">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
