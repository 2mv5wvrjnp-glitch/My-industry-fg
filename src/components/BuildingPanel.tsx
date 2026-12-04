import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Check,
  Coins,
  FileSpreadsheet,
  Landmark,
  Lock,
  Minus,
  Move,
  Pause,
  Play,
  Plus,
  ShoppingCart,
  Star,
  Trees,
  Trophy,
  Truck,
  X,
} from 'lucide-react';
import {
  BUILDINGS_CONFIG,
  LOAN_OFFERS,
  LOTS_CONFIG,
  MANAGER_MONTHLY_SALARY,
  TECH_BRANCH_LABELS,
  TECH_UPGRADES,
  TECHNICIAN_MONTHLY_SALARY,
  TECH_UPGRADES as ALL_TECHS,
  TRUCK_PURCHASE_COST,
  VENTURE_OFFERS,
  WORKER_MONTHLY_SALARY,
  TechBranch,
} from '../data/gameConfig';
import {
  canUpgradeBuilding,
  getDailyProductionRate,
  getManagementStatus,
  getMonthlyMaintenance,
  getMonthlySalaries,
  getRawMaterialPerUnit,
  getSupplierUnitPrice,
  getTruckCapacity,
  getWarehouseCapacity,
} from '../engine/simulation';
import { BuildingId, GameState, LotId } from '../types/game';
import { formatEuro } from '../utils/format';

interface BuildingPanelProps {
  buildingId: BuildingId;
  state: GameState;
  onClose: () => void;
  onEnterMoveMode?: (id: BuildingId) => void;
  onUpgradeBuilding: (id: BuildingId) => void;
  onBuyLot: (lotId: LotId) => void;
  onOpenBalance: () => void;
  onOpenCompetitors: () => void;
  onTakeBankLoan: (offerId: string) => void;
  onRepayLoanEarly: (loanId: string) => void;
  onSellEquity: (offerId: string) => void;
  onBuyRaw: (amount: number, paymentMode: 'cash' | 'credit', supplierId: string) => void;
  onSelectSupplier: (supplierId: string) => void;
  onPaySupplierDebt: (supplierId: string) => void;
  onToggleProduction: () => void;
  onSetShiftRate: (rate: number) => void;
  onBuyTruck: () => void;
  onToggleAutoReorder: () => void;
  onToggleAutoShip: () => void;
  onAcceptOrder: (orderId: string) => void;
  onShipOrder: (orderId: string) => void;
  onSetSellingPrice: (price: number) => void;
  onSetMarketingBudget: (budget: number) => void;
  onChangeStaff: (role: 'workers' | 'technicians' | 'managers', delta: number) => void;
  onSetSalaryMultiplier: (mult: number) => void;
  onSetRestPolicy: (policy: 'ridotte' | 'standard' | 'estese') => void;
  onToggleTraining: () => void;
  onSetRdBudget: (budget: number) => void;
  onUnlockTech: (techId: string) => void;
  onSwitchBuilding: (id: BuildingId) => void;
  onOpenGarden: () => void;
}

export const BuildingPanel: React.FC<BuildingPanelProps> = ({
  buildingId,
  state,
  onClose,
  onEnterMoveMode,
  onUpgradeBuilding,
  onBuyLot,
  onOpenBalance,
  onOpenCompetitors,
  onTakeBankLoan,
  onRepayLoanEarly,
  onSellEquity,
  onBuyRaw,
  onSelectSupplier,
  onPaySupplierDebt,
  onToggleProduction,
  onSetShiftRate,
  onBuyTruck,
  onToggleAutoReorder,
  onToggleAutoShip,
  onAcceptOrder,
  onShipOrder,
  onSetSellingPrice,
  onSetMarketingBudget,
  onChangeStaff,
  onSetSalaryMultiplier,
  onSetRestPolicy,
  onToggleTraining,
  onSetRdBudget,
  onUnlockTech,
  onSwitchBuilding,
  onOpenGarden,
}) => {
  const [rawPayMode, setRawPayMode] = useState<'cash' | 'credit'>('cash');
  const [ceoTab, setCeoTab] = useState<'overview' | 'loans' | 'vc'>('overview');

  const cfg = BUILDINGS_CONFIG[buildingId];
  const level = state.buildings[buildingId].level;
  const isUnbuilt = level === 0;
  const levelTitle = isUnbuilt ? 'Terreno Libero (Da Costruire)' : cfg.levelTitles[level - 1];
  const nextLevelTitle = level < 5 ? cfg.levelTitles[level] : null;
  const upgradeCheck = canUpgradeBuilding(state, buildingId);
  const maintenance = isUnbuilt ? 0 : cfg.monthlyMaintenance[level - 1];

  const warehouseCap = getWarehouseCapacity(state);
  const truckCap = getTruckCapacity(state);
  const dailyOutput = getDailyProductionRate(state);
  const rawPerUnit = getRawMaterialPerUnit(state);
  const mgmt = getManagementStatus(state);

  const selectedSupplier =
    state.suppliers.find((s) => s.id === state.selectedSupplierId) ??
    state.suppliers[0];
  const activeSupplierPrice = getSupplierUnitPrice(state, selectedSupplier);

  return (
    <aside className="card-chunky fixed top-[72px] right-2.5 bottom-[74px] sm:bottom-[80px] z-30 w-[calc(100vw-20px)] sm:w-[410px] rounded-2xl bg-white flex flex-col text-slate-900 overflow-hidden pointer-events-auto">
      {/* Header Reparto */}
      <div className="px-4 py-3.5 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ backgroundColor: state.corporateColor }}
            />
            <span className="truncate">{cfg.role}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-mono-num ${isUnbuilt ? 'text-amber-700' : 'text-slate-800'}`}>
              {isUnbuilt ? 'Da Costruire' : `Livello ${level}/5`}
            </span>
          </div>
          <h2 className="font-display font-extrabold text-base sm:text-lg text-slate-900 mt-0.5 truncate">
            {cfg.name}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {isUnbuilt ? (
              <span>Lotto pronto per la costruzione · 0 €/mese</span>
            ) : (
              <>
                Struttura: <span className="font-semibold text-slate-700">{levelTitle}</span> · {formatEuro(maintenance)}/mese
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onEnterMoveMode && (
            <button
              type="button"
              onClick={() => onEnterMoveMode(buildingId)}
              title="Sposta Edificio sulla Griglia"
              className="btn-chunky min-h-[38px] px-2.5 rounded-xl bg-indigo-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
            >
              <Move className="w-3.5 h-3.5" />
              Sposta
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi pannello reparto"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white hover:bg-slate-200 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Sezione Costruzione / Potenziamento Edificio */}
      <div className="px-4 py-3 border-b border-slate-200 bg-white flex items-center justify-between gap-3">
        <div className="min-w-0">
          {level < 5 ? (
            <>
              <div className="text-xs font-bold text-slate-800">
                {isUnbuilt
                  ? `Costruisci: ${nextLevelTitle}`
                  : `Potenzia a Livello ${level + 1}: ${nextLevelTitle}`}
              </div>
              {!upgradeCheck.allowed && upgradeCheck.reason && (
                <div className="text-[11px] text-amber-700 font-medium mt-0.5">
                  {upgradeCheck.reason}
                </div>
              )}
            </>
          ) : (
            <div className="text-xs font-bold text-emerald-700">
              Livello Massimo Raggiunto (Polo Tecnologico)
            </div>
          )}
        </div>

        {level < 5 && (
          <button
            type="button"
            disabled={!upgradeCheck.allowed}
            onClick={() => onUpgradeBuilding(buildingId)}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shrink-0 transition-opacity ${
              isUnbuilt ? 'bg-emerald-600 hover:bg-emerald-500' : ''
            } ${
              upgradeCheck.allowed
                ? 'cursor-pointer hover:opacity-95 shadow-sm'
                : 'opacity-45 cursor-not-allowed'
            }`}
            style={isUnbuilt ? undefined : { backgroundColor: state.corporateColor }}
          >
            <ArrowUpCircle className="w-4 h-4" />
            <span>{isUnbuilt ? 'Costruisci ·' : ''}</span>
            <span className="font-mono-num">{formatEuro(upgradeCheck.cost)}</span>
          </button>
        )}
      </div>

      {/* Contenuto Operativo Specifico */}
      <div className="flex-1 overflow-y-auto custom-scroll p-4 space-y-4">
        <p className="text-xs text-slate-600 leading-relaxed">{cfg.description}</p>

        {isUnbuilt ? (
          <div className="rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/70 p-4 space-y-3 text-center">
            <div className="text-sm font-extrabold text-slate-900">
              Cantiere Pronto: {nextLevelTitle}
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {buildingId === 'fabbrica' &&
                'Costruisci la tua prima Bottega Artigiana per iniziare a trasformare le materie prime in prodotti finiti lavorando in prima persona!'}
              {buildingId === 'magazzino' &&
                'Costruendo il Capannone Magazzino sblocchi gli acquisti dai fornitori, aumenti lo spazio scorte e ricevi subito il tuo 1° Camioncino delle consegne!'}
              {buildingId === 'commerciale' &&
                'Apri il tuo Ufficio Vendite Moderno per accettare gli ordini dei clienti, scegliere il prezzo di vendita e spedire la merce!'}
              {buildingId === 'hr' &&
                'Apri l’Ufficio Assunzioni Moderno per assumere operai, tecnici e Capi (ricorda: tu da solo puoi gestire fino a 8 persone).'}
              {buildingId === 'rd' &&
                'Allestisci il Banco Prototipi per migliorare la qualità dei prodotti e scoprire nuove invenzioni!'}
            </p>
            <div className="text-xs font-mono-num font-bold text-slate-700">
              Costo costruzione: <span className="text-emerald-700">{formatEuro(upgradeCheck.cost)}</span> · Manutenzione: {formatEuro(cfg.monthlyMaintenance[0])}/mese
            </div>
            <button
              type="button"
              disabled={!upgradeCheck.allowed}
              onClick={() => onUpgradeBuilding(buildingId)}
              className={`w-full min-h-[46px] rounded-xl text-sm font-extrabold text-white flex items-center justify-center gap-2 transition-transform active:scale-95 ${
                upgradeCheck.allowed
                  ? 'bg-emerald-600 hover:bg-emerald-500 shadow-md cursor-pointer'
                  : 'bg-slate-300 text-slate-600 cursor-not-allowed'
              }`}
            >
              <ArrowUpCircle className="w-5 h-5" />
              <span>Costruisci {cfg.shortName} · {formatEuro(upgradeCheck.cost)}</span>
            </button>
            {!upgradeCheck.allowed && upgradeCheck.reason && (
              <div className="text-xs font-semibold text-amber-700">
                {upgradeCheck.reason}
              </div>
            )}
          </div>
        ) : (
          <>
            {/* 1. UFFICIO CEO & FINANZA STRAORDINARIA */}
            {buildingId === 'ceo' && (
          <>
            {/* Tabs colorati CEO */}
            <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setCeoTab('overview')}
                className={`min-h-[36px] rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  ceoTab === 'overview'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                Terreni &amp; Stato
              </button>
              <button
                type="button"
                onClick={() => setCeoTab('loans')}
                className={`min-h-[36px] rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  ceoTab === 'loans'
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                Prestiti ({state.activeLoans.length})
              </button>
              <button
                type="button"
                onClick={() => setCeoTab('vc')}
                className={`min-h-[36px] rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  ceoTab === 'vc'
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-white'
                }`}
              >
                Soci Finanziatori
              </button>
            </div>

            {ceoTab === 'overview' && (
              <>
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 bg-slate-50">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">Riserva Banca (Fido)</span>
                    <span className="font-mono-num font-bold text-slate-900">
                      {formatEuro(state.creditLimit)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">Capi (1 ogni 8)</span>
                    <span
                      className={`font-mono-num font-bold ${
                        mgmt.overloaded ? 'text-rose-600' : 'text-emerald-700'
                      }`}
                    >
                      {mgmt.totalEmployees} / {mgmt.capacity} dip.
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-600">Spese Fisse Fine Mese</span>
                    <span className="font-mono-num font-bold text-rose-700">
                      {formatEuro(
                        getMonthlySalaries(state) +
                          getMonthlyMaintenance(state) +
                          state.marketingBudgetMonthly +
                          state.rdBudgetMonthly,
                      )}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onOpenBalance}
                      className="min-h-[40px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                      I Tuoi Conti
                    </button>
                    <button
                      type="button"
                      onClick={onOpenCompetitors}
                      className="min-h-[40px] rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Trophy className="w-4 h-4 text-amber-300" />
                      Classifica
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-bold text-slate-800 mb-2">
                    Espandi la Zona Industriale · Compra Lotti
                  </h3>
                  <div className="space-y-2">
                    {(Object.keys(LOTS_CONFIG) as LotId[]).map((lotId) => {
                      const lot = LOTS_CONFIG[lotId];
                      const unlocked = state.lots[lotId].unlocked;
                      const affordable = state.cash + state.creditLimit >= lot.cost;
                      return (
                        <div
                          key={lotId}
                          className="rounded-xl border border-slate-200 p-3 bg-white flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {lot.name}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                              {lot.bonusDesc}
                            </div>
                          </div>
                          {unlocked ? (
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-xs font-bold text-emerald-800 shrink-0 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> Tuo
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!affordable}
                              onClick={() => onBuyLot(lotId)}
                              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold font-mono-num shrink-0 ${
                                affordable
                                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm cursor-pointer'
                                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              Compra · {formatEuro(lot.cost)}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {ceoTab === 'loans' && (
              <div className="space-y-4">
                {state.activeLoans.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold text-slate-800">
                      Prestiti da Pagare
                    </h3>
                    {state.activeLoans.map((loan) => {
                      const canRepay = state.cash + state.creditLimit >= loan.remainingPrincipal;
                      return (
                        <div
                          key={loan.id}
                          className="rounded-xl border-2 border-sky-200 bg-sky-50/70 p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-bold text-slate-900">{loan.name}</div>
                              <div className="text-[11px] text-slate-600 font-mono-num">
                                Rata: {formatEuro(loan.monthlyInstallment)}/mese · {loan.remainingMonths} rate rimaste
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={!canRepay}
                              onClick={() => onRepayLoanEarly(loan.id)}
                              className={`min-h-[34px] px-3 rounded-lg text-xs font-bold font-mono-num shrink-0 ${
                                canRepay
                                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              Chiudi {formatEuro(loan.remainingPrincipal)}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 text-sky-600" />
                    Chiedi un Nuovo Prestito
                  </h3>
                  {LOAN_OFFERS.map((offer) => {
                    const eligible = state.valuation >= offer.minValuation && state.activeLoans.length < 3;
                    const estTotal = Math.round(
                      offer.amount * (1 + (offer.ratePercent / 100) * (offer.months / 12)),
                    );
                    const estMonthly = Math.round(estTotal / offer.months);
                    return (
                      <div
                        key={offer.id}
                        className="rounded-xl border border-slate-200 p-3.5 bg-white space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-slate-900">{offer.name}</div>
                            <div className="text-[11px] text-slate-600 font-mono-num mt-0.5">
                              {offer.months} mesi · Interesse {offer.ratePercent}% · Rata ~{formatEuro(estMonthly)}/mese
                            </div>
                            {offer.minValuation > 0 && state.valuation < offer.minValuation && (
                              <div className="text-[11px] font-semibold text-amber-700 mt-0.5">
                                Valore Azienda richiesto: {formatEuro(offer.minValuation, true)}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!eligible}
                            onClick={() => onTakeBankLoan(offer.id)}
                            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold font-mono-num shrink-0 ${
                              eligible
                                ? 'bg-sky-600 hover:bg-sky-500 text-white shadow-sm cursor-pointer'
                                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            +{formatEuro(offer.amount)}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {ceoTab === 'vc' && (
              <div className="space-y-4">
                <div className="rounded-xl border-2 border-violet-200 bg-violet-50 p-3.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between font-bold text-violet-950">
                    <span>Quota Ceduta ai Soci</span>
                    <span className="font-mono-num">{state.equitySoldPercent}% / max 45%</span>
                  </div>
                  <p className="text-[11px] text-violet-800 leading-snug">
                    Ottieni soldi subito per crescere senza pagare rate mensili! In cambio i soci prendono la loro % solo quando chiudi il mese in guadagno.
                  </p>
                </div>

                {state.investorDeals.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-bold text-slate-700">Soci Attuali</div>
                    {state.investorDeals.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 flex justify-between text-xs"
                      >
                        <span className="font-semibold text-slate-800">{d.investorName}</span>
                        <span className="font-mono-num font-bold text-violet-700">
                          {d.equityPercent}% ({formatEuro(d.cashInjected, true)})
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Coins className="w-4 h-4 text-violet-600" />
                    Offerte dei Soci Finanziatori
                  </h3>
                  {VENTURE_OFFERS.map((offer) => {
                    const roomOk = state.equitySoldPercent + offer.equityPercent <= 45;
                    const valOk = state.valuation >= offer.minValuation;
                    const eligible = roomOk && valOk;
                    return (
                      <div
                        key={offer.id}
                        className="rounded-xl border border-slate-200 p-3.5 bg-white space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-slate-900">
                              {offer.investorName}
                            </div>
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              {offer.desc}
                            </div>
                            <div className="text-[11px] font-bold text-violet-700 mt-0.5">
                              Quota richiesta: {offer.equityPercent}% dei guadagni futuri
                            </div>
                            {!valOk && (
                              <div className="text-[11px] font-semibold text-amber-700 mt-0.5">
                                Valore Azienda richiesto: {formatEuro(offer.minValuation, true)}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            disabled={!eligible}
                            onClick={() => onSellEquity(offer.id)}
                            className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold font-mono-num shrink-0 ${
                              eligible
                                ? 'bg-violet-600 hover:bg-violet-500 text-white shadow-sm cursor-pointer'
                                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            +{formatEuro(offer.cashInjected, true)}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}

        {/* 2. PRODUZIONE / FABBRICA */}
        {buildingId === 'fabbrica' && (
          <>
            {mgmt.overloaded && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-rose-800">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Troppi Dipendenti senza Capo (Regola 1:8)!
                </div>
                <p className="text-[11px] text-rose-700 leading-snug">
                  Hai {mgmt.totalEmployees} dipendenti ma spazio per {mgmt.capacity}. La fabbrica produce molto meno (-58%) e crescono gli errori. Assumi {mgmt.missingManagers} Capo!
                </p>
                <button
                  type="button"
                  onClick={() => onSwitchBuilding('hr')}
                  className="px-3 py-1.5 rounded-lg bg-rose-700 text-white text-xs font-bold cursor-pointer"
                >
                  Assumi un Capo in Personale
                </button>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs text-slate-500">Lavoro in Fabbrica</div>
                  <div className="font-display font-bold text-sm text-slate-900">
                    {state.productionActive
                      ? state.rawMaterials >= rawPerUnit
                        ? 'Produzione Attiva'
                        : 'Servono Materie Prime'
                      : 'Fabbrica in Pausa'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleProduction}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                    state.productionActive
                      ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                      : 'bg-emerald-600 text-white hover:bg-emerald-700'
                  }`}
                >
                  {state.productionActive ? (
                    <>
                      <Pause className="w-3.5 h-3.5" /> Ferma
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" /> Avvia
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-xs">
                <div>
                  <div className="text-slate-500">Pezzi/Giorno</div>
                  <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                    {dailyOutput.toFixed(1)} pz
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Materie Prime</div>
                  <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                    {Math.floor(state.rawMaterials)} pz
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Pezzi Pronti</div>
                  <div className="font-mono-num font-bold text-emerald-700 mt-0.5">
                    {Math.floor(state.finishedGoods)} pz
                  </div>
                </div>
              </div>

              {state.productionErrorsToday > 0 && (
                <div className="text-[11px] font-semibold text-rose-700 pt-1">
                  Pezzi difettosi oggi: -{state.productionErrorsToday} unità
                </div>
              )}
            </div>

            <div>
              <div className="text-xs font-bold text-slate-800 mb-2">
                Ritmo di Lavoro
              </div>
                <div className="grid grid-cols-3 gap-2">
                {[
                  { label: 'Calmo', sub: '0.6x (-stress)', rate: 0.6, activeCls: 'bg-teal-600 text-white border-teal-600' },
                  { label: 'Normale', sub: '1.0x', rate: 1.0, activeCls: 'bg-blue-600 text-white border-blue-600' },
                  { label: 'Veloce', sub: '1.35x (+stress)', rate: 1.35, activeCls: 'bg-orange-600 text-white border-orange-600' },
                ].map((opt) => {
                  const active = Math.abs(state.productionShiftRate - opt.rate) < 0.05;
                  return (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => onSetShiftRate(opt.rate)}
                      className={`min-h-[44px] rounded-xl border-2 p-2 text-center cursor-pointer transition-transform active:scale-95 ${
                        active
                          ? opt.activeCls
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-extrabold">{opt.label}</div>
                      <div className="text-[10px] font-mono-num opacity-85">{opt.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {state.rawMaterials < 20 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 flex items-center justify-between gap-2">
                <span className="text-xs text-amber-900 font-medium">
                  Scorte materie prime basse!
                </span>
                <button
                  type="button"
                  onClick={() => onSwitchBuilding('magazzino')}
                  className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  Vai al Magazzino
                </button>
              </div>
            )}
          </>
        )}

        {/* 3. MAGAZZINO, FORNITORI & LOGISTICA */}
        {buildingId === 'magazzino' && (
          <>
            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50 space-y-3">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-700">Materie Prime</span>
                  <span className="font-mono-num font-bold text-slate-900">
                    {Math.floor(state.rawMaterials)} / {warehouseCap} pz
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 transition-all"
                    style={{
                      width: `${Math.min(100, (state.rawMaterials / warehouseCap) * 100)}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-slate-700">Prodotti Finiti Pronti</span>
                  <span className="font-mono-num font-bold text-emerald-700">
                    {Math.floor(state.finishedGoods)} / {warehouseCap} pz
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{
                      width: `${Math.min(100, (state.finishedGoods / warehouseCap) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Relazioni Fornitori */}
            <div>
              <h3 className="text-xs font-bold text-slate-800 mb-2">
                Fornitori e Affidabilità
              </h3>
              <div className="space-y-2">
                {state.suppliers.map((sup) => {
                  const selected = sup.id === selectedSupplier.id;
                  const uPrice = getSupplierUnitPrice(state, sup);
                  const speedLabel =
                    sup.trust >= 78
                      ? 'Consegna Lampo (+6% gratis)'
                      : sup.trust < 38 || sup.overdueDays > 0
                        ? 'Ritardi (1-2 gg)'
                        : 'Consegna Normale';

                  return (
                    <div
                      key={sup.id}
                      onClick={() => onSelectSupplier(sup.id)}
                      className={`rounded-xl border p-3 cursor-pointer transition-colors ${
                        selected
                          ? 'border-slate-900 bg-slate-50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">
                            {sup.name}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {sup.specialty} · <span className="font-semibold">{speedLabel}</span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-num text-xs font-bold text-slate-900">
                            {uPrice.toFixed(1)} €/pz
                          </div>
                          <div
                            className={`font-mono-num text-[11px] font-bold ${
                              sup.trust >= 70
                                ? 'text-emerald-700'
                                : sup.trust < 40
                                  ? 'text-rose-600'
                                  : 'text-amber-700'
                            }`}
                          >
                            Fiducia {sup.trust}%
                          </div>
                        </div>
                      </div>

                      {sup.unpaidDebt > 0 && (
                        <div className="mt-2 pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                          <div className="text-[11px] font-semibold text-rose-700 font-mono-num">
                            Fattura: {formatEuro(sup.unpaidDebt)} ·{' '}
                            {sup.overdueDays > 0
                              ? `Scaduta da ${sup.overdueDays} gg!`
                              : `Scade tra ${sup.debtDueDays} gg`}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPaySupplierDebt(sup.id);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold cursor-pointer"
                          >
                            Salda
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Acquisto Materie Prime */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800">
                  Ordina da {selectedSupplier.name.split(' ')[0]}
                </span>
                <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setRawPayMode('cash')}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      rawPayMode === 'cash'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Paga Subito
                  </button>
                  <button
                    type="button"
                    onClick={() => setRawPayMode('credit')}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      rawPayMode === 'credit'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    Paga tra 15 gg
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2">
                {[10, 25, 50, Math.max(10, Math.floor(warehouseCap - state.rawMaterials))].map(
                  (qty, idx) => {
                    const label = idx === 3 ? 'Riempi' : `+${qty}`;
                    const cost = Math.round(qty * activeSupplierPrice);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onBuyRaw(qty, rawPayMode, selectedSupplier.id)}
                        className="min-h-[46px] rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-sm transition-transform active:scale-95 p-2 flex flex-col items-center justify-center cursor-pointer"
                      >
                        <span className="text-xs font-extrabold flex items-center gap-1">
                          <ShoppingCart className="w-3 h-3" /> {label}
                        </span>
                        <span className="text-[10px] font-mono-num font-bold opacity-85 mt-0.5">
                          {formatEuro(cost)}
                        </span>
                      </button>
                    );
                  },
                )}
              </div>

              {state.pendingRawDeliveries.length > 0 && (
                <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900 space-y-1">
                  <div className="font-bold">Consegne Materie Prime in Arrivo:</div>
                  {state.pendingRawDeliveries.map((d) => (
                    <div key={d.id} className="flex justify-between font-mono-num">
                      <span>{d.supplierName}: {d.amount} pz</span>
                      <span>tra {d.remainingDays} gg</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Flotta Camioncini 3D */}
            <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-sky-600" />
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      Flotta Camioncini: {state.trucksCount} / 5 mezzi
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono-num">
                      Capacità spedizione: {truckCap} unità
                    </div>
                  </div>
                </div>
                {state.trucksCount < 5 && (
                  <button
                    type="button"
                    onClick={onBuyTruck}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold font-mono-num cursor-pointer shrink-0 shadow-sm"
                  >
                    +1 Mezzo ({formatEuro(TRUCK_PURCHASE_COST)})
                  </button>
                )}
              </div>

              <div className="pt-2.5 border-t border-slate-100 space-y-2">
                <div className="text-[11px] font-bold text-slate-500">
                  Aiuto Automatico (serve almeno 1 Capo)
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span>Riordino automatico materie prime</span>
                  <button
                    type="button"
                    disabled={state.managersCount < 1}
                    onClick={onToggleAutoReorder}
                    className={`min-h-[32px] px-3 rounded-lg font-bold text-xs ${
                      state.managersCount < 1
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        : state.autoReorderRaw
                          ? 'bg-emerald-600 text-white cursor-pointer'
                          : 'bg-slate-200 text-slate-700 cursor-pointer'
                    }`}
                  >
                    {state.managersCount < 1 ? 'Bloccato' : state.autoReorderRaw ? 'Attivo' : 'Spento'}
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span>Spedizione automatica ordini pronti</span>
                  <button
                    type="button"
                    disabled={state.managersCount < 1}
                    onClick={onToggleAutoShip}
                    className={`min-h-[32px] px-3 rounded-lg font-bold text-xs ${
                      state.managersCount < 1
                        ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        : state.autoShipOrders
                          ? 'bg-emerald-600 text-white cursor-pointer'
                          : 'bg-slate-200 text-slate-700 cursor-pointer'
                    }`}
                  >
                    {state.managersCount < 1 ? 'Bloccato' : state.autoShipOrders ? 'Attivo' : 'Spento'}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* 4. UFFICIO COMMERCIALE, ORDINI & RECENSIONI CLIENTI */}
        {buildingId === 'commerciale' && (
          <>
            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-slate-800">Prezzo di Vendita</div>
                  <div className="text-[11px] text-slate-500">
                    Clienti Contenti: <span className="font-mono-num font-bold text-slate-800">{state.customerSatisfaction}%</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSetSellingPrice(Math.max(18, state.sellingPrice - 2))}
                    className="min-h-[34px] min-w-[34px] rounded-lg bg-white border border-slate-300 flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono-num font-bold text-sm w-14 text-center">
                    {state.sellingPrice} €
                  </span>
                  <button
                    type="button"
                    onClick={() => onSetSellingPrice(Math.min(52, state.sellingPrice + 2))}
                    className="min-h-[34px] min-w-[34px] rounded-lg bg-white border border-slate-300 flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200">
                <div className="text-xs font-bold text-slate-800 mb-1.5">
                  Pubblicità al Mese (+Clienti)
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0, 500, 1500, 3500].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => onSetMarketingBudget(b)}
                      className={`min-h-[34px] rounded-lg text-[11px] font-mono-num font-bold border cursor-pointer ${
                        state.marketingBudgetMonthly === b
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {b === 0 ? 'Nessuna' : formatEuro(b)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Ordini da Consegnare */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-bold text-slate-800">
                  Ordini da Consegnare ({state.activeOrders.length})
                </h3>
                <span className="text-[11px] font-mono-num text-slate-500">
                  In magazzino: {Math.floor(state.finishedGoods)} pz
                </span>
              </div>

              {state.activeOrders.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-3 text-xs text-slate-500 text-center">
                  Nessun ordine in corso. Accetta un contratto dalla bacheca qui sotto!
                </div>
              ) : (
                <div className="space-y-2">
                  {state.activeOrders.map((ord) => {
                    const ready =
                      state.finishedGoods >= ord.quantity && ord.quantity <= truckCap;
                    const urgent = ord.remainingDays <= 3;
                    return (
                      <div
                        key={ord.id}
                        className="rounded-xl border border-slate-200 p-3 bg-white space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {ord.clientName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {ord.quantity} unità · Ricavo{' '}
                              <span className="font-mono-num font-bold text-emerald-700">
                                {formatEuro(ord.totalValue)}
                              </span>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-mono-num font-bold shrink-0 ${
                              urgent ? 'text-rose-600' : 'text-amber-700'
                            }`}
                          >
                            {ord.remainingDays} gg rimasti
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span className="text-[11px] text-slate-400 font-mono-num">
                            Penale ritardo: {formatEuro(ord.penaltyAmount)}
                          </span>
                          <button
                            type="button"
                            disabled={!ready}
                            onClick={() => onShipOrder(ord.id)}
                            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                              ready
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                            }`}
                          >
                            <Truck className="w-3.5 h-3.5" />
                            {state.finishedGoods < ord.quantity
                              ? `Mancano ${Math.ceil(ord.quantity - state.finishedGoods)} pz`
                              : ord.quantity > truckCap
                                ? 'Flotta piccola'
                                : 'Spedisci Ora'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bacheca Offerte */}
            <div>
              <h3 className="text-xs font-bold text-slate-800 mb-2">
                Nuovi Ordini Disponibili
              </h3>
              <div className="space-y-2">
                {state.availableOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-slate-200 p-3 bg-slate-50 flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        {ord.clientName}
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        Consegna <span className="font-mono-num font-bold">{ord.quantity} pz</span> entro{' '}
                        <span className="font-mono-num font-bold">{ord.deadlineDays} gg</span>
                      </div>
                      <div className="text-[11px] font-mono-num font-bold text-emerald-700 mt-0.5">
                        {formatEuro(ord.totalValue)} ({ord.unitPrice} €/pz)
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAcceptOrder(ord.id)}
                      className="min-h-[38px] px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-extrabold shrink-0 cursor-pointer shadow-sm"
                    >
                      Accetta
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Recensioni Dinamiche Clienti */}
            <div>
              <h3 className="text-xs font-bold text-slate-800 mb-2">
                Ultime Recensioni Clienti
              </h3>
              <div className="space-y-2">
                {state.customerReviews.slice(0, 4).map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-slate-200 p-2.5 bg-white space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {rev.clientName}
                      </span>
                      <div className="flex items-center gap-0.5 text-amber-500 shrink-0">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3 h-3 ${
                              i < rev.rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 leading-snug">
                      “{rev.comment}”
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {/* 5. RISORSE UMANE (HR) — REGOLA 1:8 & PSICOLOGIA AVANZATA */}
        {buildingId === 'hr' && (
          <>
            {/* Regola Rigida Manager 1:8 */}
            <div
              className={`rounded-xl border p-3.5 space-y-2 ${
                mgmt.overloaded
                  ? 'border-rose-300 bg-rose-50'
                  : 'border-emerald-200 bg-emerald-50/70'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span className={mgmt.overloaded ? 'text-rose-800' : 'text-emerald-900'}>
                  Regola Capi (1 ogni 8 · da solo max 8)
                </span>
                <span className="font-mono-num">
                  {mgmt.totalEmployees} / {mgmt.capacity} dip.
                </span>
              </div>
              {mgmt.overloaded ? (
                <p className="text-[11px] text-rose-700 leading-snug font-medium">
                  Troppi dipendenti senza guida! Servono almeno {mgmt.requiredManagers} Capi (ne mancano {mgmt.missingManagers}). La fabbrica perde ritmo e cresce lo stress.
                </p>
              ) : mgmt.totalEmployees === 0 ? (
                <p className="text-[11px] text-emerald-800 leading-snug">
                  Per ora lavori da solo! Puoi assumere fino a 8 persone prima di aver bisogno del primo Capo.
                </p>
              ) : (
                <p className="text-[11px] text-emerald-800 leading-snug">
                  Squadra ben seguita. Il prossimo Capo servirà al {mgmt.capacity + 1}° dipendente.
                </p>
              )}
            </div>

            {/* Indicatori Psicologia Dipendenti */}
            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800">
                <span>Come sta la Squadra</span>
                <span className="font-mono-num text-rose-700">
                  Stipendi: {formatEuro(getMonthlySalaries(state))}/mese
                </span>
              </div>

              <PsychBar
                label="Felicità"
                value={state.employeePsych.happiness}
                barColor={
                  state.employeePsych.happiness >= 65
                    ? 'bg-emerald-500'
                    : state.employeePsych.happiness >= 40
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                }
              />
              <PsychBar
                label="Stress / Burnout"
                value={state.employeePsych.stress}
                barColor={
                  state.employeePsych.stress >= 70
                    ? 'bg-rose-500'
                    : state.employeePsych.stress >= 45
                      ? 'bg-amber-500'
                      : 'bg-sky-500'
                }
              />
              <PsychBar
                label="Competenze Tecniche"
                value={Math.round(state.employeePsych.skills)}
                barColor="bg-indigo-600"
              />

              {/* Psicologia Manager */}
              <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <div className="text-slate-500">Motivazione Manager</div>
                  <div className="font-mono-num font-bold text-slate-900">
                    {state.managerPsych.motivation}%
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Leadership Manager</div>
                  <div className="font-mono-num font-bold text-slate-900">
                    {state.managerPsych.leadership}%
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenGarden}
                className="w-full min-h-[36px] rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trees className="w-3.5 h-3.5" />
                Riduci Stress nel Giardino Welfare
              </button>
            </div>

            {/* Assunzioni */}
            <div className="space-y-2">
              {[
                {
                  key: 'workers' as const,
                  title: 'Operai',
                  desc: 'Lavorano con te e producono più pezzi al giorno',
                  count: state.workersCount,
                  cost: WORKER_MONTHLY_SALARY,
                  min: 0,
                },
                {
                  key: 'technicians' as const,
                  title: 'Tecnici Esperti',
                  desc: 'Migliorano macchine e qualità dei pezzi',
                  count: state.techniciansCount,
                  cost: TECHNICIAN_MONTHLY_SALARY,
                  min: 0,
                },
                {
                  key: 'managers' as const,
                  title: 'Capi Reparto (+8 posti, +bonus)',
                  desc: 'Guidano 8 dipendenti ciascuno e sbloccano gli aiuti automatici',
                  count: state.managersCount,
                  cost: MANAGER_MONTHLY_SALARY,
                  min: 0,
                },
              ].map((role) => (
                <div
                  key={role.key}
                  className="rounded-xl border border-slate-200 p-3 bg-white flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900">
                      {role.title} ·{' '}
                      <span className="font-mono-num">
                        {Math.round(role.cost * state.salaryMultiplier)} €/mese
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{role.desc}</div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={role.count <= role.min}
                      onClick={() => onChangeStaff(role.key, -1)}
                      className="min-h-[36px] min-w-[36px] rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-200 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono-num font-bold text-sm w-7 text-center">
                      {role.count}
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeStaff(role.key, 1)}
                      className="min-h-[36px] min-w-[36px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center cursor-pointer shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Stipendi, Ferie & Formazione */}
            <div className="space-y-3">
              <div>
                <div className="text-xs font-bold text-slate-800 mb-1.5">
                  Stipendi ogni mese
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Bassi', sub: '-15% costi', mult: 0.85 },
                    { label: 'Normali', sub: '100%', mult: 1.0 },
                    { label: 'Generosi', sub: '+20% felicità', mult: 1.2 },
                  ].map((opt) => {
                    const active = Math.abs(state.salaryMultiplier - opt.mult) < 0.05;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => onSetSalaryMultiplier(opt.mult)}
                        className={`min-h-[40px] rounded-xl border p-1.5 text-center cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className="text-[10px] opacity-75">{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-bold text-slate-800 mb-1.5">
                  Pause e Ferie
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'ridotte' as const, label: 'Poche', sub: '+stress' },
                    { id: 'standard' as const, label: 'Normali', sub: 'equilibrio' },
                    { id: 'estese' as const, label: 'Tante', sub: '-stress / +felicità' },
                  ].map((opt) => {
                    const active = state.employeePsych.restPolicy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onSetRestPolicy(opt.id)}
                        className={`min-h-[40px] rounded-xl border p-1.5 text-center cursor-pointer ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className="text-[10px] opacity-75">{opt.sub}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    Corsi per Migliorare
                  </div>
                  <div className="text-[11px] text-slate-500">
                    90 €/mese a persona · aumenta bravura e resa
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleTraining}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer shrink-0 ${
                    state.employeePsych.trainingActive
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {state.employeePsych.trainingActive ? 'Attiva' : 'Spenta'}
                </button>
              </div>
            </div>
          </>
        )}

        {/* 6. RICERCA & SVILUPPO (R&D) — ALBERO TECNOLOGICO */}
        {buildingId === 'rd' && (
          <>
            <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Qualità del Prodotto
                </span>
                <span className="font-mono-num text-base font-bold text-sky-700">
                  {state.productQuality.toFixed(0)} / 100
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-sky-600 transition-all"
                  style={{ width: `${state.productQuality}%` }}
                />
              </div>

              <div className="pt-2">
                <div className="text-xs font-bold text-slate-800 mb-1.5">
                  Spese Mensili per Migliorare
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0, 600, 1800, 4000].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => onSetRdBudget(b)}
                      className={`min-h-[34px] rounded-lg text-[11px] font-mono-num font-bold border cursor-pointer ${
                        state.rdBudgetMonthly === b
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200'
                      }`}
                    >
                      {b === 0 ? 'Fermo' : formatEuro(b)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-800">
                  Nuove Invenzioni ({state.unlockedTechs.length}/{ALL_TECHS.length} sbloccate)
                </h3>
              </div>

              {(['produzione', 'gestione', 'clienti'] as TechBranch[]).map((branch) => {
                const nodes = TECH_UPGRADES.filter((t) => t.branch === branch).sort(
                  (a, b) => a.tier - b.tier,
                );
                return (
                  <div
                    key={branch}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                  >
                    <div className="text-xs font-bold text-slate-800 pb-1 border-b border-slate-200">
                      {TECH_BRANCH_LABELS[branch]}
                    </div>

                    <div className="space-y-2">
                      {nodes.map((tech, idx) => {
                        const unlocked = state.unlockedTechs.includes(tech.id);
                        const prereqMet = tech.prerequisites.every((p) =>
                          state.unlockedTechs.includes(p),
                        );
                        const levelOk = level >= tech.requiredRdLevel;
                        const cashOk = state.cash + state.creditLimit >= tech.cost;
                        const ready = !unlocked && prereqMet && levelOk && cashOk;

                        return (
                          <div key={tech.id} className="relative">
                            {idx > 0 && (
                              <div className="h-2.5 w-0.5 bg-slate-300 mx-auto -mt-1.5 mb-0.5" />
                            )}
                            <div
                              className={`rounded-xl border p-2.5 space-y-1.5 ${
                                unlocked
                                  ? 'border-emerald-300 bg-emerald-50/60'
                                  : prereqMet
                                    ? 'border-slate-200 bg-white'
                                    : 'border-slate-200 bg-slate-100 opacity-75'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-slate-900">
                                    Livello {tech.tier} · {tech.name}
                                  </div>
                                  <div className="text-[11px] font-semibold text-sky-700 mt-0.5">
                                    {tech.effectLabel}
                                  </div>
                                </div>

                                {unlocked ? (
                                  <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1 shrink-0">
                                    <Check className="w-3.5 h-3.5" /> Attiva
                                  </span>
                                ) : !prereqMet ? (
                                  <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 shrink-0">
                                    <Lock className="w-3 h-3" /> Richiede Tier {tech.tier - 1}
                                  </span>
                                ) : !levelOk ? (
                                  <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1 shrink-0">
                                    <Lock className="w-3 h-3" /> R&amp;D Lv.{tech.requiredRdLevel}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={!ready}
                                    onClick={() => onUnlockTech(tech.id)}
                                    className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-extrabold font-mono-num shrink-0 ${
                                      ready
                                        ? 'bg-violet-600 hover:bg-violet-500 text-white shadow-sm cursor-pointer'
                                        : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                    }`}
                                  >
                                    Ricerca · {formatEuro(tech.cost)}
                                  </button>
                                )}
                              </div>
                              <p className="text-[11px] text-slate-600 leading-snug">
                                {tech.description}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
          </>
        )}
      </div>
    </aside>
  );
};

const PsychBar: React.FC<{
  label: string;
  value: number;
  barColor: string;
}> = ({ label, value, barColor }) => (
  <div>
    <div className="flex justify-between text-xs mb-1">
      <span className="text-slate-600 font-medium">{label}</span>
      <span className="font-mono-num font-bold text-slate-900">{value}%</span>
    </div>
    <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
      <div
        className={`h-full transition-all ${barColor}`}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  </div>
);
