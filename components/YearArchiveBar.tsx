'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { validateArchiveYear } from '@/lib/archiveHelpers';

interface YearArchiveBarProps {
  years: number[];
  selectedYear: number;
  allowAddYear: boolean;
  tone: 'dark' | 'light';
  onSelectYear: (year: number) => void;
  onAddYear: (year: number) => void;
}

export default function YearArchiveBar({
  years,
  selectedYear,
  allowAddYear,
  tone,
  onSelectYear,
  onAddYear,
}: YearArchiveBarProps) {
  const [adding, setAdding] = useState(false);
  const [draftYear, setDraftYear] = useState(() => String((years[years.length - 1] ?? 2026) - 1));
  const [error, setError] = useState<string | null>(null);

  const isDark = tone === 'dark';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(draftYear.trim());
    const check = validateArchiveYear(parsed);
    if (!check.valid) {
      setError(check.error || 'Geçersiz yıl.');
      return;
    }
    setError(null);
    onAddYear(parsed);
    setAdding(false);
  };

  return (
    <div className="pointer-events-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1" role="group" aria-label="Yıllık arşiv seçimi">
        {years.map((yr) => {
          const active = yr === selectedYear;
          return (
            <button
              key={yr}
              type="button"
              onClick={() => onSelectYear(yr)}
              aria-pressed={active}
              className={`tabular-nums pb-0.5 font-medium transition-colors ${
                isDark
                  ? active
                    ? 'border-b border-[#f5f0e7] text-[#f5f0e7]'
                    : 'border-b border-transparent text-[#9d9488] hover:text-[#f5f0e7]'
                  : active
                    ? 'border-b border-[#1b1815] text-[#1b1815]'
                    : 'border-b border-transparent text-[#7a7065] hover:text-[#1b1815]'
              }`}
            >
              {yr}
            </button>
          );
        })}
      </div>

      {allowAddYear && !adding && (
        <button
          type="button"
          onClick={() => {
            setDraftYear(String((years[years.length - 1] ?? 2026) - 1));
            setError(null);
            setAdding(true);
          }}
          className={`inline-flex items-center gap-0.5 pb-0.5 text-[11px] transition-colors ${
            isDark
              ? 'text-[#9d9488] hover:text-[#f5f0e7]'
              : 'text-[#7a7065] hover:text-[#1b1815]'
          }`}
          aria-label="Yeni arşiv yılı ekle"
        >
          <Plus className="h-3 w-3" />
          <span>Yıl</span>
        </button>
      )}

      {allowAddYear && adding && (
        <form onSubmit={handleSubmit} className="inline-flex items-center gap-1.5">
          <input
            type="number"
            min={2020}
            max={2100}
            value={draftYear}
            onChange={(e) => setDraftYear(e.target.value)}
            aria-label="Arşiv yılı"
            className={`w-16 border-b bg-transparent py-0.5 tabular-nums text-xs focus:outline-none ${
              isDark
                ? 'border-[#ebe4d6]/40 text-[#f5f0e7] focus:border-[#f5f0e7]'
                : 'border-[#1b1815]/40 text-[#1b1815] focus:border-[#1b1815]'
            }`}
          />
          <button
            type="submit"
            className={`rounded-[2px] px-2 py-0.5 text-[11px] font-medium ${
              isDark
                ? 'bg-[#f0eae0] text-[#141210]'
                : 'bg-[#1b1815] text-[#f4efe6]'
            }`}
          >
            Aç
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(false);
              setError(null);
            }}
            className={`text-[11px] ${isDark ? 'text-[#9d9488]' : 'text-[#7a7065]'}`}
          >
            Vazgeç
          </button>
          {error && <span className="text-[11px] text-[#cf8f93]">{error}</span>}
        </form>
      )}
    </div>
  );
}
