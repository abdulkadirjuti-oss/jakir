import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  ChevronRight,
  ExternalLink,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Menu,
  Moon,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { COPY } from './i18n';
import type { AdUnit, Language, MonetizationSettings } from './types';
import {
  DEFAULT_MONETIZATION,
  mergeWithDefaultMonetization,
} from './defaultMonetization';
import {
  auth,
  db,
  testFirestoreConnection,
} from './firebase';
import {
  TOOL_CATALOG,
  UtilityWorkspace,
  type ActiveToolId,
} from './components/UtilityWorkspace';
import { SeoDirectorySection } from './components/SeoDirectorySection';
import { AdZoneStack } from './components/AdSlotRenderer';
import {
  ScaledBannerFrame,
  SideAdColumn,
  TopLeaderboardAd,
} from './components/SideAdColumns';
import { AdminPanelModal } from './components/AdminPanelModal';
import { GlobalAdScripts } from './components/GlobalAdScripts';
import { LegalModal, type LegalDocType } from './components/LegalModal';
import { syncDocumentSeo } from './seo';

const VALID_TOOL_IDS = new Set<string>(TOOL_CATALOG.map((t) => t.id));

const TOP_NAV_ITEMS: Array<{ id: ActiveToolId; labelEn: string; labelBn: string }> = [
  { id: 'image', labelEn: 'Photo', labelBn: 'ছবি' },
  { id: 'pdf', labelEn: 'PDF', labelBn: 'PDF' },
  { id: 'invoice', labelEn: 'Invoice', labelBn: 'ইনভয়েস' },
  { id: 'qr', labelEn: 'QR', labelBn: 'QR' },
  { id: 'age-calculator', labelEn: 'Age', labelBn: 'বয়স' },
  { id: 'calculators', labelEn: 'EMI & Math', labelBn: 'হিসাব' },
];

const FOOTER_MEDIA_DOCS: ActiveToolId[] = ['image', 'video', 'yt-thumb', 'pdf'];
const FOOTER_BIZ_CALC: ActiveToolId[] = ['invoice', 'qr', 'age-calculator', 'calculators'];
const FOOTER_TEXT_SEC: ActiveToolId[] = ['text', 'password'];

type HomeFilterId = 'all' | 'pdf' | 'image' | 'qr' | 'convert';

const HOME_FILTER_CHIPS: Array<{
  id: HomeFilterId;
  labelEn: string;
  labelBn: string;
  matchIds?: ActiveToolId[];
}> = [
  { id: 'all', labelEn: 'All', labelBn: 'সব' },
  { id: 'pdf', labelEn: 'PDF', labelBn: 'PDF', matchIds: ['pdf', 'invoice'] },
  { id: 'image', labelEn: 'Image', labelBn: 'ছবি', matchIds: ['image', 'video', 'yt-thumb'] },
  { id: 'qr', labelEn: 'QR', labelBn: 'QR', matchIds: ['qr'] },
  { id: 'convert', labelEn: 'Convert', labelBn: 'রূপান্তর', matchIds: ['pdf', 'invoice', 'video'] },
];

const HOME_TOP_TOOL_IDS: ActiveToolId[] = ['image', 'pdf', 'qr', 'invoice'];
const HOME_BOTTOM_TOOL_IDS: ActiveToolId[] = [
  'video',
  'yt-thumb',
  'age-calculator',
  'calculators',
  'text',
  'password',
];

function readToolFromUrl(): ActiveToolId {
  try {
    const params = new URLSearchParams(window.location.search);
    const qTool = params.get('tool');
    if (qTool && VALID_TOOL_IDS.has(qTool)) return qTool as ActiveToolId;
    const hash = window.location.hash.replace('#', '');
    if (hash && VALID_TOOL_IDS.has(hash)) return hash as ActiveToolId;
  } catch {
    // ignore
  }
  return 'image';
}

const LANG_STORAGE_KEY = 'kitflow_lang_v1';
const THEME_STORAGE_KEY = 'kitflow_theme_v1';

function useSmartlinkPopunder() {
  useEffect(() => {
    const KEY = 'kitflow_smartlink_once_v1';
    try {
      if (sessionStorage.getItem(KEY)) return;
    } catch {
      return;
    }
    const onClick = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('a,input,textarea,select')) return;
      if (t.closest('[role="dialog"]')) return;
      const btn = t.closest('button');
      if (btn && /download|save/i.test(btn.textContent || '')) return;
      try {
        sessionStorage.setItem(KEY, '1');
      } catch {
        // ignore
      }
      document.removeEventListener('click', onClick, true);
      window.open(
        'https://asiafilm.org/4/296b8abc121d3150c38de41e5bea7b25',
        '_blank',
        'noopener,noreferrer'
      );
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);
}

export default function App() {
  useSmartlinkPopunder();

  const [lang, setLang] = useState<Language>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlLang = params.get('lang');
      if (urlLang === 'bn' || urlLang === 'en') return urlLang;
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  const [activeTool, setActiveTool] = useState<ActiveToolId>(() => readToolFromUrl());
  const [monetization, setMonetization] = useState<MonetizationSettings>(
    DEFAULT_MONETIZATION
  );
  const [adUnits, setAdUnits] = useState<AdUnit[]>([]);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [homeFilter, setHomeFilter] = useState<HomeFilterId>('all');
  const [homeSearch, setHomeSearch] = useState('');
  const [activeMobileTab, setActiveMobileTab] = useState<'home' | 'tools' | 'search' | 'photo' | 'menu'>('home');

  const logoClickCountRef = useRef(0);
  const logoResetTimerRef = useRef<number | null>(null);
  const commandInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    syncDocumentSeo(activeTool, lang);
    try {
      const url = new URL(window.location.href);
      if (activeTool === 'image') url.searchParams.delete('tool');
      else url.searchParams.set('tool', activeTool);
      const nextUrl = `${url.pathname}${url.search}`;
      if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // ignore
    }
  }, [activeTool, lang]);

  useEffect(() => {
    const onPopState = () => setActiveTool(readToolFromUrl());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if (e.key === 'Escape' && commandOpen) {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commandOpen]);

  useEffect(() => {
    if (commandOpen) {
      setCommandQuery('');
      window.setTimeout(() => commandInputRef.current?.focus(), 20);
    }
  }, [commandOpen]);

  useEffect(() => {
    testFirestoreConnection();

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
    });

    const adsDocRef = doc(db, 'site_config', 'ads');
    const unsubAds = onSnapshot(
      adsDocRef,
      (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data() as Partial<MonetizationSettings>;
          setMonetization(mergeWithDefaultMonetization(data));
        } else {
          setMonetization(DEFAULT_MONETIZATION);
        }
      },
      () => {
        setMonetization(DEFAULT_MONETIZATION);
      }
    );

    const unitsQuery = query(
      collection(db, 'ad_units'),
      where('isPublic', '==', true),
      limit(50)
    );
    const unsubUnits = onSnapshot(
      unitsQuery,
      (snapshot) => {
        const list: AdUnit[] = [];
        snapshot.forEach((docSnap) => {
          list.push(docSnap.data() as AdUnit);
        });
        list.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
        setAdUnits(list);
      },
      () => {
        setAdUnits([]);
      }
    );

    return () => {
      unsubAuth();
      unsubAds();
      unsubUnits();
    };
  }, []);

  const handleLogoSecretClick = () => {
    logoClickCountRef.current += 1;
    if (logoResetTimerRef.current) {
      window.clearTimeout(logoResetTimerRef.current);
    }
    if (logoClickCountRef.current >= 10) {
      logoClickCountRef.current = 0;
      setAdminModalOpen(true);
      return;
    }
    logoResetTimerRef.current = window.setTimeout(() => {
      logoClickCountRef.current = 0;
    }, 3000);
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openTool = (tool: ActiveToolId) => {
    setActiveTool(tool);
    setCommandOpen(false);
    scrollToSection('workspace');
  };

  const commandResults = useMemo(() => {
    const q = commandQuery.trim().toLowerCase();
    if (!q) return TOOL_CATALOG;
    return TOOL_CATALOG.filter(
      (tool) =>
        tool.titleEn.toLowerCase().includes(q) ||
        tool.titleBn.toLowerCase().includes(q) ||
        tool.subtitleEn.toLowerCase().includes(q) ||
        tool.subtitleBn.toLowerCase().includes(q) ||
        tool.categoryEn.toLowerCase().includes(q) ||
        tool.categoryBn.toLowerCase().includes(q) ||
        tool.keywords.includes(q)
    );
  }, [commandQuery]);

  const toolById = useMemo(() => {
    const map = new Map<ActiveToolId, (typeof TOOL_CATALOG)[number]>();
    TOOL_CATALOG.forEach((item) => map.set(item.id, item));
    return map;
  }, []);

  const isHomeFiltered = homeFilter !== 'all' || homeSearch.trim().length > 0;

  const filteredHomeTools = useMemo(() => {
    const chip = HOME_FILTER_CHIPS.find((c) => c.id === homeFilter);
    const allowedSet = chip?.matchIds ? new Set(chip.matchIds) : null;
    const q = homeSearch.trim().toLowerCase();
    return TOOL_CATALOG.filter((tool) => {
      if (allowedSet && !allowedSet.has(tool.id)) return false;
      if (!q) return true;
      return (
        tool.titleEn.toLowerCase().includes(q) ||
        tool.titleBn.toLowerCase().includes(q) ||
        tool.shortLabelEn.toLowerCase().includes(q) ||
        tool.shortLabelBn.toLowerCase().includes(q) ||
        tool.subtitleEn.toLowerCase().includes(q) ||
        tool.subtitleBn.toLowerCase().includes(q) ||
        tool.categoryEn.toLowerCase().includes(q) ||
        tool.categoryBn.toLowerCase().includes(q) ||
        tool.keywords.toLowerCase().includes(q)
      );
    });
  }, [homeFilter, homeSearch]);

  const homeTopTools = useMemo(
    () =>
      HOME_TOP_TOOL_IDS.map((id) => toolById.get(id)).filter(
        (tool): tool is (typeof TOOL_CATALOG)[number] => Boolean(tool)
      ),
    [toolById]
  );

  const homeBottomTools = useMemo(
    () =>
      HOME_BOTTOM_TOOL_IDS.map((id) => toolById.get(id)).filter(
        (tool): tool is (typeof TOOL_CATALOG)[number] => Boolean(tool)
      ),
    [toolById]
  );

  const renderHomeToolCard = (tool: (typeof TOOL_CATALOG)[number]) => {
    const active = activeTool === tool.id;
    return (
      <button
        key={tool.id}
        type="button"
        onClick={() => openTool(tool.id)}
        className={`group flex h-full min-h-[126px] flex-col rounded-2xl border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] sm:min-h-[138px] sm:p-4 ${
          active
            ? 'border-blue-400 bg-blue-50/70 shadow-xs dark:border-blue-600/80 dark:bg-blue-950/35'
            : 'border-slate-200/90 bg-white hover:border-blue-200 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${tool.iconBoxClass}`}
          >
            {tool.icon}
          </span>
          <ChevronRight
            className={`mt-1 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${
              active
                ? 'text-blue-600 dark:text-blue-400'
                : 'text-slate-300 group-hover:text-blue-500 dark:text-slate-600 dark:group-hover:text-blue-400'
            }`}
          />
        </div>
        <span className="mt-3 block text-sm font-bold leading-snug text-slate-900 dark:text-white">
          {lang === 'bn' ? tool.shortLabelBn : tool.shortLabelEn}
        </span>
        <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {lang === 'bn' ? tool.subtitleBn : tool.subtitleEn}
        </span>
      </button>
    );
  };

  const t = COPY[lang];

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-slate-50 pb-20 text-slate-900 md:pb-0 dark:bg-[#080C14] dark:text-slate-100">
      {/* Clean 3-Zone Sticky Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800/90 dark:bg-[#0B111E]/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
          {/* Left Zone: Drawer/Sidebar Trigger + Brand Mark */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label={lang === 'bn' ? 'সব টুলস মেনু খুলুন' : 'Open tools menu'}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 lg:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Menu className="h-4 w-4 shrink-0" />
              <span>{lang === 'bn' ? 'মেনু' : 'Menu'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((prev) => !prev)}
              aria-expanded={desktopSidebarOpen}
              aria-label={lang === 'bn' ? 'সাইডবার মেনু চালু/বন্ধ' : 'Toggle tools sidebar'}
              className="hidden min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 lg:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Menu className="h-4 w-4 shrink-0" />
              <span>{lang === 'bn' ? 'সব টুল' : 'All Tools'}</span>
            </button>

            {/* Brand Wordmark (10 clicks triggers hidden Admin Panel) */}
            <button
              type="button"
              onClick={handleLogoSecretClick}
              className="flex shrink-0 cursor-default select-none items-center gap-2 whitespace-nowrap text-left font-display text-lg font-extrabold tracking-tight text-slate-900 focus:outline-none dark:text-white"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs dark:bg-blue-600">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M7 5v14" />
                  <path d="M17 5l-7 7 7 7" />
                </svg>
              </span>
              <span>KitFlow</span>
            </button>
          </div>

          {/* Middle Zone: Tidy Single-Line Quick Navigation */}
          <nav
            aria-label={lang === 'bn' ? 'প্রধান টুল শর্টকাট' : 'Quick tool links'}
            className="hidden items-center gap-1 md:flex"
          >
            {TOP_NAV_ITEMS.map((item) => {
              const active = activeTool === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openTool(item.id)}
                  className={`relative min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  {lang === 'bn' ? item.labelBn : item.labelEn}
                </button>
              );
            })}
          </nav>

          {/* Right Zone: Find Tool Search + Primary CTA */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label={lang === 'bn' ? 'দ্রুত টুল খুঁজুন' : 'Find Tool'}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900 sm:px-3 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden xl:inline">
                {lang === 'bn' ? 'টুল খুঁজুন' : 'Find Tool'}
              </span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 lg:inline dark:border-slate-700 dark:bg-slate-950 dark:text-slate-400">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection('workspace')}
              className="inline-flex min-h-[38px] shrink-0 items-center justify-center whitespace-nowrap rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-700 sm:px-4"
            >
              {lang === 'bn' ? 'টুলস খুলুন' : 'Open Studio'}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[1680px] flex-1 items-start justify-center gap-3 px-1 sm:px-2.5 xl:gap-4 2xl:gap-6 2xl:px-6">
        <SideAdColumn side="left" lang={lang} />

        <main id="top" className="min-w-0 max-w-7xl flex-1">
          {/* Top Leaderboard Banner (same-domain static /ads/top-728x90.html & /ads/top-320x50.html) */}
          <div className="mx-auto max-w-7xl px-2.5 pt-2.5 pb-1 sm:px-6 lg:px-8 xl:px-2 2xl:px-4">
            <TopLeaderboardAd lang={lang} />
          </div>

          {/* Clean Homepage Hero, Search, Filter Chips & Equal Tool Card Grid */}
          <section
            id="home-tools"
            aria-label={lang === 'bn' ? 'কিটফ্লো টুলস ওভারভিউ' : 'KitFlow Overview & Tool Picker'}
            className="mx-auto max-w-7xl px-2.5 pt-4 pb-2 sm:px-6 lg:px-8 xl:px-2 2xl:px-4"
          >
            {/* Hero Intro & Compact Mobile/Desktop Controls */}
            <div className="kf-reveal rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold tracking-wider text-blue-700 uppercase dark:text-blue-400">
                    {lang === 'bn' ? '১০টি ফ্রি ব্রাউজার টুল' : '10 Free Browser Utilities'}
                  </p>
                  <h1 className="mt-1.5 text-balance text-2xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-3xl lg:text-4xl dark:text-white">
                    {lang === 'bn'
                      ? 'ছবি, PDF, QR ও দৈনন্দিন হিসাবের ফ্রি ব্রাউজার টুল।'
                      : 'Free browser tools for photos, PDFs, QR & daily math.'}
                  </h1>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {lang === 'bn'
                      ? 'সব কাজ সরাসরি আপনার ডিভাইসেই সম্পন্ন হয়—দ্রুত, নিরাপদ ও কোনো সাইনআপ ছাড়াই।'
                      : 'Fast, private utilities that run right in your browser with no signup required.'}
                  </p>
                </div>

                {/* Quick Language & Theme Toggle */}
                <div className="flex shrink-0 items-center gap-2">
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950">
                    <button
                      type="button"
                      onClick={() => setLang('en')}
                      className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        lang === 'en'
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => setLang('bn')}
                      className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                        lang === 'bn'
                          ? 'bg-blue-600 text-white shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      বাংলা
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsDark((d) => !d)}
                    aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
                    className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-amber-300 dark:hover:bg-slate-800"
                  >
                    {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Search Bar & Single-Row Mobile Filter Chips */}
              <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
                <label className="relative flex min-h-[44px] flex-1 items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 transition-colors focus-within:border-blue-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-500/15 dark:border-slate-800 dark:bg-slate-950 dark:focus-within:border-blue-500 dark:focus-within:bg-slate-950">
                  <Search className="mr-2.5 h-4 w-4 shrink-0 text-slate-400" />
                  <input
                    type="search"
                    value={homeSearch}
                    onChange={(e) => setHomeSearch(e.target.value)}
                    placeholder={
                      lang === 'bn' ? 'টুল খুঁজুন (যেমন: PDF, পাসপোর্ট, QR)...' : 'Search tools (PDF, Photo, QR, EMI)...'
                    }
                    aria-label={lang === 'bn' ? 'টুল খুঁজুন' : 'Search tools'}
                    className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
                  />
                  {homeSearch && (
                    <button
                      type="button"
                      onClick={() => setHomeSearch('')}
                      aria-label={lang === 'bn' ? 'সার্চ মুছুন' : 'Clear search'}
                      className="ml-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </label>

                <div
                  role="group"
                  aria-label={lang === 'bn' ? 'টুল ক্যাটাগরি ফিল্টার' : 'Filter tools by category'}
                  className="grid grid-cols-5 gap-1.5 sm:flex sm:shrink-0 sm:items-center sm:gap-2"
                >
                  {HOME_FILTER_CHIPS.map((chip) => {
                    const active = homeFilter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setHomeFilter(chip.id)}
                        aria-pressed={active}
                        className={`inline-flex min-h-[40px] min-w-0 items-center justify-center whitespace-nowrap rounded-xl border px-1.5 text-[11px] font-semibold transition-all sm:px-3.5 sm:text-xs ${
                          active
                            ? 'border-blue-600 bg-blue-600 text-white shadow-xs dark:border-blue-500 dark:bg-blue-600'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white'
                        }`}
                      >
                        {lang === 'bn' ? chip.labelBn : chip.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Section Header */}
            <div className="kf-reveal-delay-1 mt-5 mb-3 flex items-center justify-between gap-3 px-0.5">
              <div className="flex items-baseline gap-2">
                <h2 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl dark:text-white">
                  {isHomeFiltered
                    ? lang === 'bn'
                      ? 'খুঁজে পাওয়া টুলস'
                      : 'Matching Tools'
                    : lang === 'bn'
                      ? 'সব টুলস'
                      : 'All Tools'}
                </h2>
                <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  ({filteredHomeTools.length})
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (isHomeFiltered) {
                    setHomeFilter('all');
                    setHomeSearch('');
                  } else {
                    setMobileDrawerOpen(true);
                    scrollToSection('all-tools');
                  }
                }}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold text-blue-700 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/50"
              >
                <span>
                  {isHomeFiltered
                    ? lang === 'bn'
                      ? 'রিসেট করুন'
                      : 'Reset filter'
                    : lang === 'bn'
                      ? 'তালিকা দেখুন'
                      : 'See all'}
                </span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Equal-Height Tool Card Grid + Tidy Labelled 300x250 Ad */}
            {isHomeFiltered ? (
              <div className="kf-reveal-delay-2 space-y-4">
                {filteredHomeTools.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center dark:border-slate-700 dark:bg-slate-900">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                      {lang === 'bn' ? 'কোনো মিল পাওয়া যায়নি' : 'No matching tools found'}
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'bn'
                        ? 'অন্য কোনো নাম লিখে চেষ্টা করুন অথবা ফিল্টার রিসেট করুন।'
                        : 'Try another keyword or clear your active filter.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setHomeFilter('all');
                        setHomeSearch('');
                      }}
                      className="mt-3 inline-flex min-h-[38px] items-center rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
                    >
                      {lang === 'bn' ? 'সব টুল দেখান' : 'Show all 10 tools'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 lg:grid-cols-4">
                    {filteredHomeTools.map(renderHomeToolCard)}
                  </div>
                )}

                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <div className="border-b border-slate-100 bg-slate-50/75 px-3 py-1 text-center text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    SPONSORED
                  </div>
                  <div className="flex justify-center p-2.5 sm:p-3">
                    <ScaledBannerFrame
                      src="/ads/incontent-300x250.html"
                      title="Sponsored"
                      width={300}
                      height={250}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="kf-reveal-delay-2 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-3.5">
                  {homeTopTools.map(renderHomeToolCard)}
                </div>

                {/* Tidy Labelled Mid-Grid 300x250 Ad Slot */}
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900">
                  <div className="border-b border-slate-100 bg-slate-50/75 px-3 py-1 text-center text-[10px] font-semibold tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                    SPONSORED
                  </div>
                  <div className="flex justify-center p-2.5 sm:p-3">
                    <ScaledBannerFrame
                      src="/ads/incontent-300x250.html"
                      title="Sponsored"
                      width={300}
                      height={250}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5">
                  {homeBottomTools.map(renderHomeToolCard)}
                </div>
              </div>
            )}

            {/* Clean Free Suite Summary Strip */}
            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-blue-200/80 bg-gradient-to-r from-blue-600 to-sky-600 px-5 py-4 text-white shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-blue-800/60 dark:from-blue-700 dark:to-sky-700">
              <div className="flex items-start gap-3 sm:items-center">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15">
                  <Sparkles className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-base font-bold leading-tight">
                    {lang === 'bn' ? 'সব ১০টি টুল সম্পূর্ণ ফ্রি' : 'All 10 tools, free'}
                  </p>
                  <p className="mt-0.5 text-xs text-blue-50/95 sm:text-sm">
                    {lang === 'bn'
                      ? 'ছবি, PDF, QR, ইনভয়েস ও ক্যালকুলেটর—সরাসরি আপনার ব্রাউজারে।'
                      : 'Photo, PDF, QR, Invoice & daily calculators—right inside your browser.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => scrollToSection('workspace')}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-white px-4 py-2 text-xs font-bold text-blue-700 shadow-xs transition-colors hover:bg-blue-50"
              >
                <span>{lang === 'bn' ? 'ওয়ার্কস্পেস খুলুন' : 'Launch Workspace'}</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </section>

          {/* Tidy Labelled Smartlink Sponsored Banner */}
          <section
            aria-label="Sponsored"
            className="mx-auto max-w-7xl px-2.5 pt-2.5 sm:px-6 lg:px-8 xl:px-2 2xl:px-4"
          >
            <div className="smartlink-card flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/70 px-4 py-3 sm:flex-row sm:items-center dark:border-amber-900/60 dark:bg-amber-950/25">
              <div className="flex flex-wrap items-center gap-2 text-xs text-amber-950 dark:text-amber-100">
                <span className="inline-flex shrink-0 items-center rounded-md border border-amber-300/80 bg-amber-100 px-2 py-0.5 text-[10px] font-bold tracking-wider text-amber-800 uppercase dark:border-amber-700/70 dark:bg-amber-900/60 dark:text-amber-200">
                  Sponsored
                </span>
                <span className="leading-snug text-amber-900/90 dark:text-amber-200/90">
                  {lang === 'bn'
                    ? 'স্পনসরড: প্রথম ক্লিকে প্রতি সেশনে একবার একটি অফার খুলতে পারে।'
                    : 'First click may open a partner offer once per session.'}
                </span>
              </div>
              <a
                href="https://asiafilm.org/4/296b8abc121d3150c38de41e5bea7b25"
                target="_blank"
                rel="sponsored noopener"
                className="inline-flex min-h-[40px] w-full shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-amber-700 sm:w-auto dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400"
              >
                <span>{lang === 'bn' ? 'স্পনসরড অফার দেখুন' : 'View Sponsored Offer'}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </section>

          {/* Unified Utility Workbench */}
        <UtilityWorkspace
          lang={lang}
          onLangChange={setLang}
          isDark={isDark}
          onToggleDark={() => setIsDark((d) => !d)}
          monetization={monetization}
          adUnits={adUnits}
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          mobileDrawerOpen={mobileDrawerOpen}
          onCloseMobileDrawer={() => setMobileDrawerOpen(false)}
          desktopSidebarOpen={desktopSidebarOpen}
        />

        {/* Grouped Tool Directory, How It Works & FAQ */}
        <SeoDirectorySection
          lang={lang}
          activeTool={activeTool}
          onSelectTool={openTool}
        />

          {/* Footer Rectangle Ad Stack */}
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 xl:px-2 2xl:px-4 [&:not(:empty)]:py-6">
            <AdZoneStack
              zone="footer_rectangle"
              legacySlot={monetization.slots.footer_rectangle}
              adUnits={adUnits}
            />
          </div>
        </main>

        <SideAdColumn side="right" lang={lang} />
      </div>

      {/* Structured, Readable Professional Footer */}
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B111E]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            {/* Brand Summary */}
            <div className="md:col-span-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-blue-600">
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M7 5v14" />
                    <path d="M17 5l-7 7 7 7" />
                  </svg>
                </span>
                <span className="font-display text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                  KitFlow
                </span>
              </div>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {t.footer.tagline}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                <a
                  href="#how-it-works"
                  className="hover:text-blue-700 hover:underline dark:hover:text-blue-400"
                >
                  {lang === 'bn' ? 'কিভাবে কাজ করে' : 'How it works'}
                </a>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <a
                  href="#faq"
                  className="hover:text-blue-700 hover:underline dark:hover:text-blue-400"
                >
                  {lang === 'bn' ? 'সাধারণ প্রশ্ন' : 'FAQ'}
                </a>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <a
                  href="#all-tools"
                  className="hover:text-blue-700 hover:underline dark:hover:text-blue-400"
                >
                  {lang === 'bn' ? 'সব ১০টি টুল' : 'All 10 Tools'}
                </a>
              </div>
            </div>

            {/* Footer Tool Links Column 1 */}
            <div className="md:col-span-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'ছবি, মিডিয়া ও ডকুমেন্ট' : 'Media & Documents'}
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {FOOTER_MEDIA_DOCS.map((id) => {
                  const tool = toolById.get(id);
                  if (!tool) return null;
                  return (
                    <li key={id}>
                      <a
                        href={`?tool=${id}#workspace`}
                        onClick={(e) => {
                          e.preventDefault();
                          openTool(id);
                        }}
                        className="text-slate-700 transition-colors hover:text-blue-700 hover:underline dark:text-slate-300 dark:hover:text-blue-400"
                      >
                        {lang === 'bn' ? tool.titleBn : tool.titleEn}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Footer Tool Links Column 2 */}
            <div className="md:col-span-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'ব্যবসা ও ক্যালকুলেটর' : 'Business & Calculators'}
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {FOOTER_BIZ_CALC.map((id) => {
                  const tool = toolById.get(id);
                  if (!tool) return null;
                  return (
                    <li key={id}>
                      <a
                        href={`?tool=${id}#workspace`}
                        onClick={(e) => {
                          e.preventDefault();
                          openTool(id);
                        }}
                        className="text-slate-700 transition-colors hover:text-blue-700 hover:underline dark:text-slate-300 dark:hover:text-blue-400"
                      >
                        {lang === 'bn' ? tool.titleBn : tool.titleEn}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Footer Tool Links Column 3 */}
            <div className="md:col-span-2">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {lang === 'bn' ? 'টেক্সট ও সিকিউরিটি' : 'Text & Security'}
              </p>
              <ul className="mt-3 space-y-2 text-sm">
                {FOOTER_TEXT_SEC.map((id) => {
                  const tool = toolById.get(id);
                  if (!tool) return null;
                  return (
                    <li key={id}>
                      <a
                        href={`?tool=${id}#workspace`}
                        onClick={(e) => {
                          e.preventDefault();
                          openTool(id);
                        }}
                        className="text-slate-700 transition-colors hover:text-blue-700 hover:underline dark:text-slate-300 dark:hover:text-blue-400"
                      >
                        {lang === 'bn' ? tool.titleBn : tool.titleEn}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-4 border-t border-slate-200 pt-6 sm:flex-row sm:items-center dark:border-slate-800">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t.footer.copyright}
            </p>
            <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <button
                type="button"
                onClick={() => setLegalDoc('privacy')}
                className="hover:text-blue-700 hover:underline dark:hover:text-blue-400"
              >
                {t.footer.privacy}
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('terms')}
                className="hover:text-blue-700 hover:underline dark:hover:text-blue-400"
              >
                {t.footer.terms}
              </button>
              <button
                type="button"
                onClick={() => setLegalDoc('dmca')}
                className="hover:text-blue-700 hover:underline dark:hover:text-blue-400"
              >
                {t.footer.dmca}
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Single Mobile Bottom Navigation Bar (Home · Tools · Search · Photo · Menu) */}
      <nav
        aria-label="Mobile navigation"
        className="kf-bottom-safe fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200/90 bg-white/95 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-[#0B111E]/95 dark:shadow-[0_-4px_20px_rgba(0,0,0,0.35)]"
      >
        <button
          type="button"
          onClick={() => {
            setActiveMobileTab('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
            activeMobileTab === 'home'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {activeMobileTab === 'home' && (
            <span className="absolute top-0 h-[3px] w-7 rounded-b-full bg-blue-600 dark:bg-blue-400" />
          )}
          <Home className="h-[21px] w-[21px]" strokeWidth={activeMobileTab === 'home' ? 2.2 : 1.8} />
          <span className="max-w-[64px] truncate">{lang === 'bn' ? 'হোম' : 'Home'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveMobileTab('tools');
            scrollToSection('home-tools');
          }}
          className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
            activeMobileTab === 'tools'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {activeMobileTab === 'tools' && (
            <span className="absolute top-0 h-[3px] w-7 rounded-b-full bg-blue-600 dark:bg-blue-400" />
          )}
          <LayoutGrid
            className="h-[21px] w-[21px]"
            strokeWidth={activeMobileTab === 'tools' ? 2.2 : 1.8}
          />
          <span className="max-w-[64px] truncate">{lang === 'bn' ? 'টুলস' : 'Tools'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveMobileTab('search');
            setCommandOpen(true);
          }}
          className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
            commandOpen || activeMobileTab === 'search'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {(commandOpen || activeMobileTab === 'search') && (
            <span className="absolute top-0 h-[3px] w-7 rounded-b-full bg-blue-600 dark:bg-blue-400" />
          )}
          <Search
            className="h-[21px] w-[21px]"
            strokeWidth={commandOpen || activeMobileTab === 'search' ? 2.2 : 1.8}
          />
          <span className="max-w-[64px] truncate">{lang === 'bn' ? 'খুঁজুন' : 'Search'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveMobileTab('photo');
            openTool('image');
          }}
          className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
            activeMobileTab === 'photo'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {activeMobileTab === 'photo' && (
            <span className="absolute top-0 h-[3px] w-7 rounded-b-full bg-blue-600 dark:bg-blue-400" />
          )}
          <ImageIcon
            className="h-[21px] w-[21px]"
            strokeWidth={activeMobileTab === 'photo' ? 2.2 : 1.8}
          />
          <span className="max-w-[64px] truncate">{lang === 'bn' ? 'ছবি' : 'Photo'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveMobileTab('menu');
            setMobileDrawerOpen(true);
          }}
          aria-expanded={mobileDrawerOpen}
          className={`relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
            mobileDrawerOpen || activeMobileTab === 'menu'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {(mobileDrawerOpen || activeMobileTab === 'menu') && (
            <span className="absolute top-0 h-[3px] w-7 rounded-b-full bg-blue-600 dark:bg-blue-400" />
          )}
          <Menu
            className="h-[21px] w-[21px]"
            strokeWidth={mobileDrawerOpen || activeMobileTab === 'menu' ? 2.2 : 1.8}
          />
          <span className="max-w-[64px] truncate">{lang === 'bn' ? 'মেনু' : 'Menu'}</span>
        </button>
      </nav>

      {/* Quick Command Tool Finder Modal (Ctrl/Cmd + K) */}
      {commandOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'bn' ? 'দ্রুত টুল সার্চ' : 'Quick tool finder'}
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 p-4 pt-16 backdrop-blur-xs sm:pt-24"
          onClick={() => setCommandOpen(false)}
        >
          <div
            className="kf-modal-panel w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
              <Search className="h-4 w-4 shrink-0 text-slate-400" />
              <input
                ref={commandInputRef}
                type="search"
                value={commandQuery}
                onChange={(e) => setCommandQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && commandResults.length > 0) {
                    openTool(commandResults[0].id);
                  }
                }}
                placeholder={
                  lang === 'bn'
                    ? 'যেমন: পাসপোর্ট, PDF, ইনভয়েস, EMI, QR, বয়স...'
                    : 'Jump to tool (e.g. Passport, PDF, Invoice, EMI, QR, Age)...'
                }
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
              />
              <button
                type="button"
                onClick={() => setCommandOpen(false)}
                aria-label="Close"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[360px] overflow-y-auto p-2.5">
              {commandResults.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'bn' ? 'কোনো টুল পাওয়া যায়নি' : 'No matching tool found.'}
                </p>
              ) : (
                <div className="space-y-1">
                  {commandResults.map((tool) => {
                    const active = tool.id === activeTool;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onClick={() => openTool(tool.id)}
                        className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                          active
                            ? tool.activeRowClass
                            : 'hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <span
                          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tool.iconBoxClass}`}
                        >
                          {tool.icon}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                            {lang === 'bn' ? tool.titleBn : tool.titleEn}
                          </span>
                          <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'bn' ? tool.subtitleBn : tool.subtitleEn}
                          </span>
                        </span>
                        <span className="hidden text-[11px] font-medium text-slate-500 sm:inline dark:text-slate-400">
                          {lang === 'bn' ? tool.categoryBn : tool.categoryEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <GlobalAdScripts monetization={monetization} adUnits={adUnits} />

      {/* Hidden Admin Panel Modal (triggered only by 10 clicks on the KitFlow brand logo) */}
      <AdminPanelModal
        isOpen={adminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        user={authUser}
        lang={lang}
        currentSettings={monetization}
        adUnits={adUnits}
      />

      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />
    </div>
  );
}
