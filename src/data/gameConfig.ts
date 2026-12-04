import {
  BuildingId,
  CorporateColorPreset,
  GardenStructureId,
  LotId,
  SupplierState,
} from '../types/game';

export const CORPORATE_COLORS: CorporateColorPreset[] = [
  { id: 'blu', name: 'Blu Industriale', hex: '#2563EB', darkHex: '#1D4ED8', accentHex: '#60A5FA' },
  { id: 'rosso', name: 'Rosso Corsa', hex: '#DC2626', darkHex: '#B91C1C', accentHex: '#F87171' },
  { id: 'smeraldo', name: 'Verde Smeraldo', hex: '#059669', darkHex: '#047857', accentHex: '#34D399' },
  { id: 'ambra', name: 'Arancio Cantiere', hex: '#EA580C', darkHex: '#C2410C', accentHex: '#FB923C' },
  { id: 'viola', name: 'Indaco Acciaio', hex: '#4F46E5', darkHex: '#3730A3', accentHex: '#818CF8' },
  { id: 'teal', name: 'Ottanio Tech', hex: '#0D9488', darkHex: '#0F766E', accentHex: '#2DD4BF' },
];

export const MONTHS_IT = [
  'Gennaio',
  'Febbraio',
  'Marzo',
  'Aprile',
  'Maggio',
  'Giugno',
  'Luglio',
  'Agosto',
  'Settembre',
  'Ottobre',
  'Novembre',
  'Dicembre',
];

export interface BuildingConfig {
  id: BuildingId;
  name: string;
  shortName: string;
  role: string;
  description: string;
  buildCost: number;
  levelTitles: [string, string, string, string, string];
  upgradeCosts: [number, number, number, number];
  monthlyMaintenance: [number, number, number, number, number];
  position: [number, number];
  footprint: [number, number];
}

export const BUILDINGS_CONFIG: Record<BuildingId, BuildingConfig> = {
  ceo: {
    id: 'ceo',
    name: 'Ufficio CEO & Direzione',
    shortName: 'Ufficio CEO',
    role: 'Direzione, Prestiti & Terreni',
    description:
      'Il tuo edificio istituzionale di partenza. Qui controlli i conti, chiedi piccoli prestiti o compri nuovi terreni per crescere.',
    buildCost: 0,
    levelTitles: [
      'Studio del Fondatore',
      'Palazzina Istituzionale',
      'Sede Direzionale',
      'Palazzo Corporativo',
      'Quartier Generale Istituzionale',
    ],
    upgradeCosts: [6000, 20000, 68000, 185000],
    monthlyMaintenance: [50, 200, 620, 1600, 3900],
    position: [-8.8, -7.4],
    footprint: [7.4, 6.4],
  },
  fabbrica: {
    id: 'fabbrica',
    name: 'Fabbrica & Produzione',
    shortName: 'Fabbrica',
    role: 'Dove nascono i tuoi prodotti',
    description:
      'Il cuore grande e rettangolare della tua azienda! Inizia come piccola bottega artigiana e trasformala in un enorme stabilimento.',
    buildCost: 1800,
    levelTitles: [
      'Piccola Bottega Artigiana',
      'Laboratorio Rettificato',
      'Stabilimento Industriale',
      'Fabbrica Automatizzata',
      'Grande Polo Manifatturiero',
    ],
    upgradeCosts: [6500, 22000, 75000, 220000],
    monthlyMaintenance: [90, 320, 950, 2600, 6200],
    position: [8.2, -7.6],
    footprint: [13.6, 7.2],
  },
  magazzino: {
    id: 'magazzino',
    name: 'Capannone Magazzino',
    shortName: 'Magazzino',
    role: 'Materiali, Scorte & Camioncini',
    description:
      'Un vero capannone per tenere materiali e prodotti pronti! Appena lo costruisci ricevi subito il tuo primo camioncino.',
    buildCost: 1500,
    levelTitles: [
      'Piccolo Capannone',
      'Capannone Logistico',
      'Capannone Industriale',
      'Centro Logistico Avanzato',
      'Grande Hub Spedizioni',
    ],
    upgradeCosts: [5500, 18000, 58000, 160000],
    monthlyMaintenance: [70, 240, 700, 1800, 4200],
    position: [8.0, 6.4],
    footprint: [10.4, 7.0],
  },
  commerciale: {
    id: 'commerciale',
    name: 'Ufficio Commerciale & Vendite',
    shortName: 'Commerciale',
    role: 'Clienti, Prezzi & Spedizioni',
    description:
      'Edificio moderno in vetro e cemento per accogliere i clienti, decidere il prezzo e far partire le consegne.',
    buildCost: 1200,
    levelTitles: [
      'Ufficio Vendite Moderno',
      'Showroom & Vendite',
      'Centro Commerciale Moderno',
      'Padiglione Affari',
      'Centro Scambi Globali',
    ],
    upgradeCosts: [5000, 16000, 52000, 145000],
    monthlyMaintenance: [60, 220, 650, 1600, 3800],
    position: [-8.6, 6.6],
    footprint: [7.4, 6.0],
  },
  hr: {
    id: 'hr',
    name: 'Risorse Umane (Personale)',
    shortName: 'Personale (HR)',
    role: 'Assunzioni, Capi (1 ogni 8) & Benessere',
    description:
      'Edificio moderno gemello dedicato alle persone! Qui assumi aiutanti: ricorda che tu da solo puoi guidarne massimo 8.',
    buildCost: 1400,
    levelTitles: [
      'Ufficio Assunzioni Moderno',
      'Centro Personale',
      'Polo Formazione Moderno',
      'Academy Aziendale',
      'Campus Talenti & Welfare',
    ],
    upgradeCosts: [5200, 17000, 50000, 140000],
    monthlyMaintenance: [60, 200, 580, 1500, 3400],
    position: [-15.8, -0.4],
    footprint: [6.6, 5.8],
  },
  rd: {
    id: 'rd',
    name: 'Ricerca & Qualità (R&D)',
    shortName: 'Ricerca (R&D)',
    role: 'Qualità & Nuove Tecnologie',
    description:
      'Laboratorio per migliorare la qualità dei tuoi prodotti e inventare macchinari più veloci ed economici.',
    buildCost: 2200,
    levelTitles: [
      'Banco Prototipi',
      'Laboratorio Prove',
      'Centro Qualità',
      'Centro Innovazione',
      'Polo Tecnologico Avanzato',
    ],
    upgradeCosts: [7000, 22000, 72000, 195000],
    monthlyMaintenance: [90, 290, 820, 2100, 5000],
    position: [-0.2, -14.8],
    footprint: [7.2, 5.8],
  },
};

export interface LotConfig {
  id: LotId;
  name: string;
  cost: number;
  bonusDesc: string;
  position: [number, number];
  size: [number, number];
}

export const LOTS_CONFIG: Record<LotId, LotConfig> = {
  nord: {
    id: 'nord',
    name: 'Terreno Nord — Pannelli Solari',
    cost: 22000,
    bonusDesc: '+25% Spazio in Magazzino · Sblocca edifici Lv. 4 · Bollette -10%',
    position: [0, -28],
    size: [36, 16],
  },
  est: {
    id: 'est',
    name: 'Terreno Est — Terminal Container',
    cost: 28000,
    bonusDesc: '+35% Spazio in Magazzino · +90.000 € Valore Azienda · Sblocca Lv. 4-5',
    position: [28, 0],
    size: [18, 36],
  },
  sud: {
    id: 'sud',
    name: 'Terreno Sud — Parcheggio Mezzi',
    cost: 20000,
    bonusDesc: '+20% Velocità Consegne · Area parcheggio · Sblocca edifici Lv. 4',
    position: [0, 31],
    size: [36, 16],
  },
  ovest: {
    id: 'ovest',
    name: 'Terreno Ovest — Parco Dipendenti',
    cost: 18000,
    bonusDesc: '+12% Felicità Squadra · +10% Reputazione Clienti · Sblocca Lv. 4-5',
    position: [-28, 0],
    size: [18, 36],
  },
};

export type TechBranch = 'produzione' | 'gestione' | 'clienti';

export interface TechUpgradeConfig {
  id: string;
  branch: TechBranch;
  tier: 1 | 2 | 3;
  name: string;
  description: string;
  effectLabel: string;
  cost: number;
  requiredRdLevel: number;
  prerequisites: string[];
}

export const TECH_BRANCH_LABELS: Record<TechBranch, string> = {
  produzione: 'Produzione più Veloce',
  gestione: 'Risparmio & Ordine',
  clienti: 'Qualità & Clienti Felici',
};

export const TECH_UPGRADES: TechUpgradeConfig[] = [
  {
    id: 'lean_materials',
    branch: 'produzione',
    tier: 1,
    name: 'Taglio Senza Sprechi',
    description: 'Recupera gli scarti in bottega così usi meno materiali per ogni pezzo.',
    effectLabel: '-20% consumo materiali',
    cost: 3800,
    requiredRdLevel: 1,
    prerequisites: [],
  },
  {
    id: 'automated_lines',
    branch: 'produzione',
    tier: 2,
    name: 'Nastri e Macchine Automatiche',
    description: 'I macchinari aiutano gli operai riducendo fatica e tempi di lavoro.',
    effectLabel: '+30% velocità · -25% stress operai',
    cost: 11000,
    requiredRdLevel: 2,
    prerequisites: ['lean_materials'],
  },
  {
    id: 'robotics_40',
    branch: 'produzione',
    tier: 3,
    name: 'Robotica Avanzata',
    description: 'Bracci robotici moderni sulle linee per produrre tantissimi pezzi al giorno.',
    effectLabel: '+45% pezzi prodotti',
    cost: 34000,
    requiredRdLevel: 4,
    prerequisites: ['automated_lines'],
  },

  {
    id: 'erp_gestionale',
    branch: 'gestione',
    tier: 1,
    name: 'Programma Gestione Ordini',
    description: 'Organizza bene turni e consegne evitando errori in fabbrica.',
    effectLabel: '-35% errori · +15% bravura Capi',
    cost: 4200,
    requiredRdLevel: 1,
    prerequisites: [],
  },
  {
    id: 'smart_logistics',
    branch: 'gestione',
    tier: 2,
    name: 'Carico Intelligente Camioncini',
    description: 'Carica più merce su ogni camioncino e riduci i ritardi dei fornitori.',
    effectLabel: '+35% spazio camioncini · meno ritardi',
    cost: 12500,
    requiredRdLevel: 2,
    prerequisites: ['erp_gestionale'],
  },
  {
    id: 'solar_roofs',
    branch: 'gestione',
    tier: 3,
    name: 'Pannelli Solari sui Tetti',
    description: 'Produci energia pulita gratis e tagli le spese fisse di fine mese.',
    effectLabel: '-35% spese fisse mensili',
    cost: 26000,
    requiredRdLevel: 3,
    prerequisites: ['smart_logistics'],
  },

  {
    id: 'ai_customer_care',
    branch: 'clienti',
    tier: 1,
    name: 'Assistenza Clienti Rapida',
    description: 'Rispondi subito ai clienti dopo la consegna per avere ottime recensioni.',
    effectLabel: '+12% clienti felici · +25% reputazione',
    cost: 8500,
    requiredRdLevel: 2,
    prerequisites: [],
  },
  {
    id: 'zero_defect_ai',
    branch: 'clienti',
    tier: 2,
    name: 'Controllo Qualità Perfetto',
    description: 'Controlla ogni pezzo prima della spedizione: i clienti pagano di più!',
    effectLabel: '+15 Qualità · +20% guadagno ordini',
    cost: 38000,
    requiredRdLevel: 4,
    prerequisites: ['ai_customer_care'],
  },
];

export interface GardenStructureConfig {
  id: GardenStructureId;
  name: string;
  description: string;
  cost: number;
  stressReduction: number;
  happinessBonus: number;
  requiredGardenLevel: number;
  slotOffset: [number, number];
}

export const GARDEN_POSITION: [number, number] = [-0.2, 7.0];
export const GARDEN_FOOTPRINT: [number, number] = [6.4, 5.8];
export const GARDEN_BUILD_COST = 1200;
export const GARDEN_LEVEL_COSTS = [4500, 14000, 38000];
export const GARDEN_LEVEL_TITLES = [
  'Praticello & Panca',
  'Parco Aziendale',
  'Campus Benessere',
  'Oasi Relax & Sport',
];

export const GARDEN_STRUCTURES: GardenStructureConfig[] = [
  {
    id: 'alberi',
    name: 'Aree Verdi & Alberi',
    description: 'Alberi e panchine dove fare una pausa all’aria aperta.',
    cost: 900,
    stressReduction: 7,
    happinessBonus: 6,
    requiredGardenLevel: 1,
    slotOffset: [-2.0, -1.6],
  },
  {
    id: 'mensa',
    name: 'Mensa Aziendale',
    description: 'Casetta pranzo dove i dipendenti vanno in pausa a mangiare bene.',
    cost: 2400,
    stressReduction: 8,
    happinessBonus: 10,
    requiredGardenLevel: 1,
    slotOffset: [1.7, -1.5],
  },
  {
    id: 'palestra',
    name: 'Palestra Aziendale',
    description: 'Palestra moderna per scaricare lo stress dopo il lavoro.',
    cost: 4800,
    stressReduction: 11,
    happinessBonus: 8,
    requiredGardenLevel: 2,
    slotOffset: [-1.9, 1.3],
  },
  {
    id: 'laghetto',
    name: 'Laghetto Zen',
    description: 'Laghetto tranquillo con ponticello in legno per rilassarsi.',
    cost: 6200,
    stressReduction: 14,
    happinessBonus: 9,
    requiredGardenLevel: 2,
    slotOffset: [0.0, 0.2],
  },
  {
    id: 'piscina',
    name: 'Piscina Relax',
    description: 'Piscina esterna con sdraio per rendere felicissima tutta la squadra.',
    cost: 11000,
    stressReduction: 15,
    happinessBonus: 13,
    requiredGardenLevel: 3,
    slotOffset: [1.8, 1.4],
  },
  {
    id: 'campo',
    name: 'Campo Sportivo',
    description: 'Campetto da calcetto e padel per partite aziendali.',
    cost: 16000,
    stressReduction: 16,
    happinessBonus: 14,
    requiredGardenLevel: 4,
    slotOffset: [0.0, -2.0],
  },
];

export const INITIAL_SUPPLIERS: SupplierState[] = [
  {
    id: 'sup_lombardi',
    name: 'Acciaierie Lombardi',
    specialty: 'Metalli affidabili e giusti',
    trust: 65,
    basePriceMult: 1.0,
    unpaidDebt: 0,
    debtDueDays: 0,
    overdueDays: 0,
    ordersCount: 0,
  },
  {
    id: 'sup_polimeri',
    name: 'Plastiche & Leghe Nord',
    specialty: 'Prezzi economici',
    trust: 58,
    basePriceMult: 0.94,
    unpaidDebt: 0,
    debtDueDays: 0,
    overdueDays: 0,
    ordersCount: 0,
  },
  {
    id: 'sup_emilia',
    name: 'Componenti Emilia',
    specialty: 'Consegne molto rapide',
    trust: 70,
    basePriceMult: 1.04,
    unpaidDebt: 0,
    debtDueDays: 0,
    overdueDays: 0,
    ordersCount: 0,
  },
];

export const CLIENT_COMPANIES = [
  { name: 'Bottega Ferramenta Rossi', sector: 'Ferramenta' },
  { name: 'Meccanica Padana', sector: 'Officine' },
  { name: 'ElettroSistemi Milano', sector: 'Automazione' },
  { name: 'Logistica Adriatica', sector: 'Trasporti' },
  { name: 'Costruzioni Alpine', sector: 'Edilizia' },
  { name: 'TecnoForno Emilia', sector: 'Macchinari' },
  { name: 'Italia Energia Verde', sector: 'Rinnovabili' },
  { name: 'EuroDistribuzione Nord', sector: 'Negozi' },
  { name: 'Officine Navali Tirreno', sector: 'Cantieristica' },
  { name: 'Veloce Express Italia', sector: 'Corrieri' },
];

export const FACTORY_BASE_DAILY_OUTPUT = [7, 16, 34, 70, 140];
export const WAREHOUSE_BASE_CAPACITY = [90, 240, 580, 1250, 2600];
export const TRUCK_CAPACITY_BY_WAREHOUSE = [50, 100, 180, 300, 480];
export const TRUCK_PURCHASE_COST = 3500;
export const MANAGER_MONTHLY_SALARY = 1400;
export const WORKER_MONTHLY_SALARY = 450;
export const TECHNICIAN_MONTHLY_SALARY = 750;

export interface LoanOfferConfig {
  id: string;
  name: string;
  amount: number;
  months: number;
  ratePercent: number;
  minValuation: number;
}

export const LOAN_OFFERS: LoanOfferConfig[] = [
  {
    id: 'loan_micro',
    name: 'Piccolo Prestito Bottega',
    amount: 5000,
    months: 6,
    ratePercent: 4.0,
    minValuation: 0,
  },
  {
    id: 'loan_growth',
    name: 'Prestito Nuovi Impianti',
    amount: 25000,
    months: 10,
    ratePercent: 5.0,
    minValuation: 45000,
  },
  {
    id: 'loan_corp',
    name: 'Grande Finanziamento Industria',
    amount: 120000,
    months: 12,
    ratePercent: 6.0,
    minValuation: 220000,
  },
];

export interface VentureOfferConfig {
  id: string;
  investorName: string;
  equityPercent: number;
  cashInjected: number;
  minValuation: number;
  desc: string;
}

export const VENTURE_OFFERS: VentureOfferConfig[] = [
  {
    id: 'vc_angel',
    investorName: 'Socio Locale Milano',
    equityPercent: 10,
    cashInjected: 35000,
    minValuation: 0,
    desc: 'Soldi subito per ingrandire la tua bottega senza pagare rate ogni mese.',
  },
  {
    id: 'vc_serie_a',
    investorName: 'Fondo Crescita Italia',
    equityPercent: 15,
    cashInjected: 220000,
    minValuation: 140000,
    desc: 'Grande investimento per trasformare l’azienda in un’industria nazionale.',
  },
  {
    id: 'vc_fondo',
    investorName: 'Fondo Europeo Industria',
    equityPercent: 20,
    cashInjected: 950000,
    minValuation: 550000,
    desc: 'Capitale enorme per diventare una multinazionale.',
  },
];

export const INITIAL_COMPETITORS = [
  {
    id: 'comp_marco',
    name: 'Meccanica Conti S.p.A.',
    ownerName: 'Marco Conti (Il tuo vecchio amico)',
    isOldFriend: true,
    color: '#0284C7',
    revenues: 28000,
    valuation: 85000,
    reputation: 60,
    marketShare: 5.5,
    growthRate: 1.016,
  },
  {
    id: 'comp_veronesi',
    name: 'Industrie Veronesi',
    ownerName: 'Elena Veronesi',
    isOldFriend: false,
    color: '#D97706',
    revenues: 85000,
    valuation: 260000,
    reputation: 69,
    marketShare: 10.5,
    growthRate: 1.02,
  },
  {
    id: 'comp_nordtech',
    name: 'NordTech Manifattura',
    ownerName: 'Davide Rinaldi',
    isOldFriend: false,
    color: '#7C3AED',
    revenues: 210000,
    valuation: 680000,
    reputation: 76,
    marketShare: 16.5,
    growthRate: 1.024,
  },
];

export const SEASON_MILESTONES: Array<{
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
}> = [
  {
    id: 'ms_garage_srl',
    tier: 1,
    title: 'Piccola Bottega Avviata',
    subtitle: 'Incassa almeno 4.000 € dalle vendite totali',
    revenueTarget: 4000,
    cashReward: 1500,
    prestigeReward: 25,
    chestTier: 'legno',
    trophyName: 'Incudine del Fondatore',
  },
  {
    id: 'ms_bottega',
    tier: 2,
    title: 'Da Bottega a Impresa',
    subtitle: 'Incassa almeno 25.000 € dalle vendite totali',
    revenueTarget: 25000,
    cashReward: 5000,
    prestigeReward: 50,
    chestTier: 'bronzo',
    trophyName: 'Ingranaggio d’Argento',
  },
  {
    id: 'ms_srl_spa',
    tier: 3,
    title: 'Da S.r.l. a S.p.A.',
    subtitle: 'Incassa almeno 100.000 € dalle vendite totali',
    revenueTarget: 100000,
    cashReward: 18000,
    prestigeReward: 100,
    chestTier: 'argento',
    trophyName: 'Obelisco Industriale',
  },
  {
    id: 'ms_leader',
    tier: 4,
    title: 'Leader Manifatturiero',
    subtitle: 'Incassa almeno 400.000 € dalle vendite totali',
    revenueTarget: 400000,
    cashReward: 55000,
    prestigeReward: 200,
    chestTier: 'oro',
    trophyName: 'Aquila d’Oro CEO',
  },
  {
    id: 'ms_impero',
    tier: 5,
    title: 'Multinazionale Europea',
    subtitle: 'Incassa almeno 1.500.000 € dalle vendite totali',
    revenueTarget: 1500000,
    cashReward: 160000,
    prestigeReward: 400,
    chestTier: 'smeraldo',
    trophyName: 'Arco Trionfale Smeraldo',
  },
  {
    id: 'ms_unicorno',
    tier: 6,
    title: 'Unicorno Industriale',
    subtitle: 'Supera 5.000.000 € di fatturato o valore azienda',
    revenueTarget: 5000000,
    valuationTarget: 5000000,
    cashReward: 500000,
    prestigeReward: 1000,
    chestTier: 'leggendario',
    trophyName: 'Statua Unicorno d’Oro',
  },
];
