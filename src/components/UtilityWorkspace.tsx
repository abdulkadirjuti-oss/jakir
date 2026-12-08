import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  KeyRound,
  Moon,
  QrCode,
  Receipt,
  Search,
  Sun,
  Type,
  X,
  Youtube,
} from 'lucide-react';
import type { AdUnit, Language, MonetizationSettings } from '../types';
import { COPY } from '../i18n';
import { AdZoneStack } from './AdSlotRenderer';
import { ImageCompressorTool } from './tools/ImageCompressorTool';
import { PdfStudioTool } from './tools/PdfStudioTool';
import { VideoToolsPanel } from './tools/VideoToolsPanel';
import { YoutubeThumbTool } from './tools/YoutubeThumbTool';
import { QrStudioTool } from './tools/QrStudioTool';
import { InvoiceMakerTool } from './tools/InvoiceMakerTool';
import { CalculatorSuiteTool } from './tools/CalculatorSuiteTool';
import { TextStudioTool } from './tools/TextStudioTool';
import { PasswordGeneratorTool } from './tools/PasswordGeneratorTool';

export type ActiveToolId =
  | 'image'
  | 'video'
  | 'yt-thumb'
  | 'pdf'
  | 'invoice'
  | 'qr'
  | 'calculators'
  | 'text'
  | 'password';

interface ToolDefinition {
  id: ActiveToolId;
  categoryEn: 'Image & Media' | 'Documents & Business' | 'Calculators & Text';
  categoryBn: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  keywords: string;
  icon: React.ReactNode;
}

export const TOOL_CATALOG: ToolDefinition[] = [
  {
    id: 'image',
    categoryEn: 'Image & Media',
    categoryBn: 'ছবি ও মিডিয়া',
    titleEn: 'Photo & Passport Studio',
    titleBn: 'ছবি ও পাসপোর্ট স্টুডিও',
    subtitleEn: 'Exact KB target, rotate, filters & JPG/PNG/WebP',
    subtitleBn: 'নির্দিষ্ট KB, রোটেট, ফিল্টার ও ফরম্যাট বদল',
    keywords: 'image photo compress resize passport signature kb jpg png webp rotate filter',
    icon: <ImageIcon className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'video',
    categoryEn: 'Image & Media',
    categoryBn: 'ছবি ও মিডিয়া',
    titleEn: 'Video Frame & Audio',
    titleBn: 'ভিডিও ফ্রেম ও অডিও',
    subtitleEn: '0.1s frame capture & trimmed WAV audio extract',
    subtitleBn: '0.1s ফ্রেম ক্যাপচার ও WAV অডিও ট্রিম',
    keywords: 'video frame capture snapshot audio extract trim normalize wav mp4',
    icon: <Film className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'yt-thumb',
    categoryEn: 'Image & Media',
    categoryBn: 'ছবি ও মিডিয়া',
    titleEn: 'YT HD Thumbnails',
    titleBn: 'YouTube থাম্বনেইল',
    subtitleEn: 'Save 4 resolutions in JPG, PNG, or WebP',
    subtitleBn: '৪টি রেজোলিউশনে HD থাম্বনেইল সেভ',
    keywords: 'youtube shorts thumbnail hd cover jpg png webp url',
    icon: <Youtube className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'pdf',
    categoryEn: 'Documents & Business',
    categoryBn: 'ডকুমেন্ট ও ব্যবসা',
    titleEn: 'PDF Document Studio',
    titleBn: 'PDF ডকুমেন্ট স্টুডিও',
    subtitleEn: 'Image→PDF, merge, split, rotate & watermark',
    subtitleBn: 'ছবি→PDF, মার্জ, স্প্লিট, রোটেট ও ওয়াটারমার্ক',
    keywords: 'pdf merge split extract rotate watermark jpg png document a4',
    icon: <FileText className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'invoice',
    categoryEn: 'Documents & Business',
    categoryBn: 'ডকুমেন্ট ও ব্যবসা',
    titleEn: 'Invoice & Cash Memo',
    titleBn: 'ইনভয়েস ও ক্যাশ মেমো',
    subtitleEn: 'A4 PDF/PNG bills with PAID stamp & saved profile',
    subtitleBn: 'PAID স্ট্যাম্প ও সেভড প্রোফাইলসহ A4 PDF বিল',
    keywords: 'invoice bill cash memo receipt pdf png bdt usd tax paid profile',
    icon: <Receipt className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'qr',
    categoryEn: 'Documents & Business',
    categoryBn: 'ডকুমেন্ট ও ব্যবসা',
    titleEn: 'QR Code Studio',
    titleBn: 'QR কোড স্টুডিও',
    subtitleEn: 'Wi-Fi, WhatsApp, vCard & captioned PNG/SVG',
    subtitleBn: 'Wi-Fi, WhatsApp, vCard ও ক্যাপশনসহ QR',
    keywords: 'qr code wifi whatsapp vcard link png svg ecc label',
    icon: <QrCode className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'calculators',
    categoryEn: 'Calculators & Text',
    categoryBn: 'ক্যালকুলেটর ও টেক্সট',
    titleEn: 'Age, EMI, BMI & VAT',
    titleBn: 'বয়স, EMI, BMI ও ছাড়',
    subtitleEn: 'Job age, loan amortization, BMR & discounts',
    subtitleBn: 'চাকরির বয়স, লোনের হিসাব, ক্যালরি ও ডিসকাউন্ট',
    keywords: 'age calculator emi amortization loan interest bmi bmr discount vat',
    icon: <Calculator className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'text',
    categoryEn: 'Calculators & Text',
    categoryBn: 'ক্যালকুলেটর ও টেক্সট',
    titleEn: 'Word & Text Studio',
    titleBn: 'ওয়ার্ড ও টেক্সট স্টুডিও',
    subtitleEn: 'Word count, Find & Replace, slugify & format',
    subtitleBn: 'শব্দ গণনা, Find & Replace, slug ও ক্লিনার',
    keywords: 'word counter find replace slug uppercase lowercase text cleaner',
    icon: <Type className="h-4 w-4 shrink-0" />,
  },
  {
    id: 'password',
    categoryEn: 'Calculators & Text',
    categoryBn: 'ক্যালকুলেটর ও টেক্সট',
    titleEn: 'Password, Phrase & PIN',
    titleBn: 'পাসওয়ার্ড, ফ্রেজ ও PIN',
    subtitleEn: 'Crypto passwords, passphrases & crack estimate',
    subtitleBn: 'ক্রিপ্টো পাসওয়ার্ড, পাসফ্রেজ ও সুরক্ষিত PIN',
    keywords: 'password passphrase pin generator random security crypto',
    icon: <KeyRound className="h-4 w-4 shrink-0" />,
  },
];

const CATEGORIES = [
  { key: 'Image & Media', bn: 'ছবি ও মিডিয়া' },
  { key: 'Documents & Business', bn: 'ডকুমেন্ট ও ব্যবসা' },
  { key: 'Calculators & Text', bn: 'ক্যালকুলেটর ও টেক্সট' },
] as const;

interface UtilityWorkspaceProps {
  lang: Language;
  onLangChange: (lang: Language) => void;
  isDark: boolean;
  onToggleDark: () => void;
  monetization: MonetizationSettings;
  adUnits: AdUnit[];
  activeTool: ActiveToolId;
  onSelectTool: (tool: ActiveToolId) => void;
}

export const UtilityWorkspace: React.FC<UtilityWorkspaceProps> = ({
  lang,
  onLangChange,
  isDark,
  onToggleDark,
  monetization,
  adUnits,
  activeTool,
  onSelectTool,
}) => {
  const tModal = COPY[lang].sponsorModal;

  const [searchQuery, setSearchQuery] = useState('');
  const [pendingBlobDownload, setPendingBlobDownload] = useState<{
    blob: Blob;
    filename: string;
    label: string;
  } | null>(null);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (!pendingBlobDownload || countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(timer);
  }, [pendingBlobDownload, countdown]);

  const executeBlobDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleRequestDownload = (blob: Blob, filename: string, label: string) => {
    const preSlot = monetization.slots.pre_download_modal;
    const hasPreUnit = adUnits.some(
      (u) => u.enabled && u.placement === 'pre_download_modal'
    );
    const waitSec = monetization.preDownloadCountdownSec;
    if ((preSlot.mode !== 'off' || hasPreUnit) && waitSec > 0) {
      setPendingBlobDownload({ blob, filename, label });
      setCountdown(waitSec);
      return;
    }
    executeBlobDownload(blob, filename);
  };

  const filteredTools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return TOOL_CATALOG;
    return TOOL_CATALOG.filter(
      (t) =>
        t.titleEn.toLowerCase().includes(q) ||
        t.titleBn.toLowerCase().includes(q) ||
        t.subtitleEn.toLowerCase().includes(q) ||
        t.subtitleBn.toLowerCase().includes(q) ||
        t.keywords.includes(q)
    );
  }, [searchQuery]);

  const currentToolDef = TOOL_CATALOG.find((t) => t.id === activeTool) || TOOL_CATALOG[0];

  const renderActiveTool = () => {
    switch (activeTool) {
      case 'image':
        return <ImageCompressorTool lang={lang} onRequestDownload={handleRequestDownload} />;
      case 'video':
        return <VideoToolsPanel lang={lang} onRequestDownload={handleRequestDownload} />;
      case 'yt-thumb':
        return <YoutubeThumbTool lang={lang} onRequestDownload={handleRequestDownload} />;
      case 'pdf':
        return <PdfStudioTool lang={lang} onRequestDownload={handleRequestDownload} />;
      case 'invoice':
        return <InvoiceMakerTool lang={lang} onRequestDownload={handleRequestDownload} />;
      case 'qr':
        return <QrStudioTool lang={lang} onRequestDownload={handleRequestDownload} />;
      case 'calculators':
        return <CalculatorSuiteTool lang={lang} />;
      case 'text':
        return <TextStudioTool lang={lang} onRequestDownload={handleRequestDownload} />;
      case 'password':
        return <PasswordGeneratorTool lang={lang} onRequestDownload={handleRequestDownload} />;
      default:
        return null;
    }
  };

  return (
    <section id="workspace" className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
      {/* Studio Control Bar: Breadcrumb + H1 on Left | Language + Theme on Right */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">KitFlow</span>
            <span aria-hidden="true">/</span>
            <span className="hidden sm:inline">
              {lang === 'bn' ? currentToolDef.categoryBn : currentToolDef.categoryEn}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              /
            </span>
            <span className="truncate font-semibold text-blue-700 dark:text-blue-400">
              {lang === 'bn' ? currentToolDef.titleBn : currentToolDef.titleEn}
            </span>
          </div>
          <h1 className="mt-1 truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
            {lang === 'bn' ? currentToolDef.titleBn : currentToolDef.titleEn}
            <span className="ml-2 hidden text-xs font-normal text-slate-500 md:inline dark:text-slate-400">
              — {lang === 'bn' ? currentToolDef.subtitleBn : currentToolDef.subtitleEn}
            </span>
          </h1>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Language Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => onLangChange('en')}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                lang === 'en'
                  ? 'bg-blue-700 text-white dark:bg-blue-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onLangChange('bn')}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                lang === 'bn'
                  ? 'bg-blue-700 text-white dark:bg-blue-600'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              বাংলা
            </button>
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleDark}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Horizontal Tool Rail */}
      <div className="mb-5 lg:hidden">
        <div className="flex gap-2 overflow-x-auto pb-2">
          {TOOL_CATALOG.map((tool) => {
            const active = tool.id === activeTool;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => onSelectTool(tool.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-600 dark:bg-blue-600'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {tool.icon}
                <span>{lang === 'bn' ? tool.titleBn : tool.titleEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Desktop Sidebar + Active Workbench */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="hidden space-y-5 lg:col-span-3 lg:block">
          <aside className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === 'bn' ? 'টুল খুঁজুন...' : 'Filter tools...'}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
              />
            </div>

            {CATEGORIES.map((cat) => {
              const catTools = filteredTools.filter((t) => t.categoryEn === cat.key);
              if (catTools.length === 0) return null;
              return (
                <div key={cat.key} className="space-y-1">
                  <p className="px-2.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? cat.bn : cat.key}
                  </p>
                  <div className="space-y-0.5">
                    {catTools.map((tool) => {
                      const active = tool.id === activeTool;
                      return (
                        <button
                          key={tool.id}
                          type="button"
                          onClick={() => onSelectTool(tool.id)}
                          className={`flex w-full items-start gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition-colors ${
                            active
                              ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                              : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <span
                            className={`mt-0.5 shrink-0 ${
                              active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {tool.icon}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold">
                              {lang === 'bn' ? tool.titleBn : tool.titleEn}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-slate-500 dark:text-slate-400">
                              {lang === 'bn' ? tool.subtitleBn : tool.subtitleEn}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {filteredTools.length === 0 && (
              <p className="px-2 py-4 text-center text-xs text-slate-500">
                {lang === 'bn' ? 'কোনো টুল পাওয়া যায়নি' : 'No tools match your filter.'}
              </p>
            )}
          </aside>

          <AdZoneStack
            zone="sidebar_skyscraper"
            legacySlot={monetization.slots.sidebar_skyscraper}
            adUnits={adUnits}
          />
        </div>

        {/* Active Tool Canvas */}
        <div className="space-y-5 lg:col-span-9">
          <AdZoneStack
            zone="tool_top_banner"
            legacySlot={monetization.slots.tool_top_banner}
            adUnits={adUnits}
            compact
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 dark:border-slate-800 dark:bg-slate-900">
            {renderActiveTool()}
          </div>

          <AdZoneStack
            zone="in_feed_native"
            legacySlot={monetization.slots.in_feed_native}
            adUnits={adUnits}
          />

          {/* Mobile visibility for sidebar ads when targeted to all/mobile */}
          <div className="lg:hidden">
            <AdZoneStack
              zone="sidebar_skyscraper"
              legacySlot={monetization.slots.sidebar_skyscraper}
              adUnits={adUnits}
            />
          </div>
        </div>
      </div>

      {/* Pre-Download Sponsor Modal (Only when enabled in Admin Panel) */}
      {pendingBlobDownload && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{tModal.title}</h3>
              <button
                type="button"
                onClick={() => setPendingBlobDownload(null)}
                aria-label={tModal.cancel}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {pendingBlobDownload.label}
            </p>

            <div className="mt-4">
              <AdZoneStack
                zone="pre_download_modal"
                legacySlot={monetization.slots.pre_download_modal}
                adUnits={adUnits}
                compact
              />
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300">
                {countdown > 0 ? `${tModal.waitMessage} ${countdown}s` : tModal.readyMessage}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingBlobDownload(null)}
                  className="min-h-[40px] rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {tModal.cancel}
                </button>
                <button
                  type="button"
                  disabled={countdown > 0}
                  onClick={() => {
                    const dl = pendingBlobDownload;
                    setPendingBlobDownload(null);
                    executeBlobDownload(dl.blob, dl.filename);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{tModal.downloadNow}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
