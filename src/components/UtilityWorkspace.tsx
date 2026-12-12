import React, { useEffect, useMemo, useState } from 'react';
import {
  AudioLines,
  Cake,
  Calculator,
  ChevronDown,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  KeyRound,
  Languages,
  Menu,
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
import { AgeCalculatorTool } from './tools/AgeCalculatorTool';
import { CalculatorSuiteTool } from './tools/CalculatorSuiteTool';
import { TextStudioTool } from './tools/TextStudioTool';
import { PasswordGeneratorTool } from './tools/PasswordGeneratorTool';
import { LiveTranslateTool } from './tools/LiveTranslateTool';
import { LiveVoiceChatTool } from './tools/LiveVoiceChatTool';

export type ActiveToolId =
  | 'image'
  | 'live-translate'
  | 'live-voice'
  | 'video'
  | 'yt-thumb'
  | 'pdf'
  | 'invoice'
  | 'qr'
  | 'age-calculator'
  | 'calculators'
  | 'text'
  | 'password';

export interface ToolDefinition {
  id: ActiveToolId;
  categoryEn:
    | 'AI Voice & Live'
    | 'Image & Media'
    | 'Documents & Business'
    | 'Calculators & Text';
  categoryBn: string;
  titleEn: string;
  titleBn: string;
  subtitleEn: string;
  subtitleBn: string;
  keywords: string;
  icon: React.ReactNode;
  iconBoxClass: string;
  activeRowClass: string;
}

export const TOOL_CATALOG: ToolDefinition[] = [
  {
    id: 'image',
    categoryEn: 'Image & Media',
    categoryBn: 'ছবি ও মিডিয়া',
    titleEn: 'Photo & Passport Studio',
    titleBn: 'ছবি ও পাসপোর্ট স্টুডিও',
    subtitleEn: 'AI background cutout, Photoshop retouch, passport & A4 print',
    subtitleBn: 'AI ব্যাকগ্রাউন্ড রিমুভ, ফটোশপ রিটাচ, পাসপোর্ট ও A4 প্রিন্ট',
    keywords: 'image photo ai remove background cutout erase restore brush retouch histogram highlights shadows vibrance smooth beauty color grading backdrop swap compress resize passport signature print sheet a4 direct print kb jpg png webp',
    icon: <ImageIcon className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300',
    activeRowClass: 'bg-indigo-50/90 text-indigo-900 ring-1 ring-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:ring-indigo-800',
  },
  {
    id: 'video',
    categoryEn: 'Image & Media',
    categoryBn: 'ছবি ও মিডিয়া',
    titleEn: 'Video Frame & Audio',
    titleBn: 'ভিডিও ফ্রেম ও অডিও',
    subtitleEn: '±1f stepping, 4-frame burst, waveform & WAV mastering',
    subtitleBn: '১ ফ্রেম স্টেপ, ৪-ফ্রেম বাস্ট, ওয়েভফর্ম ও WAV মাস্টারিং',
    keywords: 'video frame capture burst snapshot audio waveform extract trim fade normalize wav mp4',
    icon: <Film className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-sky-100 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300',
    activeRowClass: 'bg-sky-50/90 text-sky-900 ring-1 ring-sky-200 dark:bg-sky-950/60 dark:text-sky-200 dark:ring-sky-800',
  },
  {
    id: 'yt-thumb',
    categoryEn: 'Image & Media',
    categoryBn: 'ছবি ও মিডিয়া',
    titleEn: 'YT HD Thumbnails',
    titleBn: 'YouTube থাম্বনেইল',
    subtitleEn: 'Ratio auto-crop, focal anchor, vibrant boost & preview',
    subtitleBn: 'ভিডিও রেশিও ক্রপ, ফোকাল অ্যাঙ্কর, কালার বুস্ট ও প্রিভিউ',
    keywords: 'youtube shorts thumbnail hd cover crop anchor jpg png webp url ratio',
    icon: <Youtube className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-red-100 text-red-600 dark:bg-red-950/70 dark:text-red-300',
    activeRowClass: 'bg-red-50/90 text-red-900 ring-1 ring-red-200 dark:bg-red-950/60 dark:text-red-200 dark:ring-red-800',
  },
  {
    id: 'pdf',
    categoryEn: 'Documents & Business',
    categoryBn: 'ডকুমেন্ট ও ব্যবসা',
    titleEn: 'PDF Document Studio',
    titleBn: 'PDF ডকুমেন্ট স্টুডিও',
    subtitleEn: 'Image→PDF, Merge, Split, Organize pages & Tiled Watermark',
    subtitleBn: 'ছবি→PDF, মার্জ, স্প্লিট, পেজ সাজানো, রোটেট ও ওয়াটারমার্ক',
    keywords: 'pdf merge split organize extract rotate watermark jpg png document a4 letter',
    icon: <FileText className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300',
    activeRowClass: 'bg-violet-50/90 text-violet-900 ring-1 ring-violet-200 dark:bg-violet-950/60 dark:text-violet-200 dark:ring-violet-800',
  },
  {
    id: 'invoice',
    categoryEn: 'Documents & Business',
    categoryBn: 'ডকুমেন্ট ও ব্যবসা',
    titleEn: 'Invoice & Cash Memo',
    titleBn: 'ইনভয়েস ও ক্যাশ মেমো',
    subtitleEn: 'Live A4 preview, shop logo, brand theme & PDF',
    subtitleBn: 'লাইভ A4 প্রিভিউ, শপ লোগো, ব্র্যান্ড রঙ ও PDF',
    keywords: 'invoice bill cash memo receipt live preview logo pdf png bdt usd tax paid profile',
    icon: <Receipt className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
    activeRowClass: 'bg-amber-50/90 text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-200 dark:ring-amber-800',
  },
  {
    id: 'qr',
    categoryEn: 'Documents & Business',
    categoryBn: 'ডকুমেন্ট ও ব্যবসা',
    titleEn: 'QR Code Studio',
    titleBn: 'QR কোড স্টুডিও',
    subtitleEn: 'Templates, custom dots, logo, SVG & 6-up sticker sheet',
    subtitleBn: 'ডিজাইন টেমপ্লেট, ডট স্টাইল, লোগো, SVG ও স্টিকার শিট',
    keywords: 'qr code wifi whatsapp vcard link png svg ecc template logo sticker print',
    icon: <QrCode className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
    activeRowClass: 'bg-emerald-50/90 text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:ring-emerald-800',
  },
  {
    id: 'age-calculator',
    categoryEn: 'Calculators & Text',
    categoryBn: 'ক্যালকুলেটর ও টেক্সট',
    titleEn: 'Pro Age Calculator',
    titleBn: 'প্রফেশনাল বয়স ক্যালকুলেটর',
    subtitleEn: 'Exact age, Govt/BCS limit, zodiac, leap days & PNG card',
    subtitleBn: 'নিখুঁত বয়স, সরকারি/BCS সীমা, রাশি, অধিবর্ষ ও PNG কার্ড',
    keywords: 'age calculator dob birthday job limit bcs zodiac leap milestone compare',
    icon: <Cake className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300',
    activeRowClass: 'bg-rose-50/90 text-rose-900 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:ring-rose-800',
  },
  {
    id: 'calculators',
    categoryEn: 'Calculators & Text',
    categoryBn: 'ক্যালকুলেটর ও টেক্সট',
    titleEn: 'Finance, EMI & BMI Suite',
    titleBn: 'লোন EMI, DPS ও স্বাস্থ্য হিসাব',
    subtitleEn: 'EMI + Prepay CSV, DPS/FDR compound, BMI & Profit Margin',
    subtitleBn: 'লোন EMI ও প্রিপে, DPS/FDR সেভিংস, BMI ও প্রফিট মার্জিন',
    keywords: 'emi amortization prepay loan dps fdr compound interest bmi bmr margin markup vat calculator',
    icon: <Calculator className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-teal-100 text-teal-700 dark:bg-teal-950/70 dark:text-teal-300',
    activeRowClass: 'bg-teal-50/90 text-teal-900 ring-1 ring-teal-200 dark:bg-teal-950/60 dark:text-teal-200 dark:ring-teal-800',
  },
  {
    id: 'text',
    categoryEn: 'Calculators & Text',
    categoryBn: 'ক্যালকুলেটর ও টেক্সট',
    titleEn: 'Word & Text Studio',
    titleBn: 'ওয়ার্ড ও টেক্সট স্টুডিও',
    subtitleEn: 'Undo history, Text Diff compare, keywords & extractors',
    subtitleBn: 'Undo ইতিহাস, টেক্সট Diff তুলনা, কিওয়ার্ড ও এক্সট্র্যাক্টর',
    keywords: 'word counter find replace diff compare keywords extract email url slug text cleaner',
    icon: <Type className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950/70 dark:text-cyan-300',
    activeRowClass: 'bg-cyan-50/90 text-cyan-900 ring-1 ring-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-200 dark:ring-cyan-800',
  },
  {
    id: 'live-translate',
    categoryEn: 'AI Voice & Live',
    categoryBn: 'AI ভয়েস ও লাইভ',
    titleEn: 'Live Speech Translator',
    titleBn: 'লাইভ ভয়েস ট্রান্সলেটর',
    subtitleEn: 'Real-time speech-to-speech translation across 70+ languages',
    subtitleBn: '৭০+ ভাষায় তাৎক্ষণিক লাইভ কথা থেকে কথা অনুবাদ ও ট্রান্সক্রিপ্ট',
    keywords: 'live translate speech voice translator realtime bengali english arabic hindi spanish language interpreter',
    icon: <Languages className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
    activeRowClass: 'bg-emerald-50/90 text-emerald-900 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:ring-emerald-800',
  },
  {
    id: 'live-voice',
    categoryEn: 'AI Voice & Live',
    categoryBn: 'AI ভয়েস ও লাইভ',
    titleEn: 'Live Voice Conversations',
    titleBn: 'লাইভ ভয়েস কথোপকথন',
    subtitleEn: 'Natural two-way AI voice chat, coach & interactive assistant',
    subtitleBn: 'সরাসরি মাইক্রোফোনে দুই-মুখী AI ভয়েস কথা ও তাৎক্ষণিক উত্তর',
    keywords: 'live voice chat assistant talk audio conversation coach tutor realtime microphone',
    icon: <AudioLines className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-violet-100 text-violet-700 dark:bg-violet-950/70 dark:text-violet-300',
    activeRowClass: 'bg-violet-50/90 text-violet-900 ring-1 ring-violet-200 dark:bg-violet-950/60 dark:text-violet-200 dark:ring-violet-800',
  },
  {
    id: 'password',
    categoryEn: 'Calculators & Text',
    categoryBn: 'ক্যালকুলেটর ও টেক্সট',
    titleEn: 'Password, Passphrase & Keys',
    titleBn: 'পাসওয়ার্ড, ফ্রেজ ও UUID কী',
    subtitleEn: 'Crypto passwords, passphrases, PINs, UUID v4 & strength audit',
    subtitleBn: 'পাসওয়ার্ড, ফ্রেজ, PIN, UUID v4/চাবি ও স্ট্রেংথ চেকার',
    keywords: 'password passphrase pin uuid hex key strength audit generator security crypto',
    icon: <KeyRound className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950/70 dark:text-fuchsia-300',
    activeRowClass: 'bg-fuchsia-50/90 text-fuchsia-900 ring-1 ring-fuchsia-200 dark:bg-fuchsia-950/60 dark:text-fuchsia-200 dark:ring-fuchsia-800',
  },
];

const CATEGORIES = [
  { key: 'AI Voice & Live', bn: 'AI ভয়েস ও লাইভ', accentDot: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'Image & Media', bn: 'ছবি ও মিডিয়া', accentDot: 'text-indigo-600 dark:text-indigo-400' },
  { key: 'Documents & Business', bn: 'ডকুমেন্ট ও ব্যবসা', accentDot: 'text-violet-600 dark:text-violet-400' },
  { key: 'Calculators & Text', bn: 'ক্যালকুলেটর ও টেক্সট', accentDot: 'text-rose-600 dark:text-rose-400' },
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
  mobileDrawerOpen: boolean;
  onCloseMobileDrawer: () => void;
  desktopSidebarOpen: boolean;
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
  mobileDrawerOpen,
  onCloseMobileDrawer,
  desktopSidebarOpen,
}) => {
  const tModal = COPY[lang].sponsorModal;

  const [searchQuery, setSearchQuery] = useState('');
  const [menuListExpanded, setMenuListExpanded] = useState(true);
  const [recentTools, setRecentTools] = useState<ActiveToolId[]>(() => {
    try {
      const saved = localStorage.getItem('kitflow_recent_tools_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.slice(0, 3) as ActiveToolId[];
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [pendingBlobDownload, setPendingBlobDownload] = useState<{
    blob: Blob;
    filename: string;
    label: string;
  } | null>(null);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    setRecentTools((prev) => {
      const next = [activeTool, ...prev.filter((id) => id !== activeTool)].slice(0, 3);
      try {
        localStorage.setItem('kitflow_recent_tools_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [activeTool]);

  useEffect(() => {
    if (!mobileDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobileDrawer();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileDrawerOpen, onCloseMobileDrawer]);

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
    a.style.display = 'none';
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 30000);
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
      case 'live-translate':
        return <LiveTranslateTool lang={lang} onRequestDownload={handleRequestDownload} />;
      case 'live-voice':
        return <LiveVoiceChatTool lang={lang} onRequestDownload={handleRequestDownload} />;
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
      case 'age-calculator':
        return <AgeCalculatorTool lang={lang} onRequestDownload={handleRequestDownload} />;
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

  const renderToolList = (onPick?: () => void) => {
    const quickRecent = recentTools
      .filter((id) => id !== activeTool)
      .map((id) => TOOL_CATALOG.find((t) => t.id === id))
      .filter((t): t is ToolDefinition => Boolean(t));

    return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={lang === 'bn' ? 'টুল খুঁজুন...' : 'Search tools...'}
          className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-900 focus:border-indigo-600 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white"
        />
      </div>

      {!searchQuery.trim() && quickRecent.length > 0 && (
        <div className="space-y-1.5">
          <p className="px-2 text-[11px] font-bold text-slate-500 dark:text-slate-400">
            {lang === 'bn' ? 'সাম্প্রতিক টুলস' : 'Recently Used'}
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {quickRecent.slice(0, 2).map((tool) => (
              <button
                key={`recent-${tool.id}`}
                type="button"
                onClick={() => {
                  onSelectTool(tool.id);
                  if (onPick) onPick();
                }}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1.5 text-left text-[11px] font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50/60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/40"
              >
                <span className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${tool.iconBoxClass}`}>
                  {tool.icon}
                </span>
                <span className="truncate">{lang === 'bn' ? tool.titleBn : tool.titleEn}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {CATEGORIES.map((cat) => {
        const catTools = filteredTools.filter((t) => t.categoryEn === cat.key);
        if (catTools.length === 0) return null;
        return (
          <div key={cat.key} className="space-y-1.5">
            <p className={`px-2 text-[11px] font-bold ${cat.accentDot}`}>
              {lang === 'bn' ? cat.bn : cat.key}
            </p>
            <div className="space-y-1">
              {catTools.map((tool) => {
                const active = tool.id === activeTool;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => {
                      onSelectTool(tool.id);
                      if (onPick) onPick();
                    }}
                    className={`flex min-h-[46px] w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-all ${
                      active
                        ? tool.activeRowClass
                        : 'text-slate-700 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tool.iconBoxClass}`}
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
          {lang === 'bn' ? 'কোনো টুল পাওয়া যায়নি' : 'No tools match your search.'}
        </p>
      )}
    </div>
    );
  };

  return (
    <section id="workspace" className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
      {/* Studio Control Bar: Color-Coded H1 on Left | Language + Theme on Right */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900/95">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${currentToolDef.iconBoxClass}`}
          >
            {currentToolDef.icon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">KitFlow</span>
              <span aria-hidden="true">/</span>
              <span className="hidden sm:inline">
                {lang === 'bn' ? currentToolDef.categoryBn : currentToolDef.categoryEn}
              </span>
              <span aria-hidden="true" className="hidden sm:inline">
                /
              </span>
              <span className="truncate font-semibold text-indigo-700 dark:text-indigo-400">
                {lang === 'bn' ? currentToolDef.titleBn : currentToolDef.titleEn}
              </span>
            </div>
            <h1 className="mt-0.5 truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
              {lang === 'bn' ? currentToolDef.titleBn : currentToolDef.titleEn}
              <span className="ml-2 hidden text-xs font-normal text-slate-500 md:inline dark:text-slate-400">
                — {lang === 'bn' ? currentToolDef.subtitleBn : currentToolDef.subtitleEn}
              </span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Language Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => onLangChange('en')}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                lang === 'en'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-2xs'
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
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-2xs'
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
            className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-amber-300 dark:hover:bg-slate-800"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Slide-Out Sidebar Menu Drawer */}
      {mobileDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'সকল টুলস মেনু' : 'All Tools Menu'}
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            onClick={onCloseMobileDrawer}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside className="relative z-10 flex h-full w-[308px] max-w-[86vw] flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1220]">
            <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-blue-600/10 via-violet-600/10 to-rose-500/10 px-4 py-3.5 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600 text-white">
                  <Menu className="h-3.5 w-3.5" />
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'সব টুলস মেনু' : 'All Tools Menu'}
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseMobileDrawer}
                aria-label={lang === 'bn' ? 'মেনু বন্ধ করুন' : 'Close menu'}
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 pb-12">
              {renderToolList(() => {
                onCloseMobileDrawer();
                const el = document.getElementById('workspace');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Unified Desktop Sidebar Menu + Active Workbench */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {desktopSidebarOpen && (
          <div className="hidden space-y-5 lg:col-span-3 lg:block">
            <aside className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setMenuListExpanded((prev) => !prev)}
                aria-expanded={menuListExpanded}
                className="flex min-h-[42px] w-full items-center justify-between rounded-xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 px-3 py-2 text-left text-xs font-bold text-white shadow-2xs transition-opacity hover:opacity-95"
              >
                <span className="flex items-center gap-2">
                  <Menu className="h-4 w-4" />
                  <span>{lang === 'bn' ? 'সব টুলস মেনু' : 'All Tools Menu'}</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    menuListExpanded ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {menuListExpanded && <div className="mt-3">{renderToolList()}</div>}
            </aside>

            <AdZoneStack
              zone="sidebar_skyscraper"
              legacySlot={monetization.slots.sidebar_skyscraper}
              adUnits={adUnits}
            />
          </div>
        )}

        {/* Active Tool Canvas */}
        <div className={`space-y-5 ${desktopSidebarOpen ? 'lg:col-span-9' : 'lg:col-span-12'}`}>
          <AdZoneStack
            zone="tool_top_banner"
            legacySlot={monetization.slots.tool_top_banner}
            adUnits={adUnits}
            compact
          />

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
            {renderActiveTool()}
          </div>

          <AdZoneStack
            zone="in_feed_native"
            legacySlot={monetization.slots.in_feed_native}
            adUnits={adUnits}
          />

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
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:from-blue-700 hover:to-indigo-700 disabled:opacity-50"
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
