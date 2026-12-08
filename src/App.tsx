import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Calculator, FileText, Image as ImageIcon, QrCode } from 'lucide-react';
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

  const logoClickCountRef = useRef(0);
  const logoResetTimerRef = useRef<number | null>(null);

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
    const el = document.getElementById('workspace');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const t = COPY[lang];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 pb-14 text-slate-900 md:pb-0 dark:bg-[#090D16] dark:text-slate-100">
      {/* Top Bar Contract: Strict 3 zones separated by gap-8 */}
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0C1220]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line brand wordmark (10 clicks opens hidden Admin Panel) */}
          <button
            type="button"
            onClick={handleLogoSecretClick}
            className="flex cursor-default select-none items-center gap-2.5 text-left text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus:outline-none dark:text-white"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-blue-700 text-xs font-bold text-white dark:bg-blue-600">
              K
            </span>
            <span>KitFlow</span>
          </button>

          {/* Zone 2: 4 concise single-line nav actions */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex dark:text-slate-300"
          >
            <button
              type="button"
              onClick={() => openTool('image')}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
            >
              {lang === 'bn' ? 'ছবি ও মিডিয়া' : 'Photo & Media'}
            </button>
            <button
              type="button"
              onClick={() => openTool('pdf')}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
            >
              {lang === 'bn' ? 'PDF ও ডকুমেন্ট' : 'PDF Studio'}
            </button>
            <button
              type="button"
              onClick={() => openTool('qr')}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
            >
              {lang === 'bn' ? 'QR কোড' : 'QR Studio'}
            </button>
            <button
              type="button"
              onClick={() => openTool('calculators')}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 dark:hover:text-white"
            >
              {lang === 'bn' ? 'হিসাব ও টেক্সট' : 'Calc & Text'}
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => openTool('invoice')}
              className="inline-flex min-h-[38px] items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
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

      {/* Mobile Bottom Navigation Bar (<= 56px height, zero admin/ad links) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-sm md:hidden dark:border-slate-800 dark:bg-[#0C1220]/95"
      >
        <button
          type="button"
          onClick={() => openTool('image')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'image' || activeTool === 'video' || activeTool === 'yt-thumb'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <ImageIcon className="h-4 w-4" />
          <span className="max-w-[72px] truncate">{lang === 'bn' ? 'ছবি/মিডিয়া' : 'Media'}</span>
        </button>
        <button
          type="button"
          onClick={() => openTool('pdf')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'pdf' || activeTool === 'invoice'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <FileText className="h-4 w-4" />
          <span className="max-w-[72px] truncate">{lang === 'bn' ? 'PDF/বিল' : 'PDF/Biz'}</span>
        </button>
        <button
          type="button"
          onClick={() => openTool('qr')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'qr'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <QrCode className="h-4 w-4" />
          <span className="max-w-[72px] truncate">{lang === 'bn' ? 'QR কোড' : 'QR'}</span>
        </button>
        <button
          type="button"
          onClick={() => openTool('calculators')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
            activeTool === 'calculators' || activeTool === 'text' || activeTool === 'password'
              ? 'text-blue-700 dark:text-blue-400'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          <Calculator className="h-4 w-4" />
          <span className="max-w-[72px] truncate">{lang === 'bn' ? 'হিসাব' : 'Calc'}</span>
        </button>
      </nav>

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
