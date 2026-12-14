import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowRight, Globe, Lock, Moon, Search, ShieldCheck, Smartphone, Sun, X } from 'lucide-react';
import type { Language } from '../types';
import { COPY } from '../i18n';
import {
  TOOL_CATALOG,
  TOOL_CATEGORIES,
  type ActiveToolId,
  type ToolCategoryEn,
} from './UtilityWorkspace';

interface HeroSectionProps {
  lang: Language;
  onLangChange: (lang: Language) => void;
  isDark: boolean;
  onToggleDark: () => void;
  activeTool: ActiveToolId;
  onSelectTool: (tool: ActiveToolId) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  lang,
  onLangChange,
  isDark,
  onToggleDark,
  activeTool,
  onSelectTool,
}) => {
  const [heroQuery, setHeroQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState<'all' | ToolCategoryEn>('all');

  const tHero = COPY[lang].hero;

  const pickerTools = useMemo(() => {
    const q = heroQuery.trim().toLowerCase();
    return TOOL_CATALOG.filter((tool) => {
      const catOk = q ? true : selectedCat === 'all' || tool.categoryEn === selectedCat;
      if (!catOk) return false;
      if (!q) return true;
      return (
        tool.titleEn.toLowerCase().includes(q) ||
        tool.titleBn.toLowerCase().includes(q) ||
        tool.subtitleEn.toLowerCase().includes(q) ||
        tool.subtitleBn.toLowerCase().includes(q) ||
        tool.categoryEn.toLowerCase().includes(q) ||
        tool.keywords.includes(q)
      );
    });
  }, [heroQuery, selectedCat]);

  const activeDef = TOOL_CATALOG.find((t) => t.id === activeTool) || TOOL_CATALOG[0];

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      aria-label={lang === 'bn' ? 'KitFlow পরিচিতি ও টুল পিকার' : 'KitFlow Overview & Tool Picker'}
      className="border-b border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-[#0B111E]"
    >
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8 xl:px-2 2xl:px-4">
        <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12 lg:gap-8">
          {/* Left Editorial Pitch + Actions */}
          <div className="lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
                {tHero.kicker}
              </p>

              {/* Compact inline quick toggles on hero top right for mobile/desktop convenience */}
              <div className="flex items-center gap-1.5 sm:hidden">
                <button
                  type="button"
                  onClick={() => onLangChange(lang === 'en' ? 'bn' : 'en')}
                  className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Globe className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleDark}
                  aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                  className="inline-flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-amber-300"
                >
                  {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <h1 className="mt-2.5 text-balance font-display text-[clamp(1.75rem,3.1vw,2.6rem)] font-extrabold leading-[1.14] tracking-tight text-slate-950 dark:text-white">
              {tHero.headline}
            </h1>

            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-[15px] dark:text-slate-400">
              {tHero.subheadline}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => scrollToSection('workspace')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-blue-700 active:scale-[0.99] whitespace-nowrap"
              >
                <span>
                  {lang === 'bn'
                    ? `${activeDef.shortLabelBn} খুলুন`
                    : `Open ${activeDef.shortLabelEn}`}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('all-tools')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <span>{tHero.secondaryCta}</span>
                <ArrowDown className="h-4 w-4 text-slate-500" />
              </button>
            </div>

            {/* Clean Zero-Pill Factual Capability Strip */}
            <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-200/90 pt-4 text-xs sm:grid-cols-3 dark:border-slate-800">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <Lock className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                <span className="font-medium">{tHero.stat1Value}</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span className="font-medium">{tHero.stat2Value}</span>
              </div>
              <div className="col-span-2 flex items-center gap-2 text-slate-700 sm:col-span-1 dark:text-slate-300">
                <Smartphone className="h-3.5 w-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <span className="font-medium">{tHero.stat3Value}</span>
              </div>
            </dl>
          </div>

          {/* Right Prominent Tool Search & Instant Picker Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/75 p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900/90">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="hero-tool-search"
                className="text-xs font-bold tracking-wide text-slate-800 uppercase dark:text-slate-200"
              >
                {lang === 'bn' ? 'দ্রুত টুল খুঁজুন ও চালু করুন' : 'Quick Tool Picker'}
              </label>
              <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                {pickerTools.length} / {TOOL_CATALOG.length}
              </span>
            </div>

            {/* Search Input */}
            <div className="relative mt-2.5">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="hero-tool-search"
                type="search"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && pickerTools.length > 0) {
                    onSelectTool(pickerTools[0].id);
                  }
                }}
                placeholder={
                  lang === 'bn'
                    ? 'খুঁজুন: পাসপোর্ট, PDF, ইনভয়েস, QR, বয়স, EMI...'
                    : 'Search tool: Passport, PDF, Invoice, QR, Age, EMI...'
                }
                className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500"
              />
              {heroQuery && (
                <button
                  type="button"
                  onClick={() => setHeroQuery('')}
                  aria-label={lang === 'bn' ? 'সার্চ মুছুন' : 'Clear search'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Category Filter Bar (clean rectangular buttons, no candy pills) */}
            {!heroQuery.trim() && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCat('all')}
                  className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    selectedCat === 'all'
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  {lang === 'bn' ? 'সব (১০)' : 'All (10)'}
                </button>
                {TOOL_CATEGORIES.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setSelectedCat(cat.key)}
                    className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      selectedCat === cat.key
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    {lang === 'bn' ? cat.bn : cat.key}
                  </button>
                ))}
              </div>
            )}

            {/* Quick Tool Grid */}
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {pickerTools.length === 0 ? (
                <div className="col-span-full rounded-xl border border-dashed border-slate-300 bg-white py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
                  {lang === 'bn'
                    ? 'এই নামে কোনো টুল পাওয়া যায়নি। অন্য শব্দ লিখুন।'
                    : 'No matching tools found. Try "PDF", "Passport", "QR", or "EMI".'}
                </div>
              ) : (
                pickerTools.map((tool) => {
                  const isActive = tool.id === activeTool;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onSelectTool(tool.id)}
                      className={`group flex min-h-[52px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all ${
                        isActive
                          ? 'border-blue-600 bg-blue-50/90 text-blue-950 ring-1 ring-blue-200 dark:border-blue-500 dark:bg-blue-950/50 dark:text-white dark:ring-blue-800'
                          : 'border-slate-200/90 bg-white hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-xs dark:border-slate-800 dark:bg-slate-950/70 dark:hover:border-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tool.iconBoxClass}`}
                      >
                        {tool.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                          {lang === 'bn' ? tool.shortLabelBn : tool.shortLabelEn}
                        </span>
                        <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {lang === 'bn' ? tool.categoryBn : tool.categoryEn}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
