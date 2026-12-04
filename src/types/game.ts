export type BuildingId =
  | 'ceo'
  | 'fabbrica'
  | 'magazzino'
  | 'commerciale'
  | 'hr'
  | 'rd';

export type LotId = 'nord' | 'est' | 'sud' | 'ovest';

export type GardenStructureId =
  | 'alberi'
  | 'mensa'
  | 'palestra'
  | 'piscina'
  | 'laghetto'
  | 'campo';

export type GameSpeed = 0 | 1 | 3;

export type TutorialStep = 1 | 2 | 3 | 4 | 5; // 5 = completato

export interface CorporateColorPreset {
  id: string;
  name: string;
  hex: string;
  darkHex: string;
  accentHex: string;
}

export interface BuildingState {
  id: BuildingId;
  level: number;
  active: boolean;
}

export interface LotState {
  id: LotId;
  unlocked: boolean;
}

export interface EmployeePsychology {
  happiness: number;
  stress: number;
  skills: number;
  restPolicy: 'standard' | 'estese' | 'ridotte';
  trainingActive: boolean;
}

export interface ManagerPsychology {
  motivation: number;
  leadership: number;
}

export interface SupplierState {
  id: string;
  name: string;
  specialty: string;
  trust: number;
  basePriceMult: number;
  unpaidDebt: number;
  debtDueDays: number;
  overdueDays: number;
  ordersCount: number;
}

export interface PendingRawDelivery {
  id: string;
  supplierId: string;
  supplierName: string;
  amount: number;
  remainingDays: number;
}

export interface CustomerReview {
  id: string;
  clientName: string;
  rating: number;
  comment: string;
  day: number;
}

export interface GardenState {
  level: number;
  structures: GardenStructureId[];
}

export interface BankLoan {
  id: string;
  name: string;
  principal: number;
  annualRatePercent: number;
  totalMonths: number;
  remainingMonths: number;
  monthlyInstallment: number;
  remainingPrincipal: number;
}

export interface EquityInvestorDeal {
  id: string;
  investorName: string;
  equityPercent: number;
  cashInjected: number;
}

export interface AiCompetitor {
  id: string;
  name: string;
  ownerName: string;
  isOldFriend?: boolean;
  color: string;
  revenues: number;
  valuation: number;
  reputation: number;
  marketShare: number;
  growthRate: number;
}

export type CompanyStage = 'piccola' | 'media' | 'multinazionale';

export interface MarketEventChoice {
  id: string;
  label: string;
  proDesc: string;
  conDesc: string;
  cashDelta?: number;
  reputationDelta?: number;
  rawPriceMult?: number;
  demandBonus?: number;
  happinessDelta?: number;
  stressDelta?: number;
  qualityDelta?: number;
}

export interface MarketEvent {
  id: string;
  stage: CompanyStage;
  title: string;
  description: string;
  choices: MarketEventChoice[];
}

export type DailyChallengeType =
  | 'monthly_margin_25'
  | 'happy_streak_15'
  | 'deliveries_5'
  | 'supplier_trust_75'
  | 'upgrade_any'
  | 'quality_70';

export interface DailyChallenge {
  id: string;
  type: DailyChallengeType;
  title: string;
  description: string;
  target: number;
  progress: number;
  cashReward: number;
  prestigeReward: number;
  completed: boolean;
  claimed: boolean;
}

export interface OrderContract {
  id: string;
  clientName: string;
  sector: string;
  quantity: number;
  unitPrice: number;
  totalValue: number;
  deadlineDays: number;
  remainingDays: number;
  penaltyAmount: number;
  reputationReward: number;
  marketShareReward: number;
  accepted: boolean;
  isUrgent?: boolean;
}

export interface TruckDispatchEvent {
  id: string;
  orderId: string;
  clientName: string;
  quantity: number;
  revenue: number;
  timestamp: number;
}

export interface FinancialLedgerMonth {
  monthIndex: number;
  revenues: number;
  rawMaterialsCost: number;
  salariesCost: number;
  maintenanceCost: number;
  marketingAndRdCost: number;
  penaltiesCost: number;
  interestCost: number;
  taxesCost: number;
  capexUpgrades: number;
  netCashFlow: number;
}

export type CollectibleKind = 'goods' | 'coins';

export interface CollectibleBubble {
  id: string;
  kind: CollectibleKind;
  buildingId: BuildingId;
  amount: number;
  label: string;
  createdAtDay: number;
}

export interface SeasonMilestoneConfig {
  id: string;
  tier: number;
  title: string;
  subtitle: string;
  revenueTarget: number;
  valuationTarget?: number;
  cashReward: number;
  prestigeReward: number;
  chestTier: 'legno' | 'bronzo' | 'argento' | 'oro' | 'smeraldo' | 'leggendario';
  trophyName: string;
}

export type ToastFocusTarget =
  | { type: 'building'; id: BuildingId }
  | { type: 'garden' };

export interface ToastNotification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'danger';
  day: number;
  focusTarget?: ToastFocusTarget;
}

export interface GameState {
  initialized: boolean;
  companyName: string;
  corporateColor: string;
  corporateColorDark: string;

  // Tempo
  day: number;
  month: number;
  year: number;
  totalDays: number;
  speed: GameSpeed;

  // Cruscotto CEO
  cash: number;
  creditLimit: number;
  valuation: number;
  marketShare: number;
  reputation: number;
  prestigePoints: number;

  // Magazzino & Risorse
  rawMaterials: number;
  finishedGoods: number;
  rawMaterialPrice: number;
  sellingPrice: number;
  productionActive: boolean;
  productionProgress: number;
  productionShiftRate: number;
  productionErrorsToday: number;

  // Fornitori & Consegne in arrivo
  suppliers: SupplierState[];
  selectedSupplierId: string;
  pendingRawDeliveries: PendingRawDelivery[];

  // Flotta & Logistica
  trucksCount: number;
  autoReorderRaw: boolean;
  autoShipOrders: boolean;

  // HR & Personale + Psicologia
  workersCount: number;
  techniciansCount: number;
  managersCount: number;
  salaryMultiplier: number;
  morale: number;
  employeePsych: EmployeePsychology;
  managerPsych: ManagerPsychology;

  // Giardino Interno & Welfare
  garden: GardenState;

  // Finanza Straordinaria (Prestiti & Venture Capital)
  activeLoans: BankLoan[];
  equitySoldPercent: number; // max 45%
  investorDeals: EquityInvestorDeal[];

  // Concorrenti AI & Eventi Mercato
  competitors: AiCompetitor[];
  activeMarketEvent: MarketEvent | null;
  lastEventDay: number;

  // Sfide Giornaliere (legate alla data reale)
  dailyChallengeDateKey: string;
  dailyChallenges: DailyChallenge[];
  happyStreakDays: number;
  cleanDeliveriesCounter: number;

  // Commerciale, Marketing & Recensioni Clienti
  marketingBudgetMonthly: number;
  customerSatisfaction: number;
  customerReviews: CustomerReview[];

  // R&D & Albero Tecnologico
  productQuality: number;
  rdBudgetMonthly: number;
  rdPoints: number;
  unlockedTechs: string[];

  // Edifici, Lotti & Posizioni personalizzabili
  buildings: Record<BuildingId, BuildingState>;
  buildingPositions: Record<BuildingId, [number, number]>;
  gardenPosition: [number, number];
  gardenStructureOffsets: Partial<Record<GardenStructureId, [number, number]>>;
  lots: Record<LotId, LotState>;

  // Bolle raccolta flottanti & Pass Stagionale CEO
  collectibles: CollectibleBubble[];
  claimedMilestones: string[];

  // Ordini
  availableOrders: OrderContract[];
  activeOrders: OrderContract[];
  completedOrdersCount: number;
  failedOrdersCount: number;

  // Bilancio
  currentMonthLedger: FinancialLedgerMonth;
  previousMonthLedger: FinancialLedgerMonth | null;
  cumulativeRevenues: number;
  cumulativeProfit: number;
  initialCapital: number;

  // Tutorial & Stato Partita
  tutorialStep: TutorialStep;
  gameOver: boolean;
  gameOverReason: string | null;
}
