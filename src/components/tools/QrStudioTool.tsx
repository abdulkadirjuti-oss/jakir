import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Printer,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type { Language } from '../../types';
import {
  QR_TEMPLATES,
  getQrContrastRatio,
  renderStyledQrAssets,
  type QrCenterBadge,
  type QrDotStyle,
  type QrEccLevel,
  type QrEyeStyle,
  type QrTemplateId,
  type QrTemplatePreset,
} from '../../utils/qrRenderer';

interface QrStudioToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

type QrMode = 'url' | 'wifi' | 'whatsapp' | 'vcard' | 'email' | 'text';

const TemplateThumb: React.FC<{ tpl: QrTemplatePreset }> = ({ tpl }) => {
  const isDark = tpl.frameStyle === 'dark_exec';
  const isNone = tpl.frameStyle === 'none';

  return (
    <div
      className="relative flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-lg border p-1.5"
      style={{
        backgroundColor: isDark ? '#0F172A' : tpl.bgColor,
        borderColor: isDark
          ? '#334155'
          : tpl.frameStyle === 'standee'
            ? tpl.accentColor
            : 'rgba(15,23,42,0.14)',
      }}
    >
      {tpl.frameStyle === 'corner_brackets' && (
        <>
          <span
            className="absolute left-1 top-1 h-1.5 w-1.5 border-l-2 border-t-2"
            style={{ borderColor: tpl.accentColor }}
          />
          <span
            className="absolute right-1 top-1 h-1.5 w-1.5 border-r-2 border-t-2"
            style={{ borderColor: tpl.accentColor }}
          />
          <span
            className="absolute bottom-1 left-1 h-1.5 w-1.5 border-b-2 border-l-2"
            style={{ borderColor: tpl.accentColor }}
          />
          <span
            className="absolute bottom-1 right-1 h-1.5 w-1.5 border-b-2 border-r-2"
            style={{ borderColor: tpl.accentColor }}
          />
        </>
      )}

      {tpl.defaultHeaderEn && (
        <span
          className="mb-0.5 h-0.5 w-6 rounded-full"
          style={{ backgroundColor: isDark ? '#F8FAFC' : tpl.accentColor }}
        />
      )}

      {/* Mini QR matrix silhouette */}
      <div
        className="grid grid-cols-3 gap-0.5 rounded p-0.5"
        style={{ backgroundColor: isDark ? '#FFFFFF' : 'transparent' }}
      >
        {[1, 0, 1, 0, 1, 1, 1, 1, 0].map((on, i) => (
          <span
            key={i}
            className={`h-1.5 w-1.5 ${
              tpl.dotStyle === 'dots'
                ? 'rounded-full'
                : tpl.dotStyle === 'rounded'
                  ? 'rounded-[1px]'
                  : ''
            }`}
            style={{
              background: on
                ? tpl.useGradient
                  ? `linear-gradient(135deg, ${tpl.fgColor}, ${tpl.fgColor2})`
                  : tpl.fgColor
                : 'transparent',
            }}
          />
        ))}
      </div>

      {!isNone && tpl.defaultCaptionEn && (
        <span
          className="mt-1 h-1.5 w-7 rounded-sm"
          style={{
            backgroundColor:
              tpl.frameStyle === 'accent_banner' || tpl.frameStyle === 'standee'
                ? tpl.accentColor
                : isDark
                  ? tpl.accentColor
                  : tpl.fgColor,
          }}
        />
      )}
    </div>
  );
};

export const QrStudioTool: React.FC<QrStudioToolProps> = ({ lang, onRequestDownload }) => {
  const [mode, setMode] = useState<QrMode>('url');
  const [urlText, setUrlText] = useState('https://kitflow.app');
  const [plainText, setPlainText] = useState('');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');
  const [wifiType, setWifiType] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [waPhone, setWaPhone] = useState('');
  const [waMessage, setWaMessage] = useState('');
  const [emailAddr, setEmailAddr] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');

  // vCard state
  const [vcName, setVcName] = useState('');
  const [vcPhone, setVcPhone] = useState('');
  const [vcEmail, setVcEmail] = useState('');
  const [vcOrg, setVcOrg] = useState('');
  const [vcUrl, setVcUrl] = useState('');

  // Design Template & Vector Style State
  const initialTemplate = QR_TEMPLATES[0];
  const [templateId, setTemplateId] = useState<QrTemplateId>(initialTemplate.id);
  const [dotStyle, setDotStyle] = useState<QrDotStyle>(initialTemplate.dotStyle);
  const [eyeStyle, setEyeStyle] = useState<QrEyeStyle>(initialTemplate.eyeStyle);
  const [fgColor, setFgColor] = useState<string>(initialTemplate.fgColor);
  const [fgColor2, setFgColor2] = useState<string>(initialTemplate.fgColor2);
  const [useGradient, setUseGradient] = useState<boolean>(initialTemplate.useGradient);
  const [bgColor, setBgColor] = useState<string>(initialTemplate.bgColor);
  const [accentColor, setAccentColor] = useState<string>(initialTemplate.accentColor);
  const [headerText, setHeaderText] = useState<string>(
    lang === 'bn' ? initialTemplate.defaultHeaderBn : initialTemplate.defaultHeaderEn
  );
  const [captionText, setCaptionText] = useState<string>(
    lang === 'bn' ? initialTemplate.defaultCaptionBn : initialTemplate.defaultCaptionEn
  );
  const [centerBadge, setCenterBadge] = useState<QrCenterBadge>(
    initialTemplate.defaultCenterBadge
  );
  const [customLogoDataUrl, setCustomLogoDataUrl] = useState<string | null>(null);

  // Print & ECC Options
  const [sizePx, setSizePx] = useState<number>(1024);
  const [ecc, setEcc] = useState<QrEccLevel>('H');
  const [marginModules, setMarginModules] = useState<number>(2);

  // Rendered Output
  const [previewPngUrl, setPreviewPngUrl] = useState<string>('');
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [moduleCount, setModuleCount] = useState<number>(25);
  const [copiedPng, setCopiedPng] = useState(false);

  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const applyTemplate = (tpl: QrTemplatePreset) => {
    setTemplateId(tpl.id);
    setDotStyle(tpl.dotStyle);
    setEyeStyle(tpl.eyeStyle);
    setFgColor(tpl.fgColor);
    setFgColor2(tpl.fgColor2);
    setUseGradient(tpl.useGradient);
    setBgColor(tpl.bgColor);
    setAccentColor(tpl.accentColor);
    setHeaderText(lang === 'bn' ? tpl.defaultHeaderBn : tpl.defaultHeaderEn);
    setCaptionText(lang === 'bn' ? tpl.defaultCaptionBn : tpl.defaultCaptionEn);
    if (!customLogoDataUrl) {
      setCenterBadge(tpl.defaultCenterBadge);
      if (tpl.defaultCenterBadge !== 'none') setEcc('H');
    }
  };

  const payload = useMemo(() => {
    if (mode === 'url') return urlText.trim() || 'https://kitflow.app';
    if (mode === 'wifi') {
      const esc = (s: string) => s.replace(/([\\;,:""])/g, '\\$1');
      return `WIFI:T:${wifiType};S:${esc(wifiSsid || 'GuestWiFi')};P:${esc(wifiPassword)};;`;
    }
    if (mode === 'whatsapp') {
      const digits = waPhone.replace(/[^0-9]/g, '');
      const text = encodeURIComponent(waMessage.trim());
      return `https://wa.me/${digits || '8801700000000'}${text ? `?text=${text}` : ''}`;
    }
    if (mode === 'vcard') {
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${vcName.trim() || 'Abdul Kadir'}`,
        vcOrg.trim() ? `ORG:${vcOrg.trim()}` : '',
        vcPhone.trim() ? `TEL:${vcPhone.trim()}` : '',
        vcEmail.trim() ? `EMAIL:${vcEmail.trim()}` : '',
        vcUrl.trim() ? `URL:${vcUrl.trim()}` : '',
        'END:VCARD',
      ]
        .filter(Boolean)
        .join('\n');
    }
    if (mode === 'email') {
      const addr = emailAddr.trim() || 'hello@example.com';
      const q = new URLSearchParams();
      if (emailSubject.trim()) q.set('subject', emailSubject.trim());
      if (emailBody.trim()) q.set('body', emailBody.trim());
      const qs = q.toString();
      return `mailto:${addr}${qs ? `?${qs}` : ''}`;
    }
    return plainText.trim() || 'KitFlow';
  }, [
    mode,
    urlText,
    wifiType,
    wifiSsid,
    wifiPassword,
    waPhone,
    waMessage,
    vcName,
    vcOrg,
    vcPhone,
    vcEmail,
    vcUrl,
    emailAddr,
    emailSubject,
    emailBody,
    plainText,
  ]);

  useEffect(() => {
    let active = true;
    const renderTask = async () => {
      try {
        const result = await renderStyledQrAssets({
          payload,
          templateId,
          dotStyle,
          eyeStyle,
          fgColor,
          fgColor2,
          useGradient,
          bgColor,
          accentColor,
          ecc,
          marginModules,
          sizePx,
          headerText,
          captionText,
          centerBadge,
          customLogoDataUrl,
        });
        if (active) {
          setPreviewPngUrl(result.pngDataUrl);
          setSvgMarkup(result.svgMarkup);
          setModuleCount(result.moduleCount);
        }
      } catch {
        // ignore intermediate invalid states
      }
    };
    renderTask();
    return () => {
      active = false;
    };
  }, [
    payload,
    templateId,
    dotStyle,
    eyeStyle,
    fgColor,
    fgColor2,
    useGradient,
    bgColor,
    accentColor,
    ecc,
    marginModules,
    sizePx,
    headerText,
    captionText,
    centerBadge,
    customLogoDataUrl,
  ]);

  const contrastRatio = useMemo(
    () => getQrContrastRatio(fgColor, bgColor),
    [fgColor, bgColor]
  );
  const lowContrast = contrastRatio < 3.0;
  const effectiveEcc: QrEccLevel =
    centerBadge !== 'none' && (ecc === 'L' || ecc === 'M') ? 'H' : ecc;

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomLogoDataUrl(reader.result);
        setCenterBadge('custom');
        setEcc('H');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadPng = async () => {
    if (!previewPngUrl) return;
    const res = await fetch(previewPngUrl);
    const blob = await res.blob();
    onRequestDownload(
      blob,
      `kitflow-qr-${templateId}-${mode}.png`,
      `QR Code PNG (${sizePx}px)`
    );
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml' });
    onRequestDownload(
      blob,
      `kitflow-qr-${templateId}-${mode}.svg`,
      'QR Code Vector (SVG)'
    );
  };

  const handleCopyPng = async () => {
    if (!previewPngUrl || !navigator.clipboard || typeof ClipboardItem === 'undefined') return;
    try {
      const res = await fetch(previewPngUrl);
      const blob = await res.blob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedPng(true);
      setTimeout(() => setCopiedPng(false), 2000);
    } catch {
      // Clipboard write unavailable in restricted context
    }
  };

  const handleDownloadStickerSheet = async () => {
    if (!previewPngUrl) return;
    const img = new Image();
    img.src = previewPngUrl;
    await new Promise<void>((resolve) => {
      img.onload = () => resolve();
    });
    const W = 2480;
    const H = 3508;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, W, H);
    const cols = 2;
    const rows = 3;
    const padX = 160;
    const padY = 180;
    const gap = 110;
    const cellW = Math.floor((W - padX * 2 - gap) / cols);
    const cellH = Math.floor((H - padY * 2 - gap * 2) / rows);
    const ratio = img.naturalWidth / Math.max(1, img.naturalHeight);
    let dw = cellW;
    let dh = Math.round(dw / ratio);
    if (dh > cellH) {
      dh = cellH;
      dw = Math.round(dh * ratio);
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cx = padX + c * (cellW + gap) + Math.floor((cellW - dw) / 2);
        const cy = padY + r * (cellH + gap) + Math.floor((cellH - dh) / 2);
        ctx.drawImage(img, cx, cy, dw, dh);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx - 8, cy - 8, dw + 16, dh + 16);
      }
    }
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (blob) {
      onRequestDownload(
        blob,
        `kitflow-qr-6up-sheet-${templateId}.png`,
        'QR 6-Up Printable A4 Sticker Sheet (PNG)'
      );
    }
  };

  const applyUseCasePreset = (preset: 'shop' | 'wifi' | 'menu' | 'whatsapp') => {
    if (preset === 'shop') {
      setMode('url');
      setUrlText('https://kitflow.app');
      applyTemplate(QR_TEMPLATES[1]);
      setHeaderText(lang === 'bn' ? 'দোকান / পেমেন্ট' : 'PAY & VISIT');
      setCaptionText(lang === 'bn' ? 'স্ক্যান করে পেমেন্ট করুন' : 'SCAN TO PAY');
      setCenterBadge('store');
    } else if (preset === 'wifi') {
      setMode('wifi');
      setWifiSsid('Guest_WiFi');
      applyTemplate(QR_TEMPLATES[2]);
      setHeaderText(lang === 'bn' ? 'ফ্রি WI-FI' : 'FREE WI-FI');
      setCaptionText(lang === 'bn' ? 'কানেক্ট করতে স্ক্যান করুন' : 'SCAN TO JOIN');
      setCenterBadge('wifi');
    } else if (preset === 'menu') {
      setMode('url');
      setUrlText('https://menu.example.com');
      applyTemplate(QR_TEMPLATES[3]);
      setHeaderText(lang === 'bn' ? 'ডিজিটাল মেনু' : 'TABLE MENU');
      setCaptionText(lang === 'bn' ? 'মেনু দেখতে স্ক্যান করুন' : 'VIEW MENU');
      setCenterBadge('scan');
    } else {
      setMode('whatsapp');
      setWaPhone('8801700000000');
      setWaMessage('Hi! I want to place an order.');
      applyTemplate(QR_TEMPLATES[4]);
      setHeaderText('WHATSAPP');
      setCaptionText(lang === 'bn' ? 'মেসেজ পাঠান' : 'CHAT WITH US');
      setCenterBadge('whatsapp');
    }
  };

  return (
    <div className="space-y-6">
      {/* Tool Header & Payload Tabs */}
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'bn'
                ? 'প্রো QR কোড ডিজাইন স্টুডিও'
                : 'Pro QR Code Design Studio'}
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'বিজনেস কার্ড, Wi-Fi, WhatsApp, মেনু ও পেমেন্টের জন্য রেডিমেড টেমপ্লেট, ডট প্যাটার্ন, গ্রেডিয়েন্ট এবং কাস্টম লোগোসহ প্রিন্ট-রেডি PNG ও ভেক্টর SVG বানান।'
                : 'Choose a ready-made card template, customize dot geometry, eye corners, gradients, and center logo, then export print-ready PNG or vector SVG.'}
            </p>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'url', label: lang === 'bn' ? 'লিঙ্ক / URL' : 'Website URL' },
                { id: 'wifi', label: 'Wi-Fi' },
                { id: 'whatsapp', label: 'WhatsApp' },
                { id: 'vcard', label: lang === 'bn' ? 'ভিজিটিং কার্ড' : 'vCard' },
                { id: 'email', label: lang === 'bn' ? 'ইমেইল' : 'Email' },
                { id: 'text', label: lang === 'bn' ? 'টেক্সট' : 'Text' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  mode === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quick Use-Case Starter Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
          {lang === 'bn' ? '১-ক্লিক সেটআপ:' : 'Quick Starters:'}
        </span>
        {(
          [
            { id: 'shop', label: lang === 'bn' ? 'দোকান / স্টোর' : 'Shop Standee' },
            { id: 'wifi', label: lang === 'bn' ? 'অফিস/ক্যাফে Wi-Fi' : 'Wi-Fi Guest Sign' },
            { id: 'menu', label: lang === 'bn' ? 'রেস্তোরাঁ মেনু' : 'Table Menu' },
            { id: 'whatsapp', label: lang === 'bn' ? 'WhatsApp অর্ডার' : 'WhatsApp Order' },
          ] as const
        ).map((q) => (
          <button
            key={q.id}
            type="button"
            onClick={() => applyUseCasePreset(q.id)}
            className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            {q.label}
          </button>
        ))}
      </div>

      {/* Professional Design Templates Strip */}
      <div>
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'bn'
                ? '০১. প্রফেশনাল ডিজাইন টেমপ্লেট বেছে নিন'
                : '01. Select a Design Template'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {lang === 'bn'
                ? 'প্রতিটি টেমপ্লেটে ফ্রেম, ডট শেপ ও রঙ আগে থেকেই সাজানো—চাইলে নিচে নিজের মতো বদলাতে পারবেন।'
                : 'Each template sets a coordinated card frame, module style, and color theme—all customizable below.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => applyTemplate(QR_TEMPLATES[0])}
            className="inline-flex min-h-[32px] shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{lang === 'bn' ? 'ডিফল্ট' : 'Reset'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {QR_TEMPLATES.map((tpl) => {
            const active = tpl.id === templateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                  active
                    ? 'border-blue-700 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <TemplateThumb tpl={tpl} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-slate-900 dark:text-white">
                    {lang === 'bn' ? tpl.nameBn : tpl.nameEn}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {lang === 'bn' ? tpl.tagBn : tpl.tagEn}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main 2-Column Studio Grid */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Payload + Style Controls */}
        <div className="space-y-5 lg:col-span-7">
          {/* Content Payload Fields */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <h3 className="mb-3 text-xs font-bold text-slate-900 dark:text-white">
              {lang === 'bn' ? '০২. QR কোডের তথ্য লিখুন' : '02. Enter QR Content'}
            </h3>

            {mode === 'url' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'ওয়েবসাইট বা পেজের লিঙ্ক' : 'Destination URL'}
                </label>
                <input
                  type="url"
                  value={urlText}
                  onChange={(e) => setUrlText(e.target.value)}
                  placeholder="https://yourwebsite.com"
                  className="mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-700 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            )}

            {mode === 'wifi' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'Wi-Fi নেটওয়ার্কের নাম (SSID)' : 'Wi-Fi Network Name (SSID)'}
                  </label>
                  <input
                    type="text"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    placeholder="Office_Guest_5G"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                  </label>
                  <input
                    type="text"
                    value={wifiPassword}
                    onChange={(e) => setWifiPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'নিরাপত্তা ধরন' : 'Encryption'}
                  </label>
                  <select
                    value={wifiType}
                    onChange={(e) => setWifiType(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  >
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">Open (No Password)</option>
                  </select>
                </div>
              </div>
            )}

            {mode === 'whatsapp' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn'
                      ? 'WhatsApp নম্বর (কান্ট্রি কোডসহ)'
                      : 'WhatsApp Number (with country code)'}
                  </label>
                  <input
                    type="tel"
                    value={waPhone}
                    onChange={(e) => setWaPhone(e.target.value)}
                    placeholder="8801712345678"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'প্রি-ফিল্ড মেসেজ (ঐচ্ছিক)' : 'Pre-filled Message'}
                  </label>
                  <input
                    type="text"
                    value={waMessage}
                    onChange={(e) => setWaMessage(e.target.value)}
                    placeholder="Hello, I want to place an order"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            {mode === 'vcard' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
                  </label>
                  <input
                    type="text"
                    value={vcName}
                    onChange={(e) => setVcName(e.target.value)}
                    placeholder="Abdul Kadir"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'ফোন নম্বর' : 'Phone Number'}
                  </label>
                  <input
                    type="tel"
                    value={vcPhone}
                    onChange={(e) => setVcPhone(e.target.value)}
                    placeholder="+880 1700 000000"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'ইমেইল' : 'Email'}
                  </label>
                  <input
                    type="email"
                    value={vcEmail}
                    onChange={(e) => setVcEmail(e.target.value)}
                    placeholder="hello@company.com"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'প্রতিষ্ঠানের নাম' : 'Organization'}
                  </label>
                  <input
                    type="text"
                    value={vcOrg}
                    onChange={(e) => setVcOrg(e.target.value)}
                    placeholder="Company Ltd."
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'ওয়েবসাইট (ঐচ্ছিক)' : 'Website (Optional)'}
                  </label>
                  <input
                    type="url"
                    value={vcUrl}
                    onChange={(e) => setVcUrl(e.target.value)}
                    placeholder="https://company.com"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            {mode === 'email' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'প্রাপকের ইমেইল' : 'Recipient Email'}
                  </label>
                  <input
                    type="email"
                    value={emailAddr}
                    onChange={(e) => setEmailAddr(e.target.value)}
                    placeholder="support@company.com"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'বিষয় (Subject)' : 'Subject'}
                  </label>
                  <input
                    type="text"
                    value={emailSubject}
                    onChange={(e) => setEmailSubject(e.target.value)}
                    placeholder="Inquiry"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'bn' ? 'মেসেজ (ঐচ্ছিক)' : 'Body Message (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={emailBody}
                    onChange={(e) => setEmailBody(e.target.value)}
                    placeholder="Hi, I would like to connect..."
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>
              </div>
            )}

            {mode === 'text' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'যেকোনো লেখা লিখুন' : 'Custom Text'}
                </label>
                <textarea
                  rows={3}
                  value={plainText}
                  onChange={(e) => setPlainText(e.target.value)}
                  placeholder="Enter text, address, coupon, or note..."
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            )}
          </div>

          {/* Pattern Geometry, Eye Corners & Center Emblem */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              {lang === 'bn'
                ? '০৩. ডট ডিজাইন, কর্নার ও মাঝের লোগো'
                : '03. Dot Pattern, Eye Corners & Center Logo'}
            </h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'ডট প্যাটার্ন' : 'Module Shape'}
                </label>
                <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                  {(
                    [
                      { id: 'square', label: lang === 'bn' ? 'স্কয়ার' : 'Square' },
                      { id: 'rounded', label: lang === 'bn' ? 'রাউন্ড' : 'Smooth' },
                      { id: 'dots', label: lang === 'bn' ? 'ডটস' : 'Dots' },
                      { id: 'diamond', label: lang === 'bn' ? 'ডায়মন্ড' : 'Diamond' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDotStyle(item.id)}
                      className={`min-h-[34px] rounded-md px-1.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        dotStyle === item.id
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'কর্নার আই স্টাইল' : 'Finder Eye Shape'}
                </label>
                <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
                  {(
                    [
                      { id: 'square', label: lang === 'bn' ? 'স্কয়ার' : 'Square' },
                      { id: 'rounded', label: lang === 'bn' ? 'রাউন্ড' : 'Rounded' },
                      { id: 'circle', label: lang === 'bn' ? 'সার্কেল' : 'Circle' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setEyeStyle(item.id)}
                      className={`min-h-[34px] rounded-md px-2 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        eyeStyle === item.id
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Center Badge / Custom Logo */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'মাঝের আইকন বা লোগো' : 'Center Emblem / Brand Logo'}
                </label>
                {customLogoDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomLogoDataUrl(null);
                      setCenterBadge('none');
                      if (logoInputRef.current) logoInputRef.current.value = '';
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:underline"
                  >
                    <X className="h-3 w-3" />
                    <span>{lang === 'bn' ? 'লোগো সরান' : 'Remove Logo'}</span>
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'none', label: lang === 'bn' ? 'নেই' : 'None' },
                    { id: 'scan', label: 'Scan' },
                    { id: 'wifi', label: 'Wi-Fi' },
                    { id: 'whatsapp', label: 'WhatsApp' },
                    { id: 'store', label: lang === 'bn' ? 'দোকান' : 'Shop' },
                    { id: 'verified', label: lang === 'bn' ? 'ভেরিফায়েড' : 'Verified' },
                  ] as const
                ).map((badge) => (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={() => {
                      setCenterBadge(badge.id);
                      if (badge.id !== 'none') setEcc('H');
                    }}
                    className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      centerBadge === badge.id
                        ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-600 dark:bg-blue-600'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {badge.label}
                  </button>
                ))}

                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    centerBadge === 'custom'
                      ? 'border-blue-700 bg-blue-700 text-white'
                      : 'border-dashed border-slate-400 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <Upload className="h-3 w-3" />
                  <span>{lang === 'bn' ? 'নিজের লোগো' : 'Upload Logo'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Card Labels, Colors & Print Specs */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-950/40">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white">
              {lang === 'bn'
                ? '০৪. কার্ডের লেখা, রঙ ও প্রিন্ট কোয়ালিটি'
                : '04. Frame Labels, Colors & Print Quality'}
            </h3>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'উপরের শিরোনাম (ঐচ্ছিক)' : 'Top Brand / Header Text'}
                </label>
                <input
                  type="text"
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: আমার দোকান / ব্র্যান্ড' : 'e.g. KITFLOW STUDIO'}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'নিচের অ্যাকশন লেখা (CTA)' : 'Bottom Call-to-Action Label'}
                </label>
                <input
                  type="text"
                  value={captionText}
                  onChange={(e) => setCaptionText(e.target.value)}
                  placeholder={lang === 'bn' ? 'যেমন: স্ক্যান করুন' : 'e.g. SCAN ME'}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'QR রঙ ১' : 'Primary Color'}
                </label>
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    {lang === 'bn' ? 'গ্রেডিয়েন্ট ২' : 'Gradient End'}
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-slate-500">
                    <input
                      type="checkbox"
                      checked={useGradient}
                      onChange={(e) => setUseGradient(e.target.checked)}
                      className="accent-blue-700"
                    />
                    <span>{lang === 'bn' ? 'চালু' : 'On'}</span>
                  </label>
                </div>
                <input
                  type="color"
                  disabled={!useGradient}
                  value={fgColor2}
                  onChange={(e) => setFgColor2(e.target.value)}
                  className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5 disabled:opacity-40"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'কার্ড ব্যাকগ্রাউন্ড' : 'Background'}
                </label>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'ফ্রেম অ্যাকসেন্ট' : 'Frame Accent'}
                </label>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="mt-1 h-9 w-full cursor-pointer rounded-lg border border-slate-300 bg-white p-0.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'রেজোলিউশন' : 'Export Size'}
                </label>
                <select
                  value={sizePx}
                  onChange={(e) => setSizePx(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value={512}>512×512 px (Web)</option>
                  <option value={1024}>1024×1024 px (HD)</option>
                  <option value={2048}>2048×2048 px (Print)</option>
                  <option value={3072}>3072×3072 px (Ultra)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'এরর কারেকশন' : 'Error Correction'}
                </label>
                <select
                  value={effectiveEcc}
                  onChange={(e) => setEcc(e.target.value as QrEccLevel)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="L" disabled={centerBadge !== 'none'}>
                    L (7% · Compact)
                  </option>
                  <option value="M" disabled={centerBadge !== 'none'}>
                    M (15% · Balanced)
                  </option>
                  <option value="Q">Q (25% · Durable)</option>
                  <option value="H">H (30% · Logo Ready)</option>
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                  <span>{lang === 'bn' ? 'মার্জিন' : 'Margin'}</span>
                  <span className="font-mono tabular-nums">{marginModules} mod</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={6}
                  step={1}
                  value={marginModules}
                  onChange={(e) => setMarginModules(Number(e.target.value))}
                  className="mt-2.5 w-full accent-blue-700"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right: Sticky Live Card Preview Stage */}
        <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-100/80 p-5 lg:sticky lg:top-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="mb-3 flex w-full items-center justify-between text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn' ? 'লাইভ ডিজাইন প্রিভিউ' : 'Live Card Preview'}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {moduleCount}×{moduleCount} · ECC {effectiveEcc}
            </span>
          </div>

          <div className="flex min-h-[280px] w-full items-center justify-center rounded-xl border border-slate-200/80 bg-white/70 p-4 dark:border-slate-800 dark:bg-slate-900/60">
            {previewPngUrl ? (
              <img
                src={previewPngUrl}
                alt="Styled QR code preview"
                className="max-h-72 w-auto rounded-lg shadow-sm"
              />
            ) : (
              <div className="h-56 w-56 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
            )}
          </div>

          {/* Real Scan Contrast Indicator */}
          <div
            className={`mt-3 flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs ${
              lowContrast
                ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                : 'border-emerald-200 bg-emerald-50/70 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
            }`}
          >
            <span className="flex items-center gap-1.5 font-medium">
              {lowContrast ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>
                {lowContrast
                  ? lang === 'bn'
                    ? 'রঙের কনট্রাস্ট কম — স্ক্যান হতে সমস্যা হতে পারে'
                    : 'Low contrast — choose a darker QR color'
                  : lang === 'bn'
                    ? 'হাই-কনট্রাস্ট · স্ক্যানিংয়ের জন্য উপযুক্ত'
                    : 'High contrast · Ready to scan'}
              </span>
            </span>
            <span className="font-mono text-[11px] tabular-nums">
              {contrastRatio.toFixed(1)}:1
            </span>
          </div>

          {/* Export Actions */}
          <div className="mt-4 grid w-full grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'PNG ডাউনলোড' : 'Download PNG'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:hover:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'SVG ভেক্টর' : 'Vector SVG'}</span>
            </button>
          </div>

          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleCopyPng}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {copiedPng ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{lang === 'bn' ? 'ক্লিপবোর্ডে কপি হয়েছে' : 'Copied PNG'}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>{lang === 'bn' ? 'ছবি কপি করুন' : 'Copy PNG'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownloadStickerSheet}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? '৬-আপ স্টিকার শিট' : '6-Up Sticker Sheet'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
