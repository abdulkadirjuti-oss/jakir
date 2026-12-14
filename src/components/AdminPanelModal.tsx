import React, { useEffect, useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Check,
  Copy,
  Edit3,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Power,
  PowerOff,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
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
import type {
  AdDeviceTarget,
  AdPlacementZone,
  AdSlotConfig,
  AdSlotId,
  AdSlotMode,
  AdUnit,
  AdUnitType,
  Language,
  MonetizationSettings,
} from '../types';

interface AdminPanelModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  lang: Language;
  currentSettings: MonetizationSettings;
  adUnits: AdUnit[];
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
  { label: '728×90', height: 90 },
  { label: '320×50', height: 50 },
  { label: '468×60', height: 60 },
  { label: '300×250', height: 250 },
  { label: 'Native', height: 260 },
  { label: '160×600', height: 600 },
] as const;

const AD_TYPE_OPTIONS: Array<{ value: AdUnitType; labelEn: string; labelBn: string }> = [
  { value: 'adsterra_banner', labelEn: 'Adsterra Banner (728×90 / 300×250 / 160×600 / 320×50)', labelBn: 'Adsterra ব্যানার (728×90 / 300×250 / 160×600)' },
  { value: 'adsterra_native', labelEn: 'Adsterra Native Banner (Contained Grid)', labelBn: 'Adsterra নেটিভ ব্যানার (বক্সের ভেতর)' },
  { value: 'adsterra_direct_link', labelEn: 'Adsterra Direct Link / Smartlink Offer', labelBn: 'Adsterra ডাইরেক্ট লিঙ্ক / স্মার্টলিঙ্ক' },
  { value: 'adsense', labelEn: 'Google AdSense Unit', labelBn: 'Google AdSense ইউনিট' },
  { value: 'sponsor', labelEn: 'Direct Sponsor / Affiliate Banner', labelBn: 'সরাসরি স্পন্সর / অ্যাফিলিয়েট ব্যানার' },
  { value: 'custom_html', labelEn: 'Custom HTML Banner (Contained Frame)', labelBn: 'কাস্টম HTML ব্যানার (ফ্রেমের ভেতর)' },
];

const PLACEMENT_OPTIONS: Array<{ value: AdPlacementZone; labelEn: string; labelBn: string }> = [
  { value: 'top_leaderboard', labelEn: '1. Top of Website (Compact Leaderboard)', labelBn: '১. ওয়েবসাইটের একদম উপরে' },
  { value: 'tool_top_banner', labelEn: '2. Above Tool Content', labelBn: '২. টুলের ঠিক উপরে' },
  { value: 'sidebar_skyscraper', labelEn: '3. Sidebar (Desktop + Mobile Flow)', labelBn: '৩. সাইডবার (টুল লিস্টের নিচে)' },
  { value: 'in_feed_native', labelEn: '4. Below Tool Content', labelBn: '৪. টুলের ফলাফলের নিচে' },
  { value: 'pre_download_modal', labelEn: '5. Pre-Download Modal (Before Save)', labelBn: '৫. ফাইল ডাউনলোডের আগে পপ-আপ' },
  { value: 'footer_rectangle', labelEn: '6. Bottom / Above Footer', labelBn: '৬. পেইজের নিচে (ফুটারের আগে)' },
];

interface UnitFormState {
  editingId: string | null;
  name: string;
  adType: AdUnitType;
  placement: AdPlacementZone;
  deviceTarget: AdDeviceTarget;
  enabled: boolean;
  autoHeight: boolean;
  heightPx: number;
  code: string;
  targetUrl: string;
  imageUrl: string;
  title: string;
  subtitle: string;
  ctaText: string;
  adsenseClient: string;
  adsenseSlot: string;
  sortOrder: number;
}

function createEmptyUnitForm(nextOrder: number): UnitFormState {
  return {
    editingId: null,
    name: '',
    adType: 'adsterra_banner',
    placement: 'in_feed_native',
    deviceTarget: 'all',
    enabled: true,
    autoHeight: true,
    heightPx: 250,
    code: '',
    targetUrl: '',
    imageUrl: '',
    title: 'Recommended Offer',
    subtitle: 'Check out today’s featured partner tool.',
    ctaText: 'Continue',
    adsenseClient: '',
    adsenseSlot: '',
    sortOrder: nextOrder,
  };
}

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  isOpen,
  onClose,
  user,
  lang,
  currentSettings,
  adUnits,
}) => {
  const t = COPY[lang].adStudio;

  const [draft, setDraft] = useState<MonetizationSettings>(currentSettings);
  const [activeSlotId, setActiveSlotId] = useState<AdSlotId>('top_leaderboard');
  const [adminTab, setAdminTab] = useState<'units' | 'slots' | 'calculator' | 'playbook'>('units');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Unit form state (unlimited dynamic ads)
  const [showUnitForm, setShowUnitForm] = useState(false);
  const [unitForm, setUnitForm] = useState<UnitFormState>(() => createEmptyUnitForm(10));
  const [unitSaving, setUnitSaving] = useState(false);
  const [unitError, setUnitError] = useState<string | null>(null);
  const [unitSuccessMsg, setUnitSuccessMsg] = useState<string | null>(null);

  // Legacy 6-slot settings save state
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
      setUnitError(null);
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
  const activeLegacyCount =
    SLOT_ORDER.filter((id) => draft.slots[id].mode !== 'off').length +
    (draft.socialBarEnabled ? 1 : 0) +
    (draft.popunderEnabled ? 1 : 0);
  const activeDynamicCount = adUnits.filter((u) => u.enabled).length;
  const totalActiveAdsCount = activeDynamicCount + activeLegacyCount;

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

  const handleDisableAllLegacyAds = () => {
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
        socialBarEnabled: false,
        socialBarCode: '',
        popunderEnabled: false,
        popunderCode: '',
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
        // surface in UI
      }
    } finally {
      setSaving(false);
    }
  };

  const openCreateUnitForm = () => {
    const nextOrder = adUnits.length > 0 ? Math.max(...adUnits.map((u) => u.sortOrder || 0)) + 10 : 10;
    setUnitForm(createEmptyUnitForm(nextOrder));
    setUnitError(null);
    setShowUnitForm(true);
  };

  const openEditUnitForm = (unit: AdUnit) => {
    setUnitForm({
      editingId: unit.id,
      name: unit.name,
      adType: unit.adType,
      placement: unit.placement,
      deviceTarget: unit.deviceTarget,
      enabled: unit.enabled,
      autoHeight: unit.autoHeight,
      heightPx: unit.heightPx,
      code: unit.code,
      targetUrl: unit.targetUrl,
      imageUrl: unit.imageUrl,
      title: unit.title,
      subtitle: unit.subtitle,
      ctaText: unit.ctaText,
      adsenseClient: unit.adsenseClient,
      adsenseSlot: unit.adsenseSlot,
      sortOrder: unit.sortOrder,
    });
    setUnitError(null);
    setShowUnitForm(true);
  };

  const handleSaveUnit = async () => {
    if (!user?.email || !isAuthorizedAdmin) return;
    setUnitError(null);

    if (
      unitForm.adType === 'adsterra_social_bar' ||
      unitForm.adType === 'adsterra_popunder'
    ) {
      setUnitError(
        lang === 'bn'
          ? 'নিরাপত্তার কারণে Popunder ও Social Bar স্ক্রিপ্ট বন্ধ রাখা হয়েছে—শুধুমাত্র নির্দিষ্ট ব্যানার অ্যাড যোগ করুন।'
          : 'Popunder and Social Bar scripts are disabled so site navigation clicks are never intercepted. Choose a contained banner or direct link instead.'
      );
      return;
    }

    const isCodeType =
      unitForm.adType === 'adsterra_banner' ||
      unitForm.adType === 'adsterra_native' ||
      unitForm.adType === 'custom_html';
    const isLinkType =
      unitForm.adType === 'adsterra_direct_link' || unitForm.adType === 'sponsor';

    if (isCodeType && !unitForm.code.trim()) {
      setUnitError(
        lang === 'bn'
          ? 'অনুগ্রহ করে আপনার অ্যাড Script বা HTML কোড পেস্ট করুন।'
          : 'Please paste your Ad script or HTML snippet.'
      );
      return;
    }

    if (isLinkType && !unitForm.targetUrl.trim()) {
      setUnitError(
        lang === 'bn'
          ? 'অনুগ্রহ করে একটি বৈধ Direct Link বা টার্গেট URL দিন (https://...)।'
          : 'Please enter a valid target URL (https://...).'
      );
      return;
    }

    if (
      unitForm.adType === 'adsense' &&
      (!unitForm.adsenseClient.trim() || !unitForm.adsenseSlot.trim())
    ) {
      setUnitError('Please provide both AdSense Publisher ID and Slot ID.');
      return;
    }

    const resolvedPlacement: AdPlacementZone =
      unitForm.placement === 'global_overlay' ? 'in_feed_native' : unitForm.placement;

    const cleanName =
      unitForm.name.trim().slice(0, 120) ||
      `${AD_TYPE_OPTIONS.find((o) => o.value === unitForm.adType)?.value || 'Ad'} #${
        adUnits.length + 1
      }`;

    setUnitSaving(true);
    try {
      const payload = {
        isPublic: true,
        name: cleanName,
        adType: unitForm.adType,
        placement: resolvedPlacement,
        deviceTarget: unitForm.deviceTarget,
        enabled: unitForm.enabled,
        autoHeight: unitForm.autoHeight,
        heightPx: Math.max(50, Math.min(1200, Number(unitForm.heightPx) || 250)),
        code: unitForm.code.slice(0, 20000),
        targetUrl: unitForm.targetUrl.slice(0, 1000),
        imageUrl: unitForm.imageUrl.slice(0, 1000),
        title: unitForm.title.slice(0, 200),
        subtitle: unitForm.subtitle.slice(0, 400),
        ctaText: unitForm.ctaText.slice(0, 60),
        adsenseClient: unitForm.adsenseClient.slice(0, 64),
        adsenseSlot: unitForm.adsenseSlot.slice(0, 64),
        sortOrder: Math.max(0, Math.min(10000, Number(unitForm.sortOrder) || 10)),
        updatedBy: user.email,
        updatedAt: serverTimestamp(),
      };

      if (unitForm.editingId) {
        await updateDoc(doc(db, 'ad_units', unitForm.editingId), payload);
      } else {
        const newId = `ad_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        await setDoc(doc(db, 'ad_units', newId), {
          id: newId,
          ...payload,
          createdBy: user.email,
          createdAt: serverTimestamp(),
        });
      }

      setShowUnitForm(false);
      setUnitSuccessMsg(
        lang === 'bn'
          ? 'অ্যাডটি সফলভাবে সেভ ও লাইভ হয়েছে!'
          : 'Ad unit saved and published live!'
      );
      setTimeout(() => setUnitSuccessMsg(null), 3000);
    } catch (err) {
      setUnitError(err instanceof Error ? err.message : 'Failed to save ad unit.');
      try {
        handleFirestoreError(err, OperationType.WRITE, 'ad_units');
      } catch {
        // keep error message visible
      }
    } finally {
      setUnitSaving(false);
    }
  };

  const handleToggleUnitEnabled = async (unit: AdUnit) => {
    if (!user?.email || !isAuthorizedAdmin) return;
    try {
      await updateDoc(doc(db, 'ad_units', unit.id), {
        enabled: !unit.enabled,
        updatedBy: user.email,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `ad_units/${unit.id}`);
      } catch {
        // ignore
      }
    }
  };

  const handleDeleteUnit = async (unit: AdUnit) => {
    if (!isAuthorizedAdmin) return;
    try {
      await deleteDoc(doc(db, 'ad_units', unit.id));
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `ad_units/${unit.id}`);
      } catch {
        // ignore
      }
    }
  };

  const dailyImpressions =
    dailyVisitors * Math.max(1, downloadsPerVisit) * Math.max(1, totalActiveAdsCount);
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

  const isFormCodeType =
    unitForm.adType === 'adsterra_banner' ||
    unitForm.adType === 'adsterra_native' ||
    unitForm.adType === 'adsterra_social_bar' ||
    unitForm.adType === 'adsterra_popunder' ||
    unitForm.adType === 'custom_html';

  const isFormGlobalType =
    unitForm.adType === 'adsterra_social_bar' || unitForm.adType === 'adsterra_popunder';

  const isFormLinkType =
    unitForm.adType === 'adsterra_direct_link' || unitForm.adType === 'sponsor';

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
              KitFlow · Unlimited Adsterra &amp; Multi-Ad Manager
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
          {!user && (
            <div className="mx-auto max-w-md py-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-400">
                <Lock className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                Administrator Sign-In Required
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Sign in with your authorized owner Google email to add and manage unlimited Adsterra, AdSense, Sponsor, and Custom ads.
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

          {user && isAuthorizedAdmin && (
            <div>
              {/* Top Tabs */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => setAdminTab('units')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      adminTab === 'units'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lang === 'bn'
                      ? `সব অ্যাড ম্যানেজার (${adUnits.length})`
                      : `All Ads Manager (${adUnits.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminTab('slots')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      adminTab === 'slots'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {lang === 'bn' ? `৬টি কুইক জোন (${activeLegacyCount})` : `6 Quick Zones (${activeLegacyCount})`}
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
                    {lang === 'bn' ? 'Adsterra গাইড' : 'Adsterra Guide'}
                  </button>
                </div>

                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  Admin: {user.email}
                </span>
              </div>

              {/* TAB 1: UNLIMITED MULTI-AD MANAGER */}
              {adminTab === 'units' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {lang === 'bn'
                          ? 'যত খুশি তত ব্যানার ও ডাইরেক্ট লিঙ্ক অ্যাড যোগ করুন'
                          : 'Add Contained Banner & Sponsor Ads'}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {lang === 'bn'
                          ? 'প্রতিটি ব্যানার অ্যাড আলাদা স্যান্ডবক্স বক্সের ভেতরে চলে, তাই সাইটের মেনু বা বাটনে কখনোই ক্লিক আটকাবে না। (Popunder ও Social Bar বন্ধ রয়েছে)'
                          : 'All ad units render inside isolated Sponsored boxes below the header so navigation clicks are never intercepted. Global Popunder & Social Bar scripts are disabled.'}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={openCreateUnitForm}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      <Plus className="h-4 w-4" />
                      <span>{lang === 'bn' ? 'নতুন অ্যাড যোগ করুন' : 'Add New Ad'}</span>
                    </button>
                  </div>

                  {unitSuccessMsg && (
                    <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                      <Check className="h-4 w-4" />
                      <span>{unitSuccessMsg}</span>
                    </div>
                  )}

                  {/* Add / Edit Ad Form */}
                  {showUnitForm && (
                    <div className="space-y-4 rounded-2xl border border-blue-200 bg-slate-50 p-4 sm:p-5 dark:border-blue-900/60 dark:bg-slate-950/70">
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                          {unitForm.editingId
                            ? lang === 'bn'
                              ? 'অ্যাড এডিট করুন'
                              : 'Edit Ad Unit'
                            : lang === 'bn'
                            ? 'নতুন অ্যাড তৈরি করুন'
                            : 'Create New Ad Unit'}
                        </h4>
                        <button
                          type="button"
                          onClick={() => setShowUnitForm(false)}
                          className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {lang === 'bn' ? 'অ্যাডের নাম (চেনার জন্য)' : 'Ad Name (Internal Label)'}
                          </label>
                          <input
                            type="text"
                            value={unitForm.name}
                            onChange={(e) => setUnitForm((f) => ({ ...f, name: e.target.value }))}
                            placeholder={lang === 'bn' ? 'যেমন: Top 728x90 / Native PDF Bottom' : 'e.g. Top 728x90 / Below Tool Native'}
                            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {lang === 'bn' ? 'অ্যাডের ধরন (Ad Type)' : 'Ad Format / Network Type'}
                          </label>
                          <select
                            value={unitForm.adType}
                            onChange={(e) => {
                              const nextType = e.target.value as AdUnitType;
                              setUnitForm((f) => ({
                                ...f,
                                adType: nextType,
                                placement:
                                  nextType === 'adsterra_social_bar' || nextType === 'adsterra_popunder'
                                    ? 'global_overlay'
                                    : f.placement === 'global_overlay'
                                    ? 'in_feed_native'
                                    : f.placement,
                              }));
                            }}
                            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          >
                            {AD_TYPE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {lang === 'bn' ? opt.labelBn : opt.labelEn}
                              </option>
                            ))}
                          </select>
                        </div>

                        {!isFormGlobalType && (
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {lang === 'bn' ? 'ওয়েবসাইটের কোথায় দেখাবে (Placement)' : 'Display Position'}
                            </label>
                            <select
                              value={unitForm.placement}
                              onChange={(e) =>
                                setUnitForm((f) => ({ ...f, placement: e.target.value as AdPlacementZone }))
                              }
                              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            >
                              {PLACEMENT_OPTIONS.filter((p) => p.value !== 'global_overlay').map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {lang === 'bn' ? opt.labelBn : opt.labelEn}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {lang === 'bn' ? 'কোন ডিভাইসে দেখাবে' : 'Device Target'}
                          </label>
                          <select
                            value={unitForm.deviceTarget}
                            onChange={(e) =>
                              setUnitForm((f) => ({ ...f, deviceTarget: e.target.value as AdDeviceTarget }))
                            }
                            className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          >
                            <option value="all">{lang === 'bn' ? 'সব ডিভাইস (Mobile + PC)' : 'All Devices (Desktop & Mobile)'}</option>
                            <option value="desktop">{lang === 'bn' ? 'শুধু কম্পিউটার / ডেস্কটপ' : 'Desktop Only'}</option>
                            <option value="mobile">{lang === 'bn' ? 'শুধু মোবাইল' : 'Mobile Only'}</option>
                          </select>
                        </div>
                      </div>

                      {/* Height & Auto-Resize Controls (for iframe-based ads) */}
                      {isFormCodeType && !isFormGlobalType && (
                        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                              <input
                                type="checkbox"
                                checked={unitForm.autoHeight}
                                onChange={(e) =>
                                  setUnitForm((f) => ({ ...f, autoHeight: e.target.checked }))
                                }
                                className="h-4 w-4 accent-blue-700"
                              />
                              <span>
                                {lang === 'bn'
                                  ? 'অটো-হাইট চালু রাখুন (অ্যাড যেন কখনো কেটে না যায়)'
                                  : 'Auto-expand height (recommended — prevents ad clipping)'}
                              </span>
                            </label>

                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-slate-500">Min/Height px:</span>
                              <input
                                type="number"
                                min={50}
                                max={1200}
                                value={unitForm.heightPx}
                                onChange={(e) =>
                                  setUnitForm((f) => ({
                                    ...f,
                                    heightPx: Math.max(50, Math.min(1200, Number(e.target.value) || 250)),
                                  }))
                                }
                                className="h-8 w-20 rounded-lg border border-slate-300 bg-slate-50 px-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {ADSTERRA_HEIGHT_PRESETS.map((p) => (
                              <button
                                key={p.label}
                                type="button"
                                onClick={() => setUnitForm((f) => ({ ...f, heightPx: p.height }))}
                                className={`rounded-md border px-2 py-1 text-[11px] font-semibold ${
                                  unitForm.heightPx === p.height
                                    ? 'border-blue-700 bg-blue-700 text-white'
                                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Code Input */}
                      {isFormCodeType && (
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            {lang === 'bn'
                              ? 'Adsterra / HTML Script কোড এখানে পেস্ট করুন'
                              : 'Paste Script / HTML Code'}
                          </label>
                          <textarea
                            rows={5}
                            value={unitForm.code}
                            onChange={(e) => setUnitForm((f) => ({ ...f, code: e.target.value }))}
                            placeholder={'<script type="text/javascript">\n  atOptions = { ... };\n</script>\n<script type="text/javascript" src="//.../invoke.js"></script>'}
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                      )}

                      {/* Direct Link / Sponsor Inputs */}
                      {isFormLinkType && (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {unitForm.adType === 'adsterra_direct_link'
                                ? 'Adsterra Direct Link / Smartlink URL (https://...)'
                                : 'Target URL (https://...)'}
                            </label>
                            <input
                              type="url"
                              value={unitForm.targetUrl}
                              onChange={(e) => setUnitForm((f) => ({ ...f, targetUrl: e.target.value }))}
                              placeholder="https://www.profitablecpmrate.com/..."
                              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Card Title
                            </label>
                            <input
                              type="text"
                              value={unitForm.title}
                              onChange={(e) => setUnitForm((f) => ({ ...f, title: e.target.value }))}
                              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Button Text (CTA)
                            </label>
                            <input
                              type="text"
                              value={unitForm.ctaText}
                              onChange={(e) => setUnitForm((f) => ({ ...f, ctaText: e.target.value }))}
                              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Short Subtitle (Optional)
                            </label>
                            <input
                              type="text"
                              value={unitForm.subtitle}
                              onChange={(e) => setUnitForm((f) => ({ ...f, subtitle: e.target.value }))}
                              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Banner Image URL (Optional)
                            </label>
                            <input
                              type="url"
                              value={unitForm.imageUrl}
                              onChange={(e) => setUnitForm((f) => ({ ...f, imageUrl: e.target.value }))}
                              placeholder="https://..."
                              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                      )}

                      {/* AdSense Inputs */}
                      {unitForm.adType === 'adsense' && (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Publisher ID
                            </label>
                            <input
                              type="text"
                              value={unitForm.adsenseClient}
                              onChange={(e) => setUnitForm((f) => ({ ...f, adsenseClient: e.target.value }))}
                              placeholder="ca-pub-1234567890123456"
                              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Slot ID
                            </label>
                            <input
                              type="text"
                              value={unitForm.adsenseSlot}
                              onChange={(e) => setUnitForm((f) => ({ ...f, adsenseSlot: e.target.value }))}
                              placeholder="9876543210"
                              className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                            />
                          </div>
                        </div>
                      )}

                      {unitError && (
                        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                          {unitError}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                          <input
                            type="checkbox"
                            checked={unitForm.enabled}
                            onChange={(e) => setUnitForm((f) => ({ ...f, enabled: e.target.checked }))}
                            className="h-4 w-4 accent-blue-700"
                          />
                          <span>{lang === 'bn' ? 'অ্যাডটি সাথে সাথে চালু (ON) রাখুন' : 'Enable Live Immediately'}</span>
                        </label>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowUnitForm(false)}
                            className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {lang === 'bn' ? 'বাতিল' : 'Cancel'}
                          </button>
                          <button
                            type="button"
                            disabled={unitSaving}
                            onClick={handleSaveUnit}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 dark:bg-blue-600"
                          >
                            {unitSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                            <span>{unitForm.editingId ? (lang === 'bn' ? 'আপডেট করুন' : 'Update Ad') : lang === 'bn' ? 'সেভ ও লাইভ করুন' : 'Save & Publish Ad'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* List of All Added Ads */}
                  {adUnits.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
                      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                        {lang === 'bn' ? 'এখনও কোনো ডায়নামিক অ্যাড যোগ করা হয়নি' : 'No custom ad units added yet'}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {lang === 'bn'
                          ? 'উপরের "নতুন অ্যাড যোগ করুন" বাটনে ক্লিক করে Adsterra Banner, Native Banner, Direct Link, Social Bar ও Popunder যোগ করুন।'
                          : 'Click "Add New Ad" above to add as many Adsterra Banners, Native Banners, Direct Links, Social Bars, or Popunders as you want.'}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {adUnits.map((unit) => {
                        const isBlockedGlobal =
                          unit.adType === 'adsterra_social_bar' ||
                          unit.adType === 'adsterra_popunder' ||
                          unit.placement === 'global_overlay';
                        const typeLabel =
                          AD_TYPE_OPTIONS.find((o) => o.value === unit.adType)?.labelEn.split(' (')[0] ||
                          unit.adType;
                        const placeLabel =
                          PLACEMENT_OPTIONS.find((p) => p.value === unit.placement)?.labelEn ||
                          unit.placement;

                        return (
                          <div
                            key={unit.id}
                            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                                  {unit.name}
                                </span>
                                <span
                                  className={`font-mono text-[10px] font-bold uppercase ${
                                    isBlockedGlobal
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : unit.enabled
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {isBlockedGlobal
                                    ? '■ DISABLED (Click-safe)'
                                    : unit.enabled
                                    ? '● LIVE'
                                    : '○ PAUSED'}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                {typeLabel} · {placeLabel} · {unit.deviceTarget.toUpperCase()}
                                {unit.autoHeight ? ' · Auto-Height' : ` · ${unit.heightPx}px`}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleToggleUnitEnabled(unit)}
                                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                                  unit.enabled
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300'
                                    : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                }`}
                              >
                                <Power className="h-3.5 w-3.5" />
                                <span>{unit.enabled ? 'ON' : 'OFF'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditUnitForm(unit)}
                                aria-label="Edit Ad"
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteUnit(unit)}
                                aria-label="Delete Ad"
                                className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-500 hover:text-red-600 dark:border-slate-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: 6 Quick Fixed Zones + Pre-Download Timer */}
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
                            {s.mode}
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
                          ? 'এই কুইক জোনটি বন্ধ আছে। অথবা প্রথম ট্যাব "সব অ্যাড ম্যানেজার" থেকে যত খুশি তত অ্যাড যোগ করতে পারেন।'
                          : 'This quick slot is OFF. You can enable it here OR add multiple unlimited ads in the "All Ads Manager" tab.'}
                      </p>
                    )}

                    {activeSlot.mode === 'adsterra' && (
                      <div className="space-y-3">
                        <textarea
                          rows={4}
                          value={activeSlot.customHtml}
                          onChange={(e) => updateSlot({ customHtml: e.target.value })}
                          placeholder="<script>...</script>"
                          className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <input
                            type="url"
                            value={activeSlot.sponsorTargetUrl}
                            onChange={(e) => updateSlot({ sponsorTargetUrl: e.target.value })}
                            placeholder="Optional Direct Link URL (https://...)"
                            className="h-9 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={activeSlot.sponsorCta}
                            onChange={(e) => updateSlot({ sponsorCta: e.target.value })}
                            placeholder="Direct Link CTA"
                            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    )}

                    {activeSlot.mode === 'sponsor' && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={activeSlot.sponsorTitle}
                          onChange={(e) => updateSlot({ sponsorTitle: e.target.value })}
                          placeholder="Title"
                          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <input
                          type="url"
                          value={activeSlot.sponsorTargetUrl}
                          onChange={(e) => updateSlot({ sponsorTargetUrl: e.target.value })}
                          placeholder="Target URL"
                          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={activeSlot.sponsorSubtitle}
                          onChange={(e) => updateSlot({ sponsorSubtitle: e.target.value })}
                          placeholder="Description"
                          className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 sm:col-span-2 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    )}

                    {activeSlot.mode === 'adsense' && (
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={activeSlot.adsenseClient}
                          onChange={(e) => updateSlot({ adsenseClient: e.target.value })}
                          placeholder="ca-pub-..."
                          className="h-9 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <input
                          type="text"
                          value={activeSlot.adsenseSlot}
                          onChange={(e) => updateSlot({ adsenseSlot: e.target.value })}
                          placeholder="Slot ID"
                          className="h-9 rounded-lg border border-slate-300 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                      </div>
                    )}

                    {activeSlot.mode === 'custom' && (
                      <textarea
                        rows={4}
                        value={activeSlot.customHtml}
                        onChange={(e) => updateSlot({ customHtml: e.target.value })}
                        placeholder="<script>...</script>"
                        className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    )}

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
                  </div>

                  {saveErrorMsg && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                      {saveErrorMsg}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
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
                        onClick={handleDisableAllLegacyAds}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 dark:border-slate-700 dark:text-red-400 dark:hover:bg-red-950/30"
                      >
                        <PowerOff className="h-3.5 w-3.5" />
                        <span>{lang === 'bn' ? 'কুইক জোন বন্ধ' : 'Turn Off Zones'}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      {saveStatus === 'saved' && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                          <Check className="h-3.5 w-3.5" />
                          <span>Saved to Backend &amp; Live</span>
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
                        <span>{saving ? 'Saving...' : 'Save Quick Zones'}</span>
                      </button>
                    </div>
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
                        pos: '1. Top of Website',
                        unit: '728×90 Banner (Desktop) / 320×50 (Mobile)',
                        tip: lang === 'bn' ? 'সাইটের একদম উপরে সবার আগে চোখে পড়ে।' : 'First impression above the workspace.',
                      },
                      {
                        pos: '2. Above Tool Content',
                        unit: '468×60 বা 728×90 Banner',
                        tip: lang === 'bn' ? 'প্রতিটি টুলের ঠিক উপরে শো করবে।' : 'High engagement directly above active tool controls.',
                      },
                      {
                        pos: '3. Sidebar',
                        unit: '160×600 বা 300×250 Banner',
                        tip: lang === 'bn' ? 'বাম পাশের টুল লিস্টের নিচে ও মোবাইলেও দেখাতে পারবেন।' : 'Persistent desktop visibility below tool navigation.',
                      },
                      {
                        pos: '4. Below Tool Content',
                        unit: 'Adsterra Native Banner (4×1 বা 1×1)',
                        tip: lang === 'bn' ? 'অটো-হাইট থাকায় ৪টি কার্ডই পুরোপুরি দেখাবে, কাটবে না।' : 'Auto-expands to fit multi-card native banners cleanly.',
                      },
                      {
                        pos: '5. Pre-Download Modal',
                        unit: '300×250 Banner বা Adsterra Direct Link',
                        tip: lang === 'bn' ? 'ডাউনলোড বাটনে ক্লিক করার সময় সবচেয়ে বেশি ক্লিক পায়।' : 'Highest CTR right before saving a converted file.',
                      },
                      {
                        pos: '6. Above Footer',
                        unit: '728×90 or 300×250 Contained Banner',
                        tip: lang === 'bn' ? 'ফুটারের ঠিক উপরে আলাদা স্পন্সর বক্সে নিরাপদে দেখায়।' : 'Cleanly separated above footer inside a bounded Sponsored frame.',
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
