import React, { useEffect, useMemo, useState } from 'react';
import {
  Cake,
  Calculator,
  ChevronDown,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  KeyRound,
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
import { useMediaQuery } from '../hooks/useViewport';
import { AdZoneStack } from './AdSlotRenderer';
import { MobileInContentAd } from './SideAdColumns';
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

export type ActiveToolId =
  | 'image'
  | 'video'
  | 'yt-thumb'
  | 'pdf'
  | 'invoice'
  | 'qr'
  | 'age-calculator'
  | 'calculators'
  | 'text'
  | 'password';

export type ToolCategoryEn =
  | 'Image & Media'
  | 'Documents'
  | 'Business'
  | 'Calculators'
  | 'Text & Security';

export interface ToolCategoryMeta {
  key: ToolCategoryEn;
  bn: string;
  descEn: string;
  descBn: string;
  accentText: string;
}

export const TOOL_CATEGORIES: ToolCategoryMeta[] = [
  {
    key: 'Image & Media',
    bn: 'ছবি ও মিডিয়া',
    descEn: 'Passport cutouts, retouching, video frames, WAV audio & HD thumbnails.',
    descBn: 'পাসপোর্ট ছবি, ব্যাকগ্রাউন্ড রিমুভ, ভিডিও ফ্রেম, WAV অডিও ও HD থাম্বনেইল।',
    accentText: 'text-blue-700 dark:text-blue-400',
  },
  {
    key: 'Documents',
    bn: 'ডকুমেন্ট',
    descEn: 'Convert images to PDF, merge files, split pages, rotate & watermark.',
    descBn: 'ছবি থেকে PDF, মার্জ, স্প্লিট, পেজ সাজানো, রোটেট ও ওয়াটারমার্ক।',
    accentText: 'text-indigo-700 dark:text-indigo-400',
  },
  {
    key: 'Business',
    bn: 'ব্যবসা ও বিলিং',
    descEn: 'Printable A4 invoices, cash memos & custom QR code cards or stickers.',
    descBn: 'দোকান ও ব্যবসার A4 ইনভয়েস, ক্যাশ মেমো ও কাস্টম QR কোড স্টিকার।',
    accentText: 'text-emerald-700 dark:text-emerald-400',
  },
  {
    key: 'Calculators',
    bn: 'ক্যালকুলেটর',
    descEn: 'Exact age, job eligibility, loan EMI prepay, DPS/FDR, BMI & VAT margin.',
    descBn: 'নিখুঁত বয়স, চাকরির সীমা, লোন EMI, DPS/FDR, BMI ও লাভ-মার্জিন হিসাব।',
    accentText: 'text-sky-700 dark:text-sky-400',
  },
  {
    key: 'Text & Security',
    bn: 'টেক্সট ও সিকিউরিটি',
    descEn: 'Word counter, draft diff compare, crypto passwords, PINs & UUID keys.',
    descBn: 'ওয়ার্ড কাউন্টার, টেক্সট Diff তুলনা, পাসওয়ার্ড, PIN ও UUID কী।',
    accentText: 'text-slate-700 dark:text-slate-300',
  },
];

export interface ToolDefinition {
  id: ActiveToolId;
  categoryEn: ToolCategoryEn;
  categoryBn: string;
  titleEn: string;
  titleBn: string;
  shortLabelEn: string;
  shortLabelBn: string;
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
    shortLabelEn: 'Photo & Passport',
    shortLabelBn: 'ছবি ও পাসপোর্ট',
    subtitleEn: 'AI background cutout, retouching, KB target, passport & A4 print sheet',
    subtitleBn: 'AI ব্যাকগ্রাউন্ড রিমুভ, কালার রিটাচ, KB লিমিট, পাসপোর্ট ও A4 প্রিন্ট',
    keywords:
      'image photo ai remove background cutout erase restore brush retouch histogram highlights shadows vibrance smooth beauty color grading backdrop swap compress resize passport signature print sheet a4 direct print kb jpg png webp',
    icon: <ImageIcon className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-blue-50 text-blue-700 ring-1 ring-blue-200/70 dark:bg-blue-950/60 dark:text-blue-300 dark:ring-blue-800/60',
    activeRowClass:
      'bg-blue-50/90 text-blue-950 ring-1 ring-blue-300 dark:bg-blue-950/60 dark:text-blue-100 dark:ring-blue-700',
  },
  {
    id: 'video',
    categoryEn: 'Image & Media',
    categoryBn: 'ছবি ও মিডিয়া',
    titleEn: 'Video Frame & Audio',
    titleBn: 'ভিডিও ফ্রেম ও অডিও',
    shortLabelEn: 'Video & Audio',
    shortLabelBn: 'ভিডিও ও অডিও',
    subtitleEn: '±1f frame stepping, 4-frame burst snapshots, waveform & WAV mastering',
    subtitleBn: '১ ফ্রেম স্টেপ, ৪-ফ্রেম বাস্ট, ওয়েভফর্ম দেখে WAV অডিও মাস্টারিং',
    keywords: 'video frame capture burst snapshot audio waveform extract trim fade normalize wav mp4',
    icon: <Film className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/70 dark:bg-sky-950/60 dark:text-sky-300 dark:ring-sky-800/60',
    activeRowClass:
      'bg-blue-50/90 text-blue-950 ring-1 ring-blue-300 dark:bg-blue-950/60 dark:text-blue-100 dark:ring-blue-700',
  },
  {
    id: 'yt-thumb',
    categoryEn: 'Image & Media',
    categoryBn: 'ছবি ও মিডিয়া',
    titleEn: 'YT HD Thumbnails',
    titleBn: 'YT HD থাম্বনেইল',
    shortLabelEn: 'YT Thumbnails',
    shortLabelBn: 'YT থাম্বনেইল',
    subtitleEn: 'Auto aspect-ratio crop, focal anchor, vibrant boost & JPG/PNG/WebP export',
    subtitleBn: 'ভিডিও রেশিও ক্রপ, ফোকাল অ্যাঙ্কর, কালার বুস্ট ও HD প্রিভিউ',
    keywords: 'youtube shorts thumbnail hd cover crop anchor jpg png webp url ratio',
    icon: <Youtube className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800/60',
    activeRowClass:
      'bg-blue-50/90 text-blue-950 ring-1 ring-blue-300 dark:bg-blue-950/60 dark:text-blue-100 dark:ring-blue-700',
  },
  {
    id: 'pdf',
    categoryEn: 'Documents',
    categoryBn: 'ডকুমেন্ট',
    titleEn: 'PDF Document Studio',
    titleBn: 'PDF ডকুমেন্ট স্টুডিও',
    shortLabelEn: 'PDF Studio',
    shortLabelBn: 'PDF স্টুডিও',
    subtitleEn: 'Images to PDF, merge, split ranges, reorder pages, rotate & watermark',
    subtitleBn: 'ছবি থেকে PDF, মার্জ, স্প্লিট, পেজ সাজানো, রোটেট ও ওয়াটারমার্ক',
    keywords: 'pdf merge split organize extract rotate watermark jpg png document a4 letter',
    icon: <FileText className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-800/60',
    activeRowClass:
      'bg-blue-50/90 text-blue-950 ring-1 ring-blue-300 dark:bg-blue-950/60 dark:text-blue-100 dark:ring-blue-700',
  },
  {
    id: 'invoice',
    categoryEn: 'Business',
    categoryBn: 'ব্যবসা ও বিলিং',
    titleEn: 'Invoice & Cash Memo',
    titleBn: 'ইনভয়েস ও ক্যাশ মেমো',
    shortLabelEn: 'Invoice & Memo',
    shortLabelBn: 'ইনভয়েস বিল',
    subtitleEn: 'Live A4 preview, shop logo, tax/discount, PAID stamp & watermark-free PDF',
    subtitleBn: 'লাইভ A4 প্রিভিউ, শপ লোগো, ব্র্যান্ড রঙ, ট্যাক্স ও ফ্রি PDF ডাউনলোড',
    keywords: 'invoice bill cash memo receipt live preview logo pdf png bdt usd tax paid profile',
    icon: <Receipt className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800/60',
    activeRowClass:
      'bg-blue-50/90 text-blue-950 ring-1 ring-blue-300 dark:bg-blue-950/60 dark:text-blue-100 dark:ring-blue-700',
  },
  {
    id: 'qr',
    categoryEn: 'Business',
    categoryBn: 'ব্যবসা ও বিলিং',
    titleEn: 'QR Code Studio',
    titleBn: 'QR কোড স্টুডিও',
    shortLabelEn: 'QR Studio',
    shortLabelBn: 'QR কোড',
    subtitleEn: 'Templates, custom dots, logo, vector SVG & 6-up A4 sticker sheet',
    subtitleBn: 'ডিজাইন টেমপ্লেট, ডট স্টাইল, লোগো, ভেক্টর SVG ও ৬-আপ স্টিকার শিট',
    keywords: 'qr code wifi whatsapp vcard link png svg ecc template logo sticker print',
    icon: <QrCode className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800/60',
    activeRowClass:
      'bg-blue-50/90 text-blue-950 ring-1 ring-blue-300 dark:bg-blue-950/60 dark:text-blue-100 dark:ring-blue-700',
  },
  {
    id: 'age-calculator',
    categoryEn: 'Calculators',
    categoryBn: 'ক্যালকুলেটর',
    titleEn: 'Pro Age Calculator',
    titleBn: 'প্রফেশনাল বয়স ক্যালকুলেটর',
    shortLabelEn: 'Age Calculator',
    shortLabelBn: 'বয়স ক্যালকুলেটর',
    subtitleEn: 'Exact age, Govt/BCS job limit check, zodiac, leap days & PNG card',
    subtitleBn: 'নিখুঁত বয়স, সরকারি/BCS সীমা, রাশি, অধিবর্ষ ও PNG কার্ড',
    keywords: 'age calculator dob birthday job limit bcs zodiac leap milestone compare',
    icon: <Cake className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800/60',
    activeRowClass:
      'bg-blue-50/90 text-blue-950 ring-1 ring-blue-300 dark:bg-blue-950/60 dark:text-blue-100 dark:ring-blue-700',
  },
  {
    id: 'calculators',
    categoryEn: 'Calculators',
    categoryBn: 'ক্যালকুলেটর',
    titleEn: 'Finance, EMI & BMI Suite',
    titleBn: 'লোন EMI, DPS ও স্বাস্থ্য হিসাব',
    shortLabelEn: 'EMI & BMI Suite',
    shortLabelBn: 'EMI ও BMI হিসাব',
    subtitleEn: 'Loan EMI + prepay CSV, DPS/FDR compound savings, BMI & profit margin',
    subtitleBn: 'লোন EMI ও প্রিপে CSV, DPS/FDR সঞ্চয়, BMI ও প্রফিট মার্জিন',
    keywords: 'emi amortization prepay loan dps fdr compound interest bmi bmr margin markup vat calculator',
    icon: <Calculator className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200/70 dark:bg-teal-950/60 dark:text-teal-300 dark:ring-teal-800/60',
    activeRowClass:
      'bg-blue-50/90 text-blue-950 ring-1 ring-blue-300 dark:bg-blue-950/60 dark:text-blue-100 dark:ring-blue-700',
  },
  {
    id: 'text',
    categoryEn: 'Text & Security',
    categoryBn: 'টেক্সট ও সিকিউরিটি',
    titleEn: 'Word & Text Studio',
    titleBn: 'ওয়ার্ড ও টেক্সট স্টুডিও',
    shortLabelEn: 'Word & Text',
    shortLabelBn: 'ওয়ার্ড ও টেক্সট',
    subtitleEn: 'Undo history, Text Diff compare, keyword frequency & email/URL extractors',
    subtitleBn: 'Undo ইতিহাস, টেক্সট Diff তুলনা, কিওয়ার্ড ও ইমেইল/URL এক্সট্র্যাক্টর',
    keywords: 'word counter find replace diff compare keywords extract email url slug text cleaner',
    icon: <Type className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200/70 dark:bg-cyan-950/60 dark:text-cyan-300 dark:ring-cyan-800/60',
    activeRowClass:
      'bg-blue-50/90 text-blue-950 ring-1 ring-blue-300 dark:bg-blue-950/60 dark:text-blue-100 dark:ring-blue-700',
  },
  {
    id: 'password',
    categoryEn: 'Text & Security',
    categoryBn: 'টেক্সট ও সিকিউরিটি',
    titleEn: 'Password, Passphrase & Keys',
    titleBn: 'পাসওয়ার্ড, ফ্রেজ ও UUID কী',
    shortLabelEn: 'Password & Keys',
    shortLabelBn: 'পাসওয়ার্ড ও কী',
    subtitleEn: 'Web Crypto passwords, passphrases, PINs, UUID v4/hex keys & strength audit',
    subtitleBn: 'নিরাপদ পাসওয়ার্ড, ফ্রেজ, PIN, UUID v4/চাবি ও অফলাইন স্ট্রেংথ অডিট',
    keywords: 'password passphrase pin uuid hex key strength audit generator security crypto',
    icon: <KeyRound className="h-4 w-4 shrink-0" />,
    iconBoxClass: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700',
    activeRowClass:
      'bg-blue-50/90 text-blue-950 ring-1 ring-blue-300 dark:bg-blue-950/60 dark:text-blue-100 dark:ring-blue-700',
  },
];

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
  const isDesktopMd = useMediaQuery('(min-width: 768px)', false);
  const isDesktopLg = useMediaQuery('(min-width: 1024px)', false);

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
        t.categoryEn.toLowerCase().includes(q) ||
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
            placeholder={lang === 'bn' ? 'টুল খুঁজুন...' : 'Filter tools...'}
            aria-label={lang === 'bn' ? 'টুল খুঁজুন' : 'Filter tools'}
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-900 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500"
          />
        </div>

        {!searchQuery.trim() && quickRecent.length > 0 && (
          <div className="space-y-1.5">
            <p className="px-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              {lang === 'bn' ? 'সাম্প্রতিক' : 'Recent'}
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
                  className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-1.5 text-left text-[11px] font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50/60 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-blue-800 dark:hover:bg-blue-950/40"
                >
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${tool.iconBoxClass}`}
                  >
                    {tool.icon}
                  </span>
                  <span className="truncate">
                    {lang === 'bn' ? tool.shortLabelBn : tool.shortLabelEn}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {TOOL_CATEGORIES.map((cat) => {
          const catTools = filteredTools.filter((t) => t.categoryEn === cat.key);
          if (catTools.length === 0) return null;
          return (
            <div key={cat.key} className="space-y-1">
              <p className={`px-2 text-[11px] font-bold tracking-wide uppercase ${cat.accentText}`}>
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
                      className={`flex min-h-[46px] w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors ${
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
    <section
      id="workspace"
      aria-label={lang === 'bn' ? 'সক্রিয় ইউটিলিটি ওয়ার্কবেঞ্চ' : 'Active Utility Workbench'}
      className="mx-auto max-w-7xl px-2.5 py-6 sm:px-6 lg:px-8 xl:px-2 2xl:px-4"
    >
      {/* Unified Tool Header & Controls */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${currentToolDef.iconBoxClass}`}
          >
            {currentToolDef.icon}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-300">KitFlow</span>
              <span aria-hidden="true">/</span>
              <span className="truncate font-semibold text-blue-700 dark:text-blue-400">
                {lang === 'bn' ? currentToolDef.categoryBn : currentToolDef.categoryEn}
              </span>
            </div>
            <h2 className="mt-0.5 truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
              {lang === 'bn' ? currentToolDef.titleBn : currentToolDef.titleEn}
              <span className="ml-2 hidden text-xs font-normal text-slate-500 md:inline dark:text-slate-400">
                — {lang === 'bn' ? currentToolDef.subtitleBn : currentToolDef.subtitleEn}
              </span>
            </h2>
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
                  ? 'bg-blue-600 text-white shadow-2xs'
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
                  ? 'bg-blue-600 text-white shadow-2xs'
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
          aria-label={lang === 'bn' ? 'সব টুলস মেনু' : 'All Tools Menu'}
          className="fixed inset-0 z-[90] flex lg:hidden"
        >
          <div
            onClick={onCloseMobileDrawer}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />
          <aside className="kf-drawer-panel relative z-[91] flex h-full w-[312px] max-w-[86vw] flex-col border-r border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0B111E]">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/90 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900/90">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
                  <Menu className="h-3.5 w-3.5" />
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'bn' ? 'সব ১০টি টুলস' : 'All 10 Tools'}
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

            <div className="flex-1 overflow-y-auto p-3.5 pb-14">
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
      <div
        className={`grid grid-cols-1 items-start gap-5 ${
          desktopSidebarOpen
            ? 'lg:grid-cols-[224px_minmax(0,1fr)] xl:grid-cols-[204px_minmax(0,1fr)] 2xl:grid-cols-[248px_minmax(0,1fr)]'
            : ''
        }`}
      >
        {desktopSidebarOpen && isDesktopLg && (
          <div className="space-y-5">
            <aside className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setMenuListExpanded((prev) => !prev)}
                aria-expanded={menuListExpanded}
                className="flex min-h-[42px] w-full items-center justify-between rounded-xl bg-slate-900 px-3 py-2 text-left text-xs font-bold text-white transition-colors hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <span className="flex items-center gap-2">
                  <Menu className="h-4 w-4" />
                  <span>{lang === 'bn' ? 'সব টুলস মেনু' : 'All Tools'}</span>
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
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
        <div className="min-w-0 space-y-5">
          <AdZoneStack
            zone="tool_top_banner"
            legacySlot={monetization.slots.tool_top_banner}
            adUnits={adUnits}
            compact
          />

          <div
            key={activeTool}
            className="@container kit-reveal rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6 2xl:p-7 dark:border-slate-800 dark:bg-slate-900"
          >
            {renderActiveTool()}
          </div>

          {isDesktopMd ? (
            <AdZoneStack
              zone="in_feed_native"
              legacySlot={monetization.slots.in_feed_native}
              adUnits={adUnits}
            />
          ) : (
            <MobileInContentAd lang={lang} />
          )}
        </div>
      </div>

      {/* Pre-Download Sponsor Modal (preserves real 300x250 + native ads) */}
      {pendingBlobDownload && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tModal.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-4"
        >
          <div className="kf-modal-panel max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 sm:text-lg dark:text-white">
                  {tModal.title}
                </h3>
                <p className="mt-0.5 truncate font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {pendingBlobDownload.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingBlobDownload(null)}
                aria-label={tModal.cancel}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-950/50">
              <div className="border-b border-slate-200/70 bg-slate-100/80 px-3 py-1 text-center text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
                SPONSORED
              </div>
              <div className="flex flex-col items-center gap-2.5 p-2.5 sm:p-3">
                <div className="flex w-full justify-center overflow-hidden rounded-lg bg-white dark:bg-slate-900">
                  <iframe
                    title="Sponsored"
                    src="/ads/incontent-300x250.html"
                    width={300}
                    height={250}
                    loading="eager"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                    scrolling="no"
                    className="block max-w-full border-0 bg-transparent"
                  />
                </div>
                <div className="flex w-full justify-center overflow-hidden rounded-lg border border-slate-200/60 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <iframe
                    title="Sponsored Native"
                    src="/ads/native.html"
                    width={468}
                    height={180}
                    loading="eager"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
                    className="block h-[180px] w-full max-w-[468px] border-0 bg-transparent"
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
              <p className="text-center font-mono text-xs tabular-nums text-slate-600 sm:text-left dark:text-slate-300">
                {countdown > 0 ? `${tModal.waitMessage} ${countdown}s` : tModal.readyMessage}
              </p>
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <button
                  type="button"
                  onClick={() => setPendingBlobDownload(null)}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center whitespace-nowrap rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:flex-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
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
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-55 sm:flex-none"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" />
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
