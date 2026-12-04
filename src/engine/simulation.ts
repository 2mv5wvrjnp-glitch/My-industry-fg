import {
  BUILDINGS_CONFIG,
  CLIENT_COMPANIES,
  CORPORATE_COLORS,
  FACTORY_BASE_DAILY_OUTPUT,
  GARDEN_BUILD_COST,
  GARDEN_LEVEL_COSTS,
  GARDEN_POSITION,
  GARDEN_STRUCTURES,
  INITIAL_COMPETITORS,
  INITIAL_SUPPLIERS,
  LOAN_OFFERS,
  LOTS_CONFIG,
  MANAGER_MONTHLY_SALARY,
  SEASON_MILESTONES,
  TECH_UPGRADES,
  TECHNICIAN_MONTHLY_SALARY,
  TRUCK_CAPACITY_BY_WAREHOUSE,
  VENTURE_OFFERS,
  WAREHOUSE_BASE_CAPACITY,
  WORKER_MONTHLY_SALARY,
} from '../data/gameConfig';
import {
  generateDailyChallengesForDate,
  getCompanyStage,
  getTodayDateKey,
  pickMarketEventForStage,
} from '../data/marketEvents';
import {
  BankLoan,
  BuildingId,
  CollectibleBubble,
  CollectibleKind,
  CustomerReview,
  DailyChallengeType,
  FinancialLedgerMonth,
  GameState,
  GardenStructureId,
  LotId,
  OrderContract,
  SupplierState,
  ToastNotification,
  TruckDispatchEvent,
} from '../types/game';

const STORAGE_KEY = 'industria3d_save_v3';

let uidCounter = 1;
export function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now()}_${uidCounter}`;
}

export function createEmptyLedger(monthIndex: number): FinancialLedgerMonth {
  return {
    monthIndex,
    revenues: 0,
    rawMaterialsCost: 0,
    salariesCost: 0,
    maintenanceCost: 0,
    marketingAndRdCost: 0,
    penaltiesCost: 0,
    interestCost: 0,
    taxesCost: 0,
    capexUpgrades: 0,
    netCashFlow: 0,
  };
}

export function getUnlockedLotsCount(state: GameState): number {
  return Object.values(state.lots).filter((l) => l.unlocked).length;
}

export interface ManagementStatus {
  totalEmployees: number;
  capacity: number;
  requiredManagers: number;
  missingManagers: number;
  overloaded: boolean;
}

export function getManagementStatus(state: GameState): ManagementStatus {
  const totalEmployees = state.workersCount + state.techniciansCount;
  const capacity = 8 + state.managersCount * 8;
  const requiredManagers = Math.max(0, Math.ceil((totalEmployees - 8) / 8));
  const missingManagers = Math.max(0, requiredManagers - state.managersCount);
  return {
    totalEmployees,
    capacity,
    requiredManagers,
    missingManagers,
    overloaded: totalEmployees > capacity,
  };
}

export function getGardenBonuses(state: GameState): {
  stressReduction: number;
  happinessBonus: number;
} {
  if (state.garden.level <= 0) {
    return { stressReduction: 0, happinessBonus: 0 };
  }
  let stressReduction = (state.garden.level - 1) * 3;
  let happinessBonus = (state.garden.level - 1) * 3;
  for (const sid of state.garden.structures) {
    const cfg = GARDEN_STRUCTURES.find((g) => g.id === sid);
    if (cfg) {
      stressReduction += cfg.stressReduction;
      happinessBonus += cfg.happinessBonus;
    }
  }
  return { stressReduction, happinessBonus };
}

export function getWarehouseCapacity(state: GameState): number {
  const level = state.buildings.magazzino.level;
  if (level <= 0) return 30;
  const base = WAREHOUSE_BASE_CAPACITY[level - 1] ?? 120;
  let bonusMult = 1;
  if (state.lots.nord.unlocked) bonusMult += 0.25;
  if (state.lots.est.unlocked) bonusMult += 0.35;
  return Math.round(base * bonusMult);
}

export function getTruckCapacity(state: GameState): number {
  const level = state.buildings.magazzino.level;
  if (level <= 0 || state.trucksCount <= 0) return 0;
  const base = TRUCK_CAPACITY_BY_WAREHOUSE[level - 1] ?? 70;
  const techBonus = state.unlockedTechs.includes('smart_logistics') ? 1.35 : 1;
  return Math.round(base * techBonus * state.trucksCount);
}

export function getRawMaterialPerUnit(state: GameState): number {
  return state.unlockedTechs.includes('lean_materials') ? 0.8 : 1.0;
}

export function getDailyProductionRate(state: GameState): number {
  const fabLevel = state.buildings.fabbrica.level;
  if (!state.productionActive || fabLevel <= 0) return 0;
  const base = FACTORY_BASE_DAILY_OUTPUT[fabLevel - 1] ?? 8;

  // Il CEO stesso lavora sempre come +1 forza lavoro iniziale anche con 0 assunti
  const workerFactor = 0.72 + Math.min(2.6, (state.workersCount + 1) * 0.085);
  const techFactor = 1 + Math.min(1.1, state.techniciansCount * 0.12);

  // Psicologia dipendenti: felicità, burnout e competenze
  const happyFactor = 0.55 + (state.employeePsych.happiness / 100) * 0.6;
  const stressPenalty = state.employeePsych.stress >= 75 ? 0.74 : state.employeePsych.stress >= 55 ? 0.9 : 1.0;
  const skillsFactor = 0.92 + (state.employeePsych.skills / 100) * 0.28;

  // Manager: bonus efficienza basato su motivazione & leadership (o crollo da Sovraccarico 1:8)
  const mgmt = getManagementStatus(state);
  let managerFactor = 1.0;
  if (mgmt.overloaded) {
    managerFactor = 0.42; // Crollo produttività per sovraccarico gestionale
  } else if (state.managersCount > 0) {
    const leadershipQuality =
      (state.managerPsych.motivation * 0.5 + state.managerPsych.leadership * 0.5) / 100;
    const perMgrBonus = 0.04 + leadershipQuality * 0.05;
    managerFactor = 1 + Math.min(0.45, state.managersCount * perMgrBonus);
  }

  // Tech tree produttivo
  const automatedMult = state.unlockedTechs.includes('automated_lines') ? 1.3 : 1.0;
  const tech40Mult = state.unlockedTechs.includes('robotics_40') ? 1.45 : 1.0;

  return (
    base *
    workerFactor *
    techFactor *
    happyFactor *
    stressPenalty *
    skillsFactor *
    managerFactor *
    automatedMult *
    tech40Mult *
    state.productionShiftRate
  );
}

export function getMonthlyTrainingCost(state: GameState): number {
  if (!state.employeePsych.trainingActive) return 0;
  const headcount = state.workersCount + state.techniciansCount + state.managersCount;
  return headcount * 120;
}

export function getMonthlySalaries(state: GameState): number {
  const raw =
    state.workersCount * WORKER_MONTHLY_SALARY +
    state.techniciansCount * TECHNICIAN_MONTHLY_SALARY +
    state.managersCount * MANAGER_MONTHLY_SALARY;
  return Math.round(raw * state.salaryMultiplier) + getMonthlyTrainingCost(state);
}

export function getMonthlyMaintenance(state: GameState): number {
  let total = 0;
  (Object.keys(state.buildings) as BuildingId[]).forEach((id) => {
    const lvl = state.buildings[id].level;
    if (lvl <= 0) return;
    total += BUILDINGS_CONFIG[id].monthlyMaintenance[lvl - 1] ?? 300;
  });
  total += state.garden.structures.length * 140;
  if (state.lots.nord.unlocked) total *= 0.9;
  if (state.unlockedTechs.includes('solar_roofs')) total *= 0.65;
  return Math.round(total);
}

export function getBuildingAssetsValue(state: GameState): number {
  let value = 4500;
  (Object.keys(state.buildings) as BuildingId[]).forEach((id) => {
    const lvl = state.buildings[id].level;
    if (lvl <= 0) return;
    if (BUILDINGS_CONFIG[id].buildCost > 0) {
      value += BUILDINGS_CONFIG[id].buildCost * 0.85;
    }
    for (let i = 0; i < lvl - 1; i++) {
      value += BUILDINGS_CONFIG[id].upgradeCosts[i] * 0.85;
    }
  });
  (Object.keys(state.lots) as LotId[]).forEach((lotId) => {
    if (state.lots[lotId].unlocked) {
      value += LOTS_CONFIG[lotId].cost * 1.15;
    }
  });
  if (state.lots.est.unlocked) value += 90000;
  value += state.trucksCount * 3000;
  if (state.garden.level >= 1) value += GARDEN_BUILD_COST * 0.8;
  value += state.garden.structures.length * 2500;
  return Math.round(value);
}

export function computeValuation(state: GameState): number {
  const assets = getBuildingAssetsValue(state);
  const inventoryVal =
    state.rawMaterials * state.rawMaterialPrice +
    state.finishedGoods * state.sellingPrice * 0.7;
  const brandGoodwill =
    state.marketShare * 4500 +
    state.reputation * 180 +
    state.productQuality * 140 +
    state.customerSatisfaction * 90;
  const estAnnualProfit = Math.max(0, state.cumulativeProfit) * 0.7;
  return Math.max(
    6500,
    Math.round(state.cash + assets + inventoryVal + brandGoodwill + estAnnualProfit),
  );
}

export function computeCreditLimit(state: GameState): number {
  const base = 4000;
  const ceoBonus = (state.buildings.ceo.level - 1) * 12000;
  const assetBack = Math.round(getBuildingAssetsValue(state) * 0.25);
  return base + ceoBonus + assetBack;
}

export function getSupplierUnitPrice(state: GameState, supplier: SupplierState): number {
  // Trust >= 75 -> sconto fino al 15%; Trust < 35 -> sovrapprezzo fino al +22%
  let trustMult = 1.0;
  if (supplier.trust >= 75) {
    trustMult = 1 - ((supplier.trust - 75) / 25) * 0.15;
  } else if (supplier.trust < 40) {
    trustMult = 1 + ((40 - supplier.trust) / 40) * 0.22;
  }
  const overduePenalty = supplier.overdueDays > 0 ? 1 + Math.min(0.25, supplier.overdueDays * 0.03) : 1;
  return Math.max(6, Number((state.rawMaterialPrice * supplier.basePriceMult * trustMult * overduePenalty).toFixed(1)));
}

export function generateContractOffer(state: GameState, starter = false): OrderContract {
  const client =
    CLIENT_COMPANIES[Math.floor(Math.random() * CLIENT_COMPANIES.length)];
  const fabLevel = state.buildings.fabbrica.level;
  const commLevel = state.buildings.commerciale.level;
  const dailyOutput = Math.max(6, getDailyProductionRate(state));

  let qty = 10;
  let deadline = 14;
  if (starter) {
    qty = 8 + Math.floor(Math.random() * 6);
    deadline = 14 + Math.floor(Math.random() * 4);
  } else {
    const scaleDays = 3.5 + Math.random() * 4.5;
    qty = Math.round(dailyOutput * scaleDays * (0.65 + Math.max(1, commLevel) * 0.14));
    qty = Math.max(10, Math.min(2000, Math.round(qty / 5) * 5));
    deadline = Math.max(8, Math.round(8 + Math.max(1, fabLevel) * 1.2 + Math.random() * 6));
  }

  const qualityMult = 0.85 + (state.productQuality / 100) * 0.35;
  const zeroDefectMult = state.unlockedTechs.includes('zero_defect_ai') ? 1.2 : 1.0;
  const aiCareMult = state.unlockedTechs.includes('ai_customer_care') ? 1.06 : 1.0;
  const priceSpread = 0.96 + Math.random() * 0.14;
  const unitPrice = Math.max(
    18,
    Math.round(state.sellingPrice * qualityMult * zeroDefectMult * aiCareMult * priceSpread),
  );
  const totalValue = qty * unitPrice;
  const penaltyAmount = Math.round(totalValue * 0.2);

  return {
    id: nextId('ord'),
    clientName: client.name,
    sector: client.sector,
    quantity: qty,
    unitPrice,
    totalValue,
    deadlineDays: deadline,
    remainingDays: deadline,
    penaltyAmount,
    reputationReward: Math.min(8, 2 + Math.floor(qty / 70)),
    marketShareReward: Number((0.15 + Math.min(1.5, qty / 300)).toFixed(2)),
    accepted: false,
    isUrgent: !starter && Math.random() < 0.22,
  };
}

export function createInitialGameState(
  companyName = 'Bottega Bellini',
  colorHex = CORPORATE_COLORS[0].hex,
  colorDarkHex = CORPORATE_COLORS[0].darkHex,
  initialized = false,
): GameState {
  const todayKey = getTodayDateKey();
  const base: GameState = {
    initialized,
    companyName,
    corporateColor: colorHex,
    corporateColorDark: colorDarkHex,

    day: 1,
    month: 1,
    year: 1,
    totalDays: 1,
    speed: 1,

    cash: 6500,
    creditLimit: 4000,
    valuation: 26000,
    marketShare: 1.0,
    reputation: 50,
    prestigePoints: 0,

    rawMaterials: 10,
    finishedGoods: 0,
    rawMaterialPrice: 10,
    sellingPrice: 28,
    productionActive: true,
    productionProgress: 0,
    productionShiftRate: 1.0,
    productionErrorsToday: 0,

    suppliers: structuredClone(INITIAL_SUPPLIERS),
    selectedSupplierId: INITIAL_SUPPLIERS[0].id,
    pendingRawDeliveries: [],

    trucksCount: 0,
    autoReorderRaw: false,
    autoShipOrders: false,

    workersCount: 0,
    techniciansCount: 0,
    managersCount: 0,
    salaryMultiplier: 1.0,
    morale: 82,
    employeePsych: {
      happiness: 82,
      stress: 14,
      skills: 50,
      restPolicy: 'standard',
      trainingActive: false,
    },
    managerPsych: {
      motivation: 78,
      leadership: 68,
    },

    garden: {
      level: 0,
      structures: [],
    },

    activeLoans: [],
    equitySoldPercent: 0,
    investorDeals: [],

    competitors: structuredClone(INITIAL_COMPETITORS),
    activeMarketEvent: null,
    lastEventDay: 0,

    dailyChallengeDateKey: todayKey,
    dailyChallenges: generateDailyChallengesForDate(todayKey),
    happyStreakDays: 0,
    cleanDeliveriesCounter: 0,

    marketingBudgetMonthly: 0,
    customerSatisfaction: 68,
    customerReviews: [
      {
        id: nextId('rev'),
        clientName: 'Marco Conti (Meccanica Conti)',
        rating: 5,
        comment: 'In bocca al lupo per la tua nuova impresa! Parti dall’Ufficio e costruisci la tua prima Bottega.',
        day: 1,
      },
    ],

    productQuality: 55,
    rdBudgetMonthly: 0,
    rdPoints: 0,
    unlockedTechs: [],

    buildings: {
      ceo: { id: 'ceo', level: 1, active: true },
      fabbrica: { id: 'fabbrica', level: 0, active: false },
      magazzino: { id: 'magazzino', level: 0, active: false },
      commerciale: { id: 'commerciale', level: 0, active: false },
      hr: { id: 'hr', level: 0, active: false },
      rd: { id: 'rd', level: 0, active: false },
    },
    buildingPositions: {
      ceo: [...BUILDINGS_CONFIG.ceo.position],
      fabbrica: [...BUILDINGS_CONFIG.fabbrica.position],
      magazzino: [...BUILDINGS_CONFIG.magazzino.position],
      commerciale: [...BUILDINGS_CONFIG.commerciale.position],
      hr: [...BUILDINGS_CONFIG.hr.position],
      rd: [...BUILDINGS_CONFIG.rd.position],
    },
    gardenPosition: [...GARDEN_POSITION],
    gardenStructureOffsets: {},
    lots: {
      nord: { id: 'nord', unlocked: false },
      est: { id: 'est', unlocked: false },
      sud: { id: 'sud', unlocked: false },
      ovest: { id: 'ovest', unlocked: false },
    },

    collectibles: [],
    claimedMilestones: [],

    availableOrders: [],
    activeOrders: [],
    completedOrdersCount: 0,
    failedOrdersCount: 0,

    currentMonthLedger: createEmptyLedger(1),
    previousMonthLedger: null,
    cumulativeRevenues: 0,
    cumulativeProfit: 0,
    initialCapital: 6500,

    tutorialStep: 1,
    gameOver: false,
    gameOverReason: null,
  };

  base.availableOrders = [
    generateContractOffer(base, true),
    generateContractOffer(base, true),
    generateContractOffer(base, false),
  ];
  base.creditLimit = computeCreditLimit(base);
  base.valuation = computeValuation(base);
  return base;
}

export function canUpgradeBuilding(
  state: GameState,
  id: BuildingId,
): { allowed: boolean; reason?: string; cost: number } {
  const current = state.buildings[id].level;
  if (current >= 5) {
    return { allowed: false, reason: 'Livello massimo raggiunto', cost: 0 };
  }
  const cost =
    current === 0
      ? BUILDINGS_CONFIG[id].buildCost
      : BUILDINGS_CONFIG[id].upgradeCosts[current - 1];
  const unlockedLots = getUnlockedLotsCount(state);

  if (current === 3 && unlockedLots < 1) {
    return {
      allowed: false,
      reason: 'Richiede almeno 1 lotto adiacente acquistato',
      cost,
    };
  }
  if (current === 4 && unlockedLots < 2) {
    return {
      allowed: false,
      reason: 'Richiede almeno 2 lotti adiacenti acquistati',
      cost,
    };
  }
  if (state.cash + state.creditLimit < cost) {
    return {
      allowed: false,
      reason: 'Liquidità e fido insufficienti',
      cost,
    };
  }
  return { allowed: true, cost };
}

function syncChallengeProgress(
  state: GameState,
  type: DailyChallengeType,
  value: number,
  mode: 'set' | 'add' = 'set',
): boolean {
  let newlyCompleted = false;
  for (const ch of state.dailyChallenges) {
    if (ch.type !== type || ch.completed) continue;
    ch.progress =
      mode === 'add'
        ? Math.min(ch.target, ch.progress + value)
        : Math.min(ch.target, Math.max(ch.progress, value));
    if (ch.progress >= ch.target) {
      ch.completed = true;
      newlyCompleted = true;
    }
  }
  return newlyCompleted;
}

export function upgradeBuildingAction(
  state: GameState,
  id: BuildingId,
): { nextState: GameState; error?: string; challengeCompleted?: boolean } {
  const check = canUpgradeBuilding(state, id);
  if (!check.allowed) {
    return { nextState: state, error: check.reason };
  }
  const next = structuredClone(state);
  const wasUnbuilt = next.buildings[id].level === 0;
  next.cash -= check.cost;
  next.buildings[id].level += 1;
  next.buildings[id].active = true;

  if (wasUnbuilt && id === 'magazzino' && next.trucksCount === 0) {
    next.trucksCount = 1;
  }
  if (wasUnbuilt && id === 'fabbrica' && next.tutorialStep === 1) {
    next.tutorialStep = 2;
  }

  next.currentMonthLedger.capexUpgrades += check.cost;
  next.currentMonthLedger.netCashFlow -= check.cost;
  const challengeCompleted = syncChallengeProgress(next, 'upgrade_any', 1, 'add');
  next.creditLimit = computeCreditLimit(next);
  next.valuation = computeValuation(next);
  return { nextState: next, challengeCompleted };
}

export function purchaseLotAction(
  state: GameState,
  lotId: LotId,
): { nextState: GameState; error?: string } {
  if (state.lots[lotId].unlocked) {
    return { nextState: state, error: 'Lotto già di proprietà aziendale' };
  }
  const cost = LOTS_CONFIG[lotId].cost;
  if (state.cash + state.creditLimit < cost) {
    return { nextState: state, error: 'Liquidità e fido insufficienti per il lotto' };
  }
  const next = structuredClone(state);
  next.cash -= cost;
  next.lots[lotId].unlocked = true;
  if (lotId === 'ovest') {
    next.employeePsych.happiness = Math.min(100, next.employeePsych.happiness + 12);
    next.morale = next.employeePsych.happiness;
    next.reputation = Math.min(100, next.reputation + 10);
  }
  next.currentMonthLedger.capexUpgrades += cost;
  next.currentMonthLedger.netCashFlow -= cost;
  next.creditLimit = computeCreditLimit(next);
  next.valuation = computeValuation(next);
  return { nextState: next };
}

export function buyRawMaterialsAction(
  state: GameState,
  amount: number,
  paymentMode: 'cash' | 'credit' = 'cash',
  supplierId?: string,
): {
  nextState: GameState;
  bought: number;
  delayedDays: number;
  bonusUnits: number;
  error?: string;
} {
  if (state.buildings.magazzino.level <= 0) {
    return {
      nextState: state,
      bought: 0,
      delayedDays: 0,
      bonusUnits: 0,
      error: 'Costruisci prima il Magazzino per ordinare materie prime!',
    };
  }
  const cap = getWarehouseCapacity(state);
  const pendingTotal = state.pendingRawDeliveries.reduce((s, d) => s + d.amount, 0);
  const freeSpace = Math.max(0, cap - (state.rawMaterials + pendingTotal));
  const actualAmount = Math.min(amount, freeSpace);

  if (actualAmount <= 0) {
    return {
      nextState: state,
      bought: 0,
      delayedDays: 0,
      bonusUnits: 0,
      error: 'Magazzino materie prime pieno!',
    };
  }

  const supId = supplierId || state.selectedSupplierId || state.suppliers[0].id;
  const supIdx = state.suppliers.findIndex((s) => s.id === supId);
  const supplier = state.suppliers[supIdx >= 0 ? supIdx : 0];
  const unitPrice = getSupplierUnitPrice(state, supplier);
  const cost = Math.round(actualAmount * unitPrice);

  if (paymentMode === 'cash' && state.cash + state.creditLimit < cost) {
    return {
      nextState: state,
      bought: 0,
      delayedDays: 0,
      bonusUnits: 0,
      error: 'Liquidità insufficiente. Prova il pagamento a fattura (15 giorni)!',
    };
  }

  if (paymentMode === 'credit' && supplier.trust < 30) {
    return {
      nextState: state,
      bought: 0,
      delayedDays: 0,
      bonusUnits: 0,
      error: `Fiducia troppo bassa con ${supplier.name} per acquistare a credito.`,
    };
  }

  const next = structuredClone(state);
  const nextSup = next.suppliers[supIdx >= 0 ? supIdx : 0];
  nextSup.ordersCount += 1;

  if (paymentMode === 'cash') {
    next.cash -= cost;
    next.currentMonthLedger.rawMaterialsCost += cost;
    next.currentMonthLedger.netCashFlow -= cost;
    nextSup.trust = Math.min(100, nextSup.trust + 3);
  } else {
    nextSup.unpaidDebt += cost;
    nextSup.debtDueDays = nextSup.debtDueDays > 0 ? Math.min(nextSup.debtDueDays, 15) : 15;
  }

  let delayedDays = 0;
  let bonusUnits = 0;

  if (nextSup.trust < 38 || nextSup.overdueDays > 0) {
    // Ritardo consegna materie prime
    delayedDays = next.unlockedTechs.includes('smart_logistics') ? 1 : 2;
    next.pendingRawDeliveries.push({
      id: nextId('rawdel'),
      supplierId: nextSup.id,
      supplierName: nextSup.name,
      amount: actualAmount,
      remainingDays: delayedDays,
    });
  } else {
    // Consegna immediata (consegna lampo + bonus se trust >= 78)
    if (nextSup.trust >= 78) {
      bonusUnits = Math.max(1, Math.round(actualAmount * 0.06));
    }
    const delivered = Math.min(cap - next.rawMaterials, actualAmount + bonusUnits);
    next.rawMaterials += delivered;
  }

  if (next.tutorialStep <= 2) {
    next.tutorialStep = 3;
  }
  next.valuation = computeValuation(next);
  return { nextState: next, bought: actualAmount, delayedDays, bonusUnits };
}

export function paySupplierDebtAction(
  state: GameState,
  supplierId: string,
): { nextState: GameState; paidAmount: number; error?: string } {
  const idx = state.suppliers.findIndex((s) => s.id === supplierId);
  if (idx === -1) return { nextState: state, paidAmount: 0, error: 'Fornitore non trovato.' };

  const sup = state.suppliers[idx];
  if (sup.unpaidDebt <= 0) {
    return { nextState: state, paidAmount: 0, error: 'Nessuna fattura aperta.' };
  }
  if (state.cash + state.creditLimit < sup.unpaidDebt) {
    return { nextState: state, paidAmount: 0, error: 'Liquidità insufficiente per saldare la fattura.' };
  }

  const next = structuredClone(state);
  const nextSup = next.suppliers[idx];
  const amount = nextSup.unpaidDebt;
  next.cash -= amount;
  next.currentMonthLedger.rawMaterialsCost += amount;
  next.currentMonthLedger.netCashFlow -= amount;

  if (nextSup.overdueDays === 0) {
    nextSup.trust = Math.min(100, nextSup.trust + 6);
  } else {
    nextSup.trust = Math.min(100, nextSup.trust + 2);
  }
  nextSup.unpaidDebt = 0;
  nextSup.debtDueDays = 0;
  nextSup.overdueDays = 0;
  next.valuation = computeValuation(next);
  return { nextState: next, paidAmount: amount };
}

export function upgradeGardenAction(
  state: GameState,
): { nextState: GameState; error?: string; challengeCompleted?: boolean } {
  if (state.garden.level >= 4) {
    return { nextState: state, error: 'Giardino già al livello massimo!' };
  }
  const cost =
    state.garden.level === 0
      ? GARDEN_BUILD_COST
      : GARDEN_LEVEL_COSTS[state.garden.level - 1];
  if (state.cash + state.creditLimit < cost) {
    return { nextState: state, error: 'Fondi insufficienti per costruire o ampliare il giardino.' };
  }
  const next = structuredClone(state);
  next.cash -= cost;
  next.garden.level += 1;
  next.employeePsych.happiness = Math.min(100, next.employeePsych.happiness + 4);
  next.employeePsych.stress = Math.max(0, next.employeePsych.stress - 5);
  next.morale = next.employeePsych.happiness;
  next.currentMonthLedger.capexUpgrades += cost;
  next.currentMonthLedger.netCashFlow -= cost;
  const challengeCompleted = syncChallengeProgress(next, 'upgrade_any', 1, 'add');
  next.valuation = computeValuation(next);
  return { nextState: next, challengeCompleted };
}

export function buyGardenStructureAction(
  state: GameState,
  structureId: GardenStructureId,
): { nextState: GameState; error?: string } {
  if (state.garden.structures.includes(structureId)) {
    return { nextState: state, error: 'Struttura già costruita nel giardino.' };
  }
  const cfg = GARDEN_STRUCTURES.find((g) => g.id === structureId);
  if (!cfg) return { nextState: state, error: 'Struttura non valida.' };
  if (state.garden.level < cfg.requiredGardenLevel) {
    return {
      nextState: state,
      error: `Richiede Giardino al Livello ${cfg.requiredGardenLevel}.`,
    };
  }
  if (state.cash + state.creditLimit < cfg.cost) {
    return { nextState: state, error: 'Fondi insufficienti per questa struttura.' };
  }
  const next = structuredClone(state);
  next.cash -= cfg.cost;
  next.garden.structures.push(structureId);
  next.employeePsych.stress = Math.max(
    0,
    next.employeePsych.stress - cfg.stressReduction,
  );
  next.employeePsych.happiness = Math.min(
    100,
    next.employeePsych.happiness + cfg.happinessBonus,
  );
  next.managerPsych.motivation = Math.min(
    100,
    next.managerPsych.motivation + Math.round(cfg.happinessBonus * 0.6),
  );
  next.morale = next.employeePsych.happiness;
  next.currentMonthLedger.capexUpgrades += cfg.cost;
  next.currentMonthLedger.netCashFlow -= cfg.cost;
  next.valuation = computeValuation(next);
  return { nextState: next };
}

export function acceptOrderAction(
  state: GameState,
  orderId: string,
): { nextState: GameState; error?: string } {
  if (state.buildings.commerciale.level <= 0) {
    return {
      nextState: state,
      error: "Costruisci prima l'Ufficio Commerciale per gestire i contratti!",
    };
  }
  const maxActive = 2 + state.buildings.commerciale.level;
  if (state.activeOrders.length >= maxActive) {
    return {
      nextState: state,
      error: `Puoi gestire massimo ${maxActive} ordini attivi. Potenzia l'Ufficio Commerciale!`,
    };
  }
  const idx = state.availableOrders.findIndex((o) => o.id === orderId);
  if (idx === -1) return { nextState: state, error: 'Ordine non più disponibile.' };

  const next = structuredClone(state);
  const [order] = next.availableOrders.splice(idx, 1);
  order.accepted = true;
  next.activeOrders.push(order);
  next.availableOrders.push(generateContractOffer(next, false));
  return { nextState: next };
}

function buildCustomerReview(
  state: GameState,
  clientName: string,
  onTime: boolean,
  unitPrice: number,
): CustomerReview {
  const aiCare = state.unlockedTechs.includes('ai_customer_care');
  const zeroDefect = state.unlockedTechs.includes('zero_defect_ai');

  if (!onTime) {
    return {
      id: nextId('rev'),
      clientName,
      rating: aiCare ? 2 : 1,
      comment: aiCare
        ? 'Consegna in ritardo, ma il supporto clienti ha gestito bene l’emergenza.'
        : 'Grave ritardo nella consegna: pianificazione forniture inaffidabile.',
      day: state.totalDays,
    };
  }

  const qualityHigh = state.productQuality >= 74 || zeroDefect;
  const priceFair = unitPrice <= state.sellingPrice * 1.15;

  let rating = 4;
  if (qualityHigh && priceFair) rating = 5;
  else if (!qualityHigh && !priceFair) rating = 3;
  if (aiCare && rating < 5) rating += 1;

  const comments5 = [
    'Qualità impeccabile e consegna puntuale. Partner industriale di riferimento.',
    'Ottimo rapporto qualità-prezzo e logistica rapidissima.',
  ];
  const comments4 = [
    'Lavorazione solida e tempi rispettati. Continueremo a collaborare.',
    'Prodotto conforme alle specifiche tecniche, buon servizio.',
  ];
  const comments3 = [
    'Consegna puntuale, ma la qualità o il prezzo sono migliorabili.',
  ];

  const pool = rating >= 5 ? comments5 : rating === 4 ? comments4 : comments3;
  return {
    id: nextId('rev'),
    clientName,
    rating,
    comment: pool[Math.floor(Math.random() * pool.length)],
    day: state.totalDays,
  };
}

function upsertCollectible(
  state: GameState,
  kind: CollectibleKind,
  buildingId: BuildingId,
  addAmount: number,
): void {
  const existing = state.collectibles.find(
    (c) => c.buildingId === buildingId && c.kind === kind,
  );
  if (existing) {
    existing.amount = Math.min(250000, existing.amount + addAmount);
    existing.label = `+${existing.amount.toLocaleString('it-IT')} €`;
    return;
  }
  const bubble: CollectibleBubble = {
    id: nextId('bub'),
    kind,
    buildingId,
    amount: addAmount,
    label: `+${addAmount.toLocaleString('it-IT')} €`,
    createdAtDay: state.totalDays,
  };
  state.collectibles.push(bubble);
}

export function collectBubbleAction(
  state: GameState,
  bubbleId: string,
): {
  nextState: GameState;
  collectedAmount: number;
  buildingId: BuildingId;
  kind: CollectibleKind;
  error?: string;
} {
  const idx = state.collectibles.findIndex((c) => c.id === bubbleId);
  if (idx === -1) {
    return {
      nextState: state,
      collectedAmount: 0,
      buildingId: 'fabbrica',
      kind: 'coins',
      error: 'Risorsa già raccolta.',
    };
  }
  const next = structuredClone(state);
  const [item] = next.collectibles.splice(idx, 1);
  next.cash += item.amount;
  next.currentMonthLedger.revenues += item.amount;
  next.currentMonthLedger.netCashFlow += item.amount;
  next.cumulativeRevenues += item.amount;
  next.cumulativeProfit += item.amount;
  next.valuation = computeValuation(next);
  return {
    nextState: next,
    collectedAmount: item.amount,
    buildingId: item.buildingId,
    kind: item.kind,
  };
}

export function isMilestoneUnlocked(state: GameState, milestoneId: string): boolean {
  const m = SEASON_MILESTONES.find((s) => s.id === milestoneId);
  if (!m) return false;
  if (state.cumulativeRevenues >= m.revenueTarget) return true;
  if (m.valuationTarget && state.valuation >= m.valuationTarget) return true;
  return false;
}

export function claimSeasonMilestoneAction(
  state: GameState,
  milestoneId: string,
): {
  nextState: GameState;
  cashReward: number;
  prestigeReward: number;
  trophyName: string;
  error?: string;
} {
  const m = SEASON_MILESTONES.find((s) => s.id === milestoneId);
  if (!m) {
    return { nextState: state, cashReward: 0, prestigeReward: 0, trophyName: '', error: 'Traguardo non trovato.' };
  }
  if (state.claimedMilestones.includes(milestoneId)) {
    return { nextState: state, cashReward: 0, prestigeReward: 0, trophyName: m.trophyName, error: 'Baule già aperto.' };
  }
  if (!isMilestoneUnlocked(state, milestoneId)) {
    return { nextState: state, cashReward: 0, prestigeReward: 0, trophyName: m.trophyName, error: 'Soglia non ancora raggiunta.' };
  }
  const next = structuredClone(state);
  next.claimedMilestones.push(milestoneId);
  next.cash += m.cashReward;
  next.prestigePoints += m.prestigeReward;
  next.currentMonthLedger.netCashFlow += m.cashReward;
  next.valuation = computeValuation(next);
  return {
    nextState: next,
    cashReward: m.cashReward,
    prestigeReward: m.prestigeReward,
    trophyName: m.trophyName,
  };
}

export function moveEntityPositionAction(
  state: GameState,
  payload:
    | { kind: 'building'; id: BuildingId; x: number; z: number }
    | { kind: 'garden'; x: number; z: number }
    | { kind: 'gardenStructure'; id: GardenStructureId; ox: number; oz: number },
): GameState {
  const next = structuredClone(state);
  if (payload.kind === 'building') {
    next.buildingPositions[payload.id] = [payload.x, payload.z];
  } else if (payload.kind === 'garden') {
    next.gardenPosition = [payload.x, payload.z];
  } else {
    next.gardenStructureOffsets[payload.id] = [payload.ox, payload.oz];
  }
  return next;
}

export function shipOrderAction(
  state: GameState,
  orderId: string,
): {
  nextState: GameState;
  dispatch?: TruckDispatchEvent;
  challengeCompleted?: boolean;
  error?: string;
} {
  const idx = state.activeOrders.findIndex((o) => o.id === orderId);
  if (idx === -1) return { nextState: state, error: 'Ordine non trovato.' };

  const order = state.activeOrders[idx];
  if (state.finishedGoods < order.quantity) {
    return {
      nextState: state,
      error: `Scorte insufficienti: servono ${order.quantity} unità pronte (hai ${Math.floor(state.finishedGoods)}).`,
    };
  }
  if (state.buildings.magazzino.level <= 0) {
    return {
      nextState: state,
      error: 'Costruisci prima il Magazzino per sbloccare il tuo primo camioncino!',
    };
  }
  const truckCap = getTruckCapacity(state);
  if (order.quantity > truckCap) {
    return {
      nextState: state,
      error: `Capacità flotta insufficiente (${truckCap} unità/spedizione). Acquista un altro camioncino o potenzia il Magazzino!`,
    };
  }

  const next = structuredClone(state);
  next.activeOrders.splice(idx, 1);
  next.finishedGoods -= order.quantity;
  next.cash += order.totalValue;
  next.completedOrdersCount += 1;
  next.cleanDeliveriesCounter += 1;

  const repMult = next.unlockedTechs.includes('ai_customer_care') ? 1.25 : 1;
  next.reputation = Math.min(
    100,
    Math.round(next.reputation + order.reputationReward * repMult),
  );
  next.marketShare = Math.min(
    100,
    Number((next.marketShare + order.marketShareReward).toFixed(2)),
  );

  const review = buildCustomerReview(next, order.clientName, true, order.unitPrice);
  next.customerReviews = [review, ...next.customerReviews].slice(0, 6);
  const satDelta = review.rating >= 5 ? 4 : review.rating === 4 ? 2 : 0;
  next.customerSatisfaction = Math.min(100, next.customerSatisfaction + satDelta);

  next.currentMonthLedger.revenues += order.totalValue;
  next.currentMonthLedger.netCashFlow += order.totalValue;
  next.cumulativeRevenues += order.totalValue;
  next.cumulativeProfit += order.totalValue;

  // Bolla dorata cliccabile di extra incasso commerciale!
  const bonusTip = Math.max(45, Math.round(order.totalValue * 0.12));
  upsertCollectible(next, 'coins', 'commerciale', bonusTip);

  const challengeCompleted = syncChallengeProgress(next, 'deliveries_5', 1, 'add');

  if (next.tutorialStep <= 3) {
    next.tutorialStep = 4;
  }
  next.valuation = computeValuation(next);

  return {
    nextState: next,
    challengeCompleted,
    dispatch: {
      id: nextId('trk'),
      orderId: order.id,
      clientName: order.clientName,
      quantity: order.quantity,
      revenue: order.totalValue,
      timestamp: Date.now(),
    },
  };
}

export function unlockTechAction(
  state: GameState,
  techId: string,
): { nextState: GameState; error?: string } {
  const tech = TECH_UPGRADES.find((t) => t.id === techId);
  if (!tech) return { nextState: state, error: 'Tecnologia non trovata.' };
  if (state.unlockedTechs.includes(techId)) {
    return { nextState: state, error: 'Tecnologia già sbloccata.' };
  }
  const missingPrereq = tech.prerequisites.find(
    (p) => !state.unlockedTechs.includes(p),
  );
  if (missingPrereq) {
    const preCfg = TECH_UPGRADES.find((t) => t.id === missingPrereq);
    return {
      nextState: state,
      error: `Richiede prima: ${preCfg?.name ?? missingPrereq}.`,
    };
  }
  if (state.buildings.rd.level < tech.requiredRdLevel) {
    return {
      nextState: state,
      error: `Richiede R&D al Livello ${tech.requiredRdLevel}.`,
    };
  }
  if (state.cash + state.creditLimit < tech.cost) {
    return { nextState: state, error: 'Fondi insufficienti per la ricerca.' };
  }
  const next = structuredClone(state);
  next.cash -= tech.cost;
  next.unlockedTechs.push(techId);
  next.currentMonthLedger.capexUpgrades += tech.cost;
  next.currentMonthLedger.netCashFlow -= tech.cost;
  if (techId === 'zero_defect_ai') {
    next.productQuality = Math.min(100, next.productQuality + 15);
  }
  if (techId === 'ai_customer_care') {
    next.customerSatisfaction = Math.min(100, next.customerSatisfaction + 12);
  }
  next.valuation = computeValuation(next);
  return { nextState: next };
}

export function takeBankLoanAction(
  state: GameState,
  offerId: string,
): { nextState: GameState; loan?: BankLoan; error?: string } {
  if (state.activeLoans.length >= 3) {
    return { nextState: state, error: 'Hai già 3 prestiti bancari attivi.' };
  }
  const offer = LOAN_OFFERS.find((o) => o.id === offerId);
  if (!offer) return { nextState: state, error: 'Offerta prestito non trovata.' };
  if (state.valuation < offer.minValuation) {
    return {
      nextState: state,
      error: `Richiede una valutazione aziendale di almeno ${offer.minValuation.toLocaleString('it-IT')} €.`,
    };
  }

  const totalToRepay = Math.round(
    offer.amount * (1 + (offer.ratePercent / 100) * (offer.months / 12)),
  );
  const monthlyInstallment = Math.round(totalToRepay / offer.months);

  const loan: BankLoan = {
    id: nextId('loan'),
    name: offer.name,
    principal: offer.amount,
    annualRatePercent: offer.ratePercent,
    totalMonths: offer.months,
    remainingMonths: offer.months,
    monthlyInstallment,
    remainingPrincipal: totalToRepay,
  };

  const next = structuredClone(state);
  next.activeLoans.push(loan);
  next.cash += offer.amount;
  next.currentMonthLedger.netCashFlow += offer.amount;
  next.valuation = computeValuation(next);
  return { nextState: next, loan };
}

export function repayLoanEarlyAction(
  state: GameState,
  loanId: string,
): { nextState: GameState; paidAmount: number; error?: string } {
  const idx = state.activeLoans.findIndex((l) => l.id === loanId);
  if (idx === -1) return { nextState: state, paidAmount: 0, error: 'Prestito non trovato.' };

  const loan = state.activeLoans[idx];
  if (state.cash + state.creditLimit < loan.remainingPrincipal) {
    return { nextState: state, paidAmount: 0, error: 'Liquidità insufficiente per estinguere il prestito.' };
  }

  const next = structuredClone(state);
  const amount = loan.remainingPrincipal;
  next.activeLoans.splice(idx, 1);
  next.cash -= amount;
  next.currentMonthLedger.netCashFlow -= amount;
  next.valuation = computeValuation(next);
  return { nextState: next, paidAmount: amount };
}

export function sellEquityToInvestorAction(
  state: GameState,
  offerId: string,
): { nextState: GameState; error?: string } {
  const offer = VENTURE_OFFERS.find((o) => o.id === offerId);
  if (!offer) return { nextState: state, error: 'Investitore non trovato.' };
  if (state.valuation < offer.minValuation) {
    return {
      nextState: state,
      error: `Richiede una valutazione di almeno ${offer.minValuation.toLocaleString('it-IT')} €.`,
    };
  }
  if (state.equitySoldPercent + offer.equityPercent > 45) {
    return {
      nextState: state,
      error: 'Devi mantenere almeno il 55% della società (massimo 45% cedibile agli investitori).',
    };
  }

  const next = structuredClone(state);
  next.equitySoldPercent += offer.equityPercent;
  next.investorDeals.push({
    id: nextId('vc'),
    investorName: offer.investorName,
    equityPercent: offer.equityPercent,
    cashInjected: offer.cashInjected,
  });
  next.cash += offer.cashInjected;
  next.currentMonthLedger.netCashFlow += offer.cashInjected;
  next.valuation = computeValuation(next);
  return { nextState: next };
}

export function resolveMarketEventChoiceAction(
  state: GameState,
  choiceId: string,
): { nextState: GameState; summary: string } {
  const ev = state.activeMarketEvent;
  if (!ev) return { nextState: state, summary: '' };
  const choice = ev.choices.find((c) => c.id === choiceId) ?? ev.choices[0];

  const next = structuredClone(state);
  if (choice.cashDelta) {
    next.cash += choice.cashDelta;
    next.currentMonthLedger.netCashFlow += choice.cashDelta;
  }
  if (choice.reputationDelta) {
    next.reputation = Math.max(5, Math.min(100, next.reputation + choice.reputationDelta));
  }
  if (choice.rawPriceMult) {
    next.rawMaterialPrice = Math.min(
      20,
      Math.round(next.rawMaterialPrice * choice.rawPriceMult * 10) / 10,
    );
  }
  if (choice.demandBonus) {
    next.marketShare = Math.min(
      100,
      Number((next.marketShare + choice.demandBonus).toFixed(2)),
    );
  }
  if (choice.happinessDelta) {
    next.employeePsych.happiness = Math.max(
      10,
      Math.min(100, next.employeePsych.happiness + choice.happinessDelta),
    );
    next.morale = next.employeePsych.happiness;
  }
  if (choice.stressDelta) {
    next.employeePsych.stress = Math.max(
      5,
      Math.min(100, next.employeePsych.stress + choice.stressDelta),
    );
  }
  if (choice.qualityDelta) {
    next.productQuality = Math.max(
      10,
      Math.min(100, next.productQuality + choice.qualityDelta),
    );
  }
  next.activeMarketEvent = null;
  next.valuation = computeValuation(next);
  return { nextState: next, summary: choice.proDesc };
}

export function claimDailyChallengeAction(
  state: GameState,
  challengeId: string,
): { nextState: GameState; cashReward: number; prestigeReward: number; error?: string } {
  const idx = state.dailyChallenges.findIndex((c) => c.id === challengeId);
  if (idx === -1) {
    return { nextState: state, cashReward: 0, prestigeReward: 0, error: 'Sfida non trovata.' };
  }
  const ch = state.dailyChallenges[idx];
  if (!ch.completed) {
    return { nextState: state, cashReward: 0, prestigeReward: 0, error: 'Sfida non ancora completata.' };
  }
  if (ch.claimed) {
    return { nextState: state, cashReward: 0, prestigeReward: 0, error: 'Premio già riscosso.' };
  }

  const next = structuredClone(state);
  next.dailyChallenges[idx].claimed = true;
  next.cash += ch.cashReward;
  next.prestigePoints += ch.prestigeReward;
  next.currentMonthLedger.netCashFlow += ch.cashReward;
  next.valuation = computeValuation(next);
  return {
    nextState: next,
    cashReward: ch.cashReward,
    prestigeReward: ch.prestigeReward,
  };
}

export function advanceOneDay(state: GameState): {
  nextState: GameState;
  dispatches: TruckDispatchEvent[];
  toasts: ToastNotification[];
  deadlineAlert: boolean;
  challengeCompleted: boolean;
} {
  if (state.gameOver || state.speed === 0) {
    return {
      nextState: state,
      dispatches: [],
      toasts: [],
      deadlineAlert: false,
      challengeCompleted: false,
    };
  }

  let next = structuredClone(state);
  const dispatches: TruckDispatchEvent[] = [];
  const toasts: ToastNotification[] = [];
  let deadlineAlert = false;
  let challengeCompleted = false;
  next.productionErrorsToday = 0;

  // Aggiorna sfide se è cambiata la data reale del dispositivo
  const realToday = getTodayDateKey();
  if (next.dailyChallengeDateKey !== realToday) {
    next.dailyChallengeDateKey = realToday;
    next.dailyChallenges = generateDailyChallengesForDate(realToday);
    next.happyStreakDays = 0;
    next.cleanDeliveriesCounter = 0;
  }

  // 1. Oscillazione prezzo materie prime (piccola bottega: 7€ - 15€)
  const drift = (Math.random() - 0.5) * 1.4;
  next.rawMaterialPrice = Math.max(
    7,
    Math.min(15, Math.round((next.rawMaterialPrice + drift) * 10) / 10),
  );

  // 2. Arrivi consegne materie prime in ritardo & scadenze fatture fornitori
  const remainingDeliveries = [];
  const cap = getWarehouseCapacity(next);
  for (const del of next.pendingRawDeliveries) {
    del.remainingDays -= 1;
    if (del.remainingDays <= 0) {
      const added = Math.min(del.amount, Math.max(0, cap - next.rawMaterials));
      next.rawMaterials += added;
      toasts.push({
        id: nextId('toast'),
        title: 'Consegna Fornitore Arrivata',
        message: `${del.supplierName} ha consegnato ${Math.round(added)} unità in magazzino.`,
        type: 'info',
        day: next.totalDays,
      });
    } else {
      remainingDeliveries.push(del);
    }
  }
  next.pendingRawDeliveries = remainingDeliveries;

  for (const sup of next.suppliers) {
    if (sup.unpaidDebt > 0) {
      if (sup.debtDueDays > 0) {
        sup.debtDueDays -= 1;
        if (sup.debtDueDays === 0) {
          toasts.push({
            id: nextId('toast'),
            title: 'Fattura da Pagare!',
            message: `Paga ${sup.unpaidDebt.toLocaleString('it-IT')} € a ${sup.name} nel Magazzino per evitare aumenti di prezzo.`,
            type: 'warning',
            day: next.totalDays,
          });
        }
      } else {
        sup.overdueDays += 1;
        sup.trust = Math.max(5, sup.trust - 4);
      }
    }
  }

  // 3. Manager: riordino automatico materie prime
  if (next.autoReorderRaw && next.managersCount >= 1) {
    if (next.rawMaterials < cap * 0.3 && next.cash > next.rawMaterialPrice * 20) {
      const targetBuy = Math.min(50, Math.floor(cap - next.rawMaterials));
      if (targetBuy > 0) {
        const res = buyRawMaterialsAction(next, targetBuy, 'cash');
        next = res.nextState;
      }
    }
  }

  // 4. Psicologia Avanzata & Regola 1:8 Manager
  const mgmt = getManagementStatus(next);
  const gardenBonus = getGardenBonuses(next);

  // Manager motivation & leadership
  const mgrTargetMot =
    66 +
    (next.salaryMultiplier - 1) * 70 +
    gardenBonus.happinessBonus * 0.55 -
    (mgmt.overloaded ? 18 : 0);
  next.managerPsych.motivation = Math.round(
    Math.max(18, Math.min(100, next.managerPsych.motivation + (mgrTargetMot - next.managerPsych.motivation) * 0.14)),
  );
  const mgrTargetLead =
    58 +
    Math.max(0, next.buildings.hr.level - 1) * 6 +
    (next.unlockedTechs.includes('erp_gestionale') ? 15 : 0) +
    (next.employeePsych.trainingActive ? 10 : 0) -
    (next.managerPsych.motivation < 45 ? 16 : 0);
  next.managerPsych.leadership = Math.round(
    Math.max(20, Math.min(100, next.managerPsych.leadership + (mgrTargetLead - next.managerPsych.leadership) * 0.1)),
  );

  // Employee stress & burnout
  const restDelta =
    next.employeePsych.restPolicy === 'estese'
      ? -12
      : next.employeePsych.restPolicy === 'ridotte'
        ? 14
        : 0;
  const shiftStress =
    next.productionShiftRate > 1.1 ? 22 : next.productionShiftRate < 0.8 ? -10 : 4;
  const overloadStress = mgmt.overloaded ? 34 : 0;
  const badManagerStress =
    next.managersCount > 0 && next.managerPsych.motivation < 45 ? 12 : 0;
  const techStressReduction = next.unlockedTechs.includes('automated_lines') ? 10 : 0;

  const isSoloFounder = next.workersCount + next.techniciansCount === 0;
  const targetStress = isSoloFounder
    ? 16
    : 26 +
      shiftStress +
      restDelta +
      overloadStress +
      badManagerStress -
      gardenBonus.stressReduction -
      techStressReduction -
      (next.lots.ovest.unlocked ? 8 : 0);

  next.employeePsych.stress = Math.round(
    Math.max(5, Math.min(100, next.employeePsych.stress + (targetStress - next.employeePsych.stress) * 0.18)),
  );

  // Employee happiness
  const targetHappiness = isSoloFounder
    ? 82
    : 66 +
      (next.salaryMultiplier - 1) * 70 +
      gardenBonus.happinessBonus * 0.75 +
      (next.employeePsych.restPolicy === 'estese' ? 8 : next.employeePsych.restPolicy === 'ridotte' ? -10 : 0) +
      Math.max(0, next.buildings.hr.level - 1) * 3 +
      (next.lots.ovest.unlocked ? 8 : 0) -
      Math.max(0, next.employeePsych.stress - 45) * 0.55 -
      (mgmt.overloaded ? 14 : 0);

  next.employeePsych.happiness = Math.round(
    Math.max(12, Math.min(100, next.employeePsych.happiness + (targetHappiness - next.employeePsych.happiness) * 0.15)),
  );
  next.morale = next.employeePsych.happiness;

  // Employee skills
  const skillGain = next.employeePsych.trainingActive ? 0.45 : 0.06;
  next.employeePsych.skills = Math.min(
    100,
    Number((next.employeePsych.skills + skillGain).toFixed(2)),
  );

  // Dimissioni per burnout o forte infelicità
  if (
    next.workersCount > 1 &&
    (next.employeePsych.happiness < 30 || next.employeePsych.stress > 86) &&
    Math.random() < 0.14
  ) {
    next.workersCount -= 1;
    toasts.push({
      id: nextId('toast'),
      title: 'Dimissioni in Reparto!',
      message: 'Un operaio si è dimesso per stress eccessivo o bassa soddisfazione. Tocca per andare in HR!',
      type: 'danger',
      day: next.totalDays,
      focusTarget: { type: 'building', id: 'hr' },
    });
  }

  // 5. Produzione giornaliera in Fabbrica + Errori da Sovraccarico Gestionale
  if (next.productionActive && next.finishedGoods < cap) {
    const rate = getDailyProductionRate(next);
    const rawPerUnit = getRawMaterialPerUnit(next);
    next.productionProgress += rate;

    const wholeUnits = Math.floor(next.productionProgress);
    if (wholeUnits > 0) {
      const maxByRaw = Math.floor(next.rawMaterials / rawPerUnit);
      const maxBySpace = Math.floor(cap - next.finishedGoods);
      let produced = Math.max(0, Math.min(wholeUnits, maxByRaw, maxBySpace));
      if (produced > 0) {
        next.rawMaterials = Number((next.rawMaterials - produced * rawPerUnit).toFixed(2));

        // Errori di produzione per Sovraccarico Gestionale 1:8 o burnout estremo
        const erpMitigation = next.unlockedTechs.includes('erp_gestionale') ? 0.65 : 1.0;
        const errorChance = mgmt.overloaded
          ? 0.42 * erpMitigation
          : next.employeePsych.stress > 78
            ? 0.16 * erpMitigation
            : 0;
        if (errorChance > 0 && Math.random() < errorChance) {
          const spoiled = Math.max(1, Math.round(produced * 0.28));
          produced = Math.max(0, produced - spoiled);
          next.productionErrorsToday = spoiled;
          if (Math.random() < 0.45) {
            toasts.push({
              id: nextId('toast'),
              title: mgmt.overloaded ? 'Sovraccarico Gestionale!' : 'Errore da Burnout!',
              message: `Scartate ${spoiled} unità difettose in fabbrica. ${
                mgmt.overloaded
                  ? `Assumi subito ${mgmt.missingManagers} Manager (regola 1:8)!`
                  : 'Riduci lo stress del personale.'
              }`,
              type: 'warning',
              day: next.totalDays,
              focusTarget: { type: 'building', id: mgmt.overloaded ? 'hr' : 'fabbrica' },
            });
          }
        }

        next.finishedGoods += produced;
        next.productionProgress -= wholeUnits;

        // Bolla pacco flottante sopra la Fabbrica quando completa un lotto!
        if (produced > 0) {
          const batchBonus = Math.max(40, Math.round(produced * 6));
          upsertCollectible(next, 'goods', 'fabbrica', batchBonus);
        }
      } else {
        next.productionProgress = Math.min(next.productionProgress, 0.99);
      }
    }
  }

  // 6. R&D, Marketing & Soddisfazione Clienti
  if (next.rdBudgetMonthly > 0 && next.buildings.rd.level > 0) {
    const qualityGain = (next.rdBudgetMonthly / 4500) * 0.28 * next.buildings.rd.level;
    next.productQuality = Math.min(100, Number((next.productQuality + qualityGain).toFixed(2)));
  }
  if (next.marketingBudgetMonthly > 0 && next.buildings.commerciale.level > 0) {
    const shareGain = (next.marketingBudgetMonthly / 5000) * 0.04 * next.buildings.commerciale.level;
    next.marketShare = Math.min(100, Number((next.marketShare + shareGain).toFixed(2)));
  }

  // 7. Manager: spedizione automatica ordini pronti
  if (next.autoShipOrders && next.managersCount >= 1) {
    const truckCap = getTruckCapacity(next);
    const readyOrder = next.activeOrders.find(
      (o) => next.finishedGoods >= o.quantity && o.quantity <= truckCap,
    );
    if (readyOrder) {
      const shipped = shipOrderAction(next, readyOrder.id);
      next = shipped.nextState;
      if (shipped.challengeCompleted) {
        challengeCompleted = true;
      }
      if (shipped.dispatch) {
        dispatches.push(shipped.dispatch);
        toasts.push({
          id: nextId('toast'),
          title: 'Spedizione Automatica',
          message: `Consegnate ${shipped.dispatch.quantity} unità a ${shipped.dispatch.clientName} (+${Math.round(shipped.dispatch.revenue).toLocaleString('it-IT')} €).`,
          type: 'success',
          day: next.totalDays,
        });
      }
    }
  }

  // 8. Scadenze ordini attivi (+ avviso sonoro scadenza imminente a 2 giorni)
  const stillActive: OrderContract[] = [];
  for (const ord of next.activeOrders) {
    ord.remainingDays -= 1;
    if (ord.remainingDays <= 0) {
      next.cash -= ord.penaltyAmount;
      next.failedOrdersCount += 1;
      next.reputation = Math.max(5, next.reputation - 8);
      next.customerSatisfaction = Math.max(10, next.customerSatisfaction - 9);
      const rev = buildCustomerReview(next, ord.clientName, false, ord.unitPrice);
      next.customerReviews = [rev, ...next.customerReviews].slice(0, 6);

      next.currentMonthLedger.penaltiesCost += ord.penaltyAmount;
      next.currentMonthLedger.netCashFlow -= ord.penaltyAmount;
      next.cumulativeProfit -= ord.penaltyAmount;
      toasts.push({
        id: nextId('toast'),
        title: 'Contratto Scaduto!',
        message: `Ritardo con ${ord.clientName}: penale di ${ord.penaltyAmount.toLocaleString('it-IT')} € e -8% reputazione.`,
        type: 'danger',
        day: next.totalDays,
        focusTarget: { type: 'building', id: 'commerciale' },
      });
    } else {
      if (ord.remainingDays === 2) {
        deadlineAlert = true;
        toasts.push({
          id: nextId('toast'),
          title: 'Scadenza Imminente!',
          message: `Mancano solo 2 giorni per consegnare ${ord.quantity} unità a ${ord.clientName}!`,
          type: 'warning',
          day: next.totalDays,
          focusTarget: { type: 'building', id: 'commerciale' },
        });
      }
      stillActive.push(ord);
    }
  }
  next.activeOrders = stillActive;

  const desiredOffers = 3 + (next.buildings.commerciale.level >= 3 ? 1 : 0);
  while (next.availableOrders.length < desiredOffers) {
    next.availableOrders.push(generateContractOffer(next, false));
  }

  // 8b. Progresso Sfide Giornaliere continuative & Concorrenti AI
  if (next.employeePsych.happiness >= 85) {
    next.happyStreakDays += 1;
  } else {
    next.happyStreakDays = 0;
  }
  if (syncChallengeProgress(next, 'happy_streak_15', next.happyStreakDays, 'set')) {
    challengeCompleted = true;
  }
  const maxTrust = Math.max(...next.suppliers.map((s) => s.trust), 0);
  if (syncChallengeProgress(next, 'supplier_trust_75', maxTrust, 'set')) {
    challengeCompleted = true;
  }
  if (syncChallengeProgress(next, 'quality_70', Math.round(next.productQuality), 'set')) {
    challengeCompleted = true;
  }

  // Crescita Concorrenti AI nel mercato
  for (const comp of next.competitors) {
    const dailyRate = 1 + (comp.growthRate - 1) / 30 + (Math.random() - 0.35) * 0.0012;
    comp.revenues = Math.round(comp.revenues * dailyRate);
    comp.valuation = Math.round(comp.valuation * (1 + (comp.growthRate - 1) / 32));
    comp.marketShare = Number(
      Math.max(2, Math.min(38, comp.marketShare + (Math.random() - 0.42) * 0.04)).toFixed(2),
    );
    comp.reputation = Math.max(40, Math.min(96, Math.round(comp.reputation + (Math.random() - 0.45) * 0.5)));
  }

  // Eventi di Mercato Globale scalati sul livello del giocatore (ogni ~15 giorni)
  if (
    next.tutorialStep >= 4 &&
    next.buildings.fabbrica.level >= 1 &&
    next.buildings.commerciale.level >= 1 &&
    !next.activeMarketEvent &&
    next.totalDays - next.lastEventDay >= 15
  ) {
    const stage = getCompanyStage(next);
    next.activeMarketEvent = pickMarketEventForStage(stage);
    next.lastEventDay = next.totalDays;
  }

  // 9. Avanzamento calendario & Chiusura Mensile
  next.totalDays += 1;
  next.day += 1;

  if (next.day > 30) {
    next.day = 1;
    next.month += 1;
    if (next.month > 12) {
      next.month = 1;
      next.year += 1;
    }

    const salaries = getMonthlySalaries(next);
    const maintenance = getMonthlyMaintenance(next);
    const mktRd = next.marketingBudgetMonthly + next.rdBudgetMonthly;
    const overdraftInterest = next.cash < 0 ? Math.round(Math.abs(next.cash) * 0.025) : 0;

    // Rate mensili dei prestiti bancari attivi
    let loanInstallmentsTotal = 0;
    let loanInterestEst = 0;
    const updatedLoans: BankLoan[] = [];
    for (const loan of next.activeLoans) {
      const pay = Math.min(loan.remainingPrincipal, loan.monthlyInstallment);
      loanInstallmentsTotal += pay;
      loanInterestEst += Math.round(loan.principal * (loan.annualRatePercent / 100 / 12));
      const remPrincipal = Math.max(0, loan.remainingPrincipal - pay);
      const remMonths = loan.remainingMonths - 1;
      if (remMonths > 0 && remPrincipal > 0) {
        updatedLoans.push({
          ...loan,
          remainingMonths: remMonths,
          remainingPrincipal: remPrincipal,
        });
      }
    }
    next.activeLoans = updatedLoans;

    const interest = overdraftInterest + loanInterestEst;
    const operatingProfit =
      next.currentMonthLedger.revenues -
      next.currentMonthLedger.rawMaterialsCost -
      salaries -
      maintenance -
      mktRd -
      next.currentMonthLedger.penaltiesCost -
      interest;
    const taxes = operatingProfit > 0 ? Math.round(operatingProfit * 0.22) : 0;

    // Quota utili per investitori Venture Capital
    const netAfterTax = operatingProfit - taxes;
    const vcDividends =
      netAfterTax > 0 && next.equitySoldPercent > 0
        ? Math.round(netAfterTax * (next.equitySoldPercent / 100))
        : 0;

    // Controlla sfida "Bilancio d'Oro" (margine netto operativo > 25%)
    if (
      next.currentMonthLedger.revenues > 0 &&
      operatingProfit / next.currentMonthLedger.revenues > 0.25
    ) {
      if (syncChallengeProgress(next, 'monthly_margin_25', 1, 'set')) {
        challengeCompleted = true;
      }
    }

    const totalMonthlyOutflow =
      salaries + maintenance + mktRd + overdraftInterest + taxes + loanInstallmentsTotal + vcDividends;
    next.cash -= totalMonthlyOutflow;

    next.currentMonthLedger.salariesCost = salaries;
    next.currentMonthLedger.maintenanceCost = maintenance;
    next.currentMonthLedger.marketingAndRdCost = mktRd;
    next.currentMonthLedger.interestCost = interest;
    next.currentMonthLedger.taxesCost = taxes;
    next.currentMonthLedger.netCashFlow -= totalMonthlyOutflow;

    next.cumulativeProfit -= totalMonthlyOutflow;

    const extraNotes: string[] = [];
    if (loanInstallmentsTotal > 0) {
      extraNotes.push(`Rate prestiti ${loanInstallmentsTotal.toLocaleString('it-IT')} €`);
    }
    if (vcDividends > 0) {
      extraNotes.push(`Dividendi VC (${next.equitySoldPercent}%) ${vcDividends.toLocaleString('it-IT')} €`);
    }

    toasts.push({
      id: nextId('toast'),
      title: 'Spese di Fine Mese',
      message: `Pagati ${totalMonthlyOutflow.toLocaleString('it-IT')} € (Stipendi ${salaries.toLocaleString('it-IT')} €, Bollette ${maintenance.toLocaleString('it-IT')} €, Tasse ${taxes.toLocaleString('it-IT')} €${extraNotes.length ? `, ${extraNotes.join(', ')}` : ''}).`,
      type: next.cash < 0 ? 'warning' : 'info',
      day: next.totalDays,
    });

    next.previousMonthLedger = { ...next.currentMonthLedger };
    next.currentMonthLedger = createEmptyLedger(next.totalDays);

    if (next.cash < -next.creditLimit) {
      next.gameOver = true;
      next.speed = 0;
      next.gameOverReason = `I tuoi soldi (${Math.round(next.cash).toLocaleString('it-IT')} €) sono scesi sotto il limite consentito dalla banca (-${next.creditLimit.toLocaleString('it-IT')} €) a fine mese.`;
    }
  }

  next.creditLimit = computeCreditLimit(next);
  next.valuation = computeValuation(next);

  return { nextState: next, dispatches, toasts, deadlineAlert, challengeCompleted };
}

export function saveGameState(state: GameState): void {
  try {
    if (!state.initialized) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadGameState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || typeof parsed.cash !== 'number' || !parsed.buildings) {
      return null;
    }
    const defaults = createInitialGameState(
      parsed.companyName || 'Officine Italiane S.r.l.',
      parsed.corporateColor || CORPORATE_COLORS[0].hex,
      parsed.corporateColorDark || CORPORATE_COLORS[0].darkHex,
      Boolean(parsed.initialized),
    );
    const realToday = getTodayDateKey();
    const sameDay = parsed.dailyChallengeDateKey === realToday;
    return {
      ...defaults,
      ...parsed,
      employeePsych: { ...defaults.employeePsych, ...(parsed.employeePsych || {}) },
      managerPsych: { ...defaults.managerPsych, ...(parsed.managerPsych || {}) },
      garden: { ...defaults.garden, ...(parsed.garden || {}) },
      buildingPositions: {
        ...defaults.buildingPositions,
        ...(parsed.buildingPositions || {}),
      },
      gardenPosition: parsed.gardenPosition ?? defaults.gardenPosition,
      gardenStructureOffsets: parsed.gardenStructureOffsets ?? {},
      collectibles: parsed.collectibles ?? [],
      claimedMilestones: parsed.claimedMilestones ?? [],
      suppliers: parsed.suppliers && parsed.suppliers.length > 0 ? parsed.suppliers : defaults.suppliers,
      pendingRawDeliveries: parsed.pendingRawDeliveries ?? [],
      customerReviews: parsed.customerReviews ?? defaults.customerReviews,
      activeLoans: parsed.activeLoans ?? [],
      investorDeals: parsed.investorDeals ?? [],
      competitors: parsed.competitors && parsed.competitors.length > 0 ? parsed.competitors : defaults.competitors,
      activeMarketEvent: parsed.activeMarketEvent ?? null,
      dailyChallengeDateKey: realToday,
      dailyChallenges:
        sameDay && parsed.dailyChallenges && parsed.dailyChallenges.length > 0
          ? parsed.dailyChallenges
          : defaults.dailyChallenges,
      happyStreakDays: sameDay ? (parsed.happyStreakDays ?? 0) : 0,
      cleanDeliveriesCounter: sameDay ? (parsed.cleanDeliveriesCounter ?? 0) : 0,
    };
  } catch {
    return null;
  }
}

export function clearGameState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
