import React from 'react';
import {
  ArrowUpCircle,
  Info,
  Move,
  PackagePlus,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
  Trees,
  X,
} from 'lucide-react';
import {
  BUILDINGS_CONFIG,
  GARDEN_BUILD_COST,
  GARDEN_LEVEL_COSTS,
  GARDEN_LEVEL_TITLES,
} from '../data/gameConfig';
import { canUpgradeBuilding } from '../engine/simulation';
import { BuildingId, GameState } from '../types/game';
import { formatEuro } from '../utils/format';

interface RadialBuildingMenuProps {
  state: GameState;
  target: { type: 'building'; id: BuildingId } | { type: 'garden' };
  anchor: { x: number; y: number } | null;
  onManage: () => void;
  onUpgrade: () => void;
  onQuickAction: () => void;
  onStartMove: () => void;
  onClose: () => void;
}

export const RadialBuildingMenu: React.FC<RadialBuildingMenuProps> = ({
  state,
  target,
  anchor,
  onManage,
  onUpgrade,
  onQuickAction,
  onStartMove,
  onClose,
}) => {
  const cx = Math.min(
    Math.max(anchor?.x ?? window.innerWidth / 2, 145),
    window.innerWidth - 145,
  );
  const cy = Math.min(
    Math.max(anchor?.y ?? window.innerHeight / 2, 160),
    window.innerHeight - 155,
  );

  let title = '';
  let levelText = '';
  let upgradeLabel = '';
  let upgradeCost = 0;
  let canUpgrade = false;
  let isMax = false;
  let quickLabel = '';
  let quickIcon: React.ReactNode = <SlidersHorizontal className="w-5 h-5" />;

  if (target.type === 'garden') {
    const lvl = state.garden.level;
    title = 'Giardino Interno';
    levelText = lvl === 0 ? 'Area Libera' : `Lv.${lvl} · ${GARDEN_LEVEL_TITLES[lvl - 1]}`;
    isMax = lvl >= 4;
    upgradeCost = lvl === 0 ? GARDEN_BUILD_COST : lvl < 4 ? GARDEN_LEVEL_COSTS[lvl - 1] : 0;
    canUpgrade = !isMax && state.cash + state.creditLimit >= upgradeCost;
    upgradeLabel = lvl === 0 ? 'Costruisci' : 'Espandi';
    quickLabel = 'Strutture 3D';
    quickIcon = <Trees className="w-5 h-5" />;
  } else {
    const cfg = BUILDINGS_CONFIG[target.id];
    const lvl = state.buildings[target.id].level;
    title = cfg.shortName;
    levelText = lvl === 0 ? 'Terreno Libero' : `Lv.${lvl}/5 · ${cfg.levelTitles[lvl - 1]}`;
    const check = canUpgradeBuilding(state, target.id);
    isMax = lvl >= 5;
    upgradeCost = check.cost;
    canUpgrade = check.allowed;
    upgradeLabel = lvl === 0 ? 'Costruisci' : 'Potenzia';

    if (target.id === 'fabbrica') {
      quickLabel = state.productionActive ? 'Pausa Linea' : 'Avvia Linea';
      quickIcon = state.productionActive ? (
        <Pause className="w-5 h-5" />
      ) : (
        <Play className="w-5 h-5" />
      );
    } else if (target.id === 'magazzino') {
      quickLabel = '+20 Mat. Prime';
      quickIcon = <PackagePlus className="w-5 h-5" />;
    } else if (target.id === 'ceo') {
      quickLabel = 'Bilancio';
      quickIcon = <Info className="w-5 h-5" />;
    } else {
      quickLabel = 'Gestisci';
      quickIcon = <Sparkles className="w-5 h-5" />;
    }
  }

  return (
    <div
      style={{ left: cx, top: cy }}
      className="fixed -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none select-none"
    >
      {/* Targhetta compatta sopra edificio */}
      <div className="pointer-events-auto -mt-20 mb-2 mx-auto w-max max-w-[260px] rounded-2xl bg-slate-900 text-white border-2 border-amber-400 shadow-2xl px-3.5 py-2 flex items-center gap-2.5">
        <div className="min-w-0">
          <div className="font-display font-extrabold text-sm leading-tight truncate">
            {title}
          </div>
          <div className="text-[11px] font-semibold text-amber-300 truncate">
            {levelText}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi menu radiale"
          className="w-6 h-6 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Arco radiale inferiore stile Clash of Clans */}
      <div className="pointer-events-auto flex items-start justify-center gap-2.5 mt-16">
        {/* 1. Info / Gestisci */}
        <button
          type="button"
          onClick={onManage}
          className="btn-chunky flex flex-col items-center gap-1 bg-sky-500 text-slate-950 rounded-2xl px-3 py-2 min-w-[68px] cursor-pointer"
        >
          <Info className="w-5 h-5" />
          <span className="text-[11px] font-black leading-none">Gestisci</span>
        </button>

        {/* 2. Costruisci / Potenzia */}
        {!isMax && (
          <button
            type="button"
            disabled={!canUpgrade}
            onClick={onUpgrade}
            className={`btn-chunky -mt-3 flex flex-col items-center gap-1 rounded-2xl px-3 py-2 min-w-[82px] ${
              canUpgrade
                ? 'bg-emerald-500 text-slate-950 cursor-pointer'
                : 'bg-slate-600 text-slate-300 cursor-not-allowed opacity-85'
            }`}
          >
            <ArrowUpCircle className="w-5 h-5" />
            <span className="text-[11px] font-black leading-none">{upgradeLabel}</span>
            <span className="font-mono-num text-[10px] font-extrabold leading-none">
              {formatEuro(upgradeCost, true)}
            </span>
          </button>
        )}

        {/* 3. Azione Rapida */}
        <button
          type="button"
          onClick={onQuickAction}
          className="btn-chunky flex flex-col items-center gap-1 bg-amber-400 text-slate-950 rounded-2xl px-3 py-2 min-w-[68px] cursor-pointer"
        >
          {quickIcon}
          <span className="text-[11px] font-black leading-none whitespace-nowrap">
            {quickLabel}
          </span>
        </button>

        {/* 4. Sposta su Griglia */}
        <button
          type="button"
          onClick={onStartMove}
          className="btn-chunky flex flex-col items-center gap-1 bg-indigo-500 text-white rounded-2xl px-3 py-2 min-w-[64px] cursor-pointer"
        >
          <Move className="w-5 h-5" />
          <span className="text-[11px] font-black leading-none">Sposta</span>
        </button>
      </div>
    </div>
  );
};
