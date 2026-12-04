import React, { useState } from 'react';
import { Building2, Play, RotateCcw } from 'lucide-react';
import { CORPORATE_COLORS } from '../data/gameConfig';
import { CorporateColorPreset, GameState } from '../types/game';
import { formatEuro, formatGameDate } from '../utils/format';

interface TitleSetupModalProps {
  savedGame: GameState | null;
  onStartNew: (companyName: string, preset: CorporateColorPreset) => void;
  onResumeSaved: () => void;
  onPreviewColorChange: (preset: CorporateColorPreset) => void;
}

export const TitleSetupModal: React.FC<TitleSetupModalProps> = ({
  savedGame,
  onStartNew,
  onResumeSaved,
  onPreviewColorChange,
}) => {
  const [companyName, setCompanyName] = useState('Bottega Bellini');
  const [selectedColor, setSelectedColor] = useState<CorporateColorPreset>(
    CORPORATE_COLORS[0],
  );
  const [creatingNew, setCreatingNew] = useState(!savedGame);

  const handleSelectColor = (preset: CorporateColorPreset) => {
    setSelectedColor(preset);
    onPreviewColorChange(preset);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = companyName.trim() || 'Bottega Bellini';
    onStartNew(cleanName, selectedColor);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-slate-950/45 pointer-events-auto">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 p-6 sm:p-8 text-slate-900">
        {/* Lockup titolo con SVG industriale inline */}
        <div className="flex items-center gap-3 mb-2">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 shadow-sm"
            style={{ backgroundColor: selectedColor.hex }}
          >
            <svg
              viewBox="0 0 24 24"
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M2 20h20" />
              <path d="M4 20V10l5 3V10l5 3V4h6v16" />
              <path d="M17 8h1" />
              <path d="M17 12h1" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 leading-none">
              Industria 3D
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Dalla Piccola Bottega alla Grande Industria
            </p>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mt-3 mb-5">
          Parti davvero da zero in una <span className="font-bold text-slate-800">piccola bottega</span> con solo il tuo Ufficio e <span className="font-mono-num font-bold text-emerald-700">6.500 €</span> in tasca! Passo dopo passo, aiutato dal tuo amico Marco, costruirai un grande polo manifatturiero.
        </p>

        {savedGame && !creatingNew ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0"
                    style={{ backgroundColor: savedGame.corporateColor }}
                  />
                  <span className="font-display font-bold text-slate-900 truncate">
                    {savedGame.companyName}
                  </span>
                </div>
                <span className="text-xs text-slate-500 font-mono-num whitespace-nowrap">
                  {formatGameDate(savedGame.day, savedGame.month, savedGame.year)}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 mt-3 pt-3 border-t border-slate-200 text-xs">
                <div>
                  <div className="text-slate-500">Soldi</div>
                  <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                    {formatEuro(savedGame.cash)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Valore</div>
                  <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                    {formatEuro(savedGame.valuation, true)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Quota</div>
                  <div className="font-mono-num font-bold text-slate-900 mt-0.5">
                    {savedGame.marketShare.toFixed(1)}%
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onResumeSaved}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-bold text-white shadow-sm transition-transform active:scale-[0.99] cursor-pointer"
              style={{ backgroundColor: savedGame.corporateColor }}
            >
              <Play className="w-5 h-5 fill-current" />
              Riprendi Partita Salvata
            </button>

            <button
              type="button"
              onClick={() => setCreatingNew(true)}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Inizia una Nuova Società
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="company-name"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Nome della Società
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="company-name"
                  type="text"
                  maxLength={36}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Es. Officine Rossi S.r.l."
                  className="w-full min-h-[44px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  required
                />
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-slate-800 mb-2">
                Colore Sociale (colora tetti e camioncini in 3D)
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                {CORPORATE_COLORS.map((preset) => {
                  const active = preset.id === selectedColor.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectColor(preset)}
                      title={preset.name}
                      className={`min-h-[44px] rounded-xl border-2 flex flex-col items-center justify-center gap-1 p-2 transition-transform cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-50 scale-105'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <span
                        className="w-6 h-6 rounded-md shadow-inner"
                        style={{ backgroundColor: preset.hex }}
                      />
                      <span className="text-[11px] font-medium text-slate-700 truncate max-w-full">
                        {preset.name.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-1 flex flex-col gap-2.5">
              <button
                type="submit"
                className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-base font-bold text-white shadow-sm transition-transform active:scale-[0.99] cursor-pointer"
                style={{ backgroundColor: selectedColor.hex }}
              >
                <Play className="w-5 h-5 fill-current" />
                Fonda Società &amp; Inizia
              </button>

              {savedGame && (
                <button
                  type="button"
                  onClick={() => setCreatingNew(false)}
                  className="w-full min-h-[40px] text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                >
                  Torna alla partita salvata ({savedGame.companyName})
                </button>
              )}
            </div>
          </form>
        )}

        <p className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-500 text-center">
          Comandi iPad &amp; Desktop: 1 dito per ruotare · Pizzica con 2 dita per zoom · Tocca gli edifici per gestire
        </p>
      </div>
    </div>
  );
};
