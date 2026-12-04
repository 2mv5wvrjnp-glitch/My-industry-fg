import React from 'react';
import { CheckCircle2, Globe2, ThumbsDown, ThumbsUp } from 'lucide-react';
import { STAGE_LABELS } from '../data/marketEvents';
import { MarketEvent } from '../types/game';

interface MarketEventModalProps {
  event: MarketEvent;
  onChoose: (choiceId: string) => void;
}

export const MarketEventModal: React.FC<MarketEventModalProps> = ({
  event,
  onChoose,
}) => {
  const stageColors = {
    piccola: 'bg-sky-500 text-white',
    media: 'bg-amber-500 text-slate-950',
    multinazionale: 'bg-purple-600 text-white',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/65 pointer-events-auto">
      <div className="w-full max-w-lg rounded-2xl bg-white border-2 border-amber-300 shadow-2xl overflow-hidden text-slate-900">
        <div className="px-5 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
              <Globe2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-100">
                  Evento di Mercato
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${stageColors[event.stage]}`}
                >
                  {STAGE_LABELS[event.stage]}
                </span>
              </div>
              <h2 className="font-display font-bold text-lg leading-tight mt-0.5">
                {event.title}
              </h2>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-slate-700 leading-relaxed bg-amber-50 border border-amber-200 rounded-xl p-3.5">
            {event.description}
          </p>

          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
              Scegli la tua mossa strategica:
            </div>
            {event.choices.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => onChoose(ch.id)}
                className={`w-full text-left rounded-2xl border-2 p-4 transition-transform active:scale-[0.99] cursor-pointer space-y-2 ${
                  idx === 0
                    ? 'border-blue-500 bg-blue-50 hover:bg-blue-100'
                    : 'border-emerald-500 bg-emerald-50 hover:bg-emerald-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm text-slate-900">
                    {ch.label}
                  </span>
                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-bold text-white shrink-0 flex items-center gap-1 ${
                      idx === 0 ? 'bg-blue-600' : 'bg-emerald-600'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Scegli
                  </span>
                </div>

                <div className="grid sm:grid-cols-2 gap-1.5 text-xs">
                  <div className="flex items-center gap-1.5 text-emerald-800 font-semibold">
                    <ThumbsUp className="w-3.5 h-3.5 shrink-0" />
                    <span>{ch.proDesc}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-rose-700 font-semibold">
                    <ThumbsDown className="w-3.5 h-3.5 shrink-0" />
                    <span>{ch.conDesc}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
