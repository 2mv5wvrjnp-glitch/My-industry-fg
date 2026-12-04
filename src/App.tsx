import { useCallback, useEffect, useRef, useState } from 'react';
import { Move, X } from 'lucide-react';
import { BalanceSheetModal } from './components/BalanceSheetModal';
import { BottomDeptDock } from './components/BottomDeptDock';
import { BuildingPanel } from './components/BuildingPanel';
import { CoinBurst, CoinFlyOverlay } from './components/CoinFlyOverlay';
import { CompetitorsModal } from './components/CompetitorsModal';
import { DailyChallengesModal } from './components/DailyChallengesModal';
import { GameOverModal } from './components/GameOverModal';
import { GardenPanel } from './components/GardenPanel';
import { LotPurchaseModal } from './components/LotPurchaseModal';
import { MarketEventModal } from './components/MarketEventModal';
import { RadialBuildingMenu } from './components/RadialBuildingMenu';
import { SeasonPassModal } from './components/SeasonPassModal';
import { TitleSetupModal } from './components/TitleSetupModal';
import { ToastFeed } from './components/ToastFeed';
import { TopBarHUD } from './components/TopBarHUD';
import { TutorialBanner } from './components/TutorialBanner';
import {
  BUILDINGS_CONFIG,
  GARDEN_STRUCTURES,
  LOTS_CONFIG,
  SEASON_MILESTONES,
  TRUCK_PURCHASE_COST,
} from './data/gameConfig';
import {
  acceptOrderAction,
  advanceOneDay,
  buyGardenStructureAction,
  buyRawMaterialsAction,
  claimDailyChallengeAction,
  claimSeasonMilestoneAction,
  clearGameState,
  collectBubbleAction,
  computeValuation,
  createInitialGameState,
  getManagementStatus,
  isMilestoneUnlocked,
  loadGameState,
  moveEntityPositionAction,
  nextId,
  paySupplierDebtAction,
  purchaseLotAction,
  repayLoanEarlyAction,
  resolveMarketEventChoiceAction,
  saveGameState,
  sellEquityToInvestorAction,
  shipOrderAction,
  takeBankLoanAction,
  unlockTechAction,
  upgradeBuildingAction,
  upgradeGardenAction,
} from './engine/simulation';
import { DayPhase, IndustrialScene, MovePayload } from './three/IndustrialScene';
import {
  BuildingId,
  CorporateColorPreset,
  GameSpeed,
  GameState,
  GardenStructureId,
  LotId,
  ToastFocusTarget,
  ToastNotification,
} from './types/game';
import { soundEngine } from './utils/audio';
import { formatEuro } from './utils/format';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<IndustrialScene | null>(null);
  const cashTargetRef = useRef<HTMLDivElement | null>(null);

  const [savedSnapshot] = useState<GameState | null>(() => loadGameState());
  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState(),
  );

  // Selezione: Menu Radiale compatto su tap 3D -> Pannello completo su "Gestisci" o Dock
  const [selectedBuilding, setSelectedBuilding] = useState<BuildingId | null>(null);
  const [gardenSelected, setGardenSelected] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [radialAnchor, setRadialAnchor] = useState<{ x: number; y: number } | null>(
    null,
  );

  const [selectedLot, setSelectedLot] = useState<LotId | null>(null);
  const [balanceOpen, setBalanceOpen] = useState(false);
  const [seasonPassOpen, setSeasonPassOpen] = useState(false);
  const [competitorsOpen, setCompetitorsOpen] = useState(false);
  const [challengesOpen, setChallengesOpen] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [muted, setMuted] = useState(false);
  const [dayPhase, setDayPhase] = useState<DayPhase>('mattina');
  const [dragStatus, setDragStatus] = useState<{
    label: string;
    valid: boolean;
  } | null>(null);
  const [coinBursts, setCoinBursts] = useState<CoinBurst[]>([]);
  const [toasts, setToasts] = useState<ToastNotification[]>([]);
  const [contextLost, setContextLost] = useState(false);

  const pushToast = useCallback(
    (
      title: string,
      message: string,
      type: ToastNotification['type'] = 'info',
      day = 1,
      focusTarget?: ToastFocusTarget,
    ) => {
      const id = nextId('toast');
      setToasts((prev) => [
        ...prev.slice(-3),
        { id, title, message, type, day, focusTarget },
      ]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 5200);
    },
    [],
  );

  const launchCoinBurst = useCallback(
    (startX: number, startY: number, kind: 'coins' | 'goods' = 'coins') => {
      const rect = cashTargetRef.current?.getBoundingClientRect();
      const targetX = rect ? rect.left + rect.width / 2 : window.innerWidth * 0.35;
      const targetY = rect ? rect.top + rect.height / 2 : 36;
      const burst: CoinBurst = {
        id: nextId('fly'),
        startX,
        startY,
        targetX,
        targetY,
        kind,
      };
      setCoinBursts((prev) => [...prev.slice(-5), burst]);
    },
    [],
  );

  const handleOpenBuildingRadial = useCallback((id: BuildingId) => {
    soundEngine.playClick();
    setSelectedLot(null);
    setGardenSelected(false);
    setSelectedBuilding(id);
    setDrawerOpen(false);
    sceneRef.current?.setSelectedBuilding(id, false);
  }, []);

  const handleOpenBuildingDrawer = useCallback((id: BuildingId) => {
    soundEngine.playClick();
    setSelectedLot(null);
    setGardenSelected(false);
    setSelectedBuilding(id);
    setDrawerOpen(true);
    sceneRef.current?.setSelectedBuilding(id, false);
  }, []);

  const handleOpenGardenRadial = useCallback(() => {
    soundEngine.playClick();
    setSelectedLot(null);
    setSelectedBuilding(null);
    setGardenSelected(true);
    setDrawerOpen(false);
    sceneRef.current?.setSelectedGarden(false);
  }, []);

  const handleOpenGardenDrawer = useCallback(() => {
    soundEngine.playClick();
    setSelectedLot(null);
    setSelectedBuilding(null);
    setGardenSelected(true);
    setDrawerOpen(true);
    sceneRef.current?.setSelectedGarden(false);
  }, []);

  const handleSelectLot = useCallback((id: LotId) => {
    soundEngine.playClick();
    setSelectedBuilding(null);
    setGardenSelected(false);
    setDrawerOpen(false);
    sceneRef.current?.setSelectedBuilding(null);
    setSelectedLot(id);
  }, []);

  const handleCollectBubble = useCallback(
    (bubbleId: string, screenX: number, screenY: number) => {
      setGameState((prev) => {
        const res = collectBubbleAction(prev, bubbleId);
        if (res.error) return prev;
        soundEngine.playBubblePop();
        launchCoinBurst(screenX, screenY, res.kind);
        pushToast(
          res.kind === 'coins' ? 'Extra Incasso Raccolto!' : 'Lotto Venduto!',
          `+${formatEuro(res.collectedAmount)} aggiunti subito in cassa!`,
          'success',
          prev.totalDays,
        );
        return res.nextState;
      });
    },
    [launchCoinBurst, pushToast],
  );

  const handleMoveEntityCommit = useCallback(
    (payload: MovePayload) => {
      soundEngine.playPlace();
      setGameState((prev) => moveEntityPositionAction(prev, payload));
      pushToast(
        'Posizione Aggiornata',
        'Nuovo posizionamento salvato nella tua area industriale!',
        'info',
      );
    },
    [pushToast],
  );

  // Monta la scena Three.js una sola volta
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const scene = new IndustrialScene(mount, gameState, {
      onSelectBuilding: (id) => handleOpenBuildingRadial(id),
      onSelectLot: (id) => handleSelectLot(id),
      onSelectGarden: () => handleOpenGardenRadial(),
      onCollectBubble: (bid, sx, sy) => handleCollectBubble(bid, sx, sy),
      onMoveEntity: (payload) => handleMoveEntityCommit(payload),
      onDragStateChange: (label, valid) =>
        setDragStatus(label ? { label, valid } : null),
      onScreenAnchorUpdate: (anchor) => setRadialAnchor(anchor),
      onDayPhaseChange: (phase) => setDayPhase(phase),
      onContextLost: () => setContextLost(true),
    });
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    sceneRef.current?.syncState(gameState);
  }, [gameState]);

  useEffect(() => {
    if (gameState.initialized) {
      saveGameState(gameState);
    }
  }, [gameState]);

  // Loop temporale giornaliero (1x = 2.4s/giorno, 3x = 0.8s/giorno)
  useEffect(() => {
    if (!gameState.initialized || gameState.gameOver || gameState.speed === 0) {
      return;
    }

    const intervalMs = gameState.speed === 3 ? 800 : 2400;
    const timer = window.setInterval(() => {
      setGameState((prev) => {
        const {
          nextState,
          dispatches,
          toasts: dayToasts,
          deadlineAlert,
          challengeCompleted,
        } = advanceOneDay(prev);

        if (dispatches.length > 0) {
          sceneRef.current?.triggerTruckDispatch();
          soundEngine.playCashIn();
        }
        if (challengeCompleted) {
          soundEngine.playChallengeComplete();
          pushToast(
            'Sfida del Giorno Completata!',
            'Apri "Sfide" in alto per riscuotere il tuo premio!',
            'success',
            nextState.totalDays,
          );
        }
        if (deadlineAlert) {
          soundEngine.playDeadlineAlert();
        }
        if (dayToasts.length > 0) {
          dayToasts.forEach((dt) => {
            if ((dt.type === 'danger' || dt.type === 'warning') && !deadlineAlert) {
              soundEngine.playWarning();
            }
            pushToast(dt.title, dt.message, dt.type, dt.day, dt.focusTarget);
          });
        }

        // Avviso nuovo Baule Pass CEO sbloccato!
        const newlyReady = SEASON_MILESTONES.find(
          (ms) =>
            !prev.claimedMilestones.includes(ms.id) &&
            !isMilestoneUnlocked(prev, ms.id) &&
            isMilestoneUnlocked(nextState, ms.id),
        );
        if (newlyReady) {
          soundEngine.playChallengeComplete();
          pushToast(
            `Traguardo Pass CEO: ${newlyReady.title}!`,
            `Apri "Pass CEO" in alto per scartare il baule e ottenere il trofeo ${newlyReady.trophyName}!`,
            'success',
            nextState.totalDays,
            { type: 'building', id: 'ceo' },
          );
        }

        return nextState;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [gameState.initialized, gameState.gameOver, gameState.speed, pushToast]);

  const handleStartNew = (companyName: string, preset: CorporateColorPreset) => {
    soundEngine.playUpgrade();
    clearGameState();
    const fresh = createInitialGameState(companyName, preset.hex, preset.darkHex, true);
    setGameState(fresh);
    setSelectedBuilding(null);
    setGardenSelected(false);
    setDrawerOpen(false);
    setSelectedLot(null);
    setBalanceOpen(false);
    saveGameState(fresh);
    pushToast(
      `Benvenuto in ${companyName}!`,
      'Parti dal tuo piccolo Capanno CEO! Tocca gli edifici in 3D o usa la barra in basso.',
      'info',
      1,
      { type: 'building', id: 'ceo' },
    );
  };

  const handleResumeSaved = () => {
    if (!savedSnapshot) return;
    soundEngine.playClick();
    setGameState({ ...savedSnapshot, initialized: true });
  };

  const handlePreviewColorChange = (preset: CorporateColorPreset) => {
    setGameState((prev) => ({
      ...prev,
      corporateColor: preset.hex,
      corporateColorDark: preset.darkHex,
    }));
  };

  const handleSetSpeed = (speed: GameSpeed) => {
    soundEngine.playClick();
    setGameState((prev) => ({ ...prev, speed }));
  };

  const handleOpenBalance = () => {
    soundEngine.playClick();
    setBalanceOpen(true);
    setGameState((prev) =>
      prev.tutorialStep === 4 ? { ...prev, tutorialStep: 5 } : prev,
    );
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    soundEngine.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted) soundEngine.playClick();
  };

  const handleUpgradeBuilding = (id: BuildingId) => {
    setGameState((prev) => {
      const wasUnbuilt = prev.buildings[id].level === 0;
      const { nextState, error, challengeCompleted } = upgradeBuildingAction(prev, id);
      if (error) {
        soundEngine.playWarning();
        pushToast('Potenziamento non disponibile', error, 'warning', prev.totalDays);
        return prev;
      }
      if (challengeCompleted) {
        soundEngine.playChallengeComplete();
      } else {
        soundEngine.playUpgrade();
      }
      const newLvl = nextState.buildings[id].level;
      pushToast(
        wasUnbuilt
          ? `${BUILDINGS_CONFIG[id].shortName} Costruito!`
          : `${BUILDINGS_CONFIG[id].shortName} al Livello ${newLvl}!`,
        wasUnbuilt
          ? `Nuova struttura: ${BUILDINGS_CONFIG[id].levelTitles[0]}${id === 'magazzino' ? ' (+1° Camioncino incluso!)' : ''}.`
          : `Nuova struttura: ${BUILDINGS_CONFIG[id].levelTitles[newLvl - 1]}.`,
        'success',
        prev.totalDays,
      );
      return nextState;
    });
  };

  const handleBuyLot = (lotId: LotId) => {
    setGameState((prev) => {
      const { nextState, error } = purchaseLotAction(prev, lotId);
      if (error) {
        soundEngine.playWarning();
        pushToast('Acquisto lotto fallito', error, 'warning', prev.totalDays);
        return prev;
      }
      soundEngine.playUpgrade();
      setSelectedLot(null);
      pushToast(
        'Terreno Acquisito!',
        `${LOTS_CONFIG[lotId].name} ora fa parte del tuo polo industriale.`,
        'success',
        prev.totalDays,
      );
      return nextState;
    });
  };

  const handleBuyRaw = (
    amount: number,
    paymentMode: 'cash' | 'credit',
    supplierId: string,
  ) => {
    setGameState((prev) => {
      const { nextState, bought, delayedDays, bonusUnits, error } =
        buyRawMaterialsAction(prev, amount, paymentMode, supplierId);
      if (error) {
        soundEngine.playWarning();
        pushToast('Acquisto materie prime', error, 'warning', prev.totalDays);
        return prev;
      }
      soundEngine.playClick();
      if (delayedDays > 0) {
        pushToast(
          'Ordine in Ritardo (Fiducia Bassa)',
          `Il fornitore consegnerà ${bought} unità tra ${delayedDays} giorni.`,
          'warning',
          prev.totalDays,
        );
      } else if (bonusUnits > 0) {
        pushToast(
          'Consegna Lampo Fornitore!',
          `Ricevute ${bought} unità + ${bonusUnits} unità omaggio grazie all'alta fiducia!`,
          'success',
          prev.totalDays,
        );
      } else {
        pushToast(
          paymentMode === 'credit' ? 'Ordine a Fattura 15gg' : 'Materie Prime Ricevute',
          `Ordinate ${bought} unità${paymentMode === 'credit' ? ' (pagamento differito)' : ''}.`,
          'info',
          prev.totalDays,
        );
      }
      return nextState;
    });
  };

  const handlePaySupplierDebt = (supplierId: string) => {
    setGameState((prev) => {
      const { nextState, paidAmount, error } = paySupplierDebtAction(
        prev,
        supplierId,
      );
      if (error) {
        soundEngine.playWarning();
        pushToast('Pagamento fattura', error, 'warning', prev.totalDays);
        return prev;
      }
      soundEngine.playCashIn();
      pushToast(
        'Fattura Saldata',
        `Pagati ${formatEuro(paidAmount)} al fornitore. Fiducia relazionale aumentata!`,
        'success',
        prev.totalDays,
      );
      return nextState;
    });
  };

  const handleUpgradeGarden = () => {
    setGameState((prev) => {
      const wasUnbuilt = prev.garden.level === 0;
      const { nextState, error, challengeCompleted } = upgradeGardenAction(prev);
      if (error) {
        soundEngine.playWarning();
        pushToast('Giardino Interno', error, 'warning', prev.totalDays);
        return prev;
      }
      if (challengeCompleted) {
        soundEngine.playChallengeComplete();
      } else {
        soundEngine.playUpgrade();
      }
      pushToast(
        wasUnbuilt ? 'Giardino Costruito!' : `Giardino al Livello ${nextState.garden.level}!`,
        wasUnbuilt
          ? 'Area verde attiva! Ora puoi aggiungere alberi e strutture relax in 3D.'
          : 'Area verde ampliata e nuove strutture sbloccate.',
        'success',
        prev.totalDays,
      );
      return nextState;
    });
  };

  const handleBuyGardenStructure = (id: GardenStructureId) => {
    setGameState((prev) => {
      const { nextState, error } = buyGardenStructureAction(prev, id);
      if (error) {
        soundEngine.playWarning();
        pushToast('Giardino Interno', error, 'warning', prev.totalDays);
        return prev;
      }
      soundEngine.playUpgrade();
      const cfg = GARDEN_STRUCTURES.find((g) => g.id === id);
      pushToast(
        'Struttura Installata in 3D!',
        `${cfg?.name ?? 'Struttura'} aggiunta al giardino (-${cfg?.stressReduction ?? 0} stress, +${cfg?.happinessBonus ?? 0} felicità).`,
        'success',
        prev.totalDays,
      );
      return nextState;
    });
  };

  const handleBuyTruck = () => {
    setGameState((prev) => {
      if (prev.trucksCount >= 5) return prev;
      const cost = TRUCK_PURCHASE_COST;
      if (prev.cash + prev.creditLimit < cost) {
        soundEngine.playWarning();
        pushToast('Soldi insufficienti', `Servono ${formatEuro(cost)} per comprare un nuovo camioncino.`, 'warning', prev.totalDays);
        return prev;
      }
      soundEngine.playUpgrade();
      const next: GameState = {
        ...prev,
        cash: prev.cash - cost,
        trucksCount: prev.trucksCount + 1,
        currentMonthLedger: {
          ...prev.currentMonthLedger,
          capexUpgrades: prev.currentMonthLedger.capexUpgrades + cost,
          netCashFlow: prev.currentMonthLedger.netCashFlow - cost,
        },
      };
      next.valuation = computeValuation(next);
      return next;
    });
  };

  const handleAcceptOrder = (orderId: string) => {
    setGameState((prev) => {
      const { nextState, error } = acceptOrderAction(prev, orderId);
      if (error) {
        soundEngine.playWarning();
        pushToast('Bacheca Ordini', error, 'warning', prev.totalDays);
        return prev;
      }
      soundEngine.playClick();
      return nextState;
    });
  };

  const handleShipOrder = (orderId: string) => {
    setGameState((prev) => {
      const { nextState, dispatch, challengeCompleted, error } = shipOrderAction(prev, orderId);
      if (error) {
        soundEngine.playWarning();
        pushToast('Spedizione bloccata', error, 'warning', prev.totalDays);
        return prev;
      }
      if (dispatch) {
        sceneRef.current?.triggerTruckDispatch();
        soundEngine.playTruckHorn();
        window.setTimeout(
          () => (challengeCompleted ? soundEngine.playChallengeComplete() : soundEngine.playCashIn()),
          180,
        );
        pushToast(
          'Camioncino in Partenza!',
          `Spedite ${dispatch.quantity} unità a ${dispatch.clientName} (+${formatEuro(dispatch.revenue)}).`,
          'success',
          prev.totalDays,
        );
      }
      return nextState;
    });
  };

  const handleUnlockTech = (techId: string) => {
    setGameState((prev) => {
      const { nextState, error } = unlockTechAction(prev, techId);
      if (error) {
        soundEngine.playWarning();
        pushToast('Ricerca & Sviluppo', error, 'warning', prev.totalDays);
        return prev;
      }
      soundEngine.playUpgrade();
      pushToast('Ricerca Completata!', 'Nuova tecnologia sbloccata nell’Albero R&D.', 'success', prev.totalDays);
      return nextState;
    });
  };

  const handleChangeStaff = (
    role: 'workers' | 'technicians' | 'managers',
    delta: number,
  ) => {
    soundEngine.playClick();
    setGameState((prev) => {
      const next = { ...prev };
      if (role === 'workers') {
        next.workersCount = Math.max(0, prev.workersCount + delta);
      } else if (role === 'technicians') {
        next.techniciansCount = Math.max(0, prev.techniciansCount + delta);
      } else {
        next.managersCount = Math.max(0, prev.managersCount + delta);
      }
      const prevOverload = getManagementStatus(prev).overloaded;
      const nextMgmt = getManagementStatus(next);
      if (!prevOverload && nextMgmt.overloaded) {
        soundEngine.playWarning();
        pushToast(
          'Sovraccarico Gestionale 1:8!',
          `Hai ${nextMgmt.totalEmployees} dipendenti ma capacità per ${nextMgmt.capacity}. Assumi ${nextMgmt.missingManagers} Manager!`,
          'danger',
          prev.totalDays,
          { type: 'building', id: 'hr' },
        );
      } else if (prevOverload && !nextMgmt.overloaded) {
        soundEngine.playUpgrade();
        pushToast(
          'Copertura Manager Ripristinata!',
          'Il team è ora gestito correttamente secondo il rapporto 1 a 8.',
          'success',
          prev.totalDays,
        );
      }
      return next;
    });
  };

  const handleTakeBankLoan = (offerId: string) => {
    setGameState((prev) => {
      const { nextState, loan, error } = takeBankLoanAction(prev, offerId);
      if (error) {
        soundEngine.playWarning();
        pushToast('Prestito Bancario', error, 'warning', prev.totalDays);
        return prev;
      }
      soundEngine.playCashIn();
      if (loan) {
        pushToast(
          'Prestito Erogato!',
          `Ricevuti +${formatEuro(loan.principal)} da ${loan.name} (rata ${formatEuro(loan.monthlyInstallment)}/mese).`,
          'success',
          prev.totalDays,
        );
      }
      return nextState;
    });
  };

  const handleRepayLoanEarly = (loanId: string) => {
    setGameState((prev) => {
      const { nextState, paidAmount, error } = repayLoanEarlyAction(prev, loanId);
      if (error) {
        soundEngine.playWarning();
        pushToast('Estinzione Prestito', error, 'warning', prev.totalDays);
        return prev;
      }
      soundEngine.playUpgrade();
      pushToast(
        'Prestito Estinto!',
        `Hai saldato anticipatamente ${formatEuro(paidAmount)}.`,
        'success',
        prev.totalDays,
      );
      return nextState;
    });
  };

  const handleSellEquity = (offerId: string) => {
    setGameState((prev) => {
      const { nextState, error } = sellEquityToInvestorAction(prev, offerId);
      if (error) {
        soundEngine.playWarning();
        pushToast('Venture Capital', error, 'warning', prev.totalDays);
        return prev;
      }
      soundEngine.playCashIn();
      pushToast(
        'Nuovo Investitore a Bordo!',
        `Capitale fresco incassato! Quote cedute totali: ${nextState.equitySoldPercent}%.`,
        'success',
        prev.totalDays,
      );
      return nextState;
    });
  };

  const handleResolveMarketEvent = (choiceId: string) => {
    setGameState((prev) => {
      const { nextState, summary } = resolveMarketEventChoiceAction(prev, choiceId);
      soundEngine.playClick();
      pushToast('Decisione Strategica Applicata', summary, 'info', prev.totalDays);
      return nextState;
    });
  };

  const handleClaimChallenge = (challengeId: string) => {
    setGameState((prev) => {
      const { nextState, cashReward, prestigeReward, error } = claimDailyChallengeAction(
        prev,
        challengeId,
      );
      if (error) {
        soundEngine.playWarning();
        return prev;
      }
      soundEngine.playChallengeComplete();
      launchCoinBurst(window.innerWidth * 0.5, window.innerHeight * 0.45, 'coins');
      pushToast(
        'Premio Riscosso!',
        `+${formatEuro(cashReward)} in cassa e +${prestigeReward} Punti Prestigio!`,
        'success',
        prev.totalDays,
      );
      return nextState;
    });
  };

  const handleClaimSeasonMilestone = (milestoneId: string) => {
    setGameState((prev) => {
      const { nextState, cashReward, prestigeReward, trophyName, error } =
        claimSeasonMilestoneAction(prev, milestoneId);
      if (error) {
        soundEngine.playWarning();
        return prev;
      }
      soundEngine.playChestOpen();
      launchCoinBurst(window.innerWidth * 0.5, window.innerHeight * 0.45, 'coins');
      pushToast(
        `Baule Aperto: ${trophyName}!`,
        `+${formatEuro(cashReward)} · +${prestigeReward} Prestigio! Il nuovo trofeo 3D brilla davanti al tuo Ufficio CEO!`,
        'success',
        prev.totalDays,
        { type: 'building', id: 'ceo' },
      );
      return nextState;
    });
  };

  const handleFocusFromToast = (target: ToastFocusTarget) => {
    soundEngine.playClick();
    setDrawerOpen(false);
    setSelectedLot(null);
    if (target.type === 'building') {
      setGardenSelected(false);
      setSelectedBuilding(target.id);
    } else {
      setSelectedBuilding(null);
      setGardenSelected(true);
    }
    sceneRef.current?.focusEntity(target);
  };

  const handleStartMoveBuilding = (id: BuildingId) => {
    soundEngine.playClick();
    setDrawerOpen(false);
    setSelectedBuilding(null);
    setGardenSelected(false);
    sceneRef.current?.setSelectedBuilding(null);
    sceneRef.current?.enterMoveMode({
      kind: 'building',
      id,
      label: BUILDINGS_CONFIG[id].shortName,
    });
  };

  const handleStartMoveGarden = () => {
    soundEngine.playClick();
    setDrawerOpen(false);
    setSelectedBuilding(null);
    setGardenSelected(false);
    sceneRef.current?.setSelectedBuilding(null);
    sceneRef.current?.enterMoveMode({
      kind: 'garden',
      label: 'Giardino Interno',
    });
  };

  const handleStartMoveGardenStructure = (sid: GardenStructureId) => {
    soundEngine.playClick();
    setDrawerOpen(false);
    const cfg = GARDEN_STRUCTURES.find((s) => s.id === sid);
    sceneRef.current?.enterMoveMode({
      kind: 'gardenStructure',
      id: sid,
      label: cfg?.name ?? 'Struttura Giardino',
    });
  };

  const handleResetGame = () => {
    clearGameState();
    window.location.reload();
  };

  const radialTarget =
    !drawerOpen && selectedBuilding
      ? ({ type: 'building', id: selectedBuilding } as const)
      : !drawerOpen && gardenSelected
        ? ({ type: 'garden' } as const)
        : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#bfe3ff]">
      {/* Viewport 3D isolato */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {contextLost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/90 text-white p-6 text-center">
          <div>
            <h2 className="text-xl font-display font-bold">Contesto Grafico 3D Sospeso</h2>
            <p className="text-sm text-slate-300 mt-2">
              Ricarica la pagina per ripristinare la visualizzazione della zona industriale.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-chunky mt-4 px-5 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm cursor-pointer"
            >
              Ricarica Applicazione
            </button>
          </div>
        </div>
      )}

      {/* Setup Iniziale */}
      {!gameState.initialized && (
        <TitleSetupModal
          savedGame={savedSnapshot}
          onStartNew={handleStartNew}
          onResumeSaved={handleResumeSaved}
          onPreviewColorChange={handlePreviewColorChange}
        />
      )}

      {/* HUD Gioco Attivo */}
      {gameState.initialized && (
        <>
          <TopBarHUD
            state={gameState}
            muted={muted}
            dayPhase={dayPhase}
            cashRef={cashTargetRef}
            onSetSpeed={handleSetSpeed}
            onOpenBalance={handleOpenBalance}
            onOpenSeasonPass={() => {
              soundEngine.playClick();
              setSeasonPassOpen(true);
            }}
            onOpenCompetitors={() => {
              soundEngine.playClick();
              setCompetitorsOpen(true);
            }}
            onOpenChallenges={() => {
              soundEngine.playClick();
              setChallengesOpen(true);
            }}
            onToggleMute={handleToggleMute}
            onResetCamera={() => sceneRef.current?.resetCamera()}
          />

          {/* Banner Modalità Spostamento su Griglia */}
          {dragStatus && (
            <div className="fixed top-[74px] left-1/2 -translate-x-1/2 z-40 pointer-events-auto">
              <div
                className={`card-chunky px-4 py-2 rounded-2xl flex items-center gap-3 text-xs font-extrabold ${
                  dragStatus.valid
                    ? 'bg-emerald-500 text-slate-950 border-emerald-800'
                    : 'bg-rose-600 text-white border-rose-900'
                }`}
              >
                <Move className="w-4 h-4 shrink-0" />
                <span>
                  {dragStatus.valid
                    ? `Spostamento ${dragStatus.label}: trascina sulla griglia verde`
                    : `Posizione non valida per ${dragStatus.label}`}
                </span>
                <button
                  type="button"
                  onClick={() => sceneRef.current?.cancelMoveMode()}
                  className="px-2 py-1 rounded-lg bg-slate-900 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Annulla
                </button>
              </div>
            </div>
          )}

          <TutorialBanner
            step={gameState.tutorialStep}
            onDismiss={() =>
              setGameState((prev) => ({ ...prev, tutorialStep: 5 }))
            }
            onFocusBuilding={handleOpenBuildingDrawer}
            onOpenBalance={handleOpenBalance}
          />

          <ToastFeed
            toasts={toasts}
            onDismiss={(id) =>
              setToasts((prev) => prev.filter((t) => t.id !== id))
            }
            onFocusTarget={handleFocusFromToast}
          />

          {/* Scia monetine volanti verso la Cassa */}
          <CoinFlyOverlay
            bursts={coinBursts}
            onBurstFinished={(id) =>
              setCoinBursts((prev) => prev.filter((b) => b.id !== id))
            }
          />

          {/* Menu Radiale Contestuale sopra l'edificio selezionato */}
          {radialTarget && (
            <RadialBuildingMenu
              state={gameState}
              target={radialTarget}
              anchor={radialAnchor}
              onManage={() => setDrawerOpen(true)}
              onUpgrade={() => {
                if (radialTarget.type === 'garden') {
                  handleUpgradeGarden();
                } else {
                  handleUpgradeBuilding(radialTarget.id);
                }
              }}
              onQuickAction={() => {
                if (radialTarget.type === 'garden') {
                  setDrawerOpen(true);
                  return;
                }
                if (radialTarget.id === 'fabbrica') {
                  soundEngine.playClick();
                  setGameState((prev) => ({
                    ...prev,
                    productionActive: !prev.productionActive,
                  }));
                } else if (radialTarget.id === 'magazzino') {
                  handleBuyRaw(20, 'cash', gameState.selectedSupplierId);
                } else if (radialTarget.id === 'ceo') {
                  handleOpenBalance();
                } else {
                  setDrawerOpen(true);
                }
              }}
              onStartMove={() => {
                if (radialTarget.type === 'garden') {
                  handleStartMoveGarden();
                } else {
                  handleStartMoveBuilding(radialTarget.id);
                }
              }}
              onClose={() => {
                setSelectedBuilding(null);
                setGardenSelected(false);
                sceneRef.current?.setSelectedBuilding(null);
              }}
            />
          )}

          <BottomDeptDock
            state={gameState}
            selectedBuilding={selectedBuilding}
            gardenSelected={gardenSelected}
            collapsed={dockCollapsed}
            onToggleCollapse={() => setDockCollapsed((c) => !c)}
            onSelectBuilding={handleOpenBuildingDrawer}
            onSelectGarden={handleOpenGardenDrawer}
          />

          {selectedBuilding && drawerOpen && (
            <BuildingPanel
              buildingId={selectedBuilding}
              state={gameState}
              onClose={() => {
                setDrawerOpen(false);
                setSelectedBuilding(null);
                sceneRef.current?.setSelectedBuilding(null);
              }}
              onEnterMoveMode={handleStartMoveBuilding}
              onUpgradeBuilding={handleUpgradeBuilding}
              onBuyLot={handleBuyLot}
              onOpenBalance={handleOpenBalance}
              onOpenCompetitors={() => {
                soundEngine.playClick();
                setCompetitorsOpen(true);
              }}
              onTakeBankLoan={handleTakeBankLoan}
              onRepayLoanEarly={handleRepayLoanEarly}
              onSellEquity={handleSellEquity}
              onBuyRaw={handleBuyRaw}
              onSelectSupplier={(supplierId) => {
                soundEngine.playClick();
                setGameState((prev) => ({ ...prev, selectedSupplierId: supplierId }));
              }}
              onPaySupplierDebt={handlePaySupplierDebt}
              onToggleProduction={() => {
                soundEngine.playClick();
                setGameState((prev) => ({
                  ...prev,
                  productionActive: !prev.productionActive,
                }));
              }}
              onSetShiftRate={(rate) => {
                soundEngine.playClick();
                setGameState((prev) => ({ ...prev, productionShiftRate: rate }));
              }}
              onBuyTruck={handleBuyTruck}
              onToggleAutoReorder={() => {
                soundEngine.playClick();
                setGameState((prev) => ({
                  ...prev,
                  autoReorderRaw: !prev.autoReorderRaw,
                }));
              }}
              onToggleAutoShip={() => {
                soundEngine.playClick();
                setGameState((prev) => ({
                  ...prev,
                  autoShipOrders: !prev.autoShipOrders,
                }));
              }}
              onAcceptOrder={handleAcceptOrder}
              onShipOrder={handleShipOrder}
              onSetSellingPrice={(price) => {
                soundEngine.playClick();
                setGameState((prev) => ({ ...prev, sellingPrice: price }));
              }}
              onSetMarketingBudget={(budget) => {
                soundEngine.playClick();
                setGameState((prev) => ({
                  ...prev,
                  marketingBudgetMonthly: budget,
                }));
              }}
              onChangeStaff={handleChangeStaff}
              onSetSalaryMultiplier={(mult) => {
                soundEngine.playClick();
                setGameState((prev) => ({ ...prev, salaryMultiplier: mult }));
              }}
              onSetRestPolicy={(policy) => {
                soundEngine.playClick();
                setGameState((prev) => ({
                  ...prev,
                  employeePsych: { ...prev.employeePsych, restPolicy: policy },
                }));
              }}
              onToggleTraining={() => {
                soundEngine.playClick();
                setGameState((prev) => ({
                  ...prev,
                  employeePsych: {
                    ...prev.employeePsych,
                    trainingActive: !prev.employeePsych.trainingActive,
                  },
                }));
              }}
              onSetRdBudget={(budget) => {
                soundEngine.playClick();
                setGameState((prev) => ({ ...prev, rdBudgetMonthly: budget }));
              }}
              onUnlockTech={handleUnlockTech}
              onSwitchBuilding={handleOpenBuildingDrawer}
              onOpenGarden={handleOpenGardenDrawer}
            />
          )}

          {gardenSelected && drawerOpen && (
            <GardenPanel
              state={gameState}
              onClose={() => {
                setDrawerOpen(false);
                setGardenSelected(false);
                sceneRef.current?.setSelectedBuilding(null);
              }}
              onUpgradeGarden={handleUpgradeGarden}
              onBuyStructure={handleBuyGardenStructure}
              onMoveStructure={handleStartMoveGardenStructure}
              onMoveGarden={handleStartMoveGarden}
            />
          )}

          {selectedLot && (
            <LotPurchaseModal
              lotId={selectedLot}
              state={gameState}
              onBuyLot={handleBuyLot}
              onClose={() => setSelectedLot(null)}
            />
          )}

          {balanceOpen && (
            <BalanceSheetModal
              state={gameState}
              onClose={() => setBalanceOpen(false)}
              onRequestReset={handleResetGame}
            />
          )}

          {seasonPassOpen && (
            <SeasonPassModal
              state={gameState}
              onClaimMilestone={handleClaimSeasonMilestone}
              onClose={() => setSeasonPassOpen(false)}
            />
          )}

          {competitorsOpen && (
            <CompetitorsModal
              state={gameState}
              onClose={() => setCompetitorsOpen(false)}
            />
          )}

          {challengesOpen && (
            <DailyChallengesModal
              state={gameState}
              onClaim={handleClaimChallenge}
              onClose={() => setChallengesOpen(false)}
            />
          )}

          {gameState.activeMarketEvent && !gameState.gameOver && (
            <MarketEventModal
              event={gameState.activeMarketEvent}
              onChoose={handleResolveMarketEvent}
            />
          )}

          <GameOverModal state={gameState} onRestart={handleResetGame} />
        </>
      )}
    </div>
  );
}
