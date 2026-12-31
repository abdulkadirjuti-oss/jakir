import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Cake, Crown, FileText, Folder, Home, KeyRound, Image as ImageIcon, LayoutGrid, Menu, QrCode, Search, Type, User, Video, X, Youtube } from 'lucide-react';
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
import { HeroSection } from './components/HeroSection';
import {
  TOOL_CATALOG,
  UtilityWorkspace,
  type ActiveToolId,
} from './components/UtilityWorkspace';
import { SeoDirectorySection } from './components/SeoDirectorySection';
import { AdZoneStack } from './components/AdSlotRenderer';
import { SideAdColumn, TopLeaderboardAd } from './components/SideAdColumns';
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

function useSmartlinkPopunder() { useEffect(() => {const KEY = 'kitflow_smartlink_once_v1';try { if (sessionStorage.getItem(KEY)) return; } catch { return; }const onClick = (e: MouseEvent) => {const t = e.target as HTMLElement;if (t.closest('a,input,textarea,select')) return;if (t.closest('[role="dialog"]')) return;const btn = t.closest('button');if (btn && /download|save/i.test(btn.textContent || '')) return;try { sessionStorage.setItem(KEY, '1'); } catch {}document.removeEventListener('click', onClick, true);window.open('https://asiafilm.org/4/296b8abc121d3150c38de41e5bea7b25','_blank', 'noopener,noreferrer'); };document.addEventListener('click', onClick, true);return () => document.removeEventListener('click', onClick, true);}, []); } export default function App() {
  useSmartlinkPopunder(); const [lang, setLang] = useState<Language>(() => {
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

  const t = COPY[lang];

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-slate-50 pb-14 text-slate-900 md:pb-0 dark:bg-[#080C14] dark:text-slate-100">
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
          <div className="mx-auto max-w-7xl px-0.5 pt-2 pb-1 sm:px-6 lg:px-8 xl:px-2 2xl:px-4">
            <TopLeaderboardAd lang={lang} />
          </div>

        {/* High-Clarity Hero & Interactive Quick Tool Picker */}
        <section className="kf-home"><div className="kf-topbar"><span className="kf-logo">K</span><div><strong>KitFlow Studio</strong><small>All tools in one place</small></div><button className="kf-bell" aria-label="Search tools" onClick={()=>setCommandOpen(true)}><Search /></button></div><h1>Free browser tools for photos, PDFs, QR & daily math.</h1><label className="kf-search"><Search /><input placeholder="Search tools..." onChange={(e)=>{const q=e.target.value.toLowerCase();document.querySelectorAll('.kf-card').forEach((c)=>{const el=c as HTMLElement;el.style.display=el.textContent?.toLowerCase().includes(q)?'':'none';});}} /></label><div className="kf-chips"><button className="kf-chip" onClick={()=>{const ks='photo,pdf,qr,invoice,video,yt,age,emi,word,password'.split(',');document.querySelectorAll('.kf-card').forEach((c)=>{const el=c as HTMLElement;el.style.display=ks.some(k=>el.textContent?.toLowerCase().includes(k))?'':'none';});}}>All</button><button className="kf-chip" onClick={()=>{const ks='pdf,invoice'.split(',');document.querySelectorAll('.kf-card').forEach((c)=>{const el=c as HTMLElement;el.style.display=ks.some(k=>el.textContent?.toLowerCase().includes(k))?'':'none';});}}>PDF</button><button className="kf-chip" onClick={()=>{const ks='photo,video,yt'.split(',');document.querySelectorAll('.kf-card').forEach((c)=>{const el=c as HTMLElement;el.style.display=ks.some(k=>el.textContent?.toLowerCase().includes(k))?'':'none';});}}>Image</button><button className="kf-chip" onClick={()=>{const ks='qr'.split(',');document.querySelectorAll('.kf-card').forEach((c)=>{const el=c as HTMLElement;el.style.display=ks.some(k=>el.textContent?.toLowerCase().includes(k))?'':'none';});}}>QR</button><button className="kf-chip" onClick={()=>{const ks='pdf,invoice,video'.split(',');document.querySelectorAll('.kf-card').forEach((c)=>{const el=c as HTMLElement;el.style.display=ks.some(k=>el.textContent?.toLowerCase().includes(k))?'':'none';});}}>Convert</button></div><div className="kf-adcard"><span>SPONSORED</span><iframe title="Sponsored" src="/ads/top-320x50.html" width={320} height={50} /></div><div className="kf-row"><h2>All Tools</h2><button className="kf-chip" onClick={()=>setMobileDrawerOpen(true)}>See All ›</button></div><div className="kf-grid"><button className="kf-card" onClick={()=>openTool('image')}><i><ImageIcon /></i><b>Photo & Passport</b><small>Image tools</small></button><button className="kf-card" onClick={()=>openTool('pdf')}><i><FileText /></i><b>PDF Studio</b><small>Merge & split</small></button><button className="kf-card" onClick={()=>openTool('qr')}><i><QrCode /></i><b>QR Studio</b><small>Create QR codes</small></button><button className="kf-card" onClick={()=>openTool('invoice')}><i><Folder /></i><b>Invoice & Memo</b><small>A4 bills</small></button></div><div className="kf-adcard"><span>SPONSORED</span><iframe title="Sponsored" src="/ads/incontent-300x250.html" width={300} height={250} /></div><div className="kf-grid"><button className="kf-card" onClick={()=>openTool('video')}><i><Video /></i><b>Video & Audio</b><small>Frames & WAV</small></button><button className="kf-card" onClick={()=>openTool('yt-thumb')}><i><Youtube /></i><b>YT Thumbnails</b><small>HD download</small></button><button className="kf-card" onClick={()=>openTool('age-calculator')}><i><Cake /></i><b>Age Calculator</b><small>Exact age</small></button><button className="kf-card" onClick={()=>openTool('calculators')}><i><LayoutGrid /></i><b>EMI & BMI</b><small>Finance suite</small></button><button className="kf-card" onClick={()=>openTool('text')}><i><Type /></i><b>Word & Text</b><small>Text studio</small></button><button className="kf-card" onClick={()=>openTool('password')}><i><KeyRound /></i><b>Password & Keys</b><small>Secure generator</small></button></div><div className="kf-premium"><strong>All 10 tools, free</strong><span>Photo, PDF, QR and more in your browser</span></div><nav className="kf-bottomnav"><button className="kf-nav-active" onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}><Home /><span>Home</span></button><button onClick={()=>setMobileDrawerOpen(true)}><LayoutGrid /><span>Tools</span></button><button onClick={()=>setCommandOpen(true)}><Search /><span>Search</span></button><button onClick={()=>openTool('image')}><ImageIcon /><span>Photo</span></button><button onClick={()=>setMobileDrawerOpen(true)}><Menu /><span>Menu</span></button></nav></section> <HeroSection lang={lang}
          onLangChange={setLang}
          isDark={isDark}
          onToggleDark={() => setIsDark((d) => !d)}
          activeTool={activeTool}
          onSelectTool={openTool}
        />

        <section aria-label="Sponsored" className="mx-auto max-w-7xl px-4 pt-2 sm:px-6"><div className="smartlink-card flex flex-col items-center justify-between gap-3 px-4 py-3"><span className="mr-2 rounded-full bg-amber-200 px-2 py-0.5 font-bold">Sponsored</span><span>Sponsored: first click may open an offer once per session.</span><a href="https://asiafilm.org/4/296b8abc121d3150c38de41e5bea7b25" target="_blank" rel="sponsored noopener" className="inline-flex min-h-11 shrink-0 items-center justify-center"><span className="rounded-xl bg-amber-500 px-5 py-2.5"><span className="text-sm font-bold text-white">View Sponsored Offer</span></span></a></div></section> {/* Unified Utility Workbench */}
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

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-[#0B111E]/95"
      >
        <button
          type="button"
          onClick={() => openTool('image')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'image'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {activeTool === 'image' && (
            <span className="absolute top-0 h-0.5 w-6 rounded-full bg-blue-600 dark:bg-blue-400" />
          )}
          <ImageIcon className="h-4 w-4" />
          <span className="max-w-[64px] truncate">{lang === 'bn' ? 'ছবি' : 'Photo'}</span>
        </button>
        <button
          type="button"
          onClick={() => openTool('pdf')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'pdf'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {activeTool === 'pdf' && (
            <span className="absolute top-0 h-0.5 w-6 rounded-full bg-blue-600 dark:bg-blue-400" />
          )}
          <FileText className="h-4 w-4" />
          <span className="max-w-[64px] truncate">PDF</span>
        </button>
        <button
          type="button"
          onClick={() => openTool('qr')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'qr'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {activeTool === 'qr' && (
            <span className="absolute top-0 h-0.5 w-6 rounded-full bg-blue-600 dark:bg-blue-400" />
          )}
          <QrCode className="h-4 w-4" />
          <span className="max-w-[64px] truncate">QR</span>
        </button>
        <button
          type="button"
          onClick={() => openTool('age-calculator')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'age-calculator'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {activeTool === 'age-calculator' && (
            <span className="absolute top-0 h-0.5 w-6 rounded-full bg-blue-600 dark:bg-blue-400" />
          )}
          <Cake className="h-4 w-4" />
          <span className="max-w-[64px] truncate">{lang === 'bn' ? 'বয়স' : 'Age'}</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-expanded={mobileDrawerOpen}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
            mobileDrawerOpen
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-800 dark:text-slate-200'
          }`}
        >
          <Menu className="h-4 w-4" />
          <span className="max-w-[64px] truncate">{lang === 'bn' ? 'সব মেনু' : 'Menu'}</span>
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
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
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
