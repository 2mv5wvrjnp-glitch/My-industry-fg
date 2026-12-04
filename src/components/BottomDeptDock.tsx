import React from 'react';
import {
  Briefcase,
  ChevronDown,
  ChevronUp,
  Cpu,
  Factory,
  Landmark,
  Package,
  Trees,
  Users,
} from 'lucide-react';
import { BUILDINGS_CONFIG } from '../data/gameConfig';
import { getManagementStatus } from '../engine/simulation';
import { BuildingId, GameState } from '../types/game';

interface BottomDeptDockProps {
  state: GameState;
  selectedBuilding: BuildingId | null;
  gardenSelected: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectBuilding: (id: BuildingId) => void;
  onSelectGarden: () => void;
}

const ICONS: Record<BuildingId, React.ReactNode> = {
  ceo: <Landmark className="w-4 h-4" />,
  fabbrica: <Factory className="w-4 h-4" />,
  magazzino: <Package className="w-4 h-4" />,
  commerciale: <Briefcase className="w-4 h-4" />,
  hr: <Users className="w-4 h-4" />,
  rd: <Cpu className="w-4 h-4" />,
};

const DEPT_COLORS: Record<BuildingId, string> = {
  ceo: 'bg-indigo-600 text-white',
  fabbrica: 'bg-orange-600 text-white',
  magazzino: 'bg-amber-400 text-slate-950',
  commerciale: 'bg-sky-400 text-slate-950',
  hr: 'bg-rose-600 text-white',
  rd: 'bg-violet-600 text-white',
};

const ORDER: BuildingId[] = [
  'ceo',
  'fabbrica',
  'magazzino',
  'commerciale',
  'hr',
  'rd',
];

export const BottomDeptDock: React.FC<BottomDeptDockProps> = ({
  state,
  selectedBuilding,
  gardenSelected,
  collapsed,
  onToggleCollapse,
  onSelectBuilding,
  onSelectGarden,
}) => {
  const mgmt = getManagementStatus(state);

  return (
    <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none max-w-[96vw]">
      <button
        type="button"
        onClick={onToggleCollapse}
        className="btn-chunky pointer-events-auto mb-1.5 px-3.5 py-1 rounded-t-xl rounded-b-md bg-slate-900 text-white border border-slate-700 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5 text-emerald-400" />
            Mostra Reparti
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5 text-sky-400" />
            Nascondi Barra
          </>
        )}
      </button>

      {!collapsed && (
        <nav className="pointer-events-auto flex items-center gap-2 p-2 rounded-2xl bg-slate-900 border-2 border-slate-700 border-b-4 shadow-2xl overflow-x-auto max-w-full">
          {ORDER.map((id) => {
            const cfg = BUILDINGS_CONFIG[id];
            const lvl = state.buildings[id].level;
            const active = selectedBuilding === id;
            const badgeCount =
              id === 'commerciale' ? state.activeOrders.length : undefined;
            const showOverload = (id === 'hr' || id === 'fabbrica') && mgmt.overloaded;

            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectBuilding(id)}
                className={`btn-chunky min-h-[44px] px-3.5 py-2 rounded-xl flex items-center gap-2 text-xs font-black whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'ring-2 ring-white scale-[1.03] ' + DEPT_COLORS[id]
                    : showOverload
                      ? 'bg-rose-600 text-white ring-2 ring-amber-300'
                      : DEPT_COLORS[id]
                }`}
              >
                {ICONS[id]}
                <span>{cfg.shortName}</span>
                {lvl === 0 ? (
                  <span className="px-1.5 py-0.5 rounded bg-white/25 text-[10px] font-black uppercase tracking-wide">
                    Costruisci
                  </span>
                ) : (
                  <span className="font-mono-num text-[11px] opacity-90">
                    Lv.{lvl}
                  </span>
                )}
                {showOverload && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-300 text-slate-950 text-[10px] font-black">
                    1:8!
                  </span>
                )}
                {badgeCount !== undefined && badgeCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-white text-slate-950 font-mono-num text-[10px] font-black">
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={onSelectGarden}
            className={`btn-chunky min-h-[44px] px-3.5 py-2 rounded-xl flex items-center gap-2 text-xs font-black whitespace-nowrap shrink-0 cursor-pointer bg-emerald-500 text-slate-950 ${
              gardenSelected ? 'ring-2 ring-white scale-[1.03]' : ''
            }`}
          >
            <Trees className="w-4 h-4" />
            <span>Giardino</span>
            {state.garden.level === 0 ? (
              <span className="px-1.5 py-0.5 rounded bg-white/35 text-[10px] font-black uppercase tracking-wide">
                Costruisci
              </span>
            ) : (
              <span className="font-mono-num text-[11px] opacity-90">
                Lv.{state.garden.level}
              </span>
            )}
          </button>
        </nav>
      )}
    </div>
  );
};
