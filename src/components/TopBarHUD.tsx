import React from 'react';
import {
  Compass,
  Crown,
  FastForward,
  FileSpreadsheet,
  Moon,
  Pause,
  Play,
  Sparkles,
  Sun,
  Sunset,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SEASON_MILESTONES } from '../data/gameConfig';
import { isMilestoneUnlocked } from '../engine/simulation';
import { DayPhase } from '../three/IndustrialScene';
import { GameSpeed, GameState } from '../types/game';
import { formatEuro, formatGameDate, formatPercent } from '../utils/format';
import { RollingNumber } from './RollingNumber';

interface TopBarHUDProps {
  state: GameState;
  muted: boolean;
  dayPhase: DayPhase;
  cashRef: React.RefObject<HTMLDivElement | null>;
  onSetSpeed: (speed: GameSpeed) => void;
  onOpenBalance: () => void;
  onOpenSeasonPass: () => void;
  onOpenCompetitors: () => void;
  onOpenChallenges: () => void;
  onToggleMute: () => void;
  onResetCamera: () => void;
}

const PHASE_BADGE: Record<DayPhase, { label: string; icon: React.ReactNode; color: string }> = {
  mattina: {
    label: 'Mattina',
    icon: <Sun className="w-3.5 h-3.5 text-amber-300" />,
    color: 'text-amber-200',
  },
  pomeriggio: {
    label: 'Pomeriggio',
    icon: <Sun className="w-3.5 h-3.5 text-orange-300" />,
    color: 'text-orange-200',
  },
  tramonto: {
    label: 'Tramonto',
    icon: <Sunset className="w-3.5 h-3.5 text-rose-300" />,
    color: 'text-rose-200',
  },
  notte: {
    label: 'Notte',
    icon: <Moon className="w-3.5 h-3.5 text-sky-300" />,
    color: 'text-sky-200',
  },
};

export const TopBarHUD: React.FC<TopBarHUDProps> = ({
  state,
  muted,
  dayPhase,
  cashRef,
  onSetSpeed,
  onOpenBalance,
  onOpenSeasonPass,
  onOpenCompetitors,
  onOpenChallenges,
  onToggleMute,
  onResetCamera,
}) => {
  const cashDanger = state.cash < 0;
  const readyToClaimCount = state.dailyChallenges.filter(
    (c) => c.completed && !c.claimed,
  ).length;
  const completedCount = state.dailyChallenges.filter((c) => c.completed).length;

  const readyChestsCount = SEASON_MILESTONES.filter(
    (ms) =>
      !state.claimedMilestones.includes(ms.id) &&
      isMilestoneUnlocked(state, ms.id),
  ).length;

  const phaseInfo = PHASE_BADGE[dayPhase];

  return (
    <header className="fixed top-2.5 left-2.5 right-2.5 z-30 pointer-events-none flex justify-center">
      <div className="pointer-events-auto w-full max-w-[1460px] rounded-2xl bg-slate-900 text-white border-2 border-slate-700 border-b-4 shadow-2xl px-3 py-2 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2">
        {/* Identità Azienda */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <span
            className="w-4 h-4 rounded-md shrink-0 border-2 border-white/30"
            style={{ backgroundColor: state.corporateColor }}
          />
          <span className="font-display font-extrabold text-sm sm:text-base tracking-tight truncate max-w-[130px] sm:max-w-[175px]">
            {state.companyName}
          </span>
        </div>

        {/* Cruscotto CEO cliccabile */}
        <button
          type="button"
          onClick={onOpenBalance}
          title="Tocca per vedere entrate e spese della tua azienda"
          className="btn-chunky flex-1 min-w-0 flex items-center justify-start lg:justify-center gap-3 sm:gap-4 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 cursor-pointer overflow-x-auto"
        >
          <div ref={cashRef} className="text-left shrink-0">
            <div className="text-[11px] text-slate-400 leading-none">Soldi</div>
            <div
              className={`font-mono-num text-xs sm:text-sm font-black mt-1 whitespace-nowrap ${
                cashDanger ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              <RollingNumber
                value={state.cash}
                formatter={(v) => formatEuro(Math.round(v))}
              />
            </div>
          </div>

          <span className="h-6 w-px bg-slate-700 shrink-0" aria-hidden="true" />

          <div className="text-left shrink-0">
            <div className="text-[11px] text-slate-400 leading-none">Valore</div>
            <div className="font-mono-num text-xs sm:text-sm font-black text-white mt-1 whitespace-nowrap">
              <RollingNumber
                value={state.valuation}
                formatter={(v) => formatEuro(Math.round(v), true)}
              />
            </div>
          </div>

          <span className="h-6 w-px bg-slate-700 shrink-0" aria-hidden="true" />

          <div className="text-left shrink-0">
            <div className="text-[11px] text-slate-400 leading-none">Quota</div>
            <div className="font-mono-num text-xs sm:text-sm font-bold text-sky-300 mt-1 whitespace-nowrap">
              {formatPercent(state.marketShare)}
            </div>
          </div>

          <span className="h-6 w-px bg-slate-700 shrink-0" aria-hidden="true" />

          <div className="text-left shrink-0">
            <div className="text-[11px] text-slate-400 leading-none">Clienti</div>
            <div className="font-mono-num text-xs sm:text-sm font-bold text-amber-300 mt-1 whitespace-nowrap">
              {Math.round(state.reputation)}%
            </div>
          </div>

          <span className="h-6 w-px bg-slate-700 shrink-0 hidden sm:block" aria-hidden="true" />

          <div className="text-left shrink-0 hidden sm:block">
            <div className={`text-[11px] leading-none flex items-center gap-1 font-bold ${phaseInfo.color}`}>
              {phaseInfo.icon}
              <span>{phaseInfo.label}</span>
            </div>
            <div className="font-mono-num text-xs sm:text-sm font-semibold text-slate-100 mt-1 whitespace-nowrap">
              {formatGameDate(state.day, state.month, state.year)}
            </div>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-400 text-slate-950 text-xs font-black shrink-0">
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Conti</span>
          </span>
        </button>

        {/* Tasti Gioco Chunky */}
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap sm:flex-nowrap">
          <button
            type="button"
            onClick={onOpenSeasonPass}
            className={`btn-chunky min-h-[38px] px-3 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              readyChestsCount > 0
                ? 'bg-amber-400 text-slate-950'
                : 'bg-violet-600 text-white'
            }`}
          >
            <Crown className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Premi</span>
            <span className="font-mono-num">
              {readyChestsCount > 0
                ? `+${readyChestsCount} Baule`
                : `${state.claimedMilestones.length}/${SEASON_MILESTONES.length}`}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenChallenges}
            className={`btn-chunky min-h-[38px] px-3 rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer ${
              readyToClaimCount > 0
                ? 'bg-emerald-400 text-slate-950'
                : 'bg-amber-500 text-slate-950'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Sfide</span>
            <span className="font-mono-num">
              {readyToClaimCount > 0 ? `+${readyToClaimCount}!` : `${completedCount}/3`}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCompetitors}
            className="btn-chunky min-h-[38px] px-3 rounded-xl bg-indigo-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden lg:inline">Classifica</span>
          </button>

          <div className="flex items-center bg-slate-800 rounded-xl p-0.5 border border-slate-700">
            <button
              type="button"
              onClick={() => onSetSpeed(0)}
              aria-label="Pausa"
              title="Pausa"
              className={`min-h-[34px] min-w-[34px] px-2 rounded-lg flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
                state.speed === 0
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onSetSpeed(1)}
              aria-label="Velocità 1x"
              title="Velocità Normale (1x)"
              className={`min-h-[34px] min-w-[34px] px-2 rounded-lg flex items-center justify-center gap-1 text-xs font-bold font-mono-num transition-colors cursor-pointer ${
                state.speed === 1
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Play className="w-3.5 h-3.5" />
              1x
            </button>
            <button
              type="button"
              onClick={() => onSetSpeed(3)}
              aria-label="Velocità 3x"
              title="Velocità Veloce (3x)"
              className={`min-h-[34px] min-w-[34px] px-2 rounded-lg flex items-center justify-center gap-1 text-xs font-bold font-mono-num transition-colors cursor-pointer ${
                state.speed === 3
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <FastForward className="w-3.5 h-3.5" />
              3x
            </button>
          </div>

          <button
            type="button"
            onClick={onResetCamera}
            title="Centra Inquadratura"
            aria-label="Centra Inquadratura"
            className="btn-chunky min-h-[38px] min-w-[38px] rounded-xl bg-sky-500 flex items-center justify-center text-slate-950 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? 'Audio OFF - Tocca per attivare' : 'Audio ON - Tocca per silenziare'}
            aria-label={muted ? 'Attiva Audio' : 'Silenzia Audio'}
            className={`btn-chunky min-h-[38px] px-2.5 rounded-xl flex items-center justify-center gap-1 text-xs font-black cursor-pointer ${
              muted
                ? 'bg-slate-700 text-slate-300'
                : 'bg-emerald-500 text-slate-950'
            }`}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            <span className="hidden sm:inline">{muted ? 'OFF' : 'ON'}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
