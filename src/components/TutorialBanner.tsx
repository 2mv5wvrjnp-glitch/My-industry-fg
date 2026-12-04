import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { BuildingId, TutorialStep } from '../types/game';

interface TutorialBannerProps {
  step: TutorialStep;
  onDismiss: () => void;
  onFocusBuilding: (id: BuildingId) => void;
  onOpenBalance: () => void;
}

const STEPS: Record<
  1 | 2 | 3 | 4,
  {
    title: string;
    desc: string;
    ctaLabel: string;
    btnColor: string;
    actionType: 'magazzino' | 'fabbrica' | 'commerciale' | 'bilancio';
  }
> = {
  1: {
    title: '1/4 · Apri la Bottega (Fabbrica)',
    desc: '«Ciao! Inizi con 6.500 € e il tuo ufficio. Tocca il cantiere della Fabbrica qui accanto per aprire la tua prima bottega!»',
    ctaLabel: 'Apri Fabbrica',
    btnColor: 'bg-orange-600 hover:bg-orange-500 text-white',
    actionType: 'fabbrica',
  },
  2: {
    title: '2/4 · Apri il Capannone Magazzino',
    desc: '«Bravo! Ora costruisci il Capannone Magazzino (ti regala subito il 1° camioncino) e compra un po’ di materiali per produrre!»',
    ctaLabel: 'Apri Magazzino',
    btnColor: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    actionType: 'magazzino',
  },
  3: {
    title: '3/4 · Vendi al Primo Cliente',
    desc: '«La bottega sta lavorando! Apri l’Ufficio Commerciale, accetta un ordine facile e premi Spedisci quando hai i pezzi pronti!»',
    ctaLabel: 'Apri Commerciale',
    btnColor: 'bg-emerald-600 hover:bg-emerald-500 text-white',
    actionType: 'commerciale',
  },
  4: {
    title: '4/4 · Controlla i Tuoi Conti',
    desc: '«Ottima vendita! Clicca "Conti" in alto quando vuoi vedere guadagni e spese. Poi potrai assumere operai nel reparto Personale!»',
    ctaLabel: 'Vedi i Conti',
    btnColor: 'bg-indigo-600 hover:bg-indigo-500 text-white',
    actionType: 'bilancio',
  },
};

export const TutorialBanner: React.FC<TutorialBannerProps> = ({
  step,
  onDismiss,
  onFocusBuilding,
  onOpenBalance,
}) => {
  if (step === 5) return null;
  const info = STEPS[step];

  const handleAction = () => {
    if (info.actionType === 'bilancio') {
      onOpenBalance();
    } else {
      onFocusBuilding(info.actionType);
    }
  };

  return (
    <div className="fixed top-[78px] left-3 z-20 w-[min(380px,calc(100vw-24px))] pointer-events-auto">
      <div className="rounded-2xl bg-white border-2 border-sky-400 shadow-xl p-3.5 text-slate-900">
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Avatar SVG amichevole di Marco Conti */}
            <div className="w-10 h-10 rounded-xl bg-sky-100 border border-sky-300 flex items-center justify-center shrink-0">
              <svg viewBox="0 0 40 40" className="w-9 h-9">
                <circle cx="20" cy="22" r="10" fill="#fed7aa" />
                <path d="M9 17c0-6 5-10 11-10s11 4 11 10H9z" fill="#0284c7" />
                <rect x="7" y="16" width="26" height="3" rx="1.5" fill="#0369a1" />
                <circle cx="16.5" cy="22" r="1.4" fill="#1e293b" />
                <circle cx="23.5" cy="22" r="1.4" fill="#1e293b" />
                <path
                  d="M16 26c1.5 2 6.5 2 8 0"
                  fill="none"
                  stroke="#9a3412"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-sky-700 leading-none">
                Marco Conti · Vecchio Amico (Meccanica Conti)
              </div>
              <div className="font-display font-bold text-sm text-slate-900 mt-1 truncate">
                {info.title}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label="Salta tutorial"
            className="text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-700 leading-relaxed mt-2 bg-sky-50/70 rounded-xl p-2.5 border border-sky-100">
          {info.desc}
        </p>

        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {[1, 2, 3, 4].map((n) => (
              <span
                key={n}
                className={`h-2 rounded-full transition-all ${
                  n < step
                    ? 'w-4 bg-emerald-500'
                    : n === step
                      ? 'w-7 bg-sky-600'
                      : 'w-3 bg-slate-200'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleAction}
            className={`min-h-[38px] px-4 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm transition-transform active:scale-95 ${info.btnColor}`}
          >
            <span>{info.ctaLabel}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
