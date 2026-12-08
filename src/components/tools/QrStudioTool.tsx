import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';
import type { Language } from '../../types';

interface QrStudioToolProps {
  lang: Language;
  onRequestDownload: (blob: Blob, filename: string, label: string) => void;
}

type QrMode = 'url' | 'wifi' | 'whatsapp' | 'vcard' | 'text';
type EccLevel = 'L' | 'M' | 'Q' | 'H';

export const QrStudioTool: React.FC<QrStudioToolProps> = ({ lang, onRequestDownload }) => {
  const [mode, setMode] = useState<QrMode>('url');
  const [urlText, setUrlText] = useState('https://');
  const [plainText, setPlainText] = useState('');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');
  const [wifiType, setWifiType] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [waPhone, setWaPhone] = useState('');
  const [waMessage, setWaMessage] = useState('');

  // vCard state
  const [vcName, setVcName] = useState('');
  const [vcPhone, setVcPhone] = useState('');
  const [vcEmail, setVcEmail] = useState('');
  const [vcOrg, setVcOrg] = useState('');

  // Advanced styling & print options
  const [fgColor, setFgColor] = useState('#0F172A');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [sizePx, setSizePx] = useState<number>(1024);
  const [ecc, setEcc] = useState<EccLevel>('M');
  const [marginModules, setMarginModules] = useState<number>(2);
  const [captionText, setCaptionText] = useState<string>('');

  const [previewPngUrl, setPreviewPngUrl] = useState<string>('');
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  const buildPayload = (): string => {
    if (mode === 'url') return urlText.trim() || 'https://example.com';
    if (mode === 'wifi') {
      const esc = (s: string) => s.replace(/([\\;,:""])/g, '\\$1');
      return `WIFI:T:${wifiType};S:${esc(wifiSsid)};P:${esc(wifiPassword)};;`;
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
        `FN:${vcName.trim() || 'Contact Name'}`,
        vcOrg.trim() ? `ORG:${vcOrg.trim()}` : '',
        vcPhone.trim() ? `TEL:${vcPhone.trim()}` : '',
        vcEmail.trim() ? `EMAIL:${vcEmail.trim()}` : '',
        'END:VCARD',
      ]
        .filter(Boolean)
        .join('\n');
    }
    return plainText.trim() || 'KitFlow';
  };

  const payload = buildPayload();

  useEffect(() => {
    let active = true;
    const renderQr = async () => {
      try {
        const basePngDataUrl = await QRCode.toDataURL(payload, {
          width: sizePx,
          margin: marginModules,
          errorCorrectionLevel: ecc,
          color: { dark: fgColor, light: bgColor },
        });

        let finalPreviewUrl = basePngDataUrl;
        const cleanCaption = captionText.trim();

        if (cleanCaption) {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('QR image load failed'));
            el.src = basePngDataUrl;
          });

          const labelBand = Math.round(sizePx * 0.14);
          const canvas = document.createElement('canvas');
          canvas.width = sizePx;
          canvas.height = sizePx + labelBand;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = bgColor;
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, sizePx, sizePx);

            ctx.fillStyle = fgColor;
            const fontSize = Math.max(22, Math.round(sizePx * 0.052));
            ctx.font = `700 ${fontSize}px "Plus Jakarta Sans", "Noto Sans Bengali", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(cleanCaption.slice(0, 44), sizePx / 2, sizePx + labelBand * 0.42);
            finalPreviewUrl = canvas.toDataURL('image/png');
          }
        }

        const svgData = await QRCode.toString(payload, {
          type: 'svg',
          margin: marginModules,
          errorCorrectionLevel: ecc,
          color: { dark: fgColor, light: bgColor },
        });

        if (active) {
          setPreviewPngUrl(finalPreviewUrl);
          setSvgMarkup(svgData);
        }
      } catch {
        // ignore intermediate input
      }
    };
    renderQr();
    return () => {
      active = false;
    };
  }, [payload, fgColor, bgColor, sizePx, ecc, marginModules, captionText]);

  const handleDownloadPng = async () => {
    if (!previewPngUrl) return;
    const res = await fetch(previewPngUrl);
    const blob = await res.blob();
    onRequestDownload(blob, `qr-${mode}-${sizePx}px.png`, `QR Code PNG (${sizePx}px)`);
  };

  const handleDownloadSvg = () => {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: 'image/svg+xml' });
    onRequestDownload(blob, `qr-${mode}.svg`, 'QR Code Vector (SVG)');
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5 dark:border-slate-800">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
              {lang === 'bn'
                ? 'QR কোড স্টুডিও (লিঙ্ক, Wi-Fi, WhatsApp ও বিজনেস কার্ড)'
                : 'QR Code Studio (Links, Wi-Fi, WhatsApp & vCard)'}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {lang === 'bn'
                ? 'ওয়েবসাইট, Wi-Fi অটো-কানেক্ট, WhatsApp চ্যাট অথবা ভিজিটিং কার্ডের জন্য এরর কারেকশন, মার্জিন ও প্রিন্ট ক্যাপশনসহ 2048px PNG ও SVG QR কোড বানান।'
                : 'Generate print-grade PNG and vector SVG QR codes with configurable error correction, quiet-zone margin, and custom bottom label.'}
            </p>
          </div>

          <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'url', label: lang === 'bn' ? 'লিঙ্ক / URL' : 'Website URL' },
                { id: 'wifi', label: 'Wi-Fi' },
                { id: 'whatsapp', label: 'WhatsApp' },
                { id: 'vcard', label: lang === 'bn' ? 'ভিজিটিং কার্ড' : 'vCard' },
                { id: 'text', label: lang === 'bn' ? 'টেক্সট' : 'Text' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  mode === tab.id
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {mode === 'url' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'ওয়েবসাইট বা পেজের লিঙ্ক' : 'Destination URL'}
              </label>
              <input
                type="url"
                value={urlText}
                onChange={(e) => setUrlText(e.target.value)}
                placeholder="https://yourwebsite.com"
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}

          {mode === 'wifi' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'Wi-Fi নেটওয়ার্কের নাম (SSID)' : 'Wi-Fi Network Name (SSID)'}
                </label>
                <input
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  placeholder="MyHomeWiFi"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
                </label>
                <input
                  type="text"
                  value={wifiPassword}
                  onChange={(e) => setWifiPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Security
                </label>
                <select
                  value={wifiType}
                  onChange={(e) => setWifiType(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="WPA">WPA / WPA2</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">Open (No Password)</option>
                </select>
              </div>
            </div>
          )}

          {mode === 'whatsapp' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'হোয়াটসঅ্যাপ নম্বর (কান্ট্রি কোডসহ)' : 'WhatsApp Number (with country code)'}
                </label>
                <input
                  type="tel"
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  placeholder="8801712345678"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'প্রি-ফিল্ড মেসেজ (ঐচ্ছিক)' : 'Pre-filled Message (Optional)'}
                </label>
                <input
                  type="text"
                  value={waMessage}
                  onChange={(e) => setWaMessage(e.target.value)}
                  placeholder="Hello, I want to know more!"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
          )}

          {mode === 'vcard' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
                </label>
                <input
                  type="text"
                  value={vcName}
                  onChange={(e) => setVcName(e.target.value)}
                  placeholder="Abdul Kadir"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'ফোন নম্বর' : 'Phone Number'}
                </label>
                <input
                  type="tel"
                  value={vcPhone}
                  onChange={(e) => setVcPhone(e.target.value)}
                  placeholder="+880 1700 000000"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'ইমেইল' : 'Email'}
                </label>
                <input
                  type="email"
                  value={vcEmail}
                  onChange={(e) => setVcEmail(e.target.value)}
                  placeholder="hello@company.com"
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {lang === 'bn' ? 'প্রতিষ্ঠানের নাম' : 'Organization'}
                </label>
                <input
                  type="text"
                  value={vcOrg}
                  onChange={(e) => setVcOrg(e.target.value)}
                  placeholder="Company Ltd."
                  className="mt-1 h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            </div>
          )}

          {mode === 'text' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {lang === 'bn' ? 'যেকোনো লেখা লিখুন' : 'Custom Text'}
              </label>
              <textarea
                rows={3}
                value={plainText}
                onChange={(e) => setPlainText(e.target.value)}
                placeholder="Enter text, address, or promo code..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 p-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
          )}

          {/* Print Caption Label */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              {lang === 'bn'
                ? 'প্রিন্ট ক্যাপশন লেবেল (QR-এর নিচে লেখা, ঐচ্ছিক)'
                : 'Bottom Print Label (Optional — baked into PNG)'}
            </label>
            <input
              type="text"
              value={captionText}
              onChange={(e) => setCaptionText(e.target.value)}
              placeholder={lang === 'bn' ? 'যেমন: Scan for Free Wi-Fi বা দোকানের নাম' : 'e.g. Scan for Menu / Free Wi-Fi'}
              className="mt-1 h-10 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          {/* Colors, Resolution, Error Correction & Margin */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'QR রঙ' : 'Foreground'}
                </label>
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="mt-1 h-9 w-full cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'ব্যাকগ্রাউন্ড' : 'Background'}
                </label>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="mt-1 h-9 w-full cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'রেজোলিউশন' : 'Resolution'}
                </label>
                <select
                  value={sizePx}
                  onChange={(e) => setSizePx(Number(e.target.value))}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value={512}>512×512 px</option>
                  <option value={1024}>1024×1024 px</option>
                  <option value={2048}>2048×2048 px</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                  {lang === 'bn' ? 'এরর কারেকশন' : 'Error Correction'}
                </label>
                <select
                  value={ecc}
                  onChange={(e) => setEcc(e.target.value as EccLevel)}
                  className="mt-1 h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value="L">L (7% · Compact)</option>
                  <option value="M">M (15% · Balanced)</option>
                  <option value="Q">Q (25% · Durable)</option>
                  <option value="H">H (30% · Print Best)</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-400">
                <span>{lang === 'bn' ? 'বাইরের মার্জিন (Quiet Zone)' : 'Quiet-Zone Margin'}</span>
                <span className="font-mono tabular-nums">{marginModules} modules</span>
              </div>
              <input
                type="range"
                min={1}
                max={6}
                step={1}
                value={marginModules}
                onChange={(e) => setMarginModules(Number(e.target.value))}
                className="mt-1.5 w-full accent-blue-700"
              />
            </div>
          </div>
        </div>

        {/* Live QR Preview */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-950/60">
          {previewPngUrl && (
            <img
              src={previewPngUrl}
              alt="Generated QR code"
              className="max-h-56 w-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xs dark:border-slate-700"
            />
          )}
          <p className="mt-3 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            ECC {ecc} · Margin {marginModules} · {sizePx}px
          </p>
          <div className="mt-4 flex w-full gap-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
            >
              <Download className="h-3.5 w-3.5" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSvg}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              <Download className="h-3.5 w-3.5" />
              <span>SVG</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
