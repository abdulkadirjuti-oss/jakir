import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Cake, FileText, Image as ImageIcon, Menu, QrCode, Search, X } from 'lucide-react';
import { COPY } from './i18n';
import type { AdUnit, Language, MonetizationSettings } from './types';
import {
  DEFAULT_MONETIZATION,
  mergeWithDefaultMonetization,
} from './defaultMonetization';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebase';
import {
  TOOL_CATALOG,
  UtilityWorkspace,
  type ActiveToolId,
} from './components/UtilityWorkspace';
import { SeoDirectorySection } from './components/SeoDirectorySection';
import { AdZoneStack } from './components/AdSlotRenderer';
import { AdminPanelModal } from './components/AdminPanelModal';
import { GlobalAdScripts } from './components/GlobalAdScripts';
import { LegalModal, type LegalDocType } from './components/LegalModal';
import { syncDocumentSeo } from './seo';

const VALID_TOOL_IDS = new Set<string>(TOOL_CATALOG.map((t) => t.id));

const TOP_NAV_ITEMS: Array<{ id: ActiveToolId; labelEn: string; labelBn: string }> = [
  { id: 'image', labelEn: 'Photo', labelBn: 'ছবি' },
  { id: 'live-translate', labelEn: 'Live Translate', labelBn: 'লাইভ অনুবাদ' },
  { id: 'live-voice', labelEn: 'Voice AI', labelBn: 'ভয়েস AI' },
  { id: 'pdf', labelEn: 'PDF', labelBn: 'PDF' },
  { id: 'invoice', labelEn: 'Invoice', labelBn: 'ইনভয়েস' },
  { id: 'qr', labelEn: 'QR', labelBn: 'QR' },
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

export default function App() {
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
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'site_config/ads');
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
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'ad_units');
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

  const openTool = (tool: ActiveToolId) => {
    setActiveTool(tool);
    setCommandOpen(false);
    const el = document.getElementById('workspace');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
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
        tool.keywords.includes(q)
    );
  }, [commandQuery]);

  const t = COPY[lang];

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-slate-50 via-indigo-50/25 to-slate-50 pb-14 text-slate-900 md:pb-0 dark:from-[#080C16] dark:via-[#0B1222] dark:to-[#080C16] dark:text-slate-100">
      {/* Subtle Top Gradient Accent Strip */}
      <div className="h-1 w-full bg-gradient-to-r from-blue-600 via-violet-600 to-rose-500" />

      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#0C1220]/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Left Zone: Sidebar Menu Toggle + Brand Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label={lang === 'bn' ? 'সব টুলস মেনু খুলুন' : 'Open tools menu'}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 lg:hidden dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
            >
              <Menu className="h-4 w-4" />
              <span>{lang === 'bn' ? 'মেনু' : 'Menu'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDesktopSidebarOpen((prev) => !prev)}
              aria-expanded={desktopSidebarOpen}
              aria-label={lang === 'bn' ? 'সাইডবার মেনু চালু/বন্ধ' : 'Toggle tools sidebar'}
              className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-800 transition-colors hover:bg-indigo-100 lg:inline-flex dark:border-indigo-900/60 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
            >
              <Menu className="h-4 w-4" />
              <span>{lang === 'bn' ? 'টুলস মেনু' : 'Tools Menu'}</span>
            </button>

            {/* Single-line brand wordmark (10 clicks opens hidden Admin Panel) */}
            <button
              type="button"
              onClick={handleLogoSecretClick}
              className="flex cursor-default select-none items-center gap-2 text-left text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus:outline-none dark:text-white"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-xs font-bold text-white shadow-xs">
                K
              </span>
              <span>KitFlow</span>
            </button>
          </div>

          {/* Middle Zone: Clean Single-Line Text Quick Nav */}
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
                  className={`relative min-h-[38px] rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-indigo-50/80 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                  }`}
                >
                  {lang === 'bn' ? item.labelBn : item.labelEn}
                </button>
              );
            })}
          </nav>

          {/* Right Zone: Command Search + Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label={lang === 'bn' ? 'দ্রুত টুল খুঁজুন' : 'Quick tool search'}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-white hover:text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:text-white"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {lang === 'bn' ? 'খুঁজুন' : 'Find Tool'}
              </span>
              <kbd className="hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 lg:inline dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => openTool('invoice')}
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:from-blue-700 hover:to-indigo-700 whitespace-nowrap shrink-0 sm:px-4"
            >
              {lang === 'bn' ? 'ইনভয়েস PDF' : 'New Invoice'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Top Leaderboard Ad Stack */}
        <div className="mx-auto max-w-7xl px-4 pt-4 sm:px-6 lg:px-8">
          <AdZoneStack
            zone="top_leaderboard"
            legacySlot={monetization.slots.top_leaderboard}
            adUnits={adUnits}
            compact
          />
        </div>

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

        {/* Semantic Tool Directory & FAQ for Search Indexing */}
        <SeoDirectorySection
          lang={lang}
          activeTool={activeTool}
          onSelectTool={openTool}
        />

        {/* Footer Rectangle Ad Stack */}
        <div className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
          <AdZoneStack
            zone="footer_rectangle"
            legacySlot={monetization.slots.footer_rectangle}
            adUnits={adUnits}
          />
        </div>
      </main>

      {/* Quiet Footer with Compliance Links */}
      <footer className="border-t border-slate-200 bg-white py-6 dark:border-slate-800 dark:bg-[#0C1220]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">KitFlow</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t.footer.copyright}</p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-slate-900 hover:underline dark:hover:text-white"
            >
              {t.footer.privacy}
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-slate-900 hover:underline dark:hover:text-white"
            >
              {t.footer.terms}
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('dmca')}
              className="hover:text-slate-900 hover:underline dark:hover:text-white"
            >
              {t.footer.dmca}
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar: Color-Coded Quick Tools + Sidebar Menu Button */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-5 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-[#0C1220]/95"
      >
        <button
          type="button"
          onClick={() => openTool('image')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'image'
              ? 'text-indigo-700 dark:text-indigo-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {activeTool === 'image' && (
            <span className="absolute top-0 h-0.5 w-6 rounded-full bg-indigo-600 dark:bg-indigo-400" />
          )}
          <ImageIcon className="h-4 w-4" />
          <span className="max-w-[64px] truncate">{lang === 'bn' ? 'ছবি' : 'Photo'}</span>
        </button>
        <button
          type="button"
          onClick={() => openTool('pdf')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'pdf'
              ? 'text-violet-700 dark:text-violet-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {activeTool === 'pdf' && (
            <span className="absolute top-0 h-0.5 w-6 rounded-full bg-violet-600 dark:bg-violet-400" />
          )}
          <FileText className="h-4 w-4" />
          <span className="max-w-[64px] truncate">PDF</span>
        </button>
        <button
          type="button"
          onClick={() => openTool('qr')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'qr'
              ? 'text-emerald-700 dark:text-emerald-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {activeTool === 'qr' && (
            <span className="absolute top-0 h-0.5 w-6 rounded-full bg-emerald-600 dark:bg-emerald-400" />
          )}
          <QrCode className="h-4 w-4" />
          <span className="max-w-[64px] truncate">QR</span>
        </button>
        <button
          type="button"
          onClick={() => openTool('age-calculator')}
          className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'age-calculator'
              ? 'text-rose-600 dark:text-rose-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {activeTool === 'age-calculator' && (
            <span className="absolute top-0 h-0.5 w-6 rounded-full bg-rose-600 dark:bg-rose-400" />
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
                    ? 'যেমন: পাসপোর্ট, PDF, EMI, QR, বয়স...'
                    : 'Jump to tool (e.g. Passport, PDF, EMI, QR, Age)...'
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
                <p className="py-8 text-center text-xs text-slate-500">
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
                        <span className="hidden text-[11px] font-medium text-slate-400 sm:inline">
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
