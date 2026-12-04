import {
  CompanyStage,
  DailyChallenge,
  DailyChallengeType,
  GameState,
  MarketEvent,
} from '../types/game';

export function getCompanyStage(state: GameState): CompanyStage {
  if (state.valuation >= 800_000) return 'multinazionale';
  if (state.valuation >= 160_000) return 'media';
  return 'piccola';
}

export const STAGE_LABELS: Record<CompanyStage, string> = {
  piccola: 'Piccola Bottega',
  media: 'Media Impresa',
  multinazionale: 'Grande Industria',
};

const MARKET_EVENTS_POOL: MarketEvent[] = [
  // FASE PICCOLA BOTTEGA
  {
    id: 'ev_energia_piccola',
    stage: 'piccola',
    title: 'Bolletta Elettrica più Cara',
    description:
      'La luce costa un po’ di più questo mese nella zona industriale.',
    choices: [
      {
        id: 'assorbi',
        label: 'Paga la differenza senza cambiare orari',
        proDesc: 'Tutti lavorano sereni al ritmo normale',
        conDesc: '-550 € dalla cassa',
        cashDelta: -550,
      },
      {
        id: 'risparmio',
        label: 'Risparmia luce spegnendo le macchine nelle pause',
        proDesc: 'Non spendi soldi extra',
        conDesc: '+6 stress ai dipendenti',
        stressDelta: 6,
      },
    ],
  },
  {
    id: 'ev_corriere_piccola',
    stage: 'piccola',
    title: 'Traffico e Ritardi in Strada',
    description:
      'Un blocco stradale rallenta i furgoni delle consegne.',
    choices: [
      {
        id: 'corriere_express',
        label: 'Paga un furgone veloce alternativo',
        proDesc: '+4% Popolarità presso i clienti',
        conDesc: '-420 € di spesa extra',
        cashDelta: -420,
        reputationDelta: 4,
      },
      {
        id: 'attendi',
        label: 'Aspetta che passi il traffico',
        proDesc: 'Nessuna spesa extra',
        conDesc: '-3% Popolarità clienti',
        reputationDelta: -3,
      },
    ],
  },
  {
    id: 'ev_cliente_entusiasta',
    stage: 'piccola',
    title: 'Cliente Entusiasta della Bottega!',
    description:
      'Un cliente locale ha adorato i tuoi prodotti e vuole consigliarti agli amici.',
    choices: [
      {
        id: 'sconto_amico',
        label: 'Regala un piccolo campionario omaggio',
        proDesc: '+6% Popolarità e +5% Felicità squadra',
        conDesc: '-300 € di spesa',
        cashDelta: -300,
        reputationDelta: 6,
        happinessDelta: 5,
      },
      {
        id: 'ringrazia',
        label: 'Ringrazia con un sorriso',
        proDesc: '+3% Popolarità gratis',
        conDesc: 'Crescita un po’ più lenta',
        reputationDelta: 3,
      },
    ],
  },

  // FASE MEDIA IMPRESA
  {
    id: 'ev_inflazione_media',
    stage: 'media',
    title: 'Inflazione Materie Prime',
    description:
      'I listini internazionali di acciaio e polimeri sono schizzati verso l’alto.',
    choices: [
      {
        id: 'scorte_bloccate',
        label: 'Negozia un contratto a prezzo bloccato',
        proDesc: 'Evita futuri rincari (+2 Qualità)',
        conDesc: '-8.500 € di acconto',
        cashDelta: -8500,
        qualityDelta: 2,
      },
      {
        id: 'mercato_spot',
        label: 'Accetta i nuovi prezzi di mercato',
        proDesc: 'Cassa immediata intatta',
        conDesc: '+18% costo materie prime oggi',
        rawPriceMult: 1.18,
      },
    ],
  },
  {
    id: 'ev_boom_stagionale',
    stage: 'media',
    title: 'Boom Domanda Stagionale',
    description:
      'Le richieste di forniture nel settore manifatturiero sono esplose del 30%!',
    choices: [
      {
        id: 'spingi_vendite',
        label: 'Lancia campagna lampo e premi produzione',
        proDesc: '+0.8% Quota di Mercato e +4% Reputazione',
        conDesc: '-6.000 € e +8 stress squadra',
        cashDelta: -6000,
        demandBonus: 0.8,
        reputationDelta: 4,
        stressDelta: 8,
      },
      {
        id: 'crescita_organica',
        label: 'Gestisci gli ordini con calma senza forzature',
        proDesc: '+0.3% Quota di Mercato · Zero stress',
        conDesc: 'Opportunità sfruttata solo in parte',
        demandBonus: 0.3,
      },
    ],
  },
  {
    id: 'ev_ispezione_sicurezza',
    stage: 'media',
    title: 'Ispezione Sicurezza sul Lavoro',
    description:
      'Gli ispettori regionali controllano impianti, caschetti e benessere.',
    choices: [
      {
        id: 'adeguamento_top',
        label: 'Investi subito in dispositivi di sicurezza premium',
        proDesc: '-10 stress · +7% Felicità · +5% Reputazione',
        conDesc: '-7.500 € di investimento',
        cashDelta: -7500,
        stressDelta: -10,
        happinessDelta: 7,
        reputationDelta: 5,
      },
      {
        id: 'verifica_minima',
        label: 'Limìtati ai controlli di legge essenziali',
        proDesc: '-2.000 € soltanto',
        conDesc: '+4 stress e nessuna spinta reputazione',
        cashDelta: -2000,
        stressDelta: 4,
      },
    ],
  },

  // FASE MULTINAZIONALE
  {
    id: 'ev_crisi_globale',
    stage: 'multinazionale',
    title: 'Crisi Catena di Approvvigionamento Globale',
    description:
      'I porti internazionali subiscono pesanti ritardi sui container di materie prime.',
    choices: [
      {
        id: 'ponte_aereo',
        label: 'Attiva logistica aerea d’emergenza',
        proDesc: '+6% Reputazione clienti per affidabilità totale',
        conDesc: '-45.000 € di costo logistico',
        cashDelta: -45000,
        reputationDelta: 6,
      },
      {
        id: 'rallenta_mercato',
        label: 'Rinegozia le consegne accettando i rincari',
        proDesc: 'Nessun esborso immediato',
        conDesc: '+20% prezzo materie prime e -4% reputazione',
        rawPriceMult: 1.2,
        reputationDelta: -4,
      },
    ],
  },
  {
    id: 'ev_antitrust',
    stage: 'multinazionale',
    title: 'Istruttoria Antitrust di Settore',
    description:
      'La tua quota di mercato è così alta che l’autorità garante chiede trasparenza.',
    choices: [
      {
        id: 'trasparenza',
        label: 'Pubblica bilancio aperto e collabora pienamente',
        proDesc: '+5% Reputazione e +3 Qualità certificata',
        conDesc: '-32.000 € di consulenze legali',
        cashDelta: -32000,
        reputationDelta: 5,
        qualityDelta: 3,
      },
      {
        id: 'ricorso',
        label: 'Avvia un duro contenzioso legale',
        proDesc: 'Nessun impatto immediato sulle regole interne',
        conDesc: '-60.000 € legali e -5% reputazione pubblica',
        cashDelta: -60000,
        reputationDelta: -5,
      },
    ],
  },
  {
    id: 'ev_boom_tech_export',
    stage: 'multinazionale',
    title: 'Boom Tecnologico & Espansione Export',
    description:
      'Nuovi mercati esteri aprono commesse milionarie per impianti certificati.',
    choices: [
      {
        id: 'espansione_estera',
        label: 'Apri uffici commerciali export in Europa',
        proDesc: '+2.2% Quota di Mercato e +5 Qualità',
        conDesc: '-55.000 € di investimento estero',
        cashDelta: -55000,
        demandBonus: 2.2,
        qualityDelta: 5,
      },
      {
        id: 'consolida_italia',
        label: 'Consolida i clienti nazionali attuali',
        proDesc: '+0.6% Quota di Mercato senza rischi',
        conDesc: 'Crescita internazionale rimandata',
        demandBonus: 0.6,
      },
    ],
  },
];

export function pickMarketEventForStage(stage: CompanyStage): MarketEvent {
  const candidates = MARKET_EVENTS_POOL.filter((e) => e.stage === stage);
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? MARKET_EVENTS_POOL[0];
  return structuredClone(chosen);
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function hashDateKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const CHALLENGE_TEMPLATES: Array<{
  type: DailyChallengeType;
  title: string;
  description: string;
  target: number;
  cashReward: number;
  prestigeReward: number;
}> = [
  {
    type: 'deliveries_5',
    title: 'Corriere Puntuale',
    description: 'Completa 5 consegne clienti senza ritardi.',
    target: 5,
    cashReward: 2800,
    prestigeReward: 25,
  },
  {
    type: 'happy_streak_15',
    title: 'Squadra Felice',
    description: 'Mantieni i dipendenti sopra l’85% di felicità per 15 giorni.',
    target: 15,
    cashReward: 3500,
    prestigeReward: 35,
  },
  {
    type: 'monthly_margin_25',
    title: 'Conti in Attivo',
    description: 'Chiudi un mese guadagnando almeno il 25% in più rispetto alle spese.',
    target: 1,
    cashReward: 4800,
    prestigeReward: 40,
  },
  {
    type: 'supplier_trust_75',
    title: 'Alleato Affidabile',
    description: 'Raggiungi almeno il 75% di fiducia con un fornitore.',
    target: 75,
    cashReward: 2500,
    prestigeReward: 20,
  },
  {
    type: 'upgrade_any',
    title: 'Crescita Costante',
    description: 'Costruisci o potenzia almeno 1 edificio o il Giardino.',
    target: 1,
    cashReward: 2600,
    prestigeReward: 25,
  },
  {
    type: 'quality_70',
    title: 'Ottima Qualità',
    description: 'Porta la Qualità Prodotto ad almeno 70/100.',
    target: 70,
    cashReward: 3200,
    prestigeReward: 30,
  },
];

export function generateDailyChallengesForDate(dateKey: string): DailyChallenge[] {
  const seed = hashDateKey(dateKey);
  const pool = [...CHALLENGE_TEMPLATES];
  const selected: DailyChallenge[] = [];
  for (let i = 0; i < 3; i++) {
    const idx = (seed + i * 7) % pool.length;
    const tpl = pool.splice(idx, 1)[0];
    selected.push({
      id: `dc_${dateKey}_${tpl.type}`,
      type: tpl.type,
      title: tpl.title,
      description: tpl.description,
      target: tpl.target,
      progress: 0,
      cashReward: tpl.cashReward,
      prestigeReward: tpl.prestigeReward,
      completed: false,
      claimed: false,
    });
  }
  return selected;
}
