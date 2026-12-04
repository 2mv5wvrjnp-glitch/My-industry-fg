import React, { useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  getBuildingAssetsValue,
  getMonthlyMaintenance,
  getMonthlySalaries,
} from '../engine/simulation';
import { GameState } from '../types/game';
import { formatEuro, formatGameDate } from '../utils/format';

interface BalanceSheetModalProps {
  state: GameState;
  onClose: () => void;
  onRequestReset: () => void;
}

type Tab = 'ce' | 'sp' | 'cf';

export const BalanceSheetModal: React.FC<BalanceSheetModalProps> = ({
  state,
  onClose,
  onRequestReset,
}) => {
  const [tab, setTab] = useState<Tab>('ce');
  const [confirmReset, setConfirmReset] = useState(false);

  const cur = state.currentMonthLedger;
  const prev = state.previousMonthLedger;

  const estSalaries = getMonthlySalaries(state);
  const estMaintenance = getMonthlyMaintenance(state);
  const assetsValue = getBuildingAssetsValue(state);
  const inventoryValue =
    state.rawMaterials * state.rawMaterialPrice +
    state.finishedGoods * state.sellingPrice * 0.7;

  const cashPositive = Math.max(0, state.cash);
  const overdraftUsed = Math.max(0, -state.cash);
  const activeLoansDebt = state.activeLoans.reduce(
    (sum, l) => sum + l.remainingPrincipal,
    0,
  );
  const totalAssets = cashPositive + inventoryValue + assetsValue;
  const equity = totalAssets - overdraftUsed - activeLoansDebt;

  const curOperatingProfit =
    cur.revenues -
    cur.rawMaterialsCost -
    cur.penaltiesCost -
    estSalaries -
    estMaintenance -
    state.marketingBudgetMonthly -
    state.rdBudgetMonthly;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/55 pointer-events-auto">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-2xl text-slate-900 overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-display font-bold text-slate-900">
              I Tuoi Conti · {state.companyName}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Aggiornato al {formatGameDate(state.day, state.month, state.year)} · Fine mese tra {31 - state.day} giorni
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi conti"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 flex items-center gap-1.5 bg-slate-50">
          <button
            type="button"
            onClick={() => setTab('ce')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'ce'
                ? 'bg-sky-600 text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            Guadagni e Spese
          </button>
          <button
            type="button"
            onClick={() => setTab('sp')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'sp'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            Cosa Possiedi
          </button>
          <button
            type="button"
            onClick={() => setTab('cf')}
            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'cf'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 hover:bg-slate-200/70'
            }`}
          >
            Entrate e Uscite
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto custom-scroll space-y-4">
          {tab === 'ce' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex justify-between text-xs font-bold text-slate-700">
                  <span>Questo Mese vs Mese Scorso</span>
                  <span>Attuale / Scorso</span>
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  <Row
                    label="Incassi dalle Vendite"
                    cur={formatEuro(cur.revenues)}
                    prev={prev ? formatEuro(prev.revenues) : '—'}
                    positive
                  />
                  <Row
                    label="Acquisto Materiali"
                    cur={`-${formatEuro(cur.rawMaterialsCost)}`}
                    prev={prev ? `-${formatEuro(prev.rawMaterialsCost)}` : '—'}
                  />
                  <Row
                    label="Stipendi Squadra (fine mese)"
                    cur={`-${formatEuro(estSalaries)}`}
                    prev={prev ? `-${formatEuro(prev.salariesCost)}` : '—'}
                  />
                  <Row
                    label="Bollette e Spese Edifici (fine mese)"
                    cur={`-${formatEuro(estMaintenance)}`}
                    prev={prev ? `-${formatEuro(prev.maintenanceCost)}` : '—'}
                  />
                  <Row
                    label="Pubblicità e Ricerca"
                    cur={`-${formatEuro(state.marketingBudgetMonthly + state.rdBudgetMonthly)}`}
                    prev={prev ? `-${formatEuro(prev.marketingAndRdCost)}` : '—'}
                  />
                  <Row
                    label="Multe per Ritardi"
                    cur={`-${formatEuro(cur.penaltiesCost)}`}
                    prev={prev ? `-${formatEuro(prev.penaltiesCost)}` : '—'}
                    danger={cur.penaltiesCost > 0}
                  />
                </div>
                <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between text-sm font-bold">
                  <span>Guadagno Netto Stimato del Mese</span>
                  <span
                    className={`font-mono-num ${
                      curOperatingProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatEuro(curOperatingProfit)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Vendite Totali di Sempre</div>
                  <div className="font-mono-num text-base font-bold text-slate-900 mt-1">
                    {formatEuro(state.cumulativeRevenues)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Ordini Consegnati / Persi</div>
                  <div className="font-mono-num text-base font-bold text-slate-900 mt-1">
                    {state.completedOrdersCount} / {state.failedOrdersCount}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'sp' && (
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                  Tutto Ciò Che Hai
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  <SimpleRow label="Soldi in Tasca" value={formatEuro(cashPositive)} />
                  <SimpleRow label="Valore Merce in Magazzino" value={formatEuro(inventoryValue)} />
                  <SimpleRow label="Edifici, Camioncini & Terreni" value={formatEuro(assetsValue)} />
                </div>
                <div className="px-4 py-3 bg-slate-900 text-white flex justify-between text-sm font-bold">
                  <span>Totale Beni</span>
                  <span className="font-mono-num">{formatEuro(totalAssets)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                  Debiti &amp; Valore Tuo
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  <SimpleRow
                    label="Scoperto Banca Usato"
                    value={formatEuro(overdraftUsed)}
                    danger={overdraftUsed > 0}
                  />
                  <SimpleRow
                    label="Rate Prestiti Rimaste"
                    value={formatEuro(activeLoansDebt)}
                    danger={activeLoansDebt > 0}
                  />
                  <SimpleRow
                    label="Quota dei Soci"
                    value={`${state.equitySoldPercent}%`}
                  />
                  <SimpleRow
                    label="Valore Netto Tuo"
                    value={formatEuro(equity)}
                  />
                </div>
                <div className="px-4 py-3 bg-slate-900 text-white flex justify-between text-sm font-bold">
                  <span>Valore Totale Azienda</span>
                  <span className="font-mono-num text-sky-300">{formatEuro(state.valuation)}</span>
                </div>
              </div>
            </div>
          )}

          {tab === 'cf' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                  Soldi Entrati e Usciti Questo Mese
                </div>
                <div className="divide-y divide-slate-100 text-sm">
                  <SimpleRow label="Soldi ricevuti dai clienti" value={`+${formatEuro(cur.revenues)}`} positive />
                  <SimpleRow label="Pagamenti per materiali" value={`-${formatEuro(cur.rawMaterialsCost)}`} />
                  <SimpleRow label="Spese per edifici, mezzi e invenzioni" value={`-${formatEuro(cur.capexUpgrades)}`} />
                  <SimpleRow label="Multe pagate" value={`-${formatEuro(cur.penaltiesCost)}`} />
                </div>
                <div className="px-4 py-3 bg-slate-900 text-white flex justify-between text-sm font-bold">
                  <span>Differenza Mese Corrente</span>
                  <span
                    className={`font-mono-num ${
                      cur.netCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {formatEuro(cur.netCashFlow)}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Ogni fine mese (Giorno 30) si pagano in automatico gli stipendi, le bollette degli edifici e una piccola tassa sui guadagni. Cerca di non scendere sotto la riserva massima concessa dalla banca ({formatEuro(-state.creditLimit)}).
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Nuova Partita
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-rose-700">Confermi azzeramento?</span>
              <button
                type="button"
                onClick={onRequestReset}
                className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                Sì, Ricomincia
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Annulla
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>
    </div>
  );
};

const Row: React.FC<{
  label: string;
  cur: string;
  prev: string;
  positive?: boolean;
  danger?: boolean;
}> = ({ label, cur, prev, positive, danger }) => (
  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
    <span className="text-slate-700">{label}</span>
    <div className="flex items-center gap-4 font-mono-num text-xs sm:text-sm">
      <span
        className={`font-bold ${
          positive ? 'text-emerald-600' : danger ? 'text-rose-600' : 'text-slate-900'
        }`}
      >
        {cur}
      </span>
      <span className="text-slate-400 w-24 text-right hidden sm:inline">{prev}</span>
    </div>
  </div>
);

const SimpleRow: React.FC<{
  label: string;
  value: string;
  positive?: boolean;
  danger?: boolean;
}> = ({ label, value, positive, danger }) => (
  <div className="px-4 py-2.5 flex items-center justify-between gap-2">
    <span className="text-slate-700">{label}</span>
    <span
      className={`font-mono-num font-bold ${
        positive ? 'text-emerald-600' : danger ? 'text-rose-600' : 'text-slate-900'
      }`}
    >
      {value}
    </span>
  </div>
);
