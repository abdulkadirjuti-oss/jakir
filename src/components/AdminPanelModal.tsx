import React, { useEffect, useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Check,
  Copy,
  Loader2,
  Lock,
  LogOut,
  PowerOff,
  RotateCcw,
  Save,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import { COPY } from '../i18n';
import { DEFAULT_MONETIZATION } from '../defaultMonetization';
import type { AdSlotConfig, AdSlotId, AdSlotMode, Language, MonetizationSettings } from '../types';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  lang: Language;
  currentSettings: MonetizationSettings;
}

const SLOT_ORDER: AdSlotId[] = [
  'top_leaderboard',
  'tool_top_banner',
  'sidebar_skyscraper',
  'in_feed_native',
  'pre_download_modal',
  'footer_rectangle',
];

const ADSTERRA_HEIGHT_PRESETS = [
  { label: '728×90 Leaderboard', height: 90 },
  { label: '320×50 Mobile Banner', height: 50 },
  { label: '468×60 Classic Banner', height: 60 },
  { label: '300×250 Rectangle', height: 250 },
  { label: 'Native Banner (220px)', height: 220 },
  { label: '160×600 Skyscraper', height: 600 },
] as const;

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  user,
  lang,
  currentSettings,
}) => {
  const t = COPY[lang].adStudio;

  const [draft, setDraft] = useState<MonetizationSettings>(currentSettings);
  const [activeSlotId, setActiveSlotId] = useState<AdSlotId>('top_leaderboard');
  const [adminTab, setAdminTab] = useState<'slots' | 'global' | 'calculator' | 'playbook'>('slots');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle');
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [copiedAdsTxt, setCopiedAdsTxt] = useState(false);

  // Revenue Estimator state
  const [dailyVisitors, setDailyVisitors] = useState<number>(15000);
  const [downloadsPerVisit, setDownloadsPerVisit] = useState<number>(2);
  const [ecpmRate, setEcpmRate] = useState<number>(2.8);

  useEffect(() => {
    if (isOpen) {
      setDraft(currentSettings);
      setSaveStatus('idle');
      setSaveErrorMsg(null);
      setAuthError(null);
    }
  }, [isOpen, currentSettings]);

  if (!isOpen) return null;

  const isAuthorizedAdmin =
    Boolean(user) &&
    user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
    Boolean(user?.emailVerified);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  };

  const activeSlot = draft.slots[activeSlotId];
  const activeSlotsCount =
    SLOT_ORDER.filter((id) => draft.slots[id].mode !== 'off').length +
    (draft.socialBarEnabled ? 1 : 0) +
    (draft.popunderEnabled ? 1 : 0);

  const updateSlot = (patch: Partial<AdSlotConfig>) => {
    setDraft((prev) => ({
      ...prev,
      slots: {
        ...prev.slots,
        [activeSlotId]: {
          ...prev.slots[activeSlotId],
          ...patch,
        },
      },
    }));
  };

  const handleDisableAllAds = () => {
    setDraft((prev) => {
      const nextSlots = { ...prev.slots };
      for (const id of SLOT_ORDER) {
        nextSlots[id] = { ...nextSlots[id], mode: 'off' };
      }
      return {
        ...prev,
        socialBarEnabled: false,
        popunderEnabled: false,
        slots: nextSlots,
      };
    });
  };

  const handleSaveToBackend = async () => {
    if (!user?.email || !isAuthorizedAdmin) return;
    setSaving(true);
    setSaveStatus('idle');
    setSaveErrorMsg(null);
    try {
      await setDoc(doc(db, 'site_config', 'ads'), {
        preDownloadCountdownSec: draft.preDownloadCountdownSec,
        socialBarEnabled: draft.socialBarEnabled,
        socialBarCode: draft.socialBarCode,
        popunderEnabled: draft.popunderEnabled,
        popunderCode: draft.popunderCode,
        slots: draft.slots,
        updatedBy: user.email,
        updatedAt: serverTimestamp(),
      });
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } catch (err) {
      setSaveStatus('error');
      setSaveErrorMsg(err instanceof Error ? err.message : 'Failed to save to backend.');
      try {
        handleFirestoreError(err, OperationType.WRITE, 'site_config/ads');
      } catch {
        // already logged by handleFirestoreError; keep UI message visible
      }
    } finally {
      setSaving(false);
    }
  };

  const dailyImpressions =
    dailyVisitors * Math.max(1, downloadsPerVisit) * Math.max(1, activeSlotsCount);
  const dailyUsd = (dailyImpressions / 1000) * ecpmRate;
  const monthlyUsd = dailyUsd * 30;
  const yearlyUsd = dailyUsd * 365;
  const monthlyBdt = monthlyUsd * 120;

  const publisherId =
    draft.slots.top_leaderboard.adsenseClient.trim() ||
    draft.slots.in_feed_native.adsenseClient.trim() ||
    'ca-pub-0000000000000000';
  const cleanPubNumeric = publisherId.replace(/^ca-/, '');
  const adsTxtContent = `google.com, ${cleanPubNumeric}, DIRECT, f08c47fec0942fa0`;

  const handleCopyAdsTxt = async () => {
    try {
      await navigator.clipboard.writeText(adsTxtContent);
      setCopiedAdsTxt(true);
      setTimeout(() => setCopiedAdsTxt(false), 2000);
    } catch {
      // ignore
    }
  };

  const modeLabels: Array<{ value: AdSlotMode; label: string }> = [
    { value: 'off', label: lang === 'bn' ? 'বন্ধ (Off)' : 'Off' },
    { value: 'adsterra', label: 'Adsterra' },
    { value: 'sponsor', label: t.modeSponsor },
    { value: 'adsense', label: t.modeAdsense },
    { value: 'custom', label: t.modeCustom },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Admin Ad Manager"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 backdrop-blur-xs"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-blue-700 dark:text-blue-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              KitFlow · Adsterra &amp; Monetization Ad Manager
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {user && (
              <button
                type="button"
                onClick={handleSignOut}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Admin Panel"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {/* Gate 1: Not Signed In */}
          {!user && (
            <div className="mx-auto max-w-md py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
                <Lock className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                Administrator Sign-In Required
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Sign in with your authorized owner Google email to configure Adsterra banners, Social Bar, Popunder, and Direct Link placements.
              </p>

              {authError && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={authBusy}
                className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {authBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                <span>Sign in with Google</span>
              </button>
            </div>
          )}

          {/* Gate 2: Signed In But Wrong Email */}
          {user && !isAuthorizedAdmin && (
            <div className="mx-auto max-w-md py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-400">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                Unauthorized Account
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Signed in as <span className="font-mono font-semibold">{user.email}</span>. Only the designated administrator email can access backend ad settings.
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <LogOut className="h-4 w-4" />
                <span>Switch Google Account</span>
              </button>
            </div>
          )}

          {/* Gate 3: Authorized Admin Workspace */}
          {user && isAuthorizedAdmin && (
            <div>
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setAdminTab('slots')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      adminTab === 'slots'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lang === 'bn' ? `৬টি কন্টেন্ট অ্যাড (${activeSlotsCount}/8)` : `6 Content Zones (${activeSlotsCount}/8)`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab('global')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      adminTab === 'global'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lang === 'bn' ? 'Social Bar ও Popunder' : 'Social Bar & Popunder'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab('calculator')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      adminTab === 'calculator'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {t.calculatorTitle}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab('playbook')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      adminTab === 'playbook'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lang === 'bn' ? 'Adsterra গাইড ও ads.txt' : 'Adsterra Setup Map'}
                  </button>
                </div>

                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  Admin: {user.email}
                </span>
              </div>

              {/* TAB 1: 6 Content Ad Slots */}
              {adminTab === 'slots' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    {SLOT_ORDER.map((id) => {
                      const s = draft.slots[id];
                      const selected = id === activeSlotId;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setActiveSlotId(id)}
                          className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors ${
                            selected
                              ? 'border-blue-700 bg-blue-50/60 text-slate-900 dark:border-blue-500 dark:bg-blue-950/40 dark:text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400'
                          }`}
                        >
                          <span className="w-full truncate text-[11px] font-semibold">{s.name}</span>
                          <span
                            className={`mt-0.5 font-mono text-[10px] uppercase font-bold ${
                              s.mode === 'off'
                                ? 'text-slate-400'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {s.mode} · {s.frameHeightPx}px
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 dark:border-slate-800 dark:bg-slate-950/50">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {activeSlot.name}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {activeSlot.dimensions}
                        </p>
                      </div>

                      <div className="inline-flex flex-wrap gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                        {modeLabels.map((m) => (
                          <button
                            key={m.value}
                            type="button"
                            onClick={() => updateSlot({ mode: m.value })}
                            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                              activeSlot.mode === m.value
                                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {activeSlot.mode === 'off' && (
                      <p className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
                        {lang === 'bn'
                          ? 'এই পজিশনটি বর্তমানে বন্ধ আছে। কন্টেন্টে বিজ্ঞাপন দেখাতে উপরের যেকোনো একটি মোড (যেমন Adsterra) সিলেক্ট করুন।'
                          : 'This placement is currently OFF. Switch to Adsterra, Direct Sponsor, AdSense, or Custom Tag to show it live inside the content.'}
                      </p>
                    )}

                    {/* ADSTERRA MODE CONFIG */}
                    {activeSlot.mode === 'adsterra' && (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {lang === 'bn'
                              ? 'Adsterra ব্যানার সাইজ / উচ্চতা বেছে নিন'
                              : 'Select Adsterra Unit Size / Frame Height'}
                          </label>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            {ADSTERRA_HEIGHT_PRESETS.map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => updateSlot({ frameHeightPx: preset.height })}
                                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                                  activeSlot.frameHeightPx === preset.height
                                    ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-600 dark:bg-blue-600'
                                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                                }`}
                              >
                                {preset.label}
                              </button>
                            ))}
                            <div className="flex items-center gap-1.5 pl-1">
                              <span className="text-[11px] text-slate-500">Custom px:</span>
                              <input
                                type="number"
                                min={50}
                                max={650}
                                value={activeSlot.frameHeightPx}
                                onChange={(e) =>
                                  updateSlot({
                                    frameHeightPx: Math.max(50, Math.min(650, Number(e.target.value) || 90)),
                                  })
                                }
                                className="h-8 w-20 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                              />
                            </div>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {lang === 'bn'
                              ? 'Adsterra Banner বা Native Banner-এর Script কোড এখানে পেস্ট করুন'
                              : 'Paste Adsterra Banner / Native Banner Script Code'}
                          </label>
                          <textarea
                            rows={5}
                            value={activeSlot.customHtml}
                            onChange={(e) => updateSlot({ customHtml: e.target.value })}
                            placeholder={'<script type="text/javascript">\n  atOptions = { \'key\' : \'...\', \'format\' : \'iframe\', \'height\' : 90, \'width\' : 728, \'params\' : {} };\n</script>\n<script type="text/javascript" src="//www.topcreativeformat.com/.../invoke.js"></script>'}
                            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-3 dark:border-slate-800">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                              {lang === 'bn'
                                ? 'অথবা Adsterra Direct Link / Smartlink URL (যদি Script না দেন)'
                                : 'OR Adsterra Direct Link / Smartlink URL (used when script box is empty)'}
                            </label>
                            <input
                              type="url"
                              value={activeSlot.sponsorTargetUrl}
                              onChange={(e) => updateSlot({ sponsorTargetUrl: e.target.value })}
                              placeholder="https://www.profitablecpmrate.com/..."
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                              {lang === 'bn' ? 'Direct Link বাটন লেখা' : 'Button CTA'}
                            </label>
                            <input
                              type="text"
                              value={activeSlot.sponsorCta}
                              onChange={(e) => updateSlot({ sponsorCta: e.target.value })}
                              placeholder="Continue / Open Offer"
                              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {activeSlot.mode === 'sponsor' && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Sponsor Title
                          </label>
                          <input
                            type="text"
                            value={activeSlot.sponsorTitle}
                            onChange={(e) => updateSlot({ sponsorTitle: e.target.value })}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Sponsor Description
                          </label>
                          <input
                            type="text"
                            value={activeSlot.sponsorSubtitle}
                            onChange={(e) => updateSlot({ sponsorSubtitle: e.target.value })}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            CTA Button Text
                          </label>
                          <input
                            type="text"
                            value={activeSlot.sponsorCta}
                            onChange={(e) => updateSlot({ sponsorCta: e.target.value })}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Target URL (https://...)
                          </label>
                          <input
                            type="url"
                            value={activeSlot.sponsorTargetUrl}
                            onChange={(e) => updateSlot({ sponsorTargetUrl: e.target.value })}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Banner Image URL
                          </label>
                          <input
                            type="text"
                            value={activeSlot.sponsorImageUrl}
                            onChange={(e) => updateSlot({ sponsorImageUrl: e.target.value })}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    )}

                    {activeSlot.mode === 'adsense' && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            AdSense Publisher ID
                          </label>
                          <input
                            type="text"
                            value={activeSlot.adsenseClient}
                            onChange={(e) => updateSlot({ adsenseClient: e.target.value })}
                            placeholder="ca-pub-1234567890123456"
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Ad Unit Slot ID
                          </label>
                          <input
                            type="text"
                            value={activeSlot.adsenseSlot}
                            onChange={(e) => updateSlot({ adsenseSlot: e.target.value })}
                            placeholder="9876543210"
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    )}

                    {activeSlot.mode === 'custom' && (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                            Custom HTML / Script Snippet
                          </label>
                          <input
                            type="number"
                            min={50}
                            max={650}
                            value={activeSlot.frameHeightPx}
                            onChange={(e) =>
                              updateSlot({
                                frameHeightPx: Math.max(50, Math.min(650, Number(e.target.value) || 120)),
                              })
                            }
                            aria-label="Frame Height (px)"
                            className="h-8 w-24 rounded-lg border border-slate-300 bg-white px-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                        <textarea
                          rows={4}
                          value={activeSlot.customHtml}
                          onChange={(e) => updateSlot({ customHtml: e.target.value })}
                          placeholder="<script>...</script>"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    )}

                    {activeSlotId === 'pre_download_modal' && activeSlot.mode !== 'off' && (
                      <div className="flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
                        <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                          {t.countdownLabel}
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={15}
                          value={draft.preDownloadCountdownSec}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              preDownloadCountdownSec: Math.max(
                                0,
                                Math.min(15, Number(e.target.value) || 0)
                              ),
                            }))
                          }
                          className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 2: Global Adsterra Formats (Social Bar & Popunder) */}
              {adminTab === 'global' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          Adsterra Social Bar (Floating High-CTR Widget)
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {lang === 'bn'
                            ? 'পেইজের কোণায় বা উপরে স্মার্ট নোটিফিকেশন/বার হিসেবে দেখায় এবং সব ব্রাউজারে কাজ করে।'
                            : 'Displays non-intrusive floating notification widgets with high CTR across desktop & mobile.'}
                        </p>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={draft.socialBarEnabled}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, socialBarEnabled: e.target.checked }))
                          }
                          className="h-4 w-4 accent-blue-700"
                        />
                        <span>{draft.socialBarEnabled ? 'ON' : 'OFF'}</span>
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={draft.socialBarCode}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, socialBarCode: e.target.value }))
                      }
                      placeholder="<script type='text/javascript' src='//pl25...effectivegatecpm.com/.../invoke.js'></script>"
                      className="mt-3 w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          Adsterra Popunder Script (Highest CPM)
                        </h4>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {lang === 'bn'
                            ? 'ভিজিটর ক্লিক করলে ব্যাকগ্রাউন্ডে স্পন্সর ট্যাব খোলে। ভালো ইউজার এক্সপেরিয়েন্সের জন্য Adsterra ড্যাশবোর্ডে ফ্রিকোয়েন্সি কম রাখুন।'
                            : 'Triggers a background sponsor tab on user click. Keep frequency conservative for repeat tool users.'}
                        </p>
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={draft.popunderEnabled}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, popunderEnabled: e.target.checked }))
                          }
                          className="h-4 w-4 accent-blue-700"
                        />
                        <span>{draft.popunderEnabled ? 'ON' : 'OFF'}</span>
                      </label>
                    </div>
                    <textarea
                      rows={3}
                      value={draft.popunderCode}
                      onChange={(e) =>
                        setDraft((prev) => ({ ...prev, popunderCode: e.target.value }))
                      }
                      placeholder="<script type='text/javascript' src='//pl25...effectivegatecpm.com/.../invoke.js'></script>"
                      className="mt-3 w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              )}

              {/* TAB 3: Revenue Estimator */}
              {adminTab === 'calculator' && (
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>{t.dailyVisitors}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {dailyVisitors.toLocaleString('en-US')}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1000}
                      max={250000}
                      step={1000}
                      value={dailyVisitors}
                      onChange={(e) => setDailyVisitors(Number(e.target.value))}
                      className="mt-2 w-full accent-blue-700"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                      <span>{t.downloadsPerVisit}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {downloadsPerVisit}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={6}
                      step={1}
                      value={downloadsPerVisit}
                      onChange={(e) => setDownloadsPerVisit(Number(e.target.value))}
                      className="mt-2 w-full accent-blue-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      {t.audienceTier}
                    </label>
                    <select
                      value={ecpmRate}
                      onChange={(e) => setEcpmRate(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      <option value={6.5}>{t.tier1}</option>
                      <option value={2.8}>{t.tierMixed}</option>
                      <option value={0.95}>{t.tierSouthAsia}</option>
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-xs text-slate-500">{t.estDaily}</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                        ${dailyUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-xs text-slate-500">{t.estMonthly}</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-400">
                        ${monthlyUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-xs text-slate-500">{t.estYearly}</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums">
                        ${yearlyUsd.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                      <p className="text-xs text-slate-500">{t.estBdtMonthly}</p>
                      <p className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        ৳{monthlyBdt.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: Adsterra Placement Map & ads.txt */}
              {adminTab === 'playbook' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {[
                      {
                        pos: '1. Top Leaderboard Banner',
                        unit: '728×90 Banner (Desktop) / 320×50 (Mobile)',
                        tip: lang === 'bn' ? 'সাইটের একদম উপরে সবার আগে চোখে পড়ে।' : 'First impression above the workspace.',
                      },
                      {
                        pos: '2. Above Tool Content Banner',
                        unit: '468×60 বা 728×90 Banner',
                        tip: lang === 'bn' ? 'প্রতিটি টুলের ঠিক উপরে শো করবে।' : 'High engagement directly above active tool controls.',
                      },
                      {
                        pos: '3. Sidebar Skyscraper',
                        unit: '160×600 বা 300×250 Banner',
                        tip: lang === 'bn' ? 'বাম পাশের টুল লিস্টের নিচে স্থায়ীভাবে থাকে।' : 'Persistent desktop visibility below tool navigation.',
                      },
                      {
                        pos: '4. Below Tool Native Banner',
                        unit: 'Adsterra Native Banner (4×1 বা 1×1)',
                        tip: lang === 'bn' ? 'টুল ব্যবহারের পর ফলাফলের নিচে কন্টেন্টের সাথে মিশে থাকে।' : 'Blends naturally below processed output.',
                      },
                      {
                        pos: '5. Pre-Download Modal',
                        unit: '300×250 Banner বা Adsterra Direct Link',
                        tip: lang === 'bn' ? 'ফাইল ডাউনলোড বাটনে ক্লিক করার সময় সবচেয়ে বেশি ক্লিক পায়।' : 'Highest CTR right before saving a converted file.',
                      },
                      {
                        pos: '6. Social Bar + Bottom Rectangle',
                        unit: 'Social Bar (Global Tab) + 300×250 Footer',
                        tip: lang === 'bn' ? 'ফ্লোটিং সোশ্যাল বার ও ফুটার ব্যানার বাড়তি আয় দেয়।' : 'Captures scrolling and exit impressions.',
                      },
                    ].map((row) => (
                      <div key={row.pos} className="rounded-xl border border-slate-200 p-3.5 dark:border-slate-800">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{row.pos}</p>
                        <p className="mt-0.5 font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                          {row.unit}
                        </p>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{row.tip}</p>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {t.adsTxtTitle}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAdsTxt}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        {copiedAdsTxt ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedAdsTxt ? t.copied : t.copyAdsTxt}</span>
                      </button>
                    </div>
                    <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950 px-3 py-2 font-mono text-xs text-slate-200">
                      {adsTxtContent}
                    </pre>
                  </div>
                </div>
              )}

              {/* Footer Actions inside Admin Console */}
              {(adminTab === 'slots' || adminTab === 'global') && (
                <div className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
                  {saveErrorMsg && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                      {saveErrorMsg}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDraft(DEFAULT_MONETIZATION)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t.resetConfig}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDisableAllAds}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        <PowerOff className="h-3.5 w-3.5" />
                        <span>{lang === 'bn' ? 'সব বিজ্ঞাপন বন্ধ' : 'Turn Off All'}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      {saveStatus === 'saved' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <Check className="h-3.5 w-3.5" />
                          <span>Saved to Backend &amp; Live on Site</span>
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={handleSaveToBackend}
                        disabled={saving}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        {saving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Save className="h-3.5 w-3.5" />
                        )}
                        <span>{saving ? 'Saving...' : 'Save & Publish Ads'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
